import { shanten, waitsOf } from '../logic.js';
import { analyzeWith, ownTiles, standingOf } from '../policy.js';
import { judgeInput, tenpaiValues } from '../standing.js';
import { evaluateWin } from '../score.js';
import { DRAGONS, EAST, KINDS, createRng, createWall, doraOf, isAka, kindOf, suitOf } from '../tiles.js';

const START_SCORE = 25000;
const ROUNDS = 4;

const newStats = () => ({ kyoku: 0, wins: 0, tsumo: 0, winPoints: 0, dealIns: 0, dealInPoints: 0, dealInFolding: 0, dealInToRiichi: 0, dealInToOpen: 0, dealInToDama: 0, dealInSilentTenpai: 0, dealInSilentLate: 0, riichi: 0, riichiWins: 0, called: 0, calledWins: 0, drawTenpai: 0 });

function setupKyoku(rng, dealer) {
    const wall = createWall(rng);
    const dead = wall.splice(0, 14);
    const hands = [];
    const reds = [];
    for (let p = 0; p < 4; p++) {
        const raw = wall.splice(0, 13);
        const c = new Array(KINDS).fill(0);
        for (const t of raw) c[kindOf(t)]++;
        hands.push(c);
        reds.push(new Set(raw.filter(isAka).map(kindOf)));
    }
    return {
        wall,
        dora: [kindOf(dead[4])],
        ura: [kindOf(dead[5])],
        dealer,
        hands,
        reds,
        meldAka: [0, 0, 0, 0],
        drawn: [null, null, null, null],
        drawnRed: [false, false, false, false],
        melds: [[], [], [], []],
        rivers: [[], [], [], []],
        passed: [0, 1, 2, 3].map(() => new Set()),
        riichi: [false, false, false, false],
        ippatsu: [false, false, false, false],
        riichiFuriten: [false, false, false, false],
        tempFuriten: [false, false, false, false],
        forbidden: [null, null, null, null],
        folding: [false, false, false, false],
    };
}

const seatWind = (K, p) => EAST + ((p - K.dealer + 4) % 4);
const yakuhaiOf = (K, p) => new Set([...DRAGONS, seatWind(K, p), EAST]);
const isMenzen = (K, p) => K.melds[p].length === 0;
const meldTiles = (K, p) => K.melds[p].flatMap((m) => m.tiles);
const threatSeatsFor = (K, p, policy) => [0, 1, 2, 3].filter((q) => q !== p && policy.isThreat({ riichi: K.riichi[q], melds: K.melds[q].length }));
const threatsFor = (K, p, policy) => threatSeatsFor(K, p, policy).map((q) => new Set([...K.rivers[q].map((d) => d.tile), ...K.passed[q]]));

function visibleFor(K) {
    const v = new Array(KINDS).fill(0);
    for (let p = 0; p < 4; p++) {
        for (const d of K.rivers[p]) if (!d.taken) v[d.tile]++;
        for (const t of meldTiles(K, p)) v[t]++;
    }
    for (const t of K.dora) v[t]++;
    return v;
}

function winCtx(K, p, winTile, tsumo, winRed = false) {
    return {
        aka: K.reds[p].size + K.meldAka[p] + (winRed ? 1 : 0),
        tsumo,
        winTile,
        riichi: K.riichi[p],
        ippatsu: K.ippatsu[p],
        last: K.wall.length === 0,
        melds: K.melds[p],
        dealer: p === K.dealer,
        seatWind: seatWind(K, p),
        roundWind: EAST,
        dora: K.dora,
        ura: K.ura,
    };
}

function tsumoResult(K, p) {
    if (K.drawn[p] === null || shanten(K.hands[p]) !== -1) return null;
    return evaluateWin(K.hands[p], winCtx(K, p, K.drawn[p], true));
}

function ronCheck(K, q, tile, red) {
    const c = K.hands[q];
    const waits = waitsOf(c);
    if (!waits.includes(tile)) return null;
    if (K.riichiFuriten[q] || K.tempFuriten[q] || waits.some((w) => K.rivers[q].some((d) => d.tile === w))) return { furiten: true };
    const after = c.slice();
    after[tile]++;
    const result = evaluateWin(after, winCtx(K, q, tile, false, red));
    return result ? { result } : { noYaku: true };
}

function discard(K, p, tile, tsumogiri) {
    const c = K.hands[p];
    const red = tsumogiri ? K.drawnRed[p] : K.reds[p].has(tile) && c[tile] === 1;
    if (red) K.reds[p].delete(tile);
    c[tile]--;
    K.drawn[p] = null;
    if (K.riichi[p]) K.ippatsu[p] = false;
    K.tempFuriten[p] = false;
    K.forbidden[p] = null;
    K.rivers[p].push({ tile, red, taken: false });
    for (let q = 0; q < 4; q++) if (q !== p && K.riichi[q]) K.passed[q].add(tile);
    return red;
}

function kuikaeOf(meld, called) {
    const out = new Set([called]);
    if (meld.kind === 'chi') {
        const [a, , b] = meld.tiles;
        if (called === a && b % 9 < 8) out.add(b + 1);
        if (called === b && a % 9 > 0) out.add(a - 1);
    }
    return out;
}

function callOptions(K, q, from, t) {
    if (q === from || K.riichi[q] || K.wall.length === 0) return [];
    const c = K.hands[q];
    const out = [];
    if (c[t] >= 2) out.push({ kind: 'pon', tiles: [t, t, t] });
    if (q === (from + 1) % 4 && t < 27) {
        for (const a of [t - 2, t - 1, t]) {
            if (a < 0 || suitOf(a) !== suitOf(t) || a % 9 > 6) continue;
            const tiles = [a, a + 1, a + 2];
            if (tiles.every((u) => u === t || c[u] > 0)) out.push({ kind: 'chi', tiles });
        }
    }
    return out.filter((o) => {
        const after = c.slice();
        for (const u of ownTiles(o, t)) after[u]--;
        const forbidden = kuikaeOf(o, t);
        return after.some((n, u) => n > 0 && !forbidden.has(u));
    });
}

function adviseCall(K, policies, table, q, options, tile) {
    const yakuhai = yakuhaiOf(K, q);
    const hasYakuhaiMeld = K.melds[q].some((m) => m.kind !== 'chi' && yakuhai.has(m.tiles[0]));
    return policies[q].call({ c: K.hands[q], options, tile, yakuhai, meldTiles: meldTiles(K, q), hasYakuhaiMeld, threatened: threatsFor(K, q, policies[q]).length > 0, standing: standingOf({ scores: table.scores, seat: q, round: table.round, rounds: ROUNDS }), dealer: q === K.dealer, late: table.round >= ROUNDS / 2, wallCount: K.wall.length });
}

function findCall(K, policies, table, from, tile) {
    const options = [0, 1, 2, 3].map((q) => callOptions(K, q, from, tile));
    for (let i = 1; i < 4; i++) {
        const q = (from + i) % 4;
        const pons = options[q].filter((o) => o.kind === 'pon');
        const meld = pons.length ? adviseCall(K, policies, table, q, pons, tile) : null;
        if (meld) return { q, meld };
    }
    const next = (from + 1) % 4;
    const chis = options[next].filter((o) => o.kind === 'chi');
    const meld = chis.length ? adviseCall(K, policies, table, next, chis, tile) : null;
    return meld ? { q: next, meld } : null;
}

function applyCall(K, q, from, meld, tile) {
    const own = ownTiles(meld, tile);
    for (const t of own) {
        K.hands[q][t]--;
        if (K.reds[q].has(t) && K.hands[q][t] === 0) {
            K.reds[q].delete(t);
            K.meldAka[q]++;
        }
    }
    const taken = K.rivers[from].at(-1);
    if (taken.red) K.meldAka[q]++;
    taken.taken = true;
    K.melds[q].push({ ...meld, called: tile, from });
    K.ippatsu.fill(false);
    K.forbidden[q] = kuikaeOf(meld, tile);
}

function damaRonValue(K, p, discardTile) {
    const c = K.hands[p].slice();
    c[discardTile]--;
    let best = 0;
    for (const w of waitsOf(c)) {
        c[w]++;
        const result = evaluateWin(c, winCtx(K, p, w, false));
        c[w]--;
        if (result) best = Math.max(best, result.total);
    }
    return best;
}

function decide(K, policies, table, p) {
    const { scores } = table;
    if (K.riichi[p]) return { tile: K.drawn[p], riichi: false, fold: false, tsumogiri: true };
    const ctx = { visible: visibleFor(K), threats: threatsFor(K, p, policies[p]), yakuhai: yakuhaiOf(K, p), forbidden: K.forbidden[p], doraSet: new Set(K.dora.map(doraOf)), akaKinds: K.reds[p], discarded: new Set(K.rivers[p].map((d) => d.tile)), opponents: [1, 2, 3].map((i) => (p + i) % 4).map((q) => ({ riichi: K.riichi[q], melds: K.melds[q].length, meldTiles: K.melds[q].filter((m) => m.kind !== 'ankan').flatMap((m) => m.tiles), river: K.rivers[q].length, safe: new Set([...K.rivers[q].map((d) => d.tile), ...K.passed[q]]) })), threatReads: threatSeatsFor(K, p, policies[p]).map((q) => ({ river: K.rivers[q], passed: K.passed[q] })), standing: standingOf({ scores, seat: p, round: table.round, rounds: ROUNDS }), dealer: p === K.dealer, late: table.round >= ROUNDS / 2, wallCount: K.wall.length };
    const analysis = analyzeWith(policies[p], K.hands[p], ctx);
    const menzen = isMenzen(K, p);
    const damaValue = () => damaRonValue(K, p, analysis.best.tile);
    const judge = () => {
        const c = K.hands[p].slice();
        c[analysis.best.tile]--;
        return judgeInput({ values: tenpaiValues(c, (w) => winCtx(K, p, w, false)), standing: ctx.standing, seat: p, honba: table.honba, sticks: table.sticks });
    };
    const riichi = policies[p].riichi({ analysis, menzen, score: scores[p], wallCount: K.wall.length, damaValue, judge });
    return { tile: analysis.best.tile, riichi, fold: analysis.fold, tsumogiri: false };
}

/* 1局を最後まで打ち、点数の移動と各席の出来事を返す。カンは打たない（局の結果への影響が小さく、ルールの再現が重くなるため） */
function playKyoku(rng, policies, table) {
    const K = setupKyoku(rng, table.dealer);
    const events = [0, 1, 2, 3].map(() => ({}));
    let p = K.dealer;
    let draw = true;
    for (;;) {
        if (draw) {
            if (K.wall.length === 0) return { K, events, ...exhaustiveDraw(K) };
            const raw = K.wall.pop();
            const t = kindOf(raw);
            K.hands[p][t]++;
            if (isAka(raw)) K.reds[p].add(t);
            K.drawn[p] = t;
            K.drawnRed[p] = isAka(raw);
            const win = tsumoResult(K, p);
            if (win) return { K, events, winner: p, from: null, result: win };
        }
        const { tile, riichi, fold, tsumogiri } = decide(K, policies, table, p);
        K.folding[p] = fold;
        const red = discard(K, p, tile, tsumogiri);
        for (let i = 1; i < 4; i++) {
            const q = (p + i) % 4;
            const res = ronCheck(K, q, tile, red);
            if (!res) continue;
            if (res.result) {
                events[p].dealIn = { folding: K.folding[p], toRiichi: K.riichi[q], toOpen: K.melds[q].some((m) => m.kind !== 'ankan'), tenpai: shanten(K.hands[p]) === 0, wall: K.wall.length };
                return { K, events, winner: q, from: p, result: res.result };
            }
            if (res.furiten) continue;
            K.tempFuriten[q] = true;
            if (K.riichi[q]) K.riichiFuriten[q] = true;
        }
        if (riichi) {
            K.rivers[p].at(-1).riichi = true;
            table.scores[p] -= 1000;
            table.sticks++;
            K.riichi[p] = true;
            K.ippatsu[p] = true;
        }
        const call = findCall(K, policies, table, p, tile);
        if (call) {
            applyCall(K, call.q, p, call.meld, tile);
            p = call.q;
            draw = false;
            continue;
        }
        p = (p + 1) % 4;
        draw = true;
    }
}

function exhaustiveDraw(K) {
    const tenpai = [0, 1, 2, 3].filter((q) => shanten(K.hands[q]) === 0);
    return { draw: true, tenpai };
}

function settle(table, out) {
    const { K } = out;
    if (out.draw) {
        const n = out.tenpai.length;
        if (n > 0 && n < 4) for (let q = 0; q < 4; q++) table.scores[q] += out.tenpai.includes(q) ? 3000 / n : -3000 / (4 - n);
        return out.tenpai.includes(K.dealer);
    }
    const { winner, from, result } = out;
    if (from === null) {
        for (let q = 0; q < 4; q++) {
            if (q === winner) continue;
            const pay = (q === K.dealer ? result.pay.tsumoDealer : result.pay.tsumoOther) + 100 * table.honba;
            table.scores[q] -= pay;
            table.scores[winner] += pay;
        }
    } else {
        const pay = result.pay.ron + 300 * table.honba;
        table.scores[from] -= pay;
        table.scores[winner] += pay;
    }
    table.scores[winner] += table.sticks * 1000;
    table.sticks = 0;
    return winner === K.dealer;
}

function record(stats, out) {
    const { K } = out;
    for (let q = 0; q < 4; q++) {
        const s = stats[q];
        s.kyoku++;
        if (K.riichi[q]) s.riichi++;
        if (K.melds[q].length) s.called++;
        if (out.draw && out.tenpai.includes(q)) s.drawTenpai++;
    }
    if (out.draw) return;
    const w = stats[out.winner];
    w.wins++;
    w.winPoints += out.result.total;
    if (out.from === null) w.tsumo++;
    if (K.riichi[out.winner]) w.riichiWins++;
    if (K.melds[out.winner].length) w.calledWins++;
    if (out.from !== null) {
        const d = stats[out.from];
        const e = out.events[out.from].dealIn;
        d.dealIns++;
        d.dealInPoints += out.result.total;
        if (e.folding) d.dealInFolding++;
        if (e.toRiichi) d.dealInToRiichi++;
        if (!e.toRiichi && e.toOpen) d.dealInToOpen++;
        if (!e.toRiichi && !e.toOpen) d.dealInToDama++;
        if (!e.toRiichi && e.tenpai) d.dealInSilentTenpai++;
        if (!e.toRiichi && e.wall <= 24) d.dealInSilentLate++;
    }
}

export function playHanchan(policies, seed) {
    const rng = createRng(seed);
    const table = { scores: [START_SCORE, START_SCORE, START_SCORE, START_SCORE], dealer: 0, round: 0, honba: 0, sticks: 0 };
    const stats = [0, 1, 2, 3].map(newStats);
    while (table.round < ROUNDS && table.scores.every((s) => s >= 0)) {
        const out = playKyoku(rng, policies, table);
        record(stats, out);
        const renchan = settle(table, out);
        table.honba = renchan || out.draw ? table.honba + 1 : 0;
        if (!renchan) {
            table.dealer = (table.dealer + 1) % 4;
            table.round++;
        }
    }
    const order = [0, 1, 2, 3].sort((a, b) => table.scores[b] - table.scores[a]);
    table.scores[order[0]] += table.sticks * 1000;
    const ranks = [0, 1, 2, 3].map((q) => order.indexOf(q) + 1);
    return { scores: table.scores, ranks, stats };
}
