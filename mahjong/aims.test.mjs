import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handAims } from './aims.js';
import { DRAGONS, EAST, KINDS, parseTiles, toCounts } from './tiles.js';

const counts = (text) => toCounts(parseTiles(text));
const NONE = new Array(KINDS).fill(0);
const YAKUHAI = new Set([...DRAGONS, EAST + 1, EAST]);
const base = { melds: [], visible: NONE, doraTiles: [], yakuhai: YAKUHAI, dealer: false, wallCount: 60 };
const aim = (aims, name) => aims.find((a) => a.name === name);

test('狙える手を、ロンしたときの点数が高い順に並べる', () => {
    const aims = handAims({ ...base, c: counts('1234569m11p55z2s3s') });
    const points = aims.map((a) => a.points);
    assert.deepEqual(points, [...points].sort((a, b) => b - a));
});

test('染め手に寄った手は混一色・清一色を挙げ、他の色の枚数だけ遠くなる', () => {
    const aims = handAims({ ...base, c: counts('1235678m99m555z1p') });
    const honitsu = aim(aims, '混一色');
    const chinitsu = aim(aims, '清一色');
    assert.equal(honitsu.shanten, 1);
    assert.ok(chinitsu.shanten > honitsu.shanten);
    assert.ok(honitsu.yaku.some(([n]) => n === '役牌 白'));
    assert.equal(honitsu.label, '満貫');
});

test('門前ならリーチの1翻を足し、鳴いていればリーチと七対子は狙いに入れない', () => {
    const closed = handAims({ ...base, c: counts('234m345p567s2288s1z') });
    assert.deepEqual(aim(closed, '断幺九').yaku, [['断幺九', 1], ['リーチ', 1]]);
    const opened = handAims({ ...base, c: counts('234m345p2288s1z'), melds: [{ kind: 'chi', tiles: [22, 23, 24] }] });
    assert.deepEqual(aim(opened, '断幺九').yaku, [['断幺九', 1]]);
    assert.equal(aim(opened, 'リーチ'), undefined);
    assert.equal(aim(opened, '七対子'), undefined);
});

test('1・9・字牌を鳴いた手には断幺九を挙げない', () => {
    const aims = handAims({ ...base, c: counts('234m345p2288s5z'), melds: [{ kind: 'pon', tiles: [0, 0, 0] }] });
    assert.equal(aim(aims, '断幺九'), undefined);
});

test('ドラは狙いに使える牌の分だけ翻数に足す', () => {
    const aims = handAims({ ...base, c: counts('234m345p567s2288s1z'), doraTiles: [27] });
    assert.ok(!aim(aims, '断幺九').yaku.some(([n]) => n === 'ドラ'));
    assert.ok(aim(aims, 'リーチ').yaku.some(([n, h]) => n === 'ドラ' && h === 1));
});

test('必要な牌が全部見えている役は狙いに入れない', () => {
    const visible = NONE.slice();
    visible[33] = 3;
    const aims = handAims({ ...base, c: counts('234m345p567s228s7z'), visible });
    assert.equal(aim(aims, '役牌 中'), undefined);
});

test('テンパイまでの目安巡目と残りツモ回数で、現実的かどうかを判定する', () => {
    const near = handAims({ ...base, c: counts('234m345p567s2288s1z') });
    assert.equal(aim(near, '断幺九').realism.text, 'テンパイ');
    const far = handAims({ ...base, c: counts('19m19p19s1234567z'), wallCount: 8 });
    assert.equal(aim(far, '国士無双').realism.text, 'テンパイ');
    const late = handAims({ ...base, c: counts('1235678m99m555z1p'), wallCount: 4 });
    assert.equal(aim(late, '清一色').realism.tone, 'danger');
});

test('役牌は対子なら狙いに挙げ、刻子なら他の狙いに付く翻として数える', () => {
    const pair = handAims({ ...base, c: counts('2367m24p3489s556z') });
    assert.ok(aim(pair, '役牌 白'));
    const triplet = handAims({ ...base, c: counts('1235678m99m555z1p') });
    assert.equal(aim(triplet, '役牌 白'), undefined);
    assert.ok(aim(triplet, 'リーチ').yaku.some(([n]) => n === '役牌 白'));
});

test('鳴いた手は、今ある役だけでアガる道も挙げる', () => {
    const aims = handAims({ ...base, c: counts('234m2288s1z66z'), melds: [{ kind: 'pon', tiles: [31, 31, 31] }] });
    assert.deepEqual(aim(aims, '今ある役のまま').yaku, [['役牌 白', 1]]);
});

test('一番近い狙いより3枚以上遠い手は挙げない', () => {
    const aims = handAims({ ...base, c: counts('234m345p567s2288s1z') });
    assert.ok(aims.every((a) => a.shanten <= 2));
    assert.equal(aim(aims, '清一色'), undefined);
});

test('鳴いて役がなくドラしかない手は、アガれる道として挙げない', () => {
    const aims = handAims({ ...base, c: counts('234m19p19s123z'), melds: [{ kind: 'chi', tiles: [0, 1, 2] }], doraTiles: [1] });
    assert.equal(aim(aims, '今ある役のまま'), undefined);
});

test('暗槓した手には七対子・国士無双を挙げない', () => {
    const ankan = [{ kind: 'ankan', tiles: [27, 27, 27, 27] }];
    assert.equal(aim(handAims({ ...base, c: counts('1199m1199p11s'), melds: ankan }), '七対子'), undefined);
    assert.equal(aim(handAims({ ...base, c: counts('19m19p19s234567z'), melds: ankan }), '国士無双'), undefined);
});

test('赤5は狙いに使える牌のときだけ赤ドラとして翻数に足す', () => {
    const aims = handAims({ ...base, c: counts('1235678m99m555z5p'), akaTiles: [13] });
    assert.ok(aim(aims, 'リーチ').yaku.some(([n, h]) => n === '赤ドラ' && h === 1));
    assert.ok(!aim(aims, '混一色').yaku.some(([n]) => n === '赤ドラ'));
});
