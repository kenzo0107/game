import assert from 'node:assert/strict';
import { test } from 'node:test';
import { discardForecast, explainDiscard, gradePrediction, handDirection, inspectTile, predictWaits, tableFlow } from './insight.js';
import { analyzeHand } from './logic.js';
import { EAST, KINDS, parseTiles, toCounts } from './tiles.js';

const counts = (text) => toCounts(parseTiles(text));
const NAMES = ['あなた', 'ナナ', 'ゴウ', 'リン'];
const NO_RIICHI = [false, false, false, false];

test('受け入れ最大の牌より狭い切り方は、何枚せまくなるかを伝える', () => {
    const cands = [
        { tile: 0, shanten: 1, total: 20 },
        { tile: 1, shanten: 1, total: 12 },
        { tile: 2, shanten: 2, total: 40 },
    ];
    const opts = { cands, unseen: 100, wallCount: 40 };
    assert.equal(discardForecast(cands[0], opts).compare.tone, 'safe');
    assert.match(discardForecast(cands[1], opts).compare.text, /8 枚せまい/);
    assert.match(discardForecast(cands[2], opts).compare.text, /シャンテン数が戻る/);
});

test('テンパイまでの目安巡目を、残りツモ回数と比べて間に合うか判定する', () => {
    const cand = { tile: 0, shanten: 1, total: 20 };
    const early = discardForecast(cand, { cands: [cand], unseen: 100, wallCount: 60 });
    assert.equal(early.eta, 5);
    assert.equal(early.draws, 15);
    assert.equal(early.verdict, 'テンパイに間に合いそう');
    assert.equal(discardForecast(cand, { cands: [cand], unseen: 100, wallCount: 12 }).verdict, '流局までのテンパイは厳しい。守備も考えよう');
});

test('テンパイなら流局までにツモでアガれる確率を出す', () => {
    const cand = { tile: 0, shanten: 0, total: 8 };
    assert.match(discardForecast(cand, { cands: [cand], unseen: 80, wallCount: 40 }).verdict, /約65%/);
});

test('切った後の13枚から、目指せる役の方向を挙げる', () => {
    const yakuhai = new Set([31, 32, 33]);
    assert.ok(handDirection(counts('234m345p567s2288s'), yakuhai, new Set()).includes('タンヤオ形（このままなら1翻）'));
    const flush = handDirection(counts('1234567p8p55z1s2s3s'), yakuhai, new Set([1 + 9]));
    assert.ok(flush.includes('筒子の染め手が見える（10/13枚）'));
    assert.ok(flush.includes('役牌 白 の対子（もう1枚で1翻）'));
    assert.ok(flush.includes('ドラ 1 枚（1枚ごとに1翻アップ）'));
    assert.ok(!flush.some((x) => x.startsWith('役が少ない手')));
    assert.deepEqual(handDirection(counts('19m258p369s1234z'), yakuhai, new Set()), ['役が少ない手。テンパイしたらリーチで役を付けるのが基本']);
});

test('場の残り枚数で序盤・中盤・終盤を分け、リーチ者がいて手が遠ければ守備をすすめる', () => {
    const rivers = [[], [], [], []];
    assert.equal(tableFlow({ names: NAMES, rivers, riichi: NO_RIICHI, wallCount: 60, myShanten: 2 }).phase, '序盤');
    assert.equal(tableFlow({ names: NAMES, rivers, riichi: NO_RIICHI, wallCount: 30, myShanten: 2 }).phase, '中盤');
    const flow = tableFlow({ names: NAMES, rivers, riichi: [false, true, false, false], wallCount: 20, myShanten: 2 });
    assert.equal(flow.phase, '終盤');
    assert.match(flow.outlook, /ナナのリーチに対して手が遠い/);
});

test('切られた色に偏りがあれば、多い色は安全寄り・少ない色は危険寄りと伝える', () => {
    const rivers = [parseTiles('1234m'), parseTiles('5678m'), parseTiles('1p'), parseTiles('9s')];
    const flow = tableFlow({ names: NAMES, rivers, riichi: NO_RIICHI, wallCount: 40, myShanten: 1 });
    assert.match(flow.suits[0], /^萬子がたくさん切られている（8枚）/);
    assert.match(flow.suits[1], /^筒子はあまり切られていない（1枚）/);
});

test('選んだ牌の見えている枚数・役割・相手ごとの安全度をまとめる', () => {
    const c14 = counts('123m456p789s1z1z5m6m7z');
    const rivers = [[], parseTiles('7z'), parseTiles('7z'), []];
    const ctx = { visible: (() => { const v = new Array(KINDS).fill(0); v[33] = 2; return v; })(), threats: [], yakuhai: new Set([31, 32, 33, EAST]) };
    const info = inspectTile(33, {
        c14,
        analysis: analyzeHand(c14, ctx),
        rivers,
        safe: rivers.map((r) => new Set(r)),
        doraIndicators: [],
        doraSet: new Set(),
        yakuhai: ctx.yakuhai,
        names: NAMES,
        riichi: NO_RIICHI,
        wallCount: 50,
    });
    assert.deepEqual([info.facts.hand, info.facts.river, info.facts.left], [1, 2, 1]);
    assert.deepEqual(info.safety.map((s) => s.label.text), ['安全', '安全', 'ほぼ安全']);
});

const riverOf = (text, riichiTile) => [...parseTiles(text).map((tile) => ({ tile })), { tile: parseTiles(riichiTile)[0], riichi: true }];
const findIn = (group, text) => group.find((x) => x.tile === parseTiles(text)[0]);
const all = (p) => [...p.likely, ...p.caution, ...p.safer];

test('現物は待ち候補から外し、スジの牌は両面待ちの形がないと読む', () => {
    const p = predictWaits({ river: riverOf('1z9p6s', '4m'), passed: new Set(parseTiles('2s')), seen: new Array(KINDS).fill(0) });
    assert.deepEqual(p.genbutsu, parseTiles('4m9p26s1z'));
    assert.ok(!all(p).some((x) => p.genbutsu.includes(x.tile)));
    const suji = findIn(all(p), '1m');
    assert.ok(!suji.forms.includes('両面'));
    assert.ok(suji.notes.includes('スジ（4萬が現物）'));
});

test('両面待ちの形が2通りある無スジの真ん中の牌を、片側だけの牌より高く見積もる', () => {
    const p = predictWaits({ river: riverOf('1z2z9m1p9p1s', '3z'), passed: new Set(), seen: new Array(KINDS).fill(0) });
    assert.ok(p.likely.every((x) => [4, 5, 6].includes((x.tile % 9) + 1)));
    assert.ok(findIn(all(p), '5m').score > findIn(all(p), '3m').score);
});

test('4枚見えの牌をまたぐ形は待ちにならず、壁として理由に出す', () => {
    const seen = new Array(KINDS).fill(0);
    seen[parseTiles('8m')[0]] = 4;
    const p = predictWaits({ river: riverOf('1z', '2z'), passed: new Set(), seen });
    const nine = findIn(all(p), '9m');
    assert.deepEqual(nine.forms, ['シャンポン', '単騎']);
    assert.ok(nine.notes.includes('壁（8萬が4枚見え）'));
});

test('宣言牌の近くは高く、序盤に切った牌の近くは低く見積もる', () => {
    const seen = new Array(KINDS).fill(0);
    const p = predictWaits({ river: riverOf('5p1z2z3z4z5z', '5s'), passed: new Set(), seen });
    const nearDeclared = findIn(all(p), '4s');
    const nearEarly = findIn(all(p), '4p');
    assert.ok(nearDeclared.notes.includes('宣言牌の近く'));
    assert.ok(nearEarly.notes.includes('序盤に切った牌の近く'));
    assert.ok(nearDeclared.score > nearEarly.score);
    assert.ok(p.likely.some((x) => x.tile === nearDeclared.tile));
});

test('残り枚数がない牌はアガれないので比較的安全に入れる', () => {
    const seen = new Array(KINDS).fill(0);
    seen[31] = 4;
    const p = predictWaits({ river: riverOf('1z', '2z'), passed: new Set(), seen });
    assert.ok(findIn(p.safer, '5z').notes.includes('残り0枚'));
});

test('実際の待ちが本命・要注意のどちらに入っていたかで予想を採点する', () => {
    const p = { likely: [{ tile: 4 }], caution: [{ tile: 10 }], safer: [] };
    assert.equal(gradePrediction(p, [1, 4]).text, '本命が的中');
    assert.equal(gradePrediction(p, [10]).text, '要注意に入っていた');
    assert.equal(gradePrediction(p, [30]).text, '予想外の待ち');
});

test('捨てた理由を、リーチ中のツモ切り・オリ・テンパイ取り・手を進める切り方で書き分ける', () => {
    const ctx = { visible: new Array(KINDS).fill(0), threats: [], yakuhai: new Set([31, 32, 33]) };
    const c14 = counts('123m456p789s11z23s7z');
    const analysis = analyzeHand(c14, ctx);
    assert.equal(explainDiscard({ tile: 33, analysis, inRiichi: true }), 'リーチ中なので、引いた牌をそのまま切った（ツモ切り）。');
    assert.match(explainDiscard({ tile: 33, analysis, inRiichi: false, declaring: true, threatNames: [] }), /^テンパイしたのでリーチ宣言！テンパイを取る切り方。待ちは 1索 4索/);
    assert.match(explainDiscard({ tile: 0, analysis, inRiichi: false, declaring: false, threatNames: [] }), /※手が遅れる切り方（中 なら 0シャンテン）/);

    const fold = analyzeHand(counts('147m258p369s12345z'), { ...ctx, threats: [new Set([27])] });
    assert.match(explainDiscard({ tile: 27, analysis: fold, inRiichi: false, declaring: false, threatNames: ['ナナ'] }), /^ナナのリーチに対してオリ。東 は「現物」で安全寄りの牌。/);
});

test('同じ点数の牌は同じ組に入れ、危険な無スジの牌を比較的安全に回さない', () => {
    const p = predictWaits({ river: riverOf('1z2z9m1p9s3z', '4z'), passed: new Set(), seen: new Array(KINDS).fill(0) });
    const groupOf = (x) => (p.likely.includes(x) ? 'likely' : p.caution.includes(x) ? 'caution' : 'safer');
    for (const x of all(p)) for (const y of all(p)) if (x.score === y.score) assert.equal(groupOf(x), groupOf(y));
    assert.ok(!p.safer.some((x) => x.forms.includes('両面')));
});
