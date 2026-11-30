import { analyzeHand, dangerOf, reviewDiscard, shanten, situationTip, waitsOf } from './logic.js';
import { evaluateWin } from './score.js';
import { DRAGONS, EAST, createRng, createWall, doraOf, tileName, toCounts } from './tiles.js';
import { renderActions, renderHand, renderTable, renderTeacher, resultHtml, showOverlay } from './view.js';

const NAMES = ['あなた', 'ナナ', 'ゴウ', 'リン'];
const WIND_NAMES = ['東', '南', '西', '北'];
const START_SCORE = 25000;
const ROUNDS = 4;
const CPU_DELAY_MS = 450;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rng = createRng(Date.now());
const sortTiles = (a) => a.sort((x, y) => x - y);

const game = { scores: [], dealer: 0, round: 0, honba: 0, sticks: 0, stats: { moves: 0, best: 0 }, hint: true };
let K = null;
const ui = { resolve: null, analysis: null, selected: null, riichiMode: false, review: null, tip: '', ronChoice: null };

const seatWind = (p) => EAST + ((p - game.dealer + 4) % 4);
const handCounts = (p) => toCounts(K.drawn[p] === null ? K.hands[p] : [...K.hands[p], K.drawn[p]]);
const yakuhaiOf = (p) => new Set([...DRAGONS, seatWind(p), EAST]);

function visibleFor() {
    const v = new Array(34).fill(0);
    for (const river of K.rivers) for (const d of river) v[d.tile]++;
    for (const t of K.dora) v[t]++;
    return v;
}

function threatsFor(p) {
    return [0, 1, 2, 3].filter((q) => q !== p && K.riichi[q]).map((q) => new Set([...K.rivers[q].map((d) => d.tile), ...K.passed[q]]));
}

const ctxFor = (p) => ({ visible: visibleFor(), threats: threatsFor(p), yakuhai: yakuhaiOf(p) });

function winCtx(p, winTile, tsumo) {
    return {
        tsumo,
        winTile,
        riichi: K.riichi[p],
        ippatsu: K.ippatsu[p],
        last: K.wall.length === 0,
        dealer: p === game.dealer,
        seatWind: seatWind(p),
        roundWind: EAST,
        dora: K.dora,
        ura: K.ura,
    };
}

function ronCheck(p, tile) {
    const c = toCounts(K.hands[p]);
    const waits = waitsOf(c);
    if (!waits.includes(tile)) return null;
    if (K.riichiFuriten[p] || K.tempFuriten[p] || waits.some((w) => K.rivers[p].some((d) => d.tile === w))) return { furiten: true };
    c[tile]++;
    const result = evaluateWin(c, winCtx(p, tile, false));
    return result ? { result } : { noYaku: true };
}

function viewState() {
    return {
        ...game,
        wallCount: K.wall.length,
        dora: K.dora,
        rivers: K.rivers,
        riichi: K.riichi,
        turn: K.turn,
        lastDiscard: K.lastDiscard,
        names: NAMES,
        windName: (p) => WIND_NAMES[seatWind(p) - EAST],
    };
}

function render() {
    renderTable(viewState());
    renderTeacher({ review: ui.review, tip: ui.tip, analysis: ui.analysis, selected: ui.selected, hint: game.hint });
    const myTurn = ui.resolve !== null;
    renderHand({
        tiles: K.hands[0],
        drawn: K.drawn[0],
        analysis: myTurn ? ui.analysis : null,
        selected: ui.selected,
        hint: game.hint,
        doraSet: new Set(K.dora.map(doraOf)),
        enabled: (t, isDrawn) => {
            if (!myTurn) return false;
            if (K.riichi[0]) return isDrawn;
            if (ui.riichiMode) return ui.analysis.cands.find((c) => c.tile === t).shanten === 0;
            return true;
        },
        onTap,
    });
    renderActions(actionButtons());
}

function actionButtons() {
    if (ui.ronChoice) {
        return [
            { label: 'ロン', onClick: () => ui.ronChoice(true) },
            { label: '見逃す', cls: 'alt', onClick: () => ui.ronChoice(false) },
        ];
    }
    if (!ui.resolve) return [];
    const buttons = [];
    if (ui.analysis.agari) buttons.push({ label: 'ツモ', onClick: () => finishTurn({ type: 'tsumo' }) });
    if (canRiichi()) {
        buttons.push({
            label: ui.riichiMode ? 'リーチ取消' : 'リーチ',
            cls: ui.riichiMode ? 'on' : '',
            onClick: () => {
                ui.riichiMode = !ui.riichiMode;
                ui.selected = null;
                ui.tip = ui.riichiMode ? 'リーチ！ テンパイを保てる牌だけ切れます。切った牌が横向きになります。' : ui.baseTip;
                render();
            },
        });
    }
    return buttons;
}

const canRiichi = () => !K.riichi[0] && game.scores[0] >= 1000 && K.wall.length >= 4 && ui.analysis.cands.some((c) => c.shanten === 0);

function onTap(t, isDrawn) {
    if (!ui.resolve) return;
    if (ui.selected === t || (K.riichi[0] && isDrawn)) {
        discardByPlayer(t);
        return;
    }
    ui.selected = t;
    render();
}

function discardByPlayer(t) {
    const review = reviewDiscard(ui.analysis, t);
    if (!K.riichi[0]) {
        game.stats.moves++;
        if (review.grade === 'best') game.stats.best++;
        ui.review = review;
    }
    ui.lastDanger = ui.analysis.cands.find((c) => c.tile === t).danger;
    if (K.riichi[0] && ui.analysis.agari) K.riichiFuriten[0] = true;
    finishTurn({ type: 'discard', tile: t, riichi: ui.riichiMode });
}

function finishTurn(action) {
    const resolve = ui.resolve;
    ui.resolve = null;
    ui.selected = null;
    ui.riichiMode = false;
    resolve(action);
}

function hasYakuDama(c14, analysis) {
    if (analysis.bestShanten !== 0) return false;
    const c = c14.slice();
    c[analysis.cands.find((x) => x.shanten === 0).tile]--;
    return waitsOf(c).some((w) => {
        c[w]++;
        const r = evaluateWin(c, { ...winCtx(0, w, false), riichi: false, ippatsu: false });
        c[w]--;
        return r !== null;
    });
}

function playerTurn() {
    return new Promise((resolve) => {
        ui.resolve = resolve;
        const c = handCounts(0);
        ui.analysis = analyzeHand(c, ctxFor(0));
        const threatNames = [1, 2, 3].filter((q) => K.riichi[q]).map((q) => NAMES[q]);
        ui.baseTip = situationTip({ analysis: ui.analysis, turn: K.rivers[0].length, threatNames, hasYakuDama: hasYakuDama(c, ui.analysis) });
        ui.tip = K.riichi[0] && !ui.analysis.agari ? 'リーチ中は引いた牌をそのまま切ります（ツモ切り）。' : ui.baseTip;
        render();
        if (K.riichi[0] && !ui.analysis.agari) setTimeout(() => ui.resolve === resolve && discardByPlayer(K.drawn[0]), 700);
    });
}

async function cpuTurn(p) {
    await sleep(CPU_DELAY_MS);
    const c = handCounts(p);
    if (shanten(c) === -1) return { type: 'tsumo' };
    if (K.riichi[p]) return { type: 'discard', tile: K.drawn[p] };
    const a = analyzeHand(c, ctxFor(p));
    const riichi = a.best.shanten === 0 && !a.fold && game.scores[p] >= 1000 && K.wall.length >= 4;
    return { type: 'discard', tile: a.best.tile, riichi };
}

function discard(p, tile, riichi) {
    const all = handCounts(p);
    all[tile]--;
    K.hands[p] = sortTiles(all.flatMap((n, t) => Array(n).fill(t)));
    K.drawn[p] = null;
    if (K.riichi[p]) K.ippatsu[p] = false;
    K.tempFuriten[p] = false;
    K.rivers[p].push({ tile, riichi });
    K.lastDiscard = { p, i: K.rivers[p].length - 1 };
    for (let q = 0; q < 4; q++) if (q !== p && K.riichi[q]) K.passed[q].add(tile);
}

async function askPlayerRon(tile, from) {
    ui.tip = `${NAMES[from]}の ${tileName(tile)} でロンできます！`;
    return new Promise((resolve) => {
        ui.ronChoice = (yes) => {
            ui.ronChoice = null;
            resolve(yes);
        };
        render();
    });
}

async function findRon(from, tile) {
    for (let i = 1; i < 4; i++) {
        const q = (from + i) % 4;
        const res = ronCheck(q, tile);
        if (!res) continue;
        if (q !== 0) {
            if (res.result) return { p: q, result: res.result };
            continue;
        }
        if (res.furiten) ui.review = { grade: 'miss', text: `${tileName(tile)} は待ち牌ですが、フリテン（自分で待ち牌を切っている）なのでロンできません。` };
        else if (res.noYaku) ui.review = { grade: 'miss', text: `${tileName(tile)} は待ち牌ですが、役がないのでロンできません。リーチすれば役になります。` };
        else if (await askPlayerRon(tile, from)) return { p: 0, result: res.result };
        else {
            K.tempFuriten[0] = true;
            if (K.riichi[0]) K.riichiFuriten[0] = true;
        }
    }
    return null;
}

function setupKyoku() {
    const wall = createWall(rng);
    const dead = wall.splice(0, 14);
    K = {
        wall,
        dora: [dead[4]],
        ura: [dead[5]],
        hands: [0, 1, 2, 3].map(() => sortTiles(wall.splice(0, 13))),
        drawn: [null, null, null, null],
        rivers: [[], [], [], []],
        riichi: [false, false, false, false],
        ippatsu: [false, false, false, false],
        riichiFuriten: [false, false, false, false],
        tempFuriten: [false, false, false, false],
        passed: [0, 1, 2, 3].map(() => new Set()),
        turn: game.dealer,
        lastDiscard: null,
    };
    ui.review = null;
    ui.analysis = null;
    ui.lastDanger = null;
    ui.tip = `東${game.round + 1}局。あなたは${WIND_NAMES[seatWind(0) - EAST]}家${seatWind(0) === EAST ? '（親）。アガると点数1.5倍！' : 'です。'}`;
}

async function playKyoku() {
    setupKyoku();
    render();
    let p = game.dealer;
    for (;;) {
        if (K.wall.length === 0) return { draw: true, renchan: await exhaustiveDraw() };
        K.turn = p;
        K.drawn[p] = K.wall.pop();
        if (p !== 0) render();
        const action = p === 0 ? await playerTurn() : await cpuTurn(p);
        if (action.type === 'tsumo') return { draw: false, renchan: await settleWin(p, null, K.drawn[p]) };
        discard(p, action.tile, action.riichi);
        if (p !== 0 && action.riichi) ui.review = { grade: 'miss', text: `⚠ ${NAMES[p]}がリーチ！ ここからは危険度（牌の上の線）に注目。` };
        render();
        const ron = await findRon(p, action.tile);
        if (ron) {
            K.rivers[p].at(-1).called = true;
            return { draw: false, renchan: await settleWin(ron.p, p, action.tile, ron.result) };
        }
        if (action.riichi) {
            game.scores[p] -= 1000;
            game.sticks++;
            K.riichi[p] = true;
            K.ippatsu[p] = true;
        }
        p = (p + 1) % 4;
    }
}

function winLesson(winner, from, result) {
    const names = result.yaku.map(([n]) => n).join('・');
    if (winner === 0) {
        const tips = [];
        if (result.yaku.some(([n]) => n === 'リーチ')) tips.push('リーチは門前なら誰でも付けられる一番かんたんな役。');
        if (result.yaku.some(([n]) => n === '平和')) tips.push('平和は「全部順子・両面待ち」。形がきれいなほど受け入れも広い。');
        if (result.yaku.some(([n]) => n === '断幺九')) tips.push('断幺九は2〜8だけで作る役。真ん中の牌を残す打ち方と相性が良い。');
        return `おめでとう！ ${names} でアガリ。${tips.join('')}`;
    }
    if (from === 0) {
        const d = ui.lastDanger;
        const why = d ? `その牌は「${d.reason}」でした。` : 'リーチしていない相手でも、テンパイしていることがあります。';
        return `${NAMES[winner]}に放銃（振り込み）しました。${why}リーチ者がいる時は、手が遠ければ現物（その人が切った牌）を切ってオリるのが基本です。`;
    }
    return `${NAMES[winner]}のアガリ（${names}）。リーチ者の河（捨て牌）をよく見て、安全な牌を覚えていこう。`;
}

async function settleWin(winner, from, winTile, ronResult) {
    const tsumo = from === null;
    const c = handCounts(winner);
    if (!tsumo) c[winTile]++;
    const result = ronResult ?? evaluateWin(c, winCtx(winner, winTile, true));
    const dealer = game.dealer;
    if (tsumo) {
        for (let q = 0; q < 4; q++) {
            if (q === winner) continue;
            const pay = (q === dealer ? result.pay.tsumoDealer : result.pay.tsumoOther) + 100 * game.honba;
            game.scores[q] -= pay;
            game.scores[winner] += pay;
        }
    } else {
        const pay = result.pay.ron + 300 * game.honba;
        game.scores[from] -= pay;
        game.scores[winner] += pay;
    }
    const bonus = game.honba * 300 + game.sticks * 1000;
    game.scores[winner] += game.sticks * 1000;
    game.sticks = 0;
    const handTiles = K.hands[winner];
    const lines = [tsumo ? `${NAMES[winner]}のツモ！` : `${NAMES[winner]}のロン！（${NAMES[from]}から）`];
    if (bonus) lines.push(`本場・供託リーチ棒で +${bonus.toLocaleString()}点`);
    render();
    await showOverlay(
        tsumo ? 'ツモ' : 'ロン',
        resultHtml({ tiles: handTiles, winTile, result, lines, lesson: winLesson(winner, from, result) }),
        '次の局へ',
    );
    return winner === dealer;
}

async function exhaustiveDraw() {
    const tenpai = [0, 1, 2, 3].filter((q) => shanten(toCounts(K.hands[q])) === 0);
    if (tenpai.length > 0 && tenpai.length < 4) {
        const gain = 3000 / tenpai.length;
        const loss = 3000 / (4 - tenpai.length);
        for (let q = 0; q < 4; q++) game.scores[q] += tenpai.includes(q) ? gain : -loss;
    }
    const me = tenpai.includes(0);
    const lesson = me
        ? 'テンパイで流局すると、ノーテンの人から点数（ノーテン罰符）がもらえます。'
        : '流局時にノーテンだと罰符を払います。終盤は形式テンパイ（役がなくてもテンパイ）を目指すのも手。';
    render();
    await showOverlay(
        '流局',
        resultHtml({ lines: [`テンパイ: ${tenpai.map((q) => NAMES[q]).join('・') || 'なし'}`], lesson }),
        '次の局へ',
    );
    return tenpai.includes(game.dealer);
}

async function playGame() {
    Object.assign(game, { scores: [START_SCORE, START_SCORE, START_SCORE, START_SCORE], dealer: 0, round: 0, honba: 0, sticks: 0, stats: { moves: 0, best: 0 } });
    while (game.round < ROUNDS && game.scores.every((s) => s >= 0)) {
        const { draw, renchan } = await playKyoku();
        game.honba = renchan || draw ? game.honba + 1 : 0;
        if (!renchan) {
            game.dealer = (game.dealer + 1) % 4;
            game.round++;
        }
    }
    const order = [0, 1, 2, 3].sort((a, b) => game.scores[b] - game.scores[a]);
    game.scores[order[0]] += game.sticks * 1000;
    game.sticks = 0;
    const rank = order.indexOf(0) + 1;
    const rate = game.stats.moves ? Math.round((game.stats.best / game.stats.moves) * 100) : 0;
    await showOverlay(
        `${rank}位`,
        resultHtml({
            lines: [order.map((q, i) => `${i + 1}位 ${NAMES[q]} ${game.scores[q].toLocaleString()}点`).join('<br>'), `先生との一致率: <b>${rate}%</b>（${game.stats.best}/${game.stats.moves}）`],
            lesson: rate >= 80 ? '牌効率はかなり身についています！ 次は押し引き（リーチへの対応）を意識しよう。' : '★の牌を選ぶ練習を続けると、自然と速いアガリが増えます。迷ったら先生の理由を読んでみよう。',
        }),
        'もう一度',
    );
}

document.getElementById('hint').addEventListener('click', (e) => {
    game.hint = !game.hint;
    e.currentTarget.setAttribute('aria-pressed', String(game.hint));
    e.currentTarget.textContent = game.hint ? 'ヒント ON' : 'ヒント OFF';
    if (K) render();
});

document.getElementById('start').onclick = async () => {
    document.getElementById('overlay').hidden = true;
    for (;;) await playGame();
};
