import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerLabel, createQuestion, makeChoices, paymentSteps } from './quiz-gen.js';
import { evaluateWin, payment } from './score.js';
import { EAST, KINDS, createRng, parseTiles, toCounts } from './tiles.js';

const ctxOf = (over = {}) => ({ tsumo: false, riichi: false, ippatsu: false, last: false, dealer: false, seatWind: EAST + 2, roundWind: EAST, dora: [], ura: [], ...over });

test('符の内訳は、副底・門前ロン・刻子・待ちを並べ、合計を切り上げると符になる', () => {
    const r = evaluateWin(toCounts(parseTiles('13m456p789s777z2z2z')).map((n, t) => n + (t === 1 ? 1 : 0)), ctxOf({ winTile: 1 }));
    assert.deepEqual(r.fuParts, [
        ['副底', 20],
        ['門前ロン', 10],
        ['中の暗刻', 8],
        ['嵌張待ち', 2],
    ]);
    assert.equal(r.fu, 40);
});

test('ロンで完成したシャンポンの刻子は明刻として数える', () => {
    const r = evaluateWin(toCounts(parseTiles('234m456p678s555m11p')), ctxOf({ winTile: 4, riichi: true }));
    assert.ok(r.fuParts.some(([label, fu]) => label === '5萬の明刻（ロンで明刻扱い）' && fu === 2));
});

test('平和ツモの符は内訳も20符だけになる', () => {
    const r = evaluateWin(toCounts(parseTiles('234m456p678s22m567s')), ctxOf({ tsumo: true, winTile: 22 }));
    assert.deepEqual(r.fuParts, [['平和ツモ', 20]]);
});

test('答えの表記は、ロンは合計、子のツモは子・親の払い、親のツモはオール', () => {
    const pay = payment(3, 30, false);
    assert.equal(answerLabel(pay, { tsumo: false, dealer: false }), '3,900点');
    assert.equal(answerLabel(pay, { tsumo: true, dealer: false }), '1,000・2,000点');
    assert.equal(answerLabel(payment(3, 30, true), { tsumo: true, dealer: true }), '2,000点オール');
});

test('出題される手は14枚のアガリ形で、役満を含まず、正解を含む異なる4つの選択肢がある', () => {
    const rng = createRng(42);
    for (let i = 0; i < 300; i++) {
        const q = createQuestion(rng);
        assert.equal(q.hand.length + 1 + q.melds.length * 3, 14);
        const counts = new Array(KINDS).fill(0);
        for (const t of [...q.hand, q.winTile, ...q.melds.flatMap((m) => m.tiles), ...q.ctx.dora]) counts[t]++;
        assert.ok(counts.every((n) => n <= 4));
        assert.ok(q.result.han < 13);
        assert.equal(q.choices.length, 4);
        assert.equal(new Set(q.choices).size, 4);
        assert.ok(q.choices.includes(q.answer));
        assert.equal(q.answer, answerLabel(q.result.pay, q.ctx));
    }
});

test('出題される手の符の内訳は、合計を10符単位に切り上げると符になる', () => {
    const rng = createRng(7);
    for (let i = 0; i < 300; i++) {
        const { result, ctx } = createQuestion(rng);
        const raw = result.fuParts.reduce((s, [, fu]) => s + fu, 0);
        if (raw === 25) assert.equal(result.fu, 25);
        else if (ctx.melds.length && !ctx.tsumo && raw === 20) assert.equal(result.fu, 30);
        else assert.equal(result.fu, Math.ceil(raw / 10) * 10);
    }
});

test('点数の求め方は、基本点・ロンの倍率・100点単位の切り上げの順に示す', () => {
    const r = { han: 3, fu: 30, pay: payment(3, 30, false) };
    assert.deepEqual(paymentSteps(r, { tsumo: false, dealer: false }), ['基本点 = 30符 × 2<sup>3+2</sup> = 960', '子のロンは基本点 × 4 = 3,840 → 100点単位に切り上げて 3,900点']);
});

test('子のツモの満貫は、子が2,000点・親が4,000点を払う', () => {
    const r = { han: 5, fu: 30, pay: payment(5, 30, false) };
    assert.deepEqual(paymentSteps(r, { tsumo: true, dealer: false }), ['5翻なので符に関係なく満貫。基本点は 2,000', '子のツモは子2人が基本点 × 1 = 2,000点、親が基本点 × 2 = 4,000点']);
});

test('満貫未満の翻数でも基本点が2,000を超えれば満貫とし、払いは基本点2,000から出す', () => {
    const r = { han: 4, fu: 40, pay: payment(4, 40, true) };
    assert.deepEqual(paymentSteps(r, { tsumo: false, dealer: true }), ['40符 × 2<sup>4+2</sup> = 2,560 が2,000を超えるので満貫。基本点は 2,000', '親のロンは基本点 × 6 = 12,000点']);
});

test('三倍満でも異なる4つの選択肢が出る', () => {
    const r = { han: 12, fu: 40, pay: payment(12, 40, false) };
    assert.equal(new Set(makeChoices(createRng(1), r, { tsumo: false, dealer: false }).choices).size, 4);
});

const formSum = ({ blocks, base }) => base.reduce((s, [, fu]) => s + fu, 0) + blocks.reduce((s, b) => s + b.fu + (b.wait?.fu ?? 0), 0);

test('手牌の形ごとの符は、面子・雀頭・待ちに分かれ、合計が符の内訳と一致する', () => {
    const r = evaluateWin(toCounts(parseTiles('13m456p789s777z2z2z')).map((n, t) => n + (t === 1 ? 1 : 0)), ctxOf({ winTile: 1 }));
    const { blocks, base } = r.form;
    assert.deepEqual(base.map(([n, fu]) => [n, fu]), [['副底', 20], ['門前ロン', 10]]);
    assert.deepEqual(blocks.map((b) => [b.kind, b.fu]), [['雀頭', 0], ['順子', 0], ['順子', 0], ['順子', 0], ['暗刻', 8]]);
    const win = blocks.find((b) => b.wait);
    assert.deepEqual(win.tiles, [0, 1, 2]);
    assert.deepEqual(win.wait, { name: '嵌張待ち', fu: 2, winAt: 1 });
    assert.equal(formSum(r.form), 40);
});

test('出題される手の、形ごとの符の合計は、符の内訳の合計と一致する', () => {
    const rng = createRng(11);
    for (let i = 0; i < 300; i++) {
        const { result } = createQuestion(rng);
        assert.equal(formSum(result.form), result.fuParts.reduce((s, [, fu]) => s + fu, 0));
        assert.equal(result.form.blocks.filter((b) => b.wait).length, 1);
    }
});
