import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, canDrop, cpuMove, destinations, inCheck, initialState, isRepetition, moves, winner } from './logic.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const at = (pieces, turn = 'a') => {
    const state = initialState(turn);
    state.board.fill(null);
    for (const [i, side, type] of pieces) state.board[i] = { side, type };
    return state;
};

test('ならべ方は 180 度回すと相手と同じになる', () => {
    const { board } = initialState();
    for (const [i, piece] of board.entries()) assert.equal(piece?.type, board[board.length - 1 - i]?.type);
});

test('ほしは前に 1 マスだけ進み、相手側では向きが逆になる', () => {
    const { board } = at([[13, 'a', 'star'], [5, 'b', 'star']]);
    assert.deepEqual(destinations(board, 13), [9]);
    assert.deepEqual(destinations(board, 5), [9]);
});

test('とった駒は持ち駒になり、ながれぼしは ほしに戻る', () => {
    const next = apply(at([[17, 'a', 'sun'], [2, 'b', 'sun'], [12, 'b', 'shooting'], [16, 'a', 'rocket']]), { from: 16, to: 12 });
    assert.equal(next.hands.a.star, 1);
    assert.equal(next.board[12].type, 'rocket');
});

test('ほしは奥の段に着くと ながれぼしになり、奥の段には打てない', () => {
    const state = at([[17, 'a', 'sun'], [2, 'b', 'sun'], [4, 'a', 'star']]);
    assert.equal(apply(state, { from: 4, to: 0 }).board[0].type, 'shooting');
    assert.equal(canDrop(state.board, 'a', 'star', 0), false);
    assert.equal(canDrop(state.board, 'a', 'star', 16), true);
    assert.equal(canDrop(state.board, 'b', 'star', 16), false);
});

test('打つと持ち駒が減り、駒のあるマスには打てない', () => {
    const state = at([[17, 'a', 'sun'], [2, 'b', 'sun']]);
    state.hands.a.moon = 1;
    const drops = moves(state).filter(({ drop }) => drop);
    assert.equal(drops.length, 18);
    assert.equal(apply(state, { drop: 'moon', to: 9 }).hands.a.moon, 0);
});

test('相手の たいようをとると勝ち', () => {
    assert.equal(winner(apply(at([[17, 'a', 'sun'], [2, 'b', 'sun'], [6, 'a', 'rocket']]), { from: 6, to: 2 })), 'a');
});

test('たいようが奥の段に着くと勝ち。ただし次にとられる場所では勝ちにならない', () => {
    assert.equal(winner(apply(at([[4, 'a', 'sun'], [14, 'b', 'sun']]), { from: 4, to: 0 })), 'a');
    assert.equal(winner(apply(at([[4, 'a', 'sun'], [14, 'b', 'sun'], [1, 'b', 'rocket']]), { from: 4, to: 0 })), null);
});

test('とられる場所で奥の段に着いても、相手がとらなければ勝ちになる', () => {
    const arrived = apply(at([[4, 'a', 'sun'], [11, 'b', 'sun'], [1, 'b', 'rocket']]), { from: 4, to: 0 });
    assert.equal(winner(apply(arrived, { from: 11, to: 7 })), 'a');
    assert.equal(winner(apply(arrived, { from: 1, to: 0 })), 'b');
});

test('たいようが次にとられる位置にあれば王手', () => {
    assert.equal(inCheck(at([[17, 'a', 'sun'], [2, 'b', 'sun'], [6, 'a', 'rocket']]), 'b'), true);
    assert.equal(inCheck(initialState(), 'a'), false);
});

test('同じ局面が 3 回目で引き分けになる', () => {
    assert.equal(isRepetition(['x', 'y', 'x']), false);
    assert.equal(isRepetition(['x', 'y', 'x', 'y', 'x']), true);
});

test('ふつう・つよいは、たいようをとれるならとる', () => {
    const state = at([[17, 'a', 'sun'], [2, 'b', 'sun'], [6, 'a', 'rocket']]);
    for (const level of ['normal', 'hard']) assert.deepEqual(cpuMove(state, level, seeded(1)), { from: 6, to: 2 });
});

test('つよいは、ふつうに 10 戦で勝ち越す', () => {
    const random = seeded(5);
    const levels = { a: 'normal', b: 'hard' };
    const result = { a: 0, b: 0, draw: 0 };
    for (let i = 0; i < 10; i++) {
        let state = initialState(i % 2 ? 'a' : 'b');
        for (let n = 0; n < 200 && !winner(state); n++) state = apply(state, cpuMove(state, levels[state.turn], random));
        result[winner(state) ?? 'draw'] += 1;
    }
    assert.ok(result.b > result.a, JSON.stringify(result));
});
