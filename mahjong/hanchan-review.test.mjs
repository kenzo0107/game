import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hanchanReview } from './hanchan-review.js';

const NAMES = ['あなた', 'ナナ', 'ゴウ', 'リン'];
const plan = (lead = 0) => ({ stance: 'speed', title: '先手を取る', lead });
const rec = (label, before, after, end, dealIn = null, lead = 0) => ({ label, dealer: 1, plan: plan(lead), before, after, end, dealIn });

test('トップ目でリーチに2シャンテンで押して放銃し、まくられた局を逃げ切りの失敗として挙げる', () => {
    const records = [
        rec('東1局', [25000, 25000, 25000, 25000], [33000, 17000, 25000, 25000], { type: 'win', winner: 0, from: 1, points: 8000 }),
        rec('東2局', [33000, 17000, 25000, 25000], [21000, 17000, 37000, 25000], { type: 'win', winner: 2, from: 0, points: 12000 }, { shanten: 2, riichi: true, mine: false, points: 12000 }, 8000),
    ];
    const r = hanchanReview(records, records.at(-1).after, NAMES);
    assert.match(r.lessons[0], /東2局はトップ目.*2シャンテンで押して.*トップを失いました/);
    assert.match(r.theme, /^押し引き/);
    assert.match(r.summary, /2シャンテン以上でリーチに押した放銃 1回/);
});

test('1つの局の失点がなければ上の順位に届いたとき、その局と理由を示す', () => {
    const records = [rec('東1局', [25000, 30000, 23000, 20000], [22000, 31000, 24000, 21000], { type: 'draw', tenpai: [1, 2, 3] })];
    const r = hanchanReview(records, records.at(-1).after, NAMES);
    assert.ok(r.lessons.some((l) => /東1局のノーテン罰符（3,000点）がなければ、2位/.test(l)));
    assert.ok(r.lessons.some((l) => /形式テンパイ/.test(l)));
});

test('上の相手への放銃は、相手の加点も消えるので点差の半分を超えれば順位が上がったとみなす', () => {
    const records = [rec('東1局', [25000, 30000, 23000, 22000], [22000, 30000, 26000, 22000], { type: 'win', winner: 2, from: 0, points: 3000 }, { shanten: 0, riichi: false, mine: false, points: 3000 })];
    const r = hanchanReview(records, records[0].after, NAMES);
    assert.ok(r.lessons.some((l) => /東1局の放銃（3,000点）がなければ、2位/.test(l)));
});

test('1局で取り返せない差なら、逆転に要ったアガリの点数を示す', () => {
    const records = [rec('東1局', [25000, 25000, 25000, 25000], [25000, 33000, 25000, 17000], { type: 'win', winner: 1, from: 3, points: 8000 })];
    const r = hanchanReview(records, [25000, 33000, 25000, 17000], NAMES);
    assert.ok(r.lessons.some((l) => /直撃なら 4,000点、ほかの人からのロンなら 8,000点/.test(l)));
});

test('途中からトップを守り切ったら、守り切った局とアガリの回数をほめる', () => {
    const records = [
        rec('東1局', [25000, 25000, 25000, 25000], [17000, 33000, 25000, 25000], { type: 'win', winner: 1, from: 0, points: 8000 }, { shanten: 0, riichi: false, mine: false, points: 8000 }),
        rec('東2局', [17000, 33000, 25000, 25000], [35000, 33000, 25000, 7000], { type: 'win', winner: 0, from: 3, points: 18000 }),
        rec('東3局', [35000, 33000, 25000, 7000], [37000, 32000, 24000, 7000], { type: 'win', winner: 0, from: null, points: 2000 }),
        rec('東4局', [37000, 32000, 24000, 7000], [37000, 32000, 24000, 7000], { type: 'draw', tenpai: [] }),
    ];
    const r = hanchanReview(records, records.at(-1).after, NAMES);
    assert.match(r.lessons[0], /東3局からトップを守り切りました。その間に自分で 1 回アガって/);
    assert.deepEqual(r.rows.map((x) => x.rank), [4, 1, 1, 1]);
    assert.deepEqual(r.rows.map((x) => x.delta), [-8000, 18000, 2000, 0]);
});

test('アガリが1回もなければ、次のテーマはスピードにする', () => {
    const records = [rec('東1局', [25000, 25000, 25000, 25000], [25000, 33000, 25000, 17000], { type: 'win', winner: 1, from: 3, points: 8000 })];
    assert.match(hanchanReview(records, records[0].after, NAMES).theme, /^スピード/);
});

test('リーチのない相手への1シャンテンからの放銃には、リーチ向けのオリ基準を言わない', () => {
    const records = [rec('東1局', [25000, 30000, 23000, 22000], [22000, 30000, 26000, 22000], { type: 'win', winner: 2, from: 0, points: 3000 }, { shanten: 1, riichi: false, mine: false, points: 3000 })];
    const lessons = hanchanReview(records, records[0].after, NAMES).lessons;
    assert.ok(lessons.some((l) => /リーチのない相手への放銃/.test(l)));
    assert.ok(!lessons.some((l) => /8枚未満/.test(l)));
});

test('テンパイで流局してリーチ棒の分だけ減った局を、ノーテン罰符とは言わない', () => {
    const records = [rec('東1局', [25000, 25000, 24000, 24000], [24000, 25000, 24000, 24000], { type: 'draw', tenpai: [0, 1, 2, 3] })];
    const lessons = hanchanReview(records, records[0].after, NAMES).lessons;
    assert.ok(lessons.some((l) => /東1局のリーチ棒（1,000点）がなければ/.test(l)));
    assert.ok(!lessons.some((l) => /ノーテン罰符/.test(l)));
});

test('失点を取り消して同点になるなら、席順で上に立てるので順位が上がったとみなす', () => {
    const records = [rec('東1局', [25000, 27000, 24000, 24000], [22000, 25000, 24000, 29000], { type: 'win', winner: 3, from: null, points: 5000 })];
    assert.ok(hanchanReview(records, records[0].after, NAMES).lessons.some((l) => /がなければ、3位/.test(l)));
});

test('トップを守り切った区間に放銃があれば、放銃なしとは言わない', () => {
    const records = [
        rec('東1局', [25000, 25000, 25000, 25000], [33000, 17000, 25000, 25000], { type: 'win', winner: 0, from: 1, points: 8000 }),
        rec('東2局', [33000, 17000, 25000, 25000], [31000, 17000, 27000, 25000], { type: 'win', winner: 2, from: 0, points: 2000 }, { shanten: 0, riichi: false, mine: false, points: 2000 }),
        rec('東3局', [31000, 17000, 27000, 25000], [31000, 17000, 27000, 25000], { type: 'draw', tenpai: [] }),
    ];
    assert.match(hanchanReview(records, records.at(-1).after, NAMES).lessons[0], /放銃 1 回はリードの内側/);
});
