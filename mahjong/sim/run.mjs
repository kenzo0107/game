import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { POLICIES } from './policies.js';

const { values } = parseArgs({
    options: {
        hero: { type: 'string', default: 'teacher' },
        field: { type: 'string', default: 'cpuBasic' },
        base: { type: 'string' },
        seeds: { type: 'string', default: '100' },
        seed: { type: 'string', default: '1' },
        json: { type: 'boolean', default: false },
    },
});
const seeds = Number(values.seeds);
const seed = Number(values.seed);
const baseName = values.base ?? values.field;
for (const name of [values.hero, values.field, baseName]) {
    if (!POLICIES[name]) {
        console.error(`unknown policy: ${name}（${Object.keys(POLICIES).join(', ')}）`);
        process.exit(1);
    }
}
if (!Number.isInteger(seeds) || seeds < 2) {
    console.error('--seeds は2以上の整数');
    process.exit(1);
}

function runSide(hero) {
    const workers = Math.max(1, Math.min(availableParallelism() - 1, seeds));
    const chunks = Array.from({ length: workers }, (_, w) => Array.from({ length: seeds }, (_, i) => i).filter((i) => i % workers === w));
    return Promise.all(
        chunks.map(
            (chunk) =>
                new Promise((resolve, reject) => {
                    const worker = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { hero, field: values.field, seed, seeds: chunk } });
                    worker.once('message', resolve);
                    worker.once('error', reject);
                }),
        ),
    ).then((parts) => parts.flat().sort((a, b) => a.i - b.i));
}

const sum = (a) => a.reduce((x, y) => x + y, 0);
const mean = (a) => sum(a) / a.length;
function ci(a) {
    const m = mean(a);
    const sd = Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1));
    return { mean: m, half: (1.96 * sd) / Math.sqrt(a.length) };
}

function summarize(rows) {
    const st = Object.fromEntries(Object.keys(rows[0].stats).map((k) => [k, sum(rows.map((r) => r.stats[k]))]));
    const rate = (n, d) => (d ? n / d : 0);
    return {
        games: rows.length,
        avgRank: mean(rows.map((r) => r.rank)),
        top: rate(rows.filter((r) => r.rank === 1).length, rows.length),
        last: rate(rows.filter((r) => r.rank === 4).length, rows.length),
        avgScore: mean(rows.map((r) => r.score)),
        winRate: rate(st.wins, st.kyoku),
        dealInRate: rate(st.dealIns, st.kyoku),
        avgWin: rate(st.winPoints, st.wins),
        avgDealIn: rate(st.dealInPoints, st.dealIns),
        riichiRate: rate(st.riichi, st.kyoku),
        riichiWinRate: rate(st.riichiWins, st.riichi),
        callRate: rate(st.called, st.kyoku),
        calledWinRate: rate(st.calledWins, st.called),
        dealInFoldingShare: rate(st.dealInFolding, st.dealIns),
        dealInToRiichiShare: rate(st.dealInToRiichi, st.dealIns),
        dealInToOpenShare: rate(st.dealInToOpen, st.dealIns),
        dealInToDamaShare: rate(st.dealInToDama, st.dealIns),
        silentTenpaiShare: rate(st.dealInSilentTenpai, st.dealIns - st.dealInToRiichi),
        silentLateShare: rate(st.dealInSilentLate, st.dealIns - st.dealInToRiichi),
        drawTenpaiRate: rate(st.drawTenpai, st.kyoku),
    };
}

/* 基準側は同じ山・同じコードなら結果が変わらないので、ソースのハッシュをキーにして保存し、比較のたびに打ち直さない */
async function runBaseline() {
    const root = new URL('../', import.meta.url);
    const sources = [...readdirSync(root).filter((f) => f.endsWith('.js')).map((f) => new URL(f, root)), ...['engine.js', 'policies.js', 'worker.mjs', 'run.mjs'].map((f) => new URL(`./${f}`, import.meta.url))];
    const hash = createHash('sha256');
    for (const f of sources.sort()) hash.update(readFileSync(f));
    const dir = new URL('./.cache/', import.meta.url);
    const file = new URL(`${baseName}-vs-${values.field}-${seed}-${seeds}-${hash.digest('hex').slice(0, 16)}.json`, dir);
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
    const result = await runSide(baseName);
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(result));
    return result;
}

const started = Date.now();
const base = await runBaseline();
const cand = values.hero === baseName ? base : await runSide(values.hero);
const a = summarize(base.flatMap((s) => s.rows));
const b = summarize(cand.flatMap((s) => s.rows));
const perSeed = (key) => ci(cand.map((s, i) => mean(s.rows.map((r) => r[key])) - mean(base[i].rows.map((r) => r[key]))));
const rankDiff = perSeed('rank');
const scoreDiff = perSeed('score');
const verdict = rankDiff.mean + rankDiff.half < 0 ? 'better' : rankDiff.mean - rankDiff.half > 0 ? 'worse' : 'inconclusive';

if (values.json) {
    console.log(JSON.stringify({ hero: values.hero, field: values.field, base: baseName, seeds, seed, baseline: a, candidate: b, rankDiff, scoreDiff, verdict }, null, 2));
} else {
    const pct = (x) => `${(x * 100).toFixed(1)}%`;
    const num = (x) => x.toFixed(2);
    const int = (x) => Math.round(x).toLocaleString();
    const rows = [
        ['平均順位', num, 'avgRank'],
        ['トップ率', pct, 'top'],
        ['ラス率', pct, 'last'],
        ['平均最終点', int, 'avgScore'],
        ['和了率', pct, 'winRate'],
        ['放銃率', pct, 'dealInRate'],
        ['平均打点', int, 'avgWin'],
        ['平均放銃点', int, 'avgDealIn'],
        ['リーチ率', pct, 'riichiRate'],
        ['リーチ和了率', pct, 'riichiWinRate'],
        ['副露率', pct, 'callRate'],
        ['副露和了率', pct, 'calledWinRate'],
        ['放銃のうちオリ中', pct, 'dealInFoldingShare'],
        ['放銃のうちリーチ者へ', pct, 'dealInToRiichiShare'],
        ['放銃のうち鳴いた相手へ', pct, 'dealInToOpenShare'],
        ['放銃のうちダマへ', pct, 'dealInToDamaShare'],
        ['リーチ者以外への放銃のうち自分テンパイ', pct, 'silentTenpaiShare'],
        ['リーチ者以外への放銃のうち残り24枚以下', pct, 'silentLateShare'],
        ['流局テンパイ率', pct, 'drawTenpaiRate'],
    ];
    console.log(`| 指標 | ${baseName}（基準） | ${values.hero} |\n|---|---|---|`);
    for (const [label, f, k] of rows) console.log(`| ${label} | ${f(a[k])} | ${f(b[k])} |`);
    console.log(`\n${seeds}山 × 4席 = ${seeds * 4}半荘（seed ${seed}〜, ${((Date.now() - started) / 1000).toFixed(0)}秒）`);
    console.log(`順位差: ${rankDiff.mean.toFixed(3)} ± ${rankDiff.half.toFixed(3)}（95%CI, 負なら改善）`);
    console.log(`点差: ${int(scoreDiff.mean)} ± ${int(scoreDiff.half)}`);
    console.log(`判定: ${verdict}`);
}
