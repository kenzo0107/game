import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kyokuLessons, replayTeacher } from './kyoku-review.js';
import { KINDS, parseTiles, toCounts } from './tiles.js';

const NAMES = ['あなた', 'ナナ', 'ゴウ', 'リン'];
const [m3, m4, m6, p9] = parseTiles('346m9p');
const z6 = parseTiles('6z')[0];
const counts = (text) => toCounts(parseTiles(text));
const ctx = () => ({ visible: new Array(KINDS).fill(0), threats: [], yakuhai: new Set(), forbidden: null, doraSet: new Set(), akaKinds: new Set(), discarded: new Set(), opponents: [], threatReads: [], standing: null });
const turn = (n, hand, drawn, more) => ({ kind: 'turn', turn: n, c14: counts(hand), drawn, ctx: ctx(), menzen: true, score: 25000, wallCount: 60, ...more });
const discard = (p, tile, more) => ({ kind: 'discard', p, tile, turn: 1, waits: [], shanten: 2, riichi: false, ...more });

const cut4mInsteadOfTenpaiThenDraw6m = () => [
    turn(1, '123m456p789s11z45m9p', p9, { best: p9, chosen: m4, miss: true }),
    discard(0, m4, { shanten: 1 }),
    discard(1, z6),
    turn(2, '123m456p789s11z5m9p6m', m6, { best: p9, chosen: p9, miss: false }),
    discard(0, p9, { shanten: 1 }),
];

test('先生と違う牌を切った巡目から、同じツモで先生どおりに打つとどうなったかを再生する', () => {
    const cf = replayTeacher(cut4mInsteadOfTenpaiThenDraw6m(), { winner: 2, from: null, tile: 0, waits: [0] });
    assert.equal(cf.tenpaiTurn, 1);
    assert.deepEqual(cf.win, { turn: 2, tile: m6, tsumo: true });
});

test('先生どおりなら相手より先にアガれた局は、どの巡目に何を切ればよかったかを伝える', () => {
    const lines = kyokuLessons({ log: cut4mInsteadOfTenpaiThenDraw6m(), end: { winner: 2, from: null, tile: 0, waits: [0] }, names: NAMES });
    assert.ok(lines.some((l) => l === '1巡目に 4萬 ではなく先生のおすすめ 9筒 を切っていれば、同じツモで1巡目にテンパイ、2巡目に 6萬 でツモアガリできていました。'), lines.join('\n'));
});

test('先生どおりに打っても、相手の当たり牌を切っていたなら、そう伝える', () => {
    const log = cut4mInsteadOfTenpaiThenDraw6m();
    log.splice(2, 1, discard(1, z6, { waits: [p9], shanten: 0 }));
    log.splice(0, 0, discard(1, parseTiles('1z')[0], { waits: [p9], shanten: 0 }));
    const cf = replayTeacher(log, { winner: 1, from: 0, tile: p9, waits: [p9] });
    assert.deepEqual(cf.dealIn, { turn: 1, tile: p9, to: 1 });
});

test('先生どおりに打たなくても間に合わなかった局は、先生どおりでも間に合わなかったと伝える', () => {
    const log = [turn(1, '19m19p19s1234567z', parseTiles('7z')[0], { best: parseTiles('1m')[0], chosen: z6, miss: false }), discard(0, z6)];
    const lines = kyokuLessons({ log, end: { winner: 1, from: null, tile: 0, waits: [0] }, names: NAMES });
    assert.ok(lines.includes('打牌はすべて先生と同じでした。手が遠い配牌で、相手が早かった局です。'), lines.join('\n'));
});

test('リーチに放銃したときは、手にあった現物と、手の遠さからオリるべきだったかを伝える', () => {
    const log = [
        discard(1, p9, { riichi: true, waits: [m3, m6], shanten: 0 }),
        turn(1, '13m5p19s1234567z9p', p9, { best: p9, chosen: m3, miss: true }),
        discard(0, m3),
    ];
    const lines = kyokuLessons({ log, end: { winner: 1, from: 0, tile: m3, waits: [m3, m6] }, names: NAMES });
    assert.match(lines[0], /^ナナは1巡目からテンパイ・1巡目にリーチで、待ちは 3萬・6萬 でした。/);
    assert.match(lines[1], /手にはナナの現物 9筒 があり、これを切れば放銃は避けられました/);
    assert.ok(lines.some((l) => l.startsWith('先生のおすすめは 9筒 で、これも通っていました。')));
    assert.ok(lines.some((l) => /シャンテンでリーチに押しても/.test(l)));
});

test('リーチのない相手への放銃で、先生も同じ牌を選んでいたなら、読めない放銃だったと伝える', () => {
    const log = [discard(1, z6, { waits: [m3], shanten: 0 }), turn(1, '123m456p789s11z3m9p', p9, { best: m3, chosen: m3, miss: false }), discard(0, m3)];
    const lines = kyokuLessons({ log, end: { winner: 1, from: 0, tile: m3, waits: [m3] }, names: NAMES });
    assert.ok(lines.some((l) => l.startsWith('リーチのないテンパイ（ダマ）への放銃で')), lines.join('\n'));
});

test('鳴いた手は先生どおりの打ち直しをしない', () => {
    const log = cut4mInsteadOfTenpaiThenDraw6m();
    log[0].menzen = false;
    assert.equal(replayTeacher(log, { draw: true }), null);
});

test('問題の巡目より前に自分で切った牌が待ちに入るなら、打ち直しでもフリテンでロンできない', () => {
    const log = [
        turn(0, '123m456p789s11z45m9p', m3, { best: m3, chosen: m3, miss: false }),
        discard(0, m3, { turn: 0, shanten: 1 }),
        ...cut4mInsteadOfTenpaiThenDraw6m().slice(0, 2),
        discard(1, m6),
    ];
    assert.equal(replayTeacher(log, { winner: 1, from: 1, tile: 0, waits: [0] }).win, null);
});

test('リーチ後のツモ切りで放銃したときは、選べなかった現物や先生のおすすめを持ち出さない', () => {
    const log = [
        discard(1, p9, { riichi: true, waits: [m3], shanten: 0 }),
        turn(5, '123m456p789s11z3m9p', m3, { best: p9, chosen: m3, miss: false, riichi: true }),
        discard(0, m3),
    ];
    const lines = kyokuLessons({ log, end: { winner: 1, from: 0, tile: m3, waits: [m3] }, names: NAMES });
    assert.ok(lines.some((l) => l.startsWith('リーチ後はツモ切りしかできないので')), lines.join('\n'));
    assert.ok(!lines.some((l) => /現物|先生のおすすめは/.test(l)), lines.join('\n'));
});

test('鳴いている相手への放銃は、ダマではなく鳴いた手として伝える', () => {
    const log = [discard(1, z6, { waits: [m3], shanten: 0 }), turn(1, '123m456p789s11z3m9p', p9, { best: m3, chosen: m3, miss: false }), discard(0, m3)];
    const lines = kyokuLessons({ log, end: { winner: 1, from: 0, tile: m3, waits: [m3], open: true }, names: NAMES });
    assert.match(lines[0], /鳴いた手で/);
    assert.ok(lines.some((l) => l.startsWith('ナナは鳴いてテンパイしていました')), lines.join('\n'));
    assert.ok(!lines.some((l) => /ダマ/.test(l)));
});
