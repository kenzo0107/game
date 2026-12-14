import { evaluateWin, payment } from './score.js';
import { EAST, KINDS } from './tiles.js';

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const SEQ_RATE = 0.65;
const HONOR_TRIPLET_RATE = 0.35;
const OPEN_RATE = 0.3;
const DEALER_RATE = 0.25;
const TSUMO_RATE = 0.4;
const RIICHI_RATE = 0.6;
/* 跳満以上ばかりだと符の練習にならないので、高い手はほとんど出し直す */
const HIGH_HAN = 6;
const HIGH_KEEP_RATE = 0.15;
const CHOICES = 4;

function randomBlocks(rng) {
    const counts = new Array(KINDS).fill(0);
    const take = (tiles) => {
        if (tiles.some((t) => counts[t] + tiles.filter((x) => x === t).length > 4)) return false;
        for (const t of tiles) counts[t]++;
        return true;
    };
    const head = Math.floor(rng() * KINDS);
    take([head, head]);
    const blocks = [];
    while (blocks.length < 4) {
        if (rng() < SEQ_RATE) {
            const t = Math.floor(rng() * 3) * 9 + Math.floor(rng() * 7);
            if (take([t, t + 1, t + 2])) blocks.push({ type: 'seq', tiles: [t, t + 1, t + 2] });
        } else {
            const t = rng() < HONOR_TRIPLET_RATE ? 27 + Math.floor(rng() * 7) : Math.floor(rng() * 27);
            if (take([t, t, t])) blocks.push({ type: 'tri', tiles: [t, t, t] });
        }
    }
    return { head, blocks, counts };
}

function openMelds(rng, blocks) {
    const n = rng() < OPEN_RATE ? 1 + Math.floor(rng() * 2) : 0;
    return blocks.slice(0, n).map((b) => {
        const from = b.type === 'seq' ? 3 : 1 + Math.floor(rng() * 3);
        return { kind: b.type === 'seq' ? 'chi' : 'pon', tiles: b.tiles, from, called: pick(rng, b.tiles) };
    });
}

function randomContext(rng, menzen, counts) {
    const dealer = rng() < DEALER_RATE;
    const roundWind = EAST + (rng() < 0.7 ? 0 : 1);
    const seatWind = dealer ? EAST : EAST + 1 + Math.floor(rng() * 3);
    let indicator;
    do indicator = Math.floor(rng() * KINDS);
    while (counts[indicator] >= 4);
    return { tsumo: rng() < TSUMO_RATE, riichi: menzen && rng() < RIICHI_RATE, ippatsu: false, last: false, dealer, seatWind, roundWind, dora: [indicator], ura: [] };
}

export function answerLabel(pay, { tsumo, dealer }) {
    if (!tsumo) return `${pay.ron.toLocaleString()}点`;
    return dealer ? `${pay.tsumoOther.toLocaleString()}点オール` : `${pay.tsumoOther.toLocaleString()}・${pay.tsumoDealer.toLocaleString()}点`;
}

const FU_STEPS = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110];

export function makeChoices(rng, result, ctx) {
    const answer = answerLabel(result.pay, ctx);
    const near = [];
    const fuIndex = Math.max(FU_STEPS.indexOf(result.fu), 0);
    for (const dh of [-1, 1, 0, -2, 2, -3, 3, -4, 4, 5, -5, -6]) {
        for (const df of [0, -1, 1, 2, -2]) {
            const han = result.han + dh;
            const fu = FU_STEPS[fuIndex + df];
            if (han < 1 || han > 13 || fu === undefined) continue;
            near.push(answerLabel(payment(han, fu, ctx.dealer), ctx));
        }
    }
    const wrong = [...new Set(near)].filter((l) => l !== answer);
    const chosen = [];
    while (chosen.length < CHOICES - 1 && wrong.length) chosen.push(wrong.splice(Math.floor(rng() * Math.min(wrong.length, 4)), 1)[0]);
    const all = [answer, ...chosen];
    for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [all[i], all[j]] = [all[j], all[i]];
    }
    return { answer, choices: all };
}

export function createQuestion(rng) {
    for (;;) {
        const { head, blocks, counts } = randomBlocks(rng);
        const melds = openMelds(rng, blocks);
        const closedBlocks = blocks.slice(melds.length);
        const closedTiles = [head, head, ...closedBlocks.flatMap((b) => b.tiles)];
        const winTile = pick(rng, closedTiles);
        const ctx = { ...randomContext(rng, melds.length === 0, counts), winTile, melds };
        const closedCounts = new Array(KINDS).fill(0);
        for (const t of closedTiles) closedCounts[t]++;
        const result = evaluateWin(closedCounts, ctx);
        if (!result || result.han >= 13) continue;
        if (result.han >= HIGH_HAN && rng() > HIGH_KEEP_RATE) continue;
        const hand = closedTiles.slice();
        hand.splice(hand.indexOf(winTile), 1);
        hand.sort((a, b) => a - b);
        return { hand, winTile, melds, ctx, result, ...makeChoices(rng, result, ctx) };
    }
}

const yen = (n) => `${n.toLocaleString()}点`;
const roundNote = (n, rounded) => (n === rounded ? yen(rounded) : `${n.toLocaleString()} → 100点単位に切り上げて ${yen(rounded)}`);

export function paymentSteps({ han, fu, pay }, { tsumo, dealer }) {
    const who = dealer ? '親' : '子';
    const raw = fu * 2 ** (han + 2);
    const base = pay.label ? pay.ron / (dealer ? 6 : 4) : raw;
    const steps = [];
    if (pay.label && han >= 5) steps.push(`${han}翻なので符に関係なく${pay.label}。基本点は ${base.toLocaleString()}`);
    else if (pay.label) steps.push(`${fu}符 × 2<sup>${han}+2</sup> = ${raw.toLocaleString()} が2,000を超えるので満貫。基本点は 2,000`);
    else steps.push(`基本点 = ${fu}符 × 2<sup>${han}+2</sup> = ${base.toLocaleString()}`);
    if (!tsumo) steps.push(`${who}のロンは基本点 × ${dealer ? 6 : 4} = ${roundNote(base * (dealer ? 6 : 4), pay.ron)}`);
    else if (dealer) steps.push(`親のツモは子3人がそれぞれ基本点 × 2 = ${roundNote(base * 2, pay.tsumoOther)}（オール）`);
    else steps.push(`子のツモは子2人が基本点 × 1 = ${roundNote(base, pay.tsumoOther)}、親が基本点 × 2 = ${roundNote(base * 2, pay.tsumoDealer)}`);
    return steps;
}
