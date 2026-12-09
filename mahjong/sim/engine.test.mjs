import assert from 'node:assert/strict';
import { test } from 'node:test';
import { teacher } from '../policy.js';
import { playHanchan } from './engine.js';

const field = [teacher, teacher, teacher, teacher];

test('半荘が終わると4人の点数の合計は配給原点の合計に戻る', () => {
    for (const seed of [1, 2, 3]) {
        const { scores } = playHanchan(field, seed);
        assert.equal(scores.reduce((a, b) => a + b, 0), 100000);
    }
});

test('同じ seed なら同じ結果になり、打ち手を比べるときに同じ山で打てる', () => {
    assert.deepEqual(playHanchan(field, 7), playHanchan(field, 7));
});

test('順位は点数の高い順に1〜4位がつく', () => {
    const { scores, ranks } = playHanchan(field, 5);
    assert.deepEqual([...ranks].sort(), [1, 2, 3, 4]);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (ranks[a] < ranks[b]) assert.ok(scores[a] >= scores[b]);
});

test('鳴かない打ち手は副露せず、席ごとに打ち手を変えられる', () => {
    const quiet = { ...teacher, call: () => null };
    const { stats } = playHanchan([quiet, teacher, teacher, teacher], 3);
    assert.equal(stats[0].called, 0);
});

test('和了と放銃の回数は4人で釣り合う', () => {
    const { stats } = playHanchan(field, 11);
    const sum = (k) => stats.reduce((s, x) => s + x[k], 0);
    assert.equal(sum('wins') - sum('tsumo'), sum('dealIns'));
});
