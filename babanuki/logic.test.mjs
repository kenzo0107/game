import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deal, discardPairs, draw, nextActive, target } from './logic.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const card = (rank, suit = '♠') => ({ rank, suit });

test('同じ数字は 2 枚ずつ捨て、3 枚なら 1 枚残る', () => {
    assert.deepEqual(discardPairs([card(3), card(5), card(3, '♥')]).map((c) => c.rank), [5]);
    assert.deepEqual(discardPairs([card(3), card(3, '♥'), card(3, '♦')]).map((c) => c.rank), [3]);
});

test('ババは捨てられずに残る', () => {
    assert.deepEqual(discardPairs([card(0, null), card(2), card(2, '♥')]).map((c) => c.rank), [0]);
});

test('引いた札で組ができると両方なくなり、できなければ手札に加わる', () => {
    const state = { hands: [[card(4)], [card(4, '♥'), card(0, null)], [card(9)]], turn: 0, ranking: [], over: false };
    const made = draw(state, 0);
    assert.equal(made.pair.rank, 4);
    assert.deepEqual(made.state.ranking, [0]);
    assert.equal(made.state.turn, 1);
    const joker = draw(state, 1);
    assert.equal(joker.pair, null);
    assert.equal(joker.state.hands[0].length, 2);
});

test('あがった人はとばして、次に札を持つ人から引く', () => {
    assert.equal(nextActive([[card(1)], [], [card(1)]], 0), 2);
    assert.equal(target({ hands: [[card(1)], [], [card(1)]], turn: 2 }), 0);
});

test('最後まで進めると全員に順位がつき、ババを持つ人が最下位になる', () => {
    for (const players of [2, 3, 4]) {
        for (let seed = 1; seed <= 100; seed++) {
            const random = seeded(seed);
            let state = deal(players, random);
            while (!state.over) state = draw(state, Math.floor(random() * state.hands[target(state)].length), random).state;
            assert.deepEqual([...state.ranking].sort(), Array.from({ length: players }, (_, i) => i));
            assert.deepEqual(state.hands[state.ranking.at(-1)].map((c) => c.rank), [0]);
        }
    }
});
