import { waitsOf } from './logic.js';
import { evaluateWin, payment } from './score.js';

const FU = [30, 40, 50, 60, 70];
const LIMIT_HAN = [5, 6, 8, 11, 13];

function cheapestFirst(dealer, gainOf) {
    const all = [];
    for (let han = 1; han <= 4; han++) for (const fu of FU) all.push({ han, fu });
    for (const han of LIMIT_HAN) all.push({ han, fu: 30 });
    const seen = new Set();
    return all
        .map(({ han, fu }) => {
            const pay = payment(han, fu, dealer);
            return { name: pay.label || `${han}翻${fu}符`, pay, gain: gainOf(pay) };
        })
        .sort((a, b) => a.gain - b.gain)
        .filter((h) => !seen.has(h.gain) && seen.add(h.gain));
}

const passes = (me, other, seat, q) => me > other || (me === other && seat < q);

export function ronNeeded({ diff, honba, sticks, seat, above }) {
    const bonus = honba * 300 + sticks * 1000;
    return seat < above ? diff - bonus : diff - bonus + 1;
}

export function rankConditions({ scores, seat, dealer, honba, sticks }) {
    const meDealer = seat === dealer;
    const bonus = honba * 300 + sticks * 1000;
    const ronHands = cheapestFirst(meDealer, (pay) => pay.ron);
    const tsumoHands = cheapestFirst(meDealer, (pay) => (meDealer ? pay.tsumoOther * 3 : pay.tsumoDealer + pay.tsumoOther * 2));
    const above = [0, 1, 2, 3].filter((q) => q !== seat && passes(scores[q], scores[seat], q, seat)).sort((a, b) => scores[a] - scores[b]);
    return above.map((q) => {
        const pick = (hands, after) => {
            const h = hands.find((x) => passes(...after(x), seat, q));
            return h ? { name: h.name, points: h.gain } : null;
        };
        const qPays = (pay) => (meDealer || q !== dealer ? pay.tsumoOther : pay.tsumoDealer) + honba * 100;
        return {
            seat: q,
            diff: scores[q] - scores[seat],
            direct: pick(ronHands, (h) => [scores[seat] + h.gain + bonus, scores[q] - h.gain - honba * 300]),
            ron: pick(ronHands, (h) => [scores[seat] + h.gain + bonus, scores[q]]),
            tsumo: pick(tsumoHands, (h) => [scores[seat] + h.gain + bonus, scores[q] - qPays(h.pay)]),
        };
    });
}

/* 裏ドラは開けるまでわからないので、リーチの点数は裏ドラなしで見積もる */
export function tenpaiValues(c13, ctxOf) {
    const waits = waitsOf(c13);
    if (!waits.length) return { dama: { min: 0, max: 0 }, riichi: 0 };
    const value = (w, riichi) => {
        c13[w]++;
        const r = evaluateWin(c13, { ...ctxOf(w), riichi, ippatsu: false, ...(riichi ? { ura: [] } : {}) });
        c13[w]--;
        return r?.total ?? 0;
    };
    const dama = waits.map((w) => value(w, false));
    return { dama: { min: Math.min(...dama), max: Math.max(...dama) }, riichi: Math.min(...waits.map((w) => value(w, true))) };
}

export function judgeInput({ values, standing, seat, honba, sticks }) {
    const need = standing.above === null ? null : ronNeeded({ diff: standing.toAbove, honba, sticks, seat, above: standing.above });
    return { ...values, standing, need };
}
