import { dangerOf, shanten, shouldFold, ukeire, waitsOf } from '../logic.js';
import { cpuBasic, keepValueCost, teacher } from '../policy.js';
import { isYaochu } from '../tiles.js';

const doraCost = (w) => (t, { doraSet }) => (doraSet.has(t) ? w : 0);
const yaochuIn = (c) => c.reduce((n, k, t) => n + (isYaochu(t) ? k : 0), 0);
const waitsAfter = (c14, t) => {
    c14[t]--;
    const w = waitsOf(c14);
    c14[t]++;
    return w;
};
const furitenCost = (t, { c14, discarded }) => (waitsAfter(c14, t).some((w) => discarded.has(w) || w === t) ? 20 : 0);
const dangerCost = (w) => (t, { c14, visible, threats }) => (threats.length ? w * dangerOf(t, threats, c14.map((n, u) => n + visible[u])).level : 0);
/* 受け入れ枚数だけだと、テンパイしたときの待ちの広さを見ない。引いた後に最善に切ったときの受け入れで重み付けする */
const lookaheadCost = (k) => (t, { c14, visible }) => {
    c14[t]--;
    const u = ukeire(c14, visible);
    let next = 0;
    if (u.shanten >= 1 && u.shanten <= 2) {
        for (const { tile: x, left } of u.tiles) {
            if (!left) continue;
            c14[x]++;
            let best = 0;
            for (let d = 0; d < c14.length; d++) {
                if (!c14[d]) continue;
                c14[d]--;
                if (shanten(c14) < u.shanten) best = Math.max(best, ukeire(c14, visible).total);
                c14[d]++;
            }
            c14[x]--;
            next += left * best;
        }
    }
    c14[t]++;
    return next ? u.total - next / k : 0;
};
const plus = (...fs) => (t, ctx) => fs.reduce((s, f) => s + f(t, ctx), 0);

export const POLICIES = {
    cpuBasic,
    teacher,
    'push-1shanten': { ...teacher, shouldFold: (bestShanten) => bestShanten >= 2 },
    'fold-1shanten': { ...teacher, shouldFold: (bestShanten) => bestShanten >= 1 },
    'no-call': { ...teacher, call: () => null },
    'fear-2melds': { ...teacher, isThreat: ({ riichi, melds }) => riichi || melds >= 2 },
    'fear-3melds': { ...teacher, isThreat: ({ riichi, melds }) => riichi || melds >= 3 },
    'dama-if-yaku': { ...teacher, riichi: (s) => teacher.riichi(s) && s.damaValue() === 0 },
    'keep-dora-2': { ...teacher, discardCost: doraCost(2) },
    'keep-dora-4': { ...teacher, discardCost: doraCost(4) },
    'keep-dora-aka-4': { ...cpuBasic, discardCost: keepValueCost },
    'tanyao-lean': { ...teacher, discardCost: (t, { c14 }) => (isYaochu(t) && yaochuIn(c14) <= 3 ? -3 : 0) },
    'dama-if-7700': { ...teacher, riichi: (s) => teacher.riichi(s) && s.damaValue() < 7700 },
    'avoid-furiten': { ...teacher, discardCost: plus(keepValueCost, furitenCost) },
    'push-safer-1': { ...cpuBasic, discardCost: plus(keepValueCost, dangerCost(1)) },
    'push-safer-2': { ...cpuBasic, discardCost: plus(keepValueCost, dangerCost(2)) },
    'fold-weak-tenpai': { ...teacher, shouldFold: (s, total) => shouldFold(s, total) || (s === 0 && total <= 2) },
    'lookahead-10': { ...teacher, discardCost: plus(keepValueCost, lookaheadCost(10)) },
    'ps-half': { ...cpuBasic, discardCost: plus(keepValueCost, dangerCost(0.5)) },
    'ps-push-1shanten': { ...teacher, shouldFold: (bestShanten) => bestShanten >= 2 },
    'ps-fold-1shanten-12': { ...teacher, shouldFold: (s, total) => s >= 2 || (s === 1 && total < 12) },
    'ps-furiten': { ...teacher, discardCost: plus(keepValueCost, dangerCost(1), furitenCost) },
};
