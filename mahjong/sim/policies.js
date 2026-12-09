import { cpuBasic, teacher } from '../policy.js';
import { isYaochu } from '../tiles.js';

const doraCost = (w) => (t, { doraSet }) => (doraSet.has(t) ? w : 0);
const valueCost = (w) => (t, { doraSet, akaKinds, c14 }) => (doraSet.has(t) || (akaKinds.has(t) && c14[t] === 1) ? w : 0);
const yaochuIn = (c) => c.reduce((n, k, t) => n + (isYaochu(t) ? k : 0), 0);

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
    'keep-dora-aka-4': { ...teacher, discardCost: valueCost(4) },
    'tanyao-lean': { ...teacher, discardCost: (t, { c14 }) => (isYaochu(t) && yaochuIn(c14) <= 3 ? -3 : 0) },
    'dama-if-7700': { ...teacher, riichi: (s) => teacher.riichi(s) && s.damaValue() < 7700 },
};
