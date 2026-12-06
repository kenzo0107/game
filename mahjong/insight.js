import { SUIT_NAMES, dangerLabel, dangerOf, isMiddle, readRiver, resultText } from './logic.js';
import { KINDS, isHonor, isYaochu, numOf, suitOf, tileName } from './tiles.js';

const ALL_TILES = 136;
const EARLY_WALL = 50;
const LATE_WALL = 24;
const SUIT_GAP = 4;

const sum = (a) => a.reduce((x, y) => x + y, 0);

function tileFacts(t, { c14, rivers, doraIndicators, doraSet, yakuhai, cand }) {
    const river = sum(rivers.map((r) => r.filter((x) => x === t).length));
    const shown = doraIndicators.filter((x) => x === t).length;
    const tags = [];
    if (doraSet.has(t)) tags.push({ text: 'ドラ', tone: 'warn' });
    if (isHonor(t) && yakuhai.has(t)) tags.push({ text: '役牌', tone: 'warn' });
    tags.push(isYaochu(t) ? { text: '1・9・字牌', tone: '' } : { text: isMiddle(t) ? '真ん中の牌' : '2・8の牌', tone: '' });
    return { hand: c14[t], river, shown, left: 4 - c14[t] - river - shown, tags, role: cand.reason };
}

function safetyByOpponent(t, { names, safe, riichi, seen }) {
    return [1, 2, 3].map((q) => {
        const d = dangerOf(t, [safe[q]], seen);
        return { seat: q, name: names[q], riichi: riichi[q], label: dangerLabel(d.level), reason: d.reason };
    });
}

function efficiencyBest(cands) {
    return [...cands].sort((a, b) => a.shanten - b.shanten || b.total - a.total)[0];
}

export function discardForecast(cand, { cands, unseen, wallCount }) {
    const best = efficiencyBest(cands);
    const draws = Math.floor(wallCount / 4);
    const compare =
        cand.shanten > best.shanten
            ? { tone: 'danger', text: `シャンテン数が戻る（${tileName(best.tile)} なら ${best.shanten}シャンテン）` }
            : cand.total >= best.total
              ? { tone: 'safe', text: '受け入れ最大の切り方' }
              : { tone: 'warn', text: `${tileName(best.tile)} を切るより受け入れが ${best.total - cand.total} 枚せまい` };
    if (cand.shanten === 0) {
        const chance = cand.total === 0 ? 0 : 1 - (1 - cand.total / unseen) ** draws;
        return { compare, draws, eta: 0, verdict: `テンパイ。流局までに自分でツモってアガれる確率は約${Math.round(chance * 100)}%（ロンは別）` };
    }
    const eta = cand.total === 0 ? Infinity : Math.ceil((cand.shanten * unseen) / cand.total);
    const verdict =
        eta <= draws * 0.6 ? 'テンパイに間に合いそう' : eta <= draws ? 'テンパイはギリギリ' : '流局までのテンパイは厳しい。守備も考えよう';
    return { compare, draws, eta, verdict };
}

export function handDirection(c13, yakuhai, doraSet) {
    const out = [];
    const dora = sum([...doraSet].map((t) => c13[t]));
    if (dora) out.push(`ドラ ${dora} 枚（1枚ごとに1翻アップ）`);
    const yaochu = sum(c13.map((n, t) => (isYaochu(t) ? n : 0)));
    if (yaochu === 0) out.push('タンヤオ形（このままなら1翻）');
    else if (yaochu <= 2) out.push(`タンヤオまで あと1・9・字牌 ${yaochu} 枚`);
    const perSuit = [0, 1, 2].map((s) => sum(c13.slice(s * 9, s * 9 + 9)));
    const honors = sum(c13.slice(27));
    const main = perSuit.indexOf(Math.max(...perSuit));
    if (perSuit[main] + honors >= 10) out.push(`${SUIT_NAMES[main]}の染め手が見える（${perSuit[main] + honors}/13枚）`);
    const pairs = c13.filter((n) => n >= 2).length;
    if (pairs >= 4) out.push(`七対子も視野（対子 ${pairs} 組）`);
    for (const t of yakuhai) {
        if (c13[t] >= 3) out.push(`役牌 ${tileName(t)} の刻子（1翻確定）`);
        else if (c13[t] === 2) out.push(`役牌 ${tileName(t)} の対子（もう1枚で1翻）`);
    }
    if (!out.some((s) => /タンヤオ形|染め手|役牌|七対子/.test(s))) out.push('役が少ない手。テンパイしたらリーチで役を付けるのが基本');
    return out;
}

function phaseOf(wallCount) {
    if (wallCount >= EARLY_WALL) return '序盤';
    if (wallCount >= LATE_WALL) return '中盤';
    return '終盤';
}

const nearTenpai = (tiles) => tiles.length >= 8 && tiles.slice(-3).filter(isMiddle).length >= 2;

export function tableFlow({ names, rivers, riichi, wallCount, myShanten }) {
    const phase = phaseOf(wallCount);
    const players = [1, 2, 3].map((q) => ({
        p: q,
        name: names[q],
        riichi: riichi[q],
        near: !riichi[q] && nearTenpai(rivers[q]),
        count: rivers[q].length,
        reads: readRiver(rivers[q]),
    }));
    const perSuit = [0, 1, 2].map((s) => sum(rivers.map((r) => r.filter((t) => !isHonor(t) && suitOf(t) === s).length)));
    const most = perSuit.indexOf(Math.max(...perSuit));
    const least = perSuit.indexOf(Math.min(...perSuit));
    const suits = [];
    if (perSuit[most] - perSuit[least] >= SUIT_GAP) {
        suits.push(`${SUIT_NAMES[most]}がたくさん切られている（${perSuit[most]}枚）→ ${SUIT_NAMES[most]}は比較的安全。待ちにすると出やすい`);
        suits.push(`${SUIT_NAMES[least]}はあまり切られていない（${perSuit[least]}枚）→ 誰かが集めているかも。切るときは注意`);
    }
    const riichiNames = [1, 2, 3].filter((q) => riichi[q]).map((q) => names[q]);
    const nearNames = [1, 2, 3].filter((q) => !riichi[q] && nearTenpai(rivers[q])).map((q) => names[q]);
    let outlook;
    if (riichiNames.length) {
        outlook =
            myShanten >= 2
                ? `${riichiNames.join('と')}のリーチに対して手が遠い。ここからは守備の流れ（現物を切ってオリる）`
                : `${riichiNames.join('と')}のリーチと勝負できる手。危険度を見ながら押す流れ`;
    } else if (phase === '序盤') {
        outlook = 'みんなが不要な字牌・端の牌を整理する段階。今は手を広げることを優先しよう';
    } else if (phase === '中盤') {
        outlook = nearNames.length
            ? `${nearNames.join('と')}がテンパイ間近かも。そろそろリーチが入る流れ`
            : 'そろそろ先制リーチが入り始める時期。テンパイしたらリーチで先手を取ろう';
    } else {
        outlook = '流局が近い。テンパイしていればノーテン罰符がもらえる。無理せず安全な牌も意識しよう';
    }
    return { phase, wallCount, players, suits, outlook };
}

export function inspectTile(t, s) {
    const cand = s.analysis.cands.find((c) => c.tile === t);
    const visible = new Array(KINDS).fill(0);
    for (const r of s.rivers) for (const x of r) visible[x]++;
    for (const x of s.doraIndicators) visible[x]++;
    const seen = s.c14.map((n, i) => n + visible[i]);
    const c13 = s.c14.slice();
    c13[t]--;
    return {
        tile: t,
        facts: tileFacts(t, { ...s, cand }),
        safety: safetyByOpponent(t, { ...s, seen }),
        cand,
        forecast: discardForecast(cand, { cands: s.analysis.cands, unseen: ALL_TILES - sum(seen), wallCount: s.wallCount }),
        direction: handDirection(c13, s.yakuhai, s.doraSet),
    };
}

const FORM_WEIGHT = { 両面: 4, カンチャン: 1, ペンチャン: 1, シャンポン: 1.5, 単騎: 0.5 };
const ONE_CHANCE = 0.4;
const NEAR_DECLARED = 1.5;
const NEAR_EARLY = 0.7;
const READ_BOOST = 1.5;
const EARLY_DISCARDS = 6;
const LIKELY_RATE = 0.8;
const CAUTION_RATE = 0.3;

/* 相手が持てない牌（4枚見え）を含む形は待ちにならず、3枚見えなら相手が残り1枚を持つ確率しかないので割り引く */
function shapeChance(shape, seen) {
    if (shape.some((u) => seen[u] >= 4)) return 0;
    return shape.some((u) => seen[u] === 3) ? ONE_CHANCE : 1;
}

function waitForms(t, safe, seen) {
    const left = 4 - seen[t];
    const forms = [];
    const notes = [];
    const add = (name, shape) => {
        const chance = shapeChance(shape, seen);
        if (chance === 0) notes.push(`壁（${shape.filter((u) => seen[u] >= 4).map(tileName).join('')}が4枚見え）`);
        else forms.push({ name, chance });
    };
    if (left >= 1 && !isHonor(t)) {
        const n = numOf(t);
        const ryanmen = (shape, partner) => {
            if (safe.has(partner)) notes.push(`スジ（${tileName(partner)}が現物）`);
            else add('両面', shape);
        };
        if (n <= 6) ryanmen([t + 1, t + 2], t + 3);
        if (n === 7) add('ペンチャン', [t + 1, t + 2]);
        if (n >= 4) ryanmen([t - 2, t - 1], t - 3);
        if (n === 3) add('ペンチャン', [t - 2, t - 1]);
        if (n >= 2 && n <= 8) add('カンチャン', [t - 1, t + 1]);
    }
    if (left >= 3) forms.push({ name: 'シャンポン', chance: 1 });
    if (left >= 2) forms.push({ name: '単騎', chance: 1 });
    if (left === 0) notes.push('残り0枚');
    return { forms, notes };
}

const sameSuitNear = (t, u) => !isHonor(t) && !isHonor(u) && suitOf(t) === suitOf(u) && t !== u && Math.abs(t - u) <= 2;

export function predictWaits({ river, passed, seen }) {
    const safe = new Set([...river.map((d) => d.tile), ...passed]);
    const declaredAt = river.findIndex((d) => d.riichi);
    const declared = declaredAt >= 0 ? river[declaredAt].tile : null;
    const early = river.slice(0, Math.min(EARLY_DISCARDS, declaredAt >= 0 ? declaredAt : EARLY_DISCARDS)).map((d) => d.tile);
    const reads = readRiver(river.map((d) => d.tile)).filter((r) => r.focus);
    const scored = [];
    for (let t = 0; t < KINDS; t++) {
        if (safe.has(t)) continue;
        const { forms, notes } = waitForms(t, safe, seen);
        let score = sum(forms.map((f) => FORM_WEIGHT[f.name] * f.chance));
        if (forms.some((f) => f.chance < 1)) notes.push('ワンチャンス');
        if (declared !== null && sameSuitNear(t, declared)) {
            score *= NEAR_DECLARED;
            notes.push('宣言牌の近く');
        }
        if (early.some((e) => sameSuitNear(t, e))) {
            score *= NEAR_EARLY;
            notes.push('序盤に切った牌の近く');
        }
        for (const r of reads.filter((x) => x.focus(t))) {
            score *= READ_BOOST;
            notes.push(r.aim);
        }
        scored.push({ tile: t, score, forms: [...new Set(forms.map((f) => f.name))], notes: [...new Set(notes)] });
    }
    scored.sort((a, b) => b.score - a.score || a.tile - b.tile);
    const top = scored[0]?.score ?? 0;
    /* 件数で切ると、同じ点数の牌が牌の番号順で本命と要注意に分かれ、危険な牌まで「比較的安全」に回ってしまうため、最高点との比だけで分ける */
    const likely = top > 0 ? scored.filter((x) => x.score >= top * LIKELY_RATE) : [];
    const caution = top > 0 ? scored.filter((x) => x.score < top * LIKELY_RATE && x.score >= top * CAUTION_RATE) : [];
    return {
        declared,
        likely,
        caution,
        safer: scored.filter((x) => top === 0 || x.score < top * CAUTION_RATE).sort((a, b) => a.tile - b.tile),
        genbutsu: [...safe].sort((a, b) => a - b),
    };
}

export function gradePrediction(prediction, waits) {
    const hit = (group) => waits.some((w) => group.some((x) => x.tile === w));
    if (hit(prediction.likely)) return { tone: 'safe', text: '本命が的中' };
    if (hit(prediction.caution)) return { tone: 'warn', text: '要注意に入っていた' };
    return { tone: 'danger', text: '予想外の待ち' };
}

export function explainDiscard({ tile, analysis, inRiichi, declaring, threatNames }) {
    if (inRiichi) return 'リーチ中なので、引いた牌をそのまま切った（ツモ切り）。';
    const cand = analysis.cands.find((c) => c.tile === tile);
    const parts = [];
    if (declaring) parts.push('テンパイしたのでリーチ宣言！');
    if (analysis.fold && cand.danger) {
        parts.push(`${threatNames.join('と')}のリーチに対してオリ。${tileName(tile)} は「${cand.danger.reason}」で安全寄りの牌。`);
    } else if (cand.shanten === 0) {
        const left = cand.tiles.reduce((n, x) => n + x.left, 0);
        parts.push(`テンパイを取る切り方。待ちは ${cand.waits.map(tileName).join(' ')}（残り${left}枚）。`);
    } else {
        parts.push(`${cand.reason}。切った後は ${resultText(cand)}。`);
    }
    if (cand.shanten > analysis.bestShanten) {
        const best = analysis.cands.find((c) => c.shanten === analysis.bestShanten);
        parts.push(`※手が遅れる切り方（${tileName(best.tile)} なら ${best.shanten}シャンテン）。`);
    }
    return parts.join('');
}
