import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PASS, apply, count, cpuMove, flips, initialState, legalMoves, moves, winner } from './logic.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const parse = (s) => [...s.replace(/\s/g, '')].map((c) => (c === '.' ? null : c));

function playOut(first, levels, random) {
    let state = initialState(first);
    while (winner(state) === null) state = apply(state, cpuMove(state, levels[state.turn], random));
    return winner(state);
}

test('はじめに置ける場所は 4 つ', () => {
    assert.deepEqual(legalMoves(initialState().board, 'a').sort((x, y) => x - y), [19, 26, 37, 44]);
});

test('置くとはさんだ石だけが裏返り、手番が移る', () => {
    const next = apply(initialState(), 19);
    assert.equal(count(next.board, 'a'), 4);
    assert.equal(count(next.board, 'b'), 1);
    assert.equal(next.turn, 'b');
});

test('端まで相手の石が続くだけなら裏返らない', () => {
    assert.deepEqual(flips(parse('.bbbbbbb' + '.'.repeat(56)), 0, 'a'), []);
    assert.deepEqual(flips(parse('.bbbbbba' + '.'.repeat(56)), 0, 'a'), [1, 2, 3, 4, 5, 6]);
});

test('置ける場所がなければパスになり、どちらも置けなければ石の数で決まる', () => {
    const board = parse('ab......' + '.'.repeat(56));
    assert.deepEqual(moves({ board, turn: 'b' }), [PASS]);
    assert.equal(winner({ board }), null);
    assert.equal(winner({ board: parse('aa......' + '.'.repeat(56)) }), 'a');
});

test('つよい・ふつうは、取れる角を取る', () => {
    const board = parse('.ba.....' + '........' + '...ab...' + '...ba...' + '.'.repeat(32));
    for (const level of ['normal', 'hard']) assert.equal(cpuMove({ board, turn: 'a' }, level, seeded(3)), 0);
});

test('つよいは、よわいに 10 戦 9 勝以上する', () => {
    const random = seeded(7);
    let wins = 0;
    for (let i = 0; i < 10; i++) wins += playOut(i % 2 ? 'a' : 'b', { a: 'easy', b: 'hard' }, random) === 'b';
    assert.ok(wins >= 9, `${wins} 勝`);
});
