import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeHand, dangerOf, handTraits, readRiver, reviewDiscard, shanten, ukeire, waitsOf } from './logic.js';
import { evaluateWin, payment } from './score.js';
import { EAST, KINDS, akaOf, createRng, createWall, doraOf, isAka, kindOf, parseTiles, tileName, toCounts } from './tiles.js';

const counts = (text) => toCounts(parseTiles(text));
const none = () => new Array(KINDS).fill(0);
const ctxOf = (over = {}) => ({
    tsumo: false,
    riichi: false,
    ippatsu: false,
    last: false,
    dealer: false,
    seatWind: EAST + 2,
    roundWind: EAST,
    dora: [],
    ura: [],
    ...over,
});

test('シャンテン数はアガリで-1、テンパイで0、バラバラなら大きい', () => {
    assert.equal(shanten(counts('123m456p789s11z222z')), -1);
    assert.equal(shanten(counts('123m456p789s1z222z')), 0);
    assert.equal(shanten(counts('147m258p369s1234z')), 6);
});

test('七対子と国士無双もシャンテン数に数える', () => {
    assert.equal(shanten(counts('1122m3344p5566s7z')), 0);
    assert.equal(shanten(counts('19m19p19s1234567z')), 0);
});

test('受け入れは手牌と見えている牌を除いた残り枚数で数える', () => {
    const c = counts('23m456p789s111z22z');
    const visible = none();
    visible[0] = 2;
    const u = ukeire(c, visible);
    assert.deepEqual(u.tiles.map((x) => x.tile), [0, 3]);
    assert.equal(u.total, 2 + 4);
});

test('両面待ちは2種類の牌で待つ', () => {
    assert.deepEqual(waitsOf(counts('23m456p789s111z22z')), [0, 3]);
});

test('孤立した字牌があれば、それを切るのを最善とする', () => {
    const c = counts('23m456p789s11z22z7z');
    c[5]++;
    const a = analyzeHand(c, { visible: none(), threats: [], yakuhai: new Set() });
    assert.equal(a.best.tile, 33);
});

test('リーチ者がいて手が遠いときは、現物を切ってオリるのを最善とする', () => {
    const c = counts('159m159p159s12345z');
    const a = analyzeHand(c, { visible: none(), threats: [new Set([8])], yakuhai: new Set() });
    assert.equal(a.fold, true);
    assert.equal(a.best.tile, 8);
    assert.equal(a.best.danger.level, 0);
});

test('スジは無スジより危険度が低い', () => {
    const safe = new Set([3]);
    const seen = none();
    assert.ok(dangerOf(0, [safe], seen).level < dangerOf(1, [safe], seen).level);
    assert.ok(dangerOf(6, [safe], seen).level < dangerOf(4, [safe], seen).level);
});

test('受け入れの少ない打牌には、最善手との差を伝える', () => {
    const c = counts('23m456p789s11z22z7z');
    c[5]++;
    const a = analyzeHand(c, { visible: none(), threats: [], yakuhai: new Set() });
    assert.equal(reviewDiscard(a, a.best.tile).grade, 'best');
    assert.equal(reviewDiscard(a, 1).grade, 'miss');
});

test('最善でない打牌には、近いかどうかと先生のおすすめを伝える', () => {
    const a = analyzeHand(counts('23m57m134p68s5z77z1s'), { visible: none(), threats: [], yakuhai: new Set() });
    const near = reviewDiscard(a, 9 + 3);
    assert.equal(near.close, true);
    assert.equal(near.advice.verdict, 'おしい！');
    assert.match(near.advice.text, /白 なら受け入れ \+4枚/);
    const far = reviewDiscard(a, 1);
    assert.equal(far.close, false);
    assert.match(far.advice.text, /シャンテン数が戻った/);
});

test('平和ツモは20符で、門前清自摸和と断幺九も付く', () => {
    const r = evaluateWin(counts('234m456p678s22m567s'), ctxOf({ tsumo: true, winTile: 18 + 4 }));
    const names = r.yaku.map(([n]) => n);
    assert.ok(names.includes('平和'));
    assert.ok(names.includes('門前清自摸和'));
    assert.equal(r.fu, 20);
    assert.equal(r.han, 3);
});

test('役がなければアガれない', () => {
    const r = evaluateWin(counts('123m456p789s11z22z2z'), ctxOf({ winTile: 28 }));
    assert.equal(r, null);
});

test('リーチがあれば役なしの形でもアガれる', () => {
    const r = evaluateWin(counts('123m456p789s11z222z'), ctxOf({ winTile: 28, riichi: true }));
    assert.ok(r);
    assert.ok(r.yaku.some(([n]) => n === 'リーチ'));
});

test('七対子は25符2翻', () => {
    const r = evaluateWin(counts('1122m3344p5566s77z'), ctxOf({ winTile: 33 }));
    assert.equal(r.fu, 25);
    assert.ok(r.yaku.some(([n]) => n === '七対子'));
});

test('点数は符と翻から計算し、5翻以上は満貫になる', () => {
    assert.equal(payment(1, 30, false).ron, 1000);
    assert.equal(payment(2, 40, false).ron, 2600);
    assert.equal(payment(2, 30, true).ron, 2900);
    assert.equal(payment(5, 30, false).ron, 8000);
    assert.equal(payment(4, 40, false).label, '満貫');
});

test('ドラ表示牌の次の牌がドラになる', () => {
    assert.equal(doraOf(8), 0);
    assert.equal(doraOf(30), 27);
    assert.equal(doraOf(33), 31);
});

test('九蓮宝燈・緑一色は役満、三色同刻は2翻の役になる', () => {
    assert.equal(evaluateWin(counts('11123456789999m'), ctxOf({ winTile: 8 })).yaku[0][0], '九蓮宝燈');
    assert.equal(evaluateWin(counts('234s234s666s888s66z'), ctxOf({ winTile: 32 })).yaku[0][0], '緑一色');
    const r = evaluateWin(counts('222m222p222s345m99s'), ctxOf({ winTile: 26 }));
    assert.ok(r.yaku.some(([n]) => n === '三色同刻'));
});

test('切る牌は河に出るので、受け入れの残り枚数に数えない', () => {
    const c = counts('11m456p789s111z22z3m');
    c[0]++;
    const a = analyzeHand(c, { visible: none(), threats: [], yakuhai: new Set() });
    const cut1m = a.cands.find((x) => x.tile === 0);
    assert.equal(cut1m.tiles.find((x) => x.tile === 0).left, 1);
});

test('捨て牌が少ないうちは相手の狙いを読まない', () => {
    assert.deepEqual(readRiver(parseTiles('19m1z2z')), []);
});

test('1色だけ切っていない相手は染め手と読むが、数牌が少ないうちはたまたまの偏りとみなす', () => {
    const aim = '筒子の染め手（混一色・清一色）';
    assert.ok(!readRiver(parseTiles('37m258s1z')).some((r) => r.aim === aim));
    assert.ok(readRiver(parseTiles('3467m2558s1z')).some((r) => r.aim === aim));
    assert.ok(readRiver(parseTiles('234567m1p234558s')).some((r) => r.why === '筒子を1枚しか切っていない'));
});

test('序盤に1・9・字牌ばかり切る相手はタンヤオと読む', () => {
    const aims = readRiver(parseTiles('1m9p1s4z7z5z')).map((r) => r.aim);
    assert.ok(aims.includes('タンヤオ（2〜8だけの手）'));
});

test('序盤から真ん中の牌を切る相手はチャンタ・国士と読み、1・9・字牌を切らなければ国士無双と読む', () => {
    assert.ok(readRiver(parseTiles('45m56p37s1z')).some((r) => r.aim.startsWith('1・9・字牌を使う手')));
    assert.ok(readRiver(parseTiles('456m56p378s')).some((r) => r.aim === '国士無双'));
});

test('局の終わりに相手の手牌の特徴をまとめる', () => {
    assert.deepEqual(handTraits(counts('234m345p567s2288s')), ['テンパイ（待ち 2索 8索）', 'タンヤオ形']);
    assert.deepEqual(handTraits(counts('123456789p11z55z')), ['テンパイ（待ち 東 白）', '筒子の染め手', '字牌の対子 東 白']);
});


const pon = (t) => ({ kind: 'pon', tiles: [t, t, t] });
const chi = (t) => ({ kind: 'chi', tiles: [t, t + 1, t + 2] });

test('鳴いた面子の数は手の中の枚数から数え、残りの牌だけでシャンテン数を出す', () => {
    assert.equal(shanten(counts('123m456p789s11z')), -1);
    assert.equal(shanten(counts('123m456p789s1z')), 0);
    assert.equal(shanten(counts('11z')), -1);
    assert.deepEqual(waitsOf(counts('5m')), [4]);
});

test('鳴いた手は七対子にならない', () => {
    assert.notEqual(shanten(counts('1122m3344p55s')), -1);
});

test('役牌をポンした手は門前の役が付かず、鳴いたロンは30符になる', () => {
    const r = evaluateWin(counts('234m456p678s55m'), ctxOf({ winTile: 4, melds: [pon(31)] }));
    assert.deepEqual(r.yaku, [['役牌 白', 1]]);
    assert.equal(r.fu, 30);
    assert.equal(r.total, 1000);
});

test('鳴いて役がなければアガれない', () => {
    assert.equal(evaluateWin(counts('456p678s234s55m'), ctxOf({ winTile: 4, melds: [chi(0)] })), null);
});

test('鳴いた手でツモっても門前清自摸和は付かず、平和も付かない', () => {
    const r = evaluateWin(counts('234m456p678s55p'), ctxOf({ tsumo: true, winTile: 1, melds: [chi(21)] }));
    assert.deepEqual(r.yaku, [['断幺九', 1]]);
});

test('鳴いた清一色・一気通貫は1翻下がる', () => {
    const r = evaluateWin(counts('789m999m55m'), ctxOf({ winTile: 4, melds: [chi(0), chi(3)] }));
    const han = Object.fromEntries(r.yaku);
    assert.equal(han['清一色'], 5);
    assert.equal(han['一気通貫'], 1);
});

test('暗槓は鳴いた扱いにならず、刻子の4倍の符が付く', () => {
    const r = evaluateWin(counts('234m456p678s55m'), ctxOf({ tsumo: true, winTile: 4, rinshan: true, melds: [{ kind: 'ankan', tiles: [27, 27, 27, 27] }] }));
    const names = r.yaku.map(([n]) => n);
    assert.ok(names.includes('門前清自摸和'));
    assert.ok(names.includes('嶺上開花'));
    assert.equal(r.fu, 60);
});

test('槓子の牌もドラとして数える', () => {
    const r = evaluateWin(counts('234m456p678s55m'), ctxOf({ winTile: 4, dora: [30], melds: [{ kind: 'minkan', tiles: [27, 27, 27, 27] }], seatWind: EAST }));
    assert.deepEqual(Object.fromEntries(r.yaku)['ドラ'], 4);
});

test('加槓の牌でロンすると槍槓が付き、河底撈魚とは重ならない', () => {
    const r = evaluateWin(counts('234m456p678s55m'), ctxOf({ winTile: 4, chankan: true, last: false, melds: [pon(31)] }));
    assert.deepEqual(r.yaku.map(([n]) => n), ['槍槓', '役牌 白']);
});

test('役のない鳴いた手でも、槍槓ならアガれる', () => {
    const r = evaluateWin(counts('456p678s234s55m'), ctxOf({ winTile: 4, chankan: true, melds: [chi(0)] }));
    assert.deepEqual(r.yaku, [['槍槓', 1]]);
});

test('赤5は1枚ごとに赤ドラ1翻になる', () => {
    const r = evaluateWin(counts('234m456p678s555m11z'), ctxOf({ winTile: 27, riichi: true, aka: 2 }));
    assert.deepEqual(Object.fromEntries(r.yaku)['赤ドラ'], 2);
});

test('山には5萬・5筒・5索の赤が1枚ずつ入り、種類の番号に直すと各4枚になる', () => {
    const wall = createWall(createRng(1));
    assert.deepEqual(wall.filter(isAka).map(kindOf).sort((a, b) => a - b), [4, 13, 22]);
    assert.ok(toCounts(wall.map(kindOf)).every((n) => n === 4));
    assert.equal(tileName(akaOf(4)), '赤5萬');
});
