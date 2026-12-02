import assert from 'node:assert/strict';
import { test } from 'node:test';
import { discardForecast, explainDiscard, handDirection, inspectTile, riichiWaitRead, tableFlow } from './insight.js';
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

test('リーチ者の捨て牌から、現物・スジ・宣言牌の周り・無スジの真ん中の牌に分けて待ちを読む', () => {
    const river = parseTiles('1z4m9p6s').map((tile) => ({ tile }));
    river.push({ tile: parseTiles('5p')[0], riichi: true });
    const seen = new Array(KINDS).fill(0);
    seen[28] = 3;
    const read = riichiWaitRead({ name: 'ナナ', river, passed: new Set(parseTiles('2s')), seen });
    const names = (ts) => ts.map((t) => t);
    assert.deepEqual(names(read.genbutsu), parseTiles('4m59p26s1z'));
    assert.ok(read.suji.includes(parseTiles('1m')[0]) && read.suji.includes(parseTiles('7m')[0]));
    assert.ok(read.suji.includes(parseTiles('3s')[0]) && read.suji.includes(parseTiles('9s')[0]));
    assert.deepEqual(read.around, parseTiles('3467p'));
    assert.ok(read.danger.includes(parseTiles('5m')[0]) && !read.danger.includes(parseTiles('4p')[0]));
    assert.deepEqual(read.honorsSafe, parseTiles('2z'));
    assert.ok(!read.honorsRisky.includes(parseTiles('1z')[0]));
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
