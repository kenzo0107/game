import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, cpuMove, initialState, landing, moves, winner, winningLine } from './logic.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const playCols = (cols) => cols.reduce(apply, initialState());

function playOut(first, levels, random) {
    let state = initialState(first);
    while (winner(state) === null) state = apply(state, cpuMove(state, levels[state.turn], random));
    return winner(state);
}

test('石は列のいちばん下から積み上がる', () => {
    assert.equal(landing(initialState().board, 0), 35);
    assert.equal(landing(playCols([0]).board, 0), 28);
});

test('いっぱいの列には落とせない', () => {
    assert.ok(!moves(playCols([0, 0, 0, 0, 0, 0])).includes(0));
});

test('縦・横・両方の斜めで 4 つ並ぶと勝ち', () => {
    assert.equal(winner(playCols([0, 1, 0, 1, 0, 1, 0])), 'a');
    assert.equal(winner(playCols([0, 0, 1, 1, 2, 2, 3])), 'a');
    assert.equal(winner(playCols([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3])), 'a');
    assert.equal(winner(playCols([6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3])), 'a');
});

test('右端と左端をまたいだ並びは 4 つと数えない', () => {
    const { board } = initialState();
    for (const i of [33, 34, 35, 36]) board[i] = 'a';
    assert.equal(winningLine({ board, last: 36 }), null);
});

test('ふつう・つよいは、勝てる手を選び、なければ相手の 4 つ目を止める', () => {
    for (const level of ['normal', 'hard']) {
        assert.equal(cpuMove(playCols([0, 1, 0, 1, 0, 1]), level, seeded(1)), 0);
        assert.equal(cpuMove(playCols([0, 1, 0, 1, 0]), level, seeded(1)), 0);
    }
});

test('つよいは、ふつうに 10 戦 8 勝以上する', () => {
    const random = seeded(11);
    let wins = 0;
    for (let i = 0; i < 10; i++) wins += playOut(i % 2 ? 'a' : 'b', { a: 'normal', b: 'hard' }, random) === 'b';
    assert.ok(wins >= 8, `${wins} 勝`);
});
