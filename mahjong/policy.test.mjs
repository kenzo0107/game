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
    const ctx = () => ({ visible: new Array(KINDS).fill(0), threats: [new Set([0])], yakuhai, doraSet: new Set(), akaKinds: new Set() });
    assert.equal(analyzeWith(teacher, c14, ctx()).fold, true);
    assert.equal(analyzeWith({ ...teacher, shouldFold: () => false }, c14, ctx()).fold, false);
});

test('受け入れが同じなら、ドラの字牌を残して別の字牌を切る', () => {
    const c14 = counts('123m456p789s11p9m1z2z');
    const ctx = (dora) => ({ visible: new Array(KINDS).fill(0), threats: [], yakuhai: new Set(), doraSet: new Set([dora]), akaKinds: new Set() });
    assert.equal(analyzeWith(teacher, c14, ctx(27)).best.tile, 28);
    assert.equal(analyzeWith(teacher, c14, ctx(28)).best.tile, 27);
});

test('リーチを受けても押すときは、受け入れが同じなら現物を切る', () => {
    const c14 = counts('123m456p789s123p1z2z');
    const ctx = (threats) => ({ visible: new Array(KINDS).fill(0), threats, yakuhai: new Set(), doraSet: new Set(), akaKinds: new Set() });
    assert.equal(analyzeWith(teacher, c14, ctx([])).best.tile, 27);
    assert.equal(analyzeWith(teacher, c14, ctx([new Set([28])])).best.tile, 28);
});

test('断幺九の鳴きは、手に1・9・字牌が残るなら先生は勧めない（CPU は1枚までなら鳴く）', () => {
    const c = counts('34m569p23466678s');
    const chi = { kind: 'chi', tiles: [2, 3, 4] };
    assert.equal(callAdvice(callCtx(c, 4, [chi])), chi);
    assert.equal(teacher.call(callCtx(c, 4, [chi])), null);
});
