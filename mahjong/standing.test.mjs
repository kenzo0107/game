import assert from 'node:assert/strict';
import { test } from 'node:test';
import { riichiJudge, standingOf } from './policy.js';
import { judgeInput, rankConditions, ronNeeded, tenpaiValues } from './standing.js';
import { EAST, parseTiles, toCounts } from './tiles.js';

const allLast = (scores, seat) => standingOf({ scores, seat, round: 3, rounds: 4 });

test('上の相手との点差から、他家ロンで逆転に要る点数を出す（同点なら席順の早い方が上）', () => {
    assert.equal(ronNeeded({ diff: 5000, honba: 0, sticks: 0, seat: 0, above: 2 }), 5000);
    assert.equal(ronNeeded({ diff: 5000, honba: 0, sticks: 0, seat: 2, above: 0 }), 5001);
    assert.equal(ronNeeded({ diff: 5000, honba: 1, sticks: 1, seat: 0, above: 2 }), 3700);
});

test('子の逆転条件: 直撃は半分の点差で足り、ツモは相手の支払い分だけ安くなる', () => {
    const [c] = rankConditions({ scores: [20000, 25000, 30000, 25000], seat: 0, dealer: 3, honba: 0, sticks: 0 }).filter((x) => x.seat === 2);
    assert.equal(c.diff, 10000);
    assert.deepEqual(c.ron, { name: '跳満', points: 12000 });
    assert.deepEqual(c.direct, { name: '3翻40符', points: 5200 });
    assert.deepEqual(c.tsumo, { name: '満貫', points: 8000 });
});

test('トップ目には逆転条件がない', () => {
    assert.deepEqual(rankConditions({ scores: [40000, 20000, 20000, 20000], seat: 0, dealer: 1, honba: 0, sticks: 0 }), []);
});

test('役のない待ちがあればダマの最低点は0、リーチの点数は待ちの中で一番安いものを裏ドラなしで見る', () => {
    const c13 = toCounts(parseTiles('123m456p789s23m55z'));
    const ctx = (w) => ({ winTile: w, tsumo: false, melds: [], dealer: false, seatWind: EAST + 1, roundWind: EAST, dora: [], ura: [0] });
    const v = tenpaiValues(c13, ctx);
    assert.deepEqual(v.dama, { min: 0, max: 1300 });
    assert.equal(v.riichi, 1300);
});

test('オーラスで、ダマで順位が上がるならダマ、足りなければリーチ', () => {
    const standing = allLast([22000, 25000, 30000, 25000], 0);
    const input = (dama, riichi) => judgeInput({ values: { dama: { min: dama, max: dama }, riichi }, standing, seat: 0, honba: 0, sticks: 0 });
    assert.equal(riichiJudge(input(3900, 7700)).riichi, false);
    assert.equal(riichiJudge(input(2000, 3900)).riichi, true);
    assert.equal(riichiJudge(input(1000, 2000)).riichi, true);
});

test('オーラスのトップ目は、役があればダマ', () => {
    const standing = allLast([40000, 20000, 20000, 20000], 0);
    assert.equal(riichiJudge(judgeInput({ values: { dama: { min: 1000, max: 1000 }, riichi: 2000 }, standing, seat: 0, honba: 0, sticks: 0 })).riichi, false);
});

test('オーラス以外は、ダマ7,700点以上ならダマ', () => {
    const standing = standingOf({ scores: [25000, 25000, 25000, 25000], seat: 0, round: 0, rounds: 4 });
    const judge = (dama) => riichiJudge(judgeInput({ values: { dama: { min: dama, max: dama }, riichi: dama * 2 }, standing, seat: 0, honba: 0, sticks: 0 })).riichi;
    assert.equal(judge(7700), false);
    assert.equal(judge(3900), true);
    assert.equal(judge(0), true);
});
