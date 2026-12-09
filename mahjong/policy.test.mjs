import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeWith, callAdvice, teacher } from './policy.js';
import { DRAGONS, EAST, KINDS, parseTiles, toCounts } from './tiles.js';

const counts = (text) => toCounts(parseTiles(text));
const yakuhai = new Set([...DRAGONS, EAST]);
const callCtx = (c, tile, options) => ({ c, options, tile, yakuhai, meldTiles: [], hasYakuhaiMeld: false, threatened: false });

test('役牌の対子は鳴く', () => {
    const c = counts('123m456p78s19p55z1s');
    const pon = { kind: 'pon', tiles: [31, 31, 31] };
    assert.equal(callAdvice(callCtx(c, 31, [pon])), pon);
});

test('役のつかない牌はポンしない', () => {
    const c = counts('123m456p78s99p19s5z');
    assert.equal(callAdvice(callCtx(c, 17, [{ kind: 'pon', tiles: [17, 17, 17] }])), null);
});

test('オリるかどうかの基準を打ち手ごとに差し替えられる', () => {
    const c14 = counts('123m456p78s1z2z3z5z6z');
    const ctx = () => ({ visible: new Array(KINDS).fill(0), threats: [new Set([0])], yakuhai });
    assert.equal(analyzeWith(teacher, c14, ctx()).fold, true);
    assert.equal(analyzeWith({ ...teacher, shouldFold: () => false }, c14, ctx()).fold, false);
});
