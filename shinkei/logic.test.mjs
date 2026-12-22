import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemory, deal } from './logic.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function turnsToClear(level, random) {
    const cards = deal(10, random);
    const memory = createMemory(level, random);
    let open = [...cards.keys()];
    let turns = 0;
    while (open.length) {
        turns += 1;
        const first = memory.first(open);
        memory.see(first, cards[first].rank);
        const second = memory.second(open, first, cards[first].rank);
        memory.see(second, cards[second].rank);
        assert.notEqual(first, second);
        if (cards[first].rank !== cards[second].rank) continue;
        open = open.filter((i) => i !== first && i !== second);
        memory.forget(first);
        memory.forget(second);
    }
    return turns;
}

test('同じ数字がちょうど 2 枚ずつ、別のマークで配られる', () => {
    const cards = deal(10, seeded(2));
    assert.equal(cards.length, 20);
    for (const { rank } of cards) {
        const pair = cards.filter((c) => c.rank === rank);
        assert.equal(pair.length, 2);
        assert.notEqual(pair[0].suit, pair[1].suit);
    }
});

test('覚えた 2 枚がそろっていれば、その組をめくる', () => {
    const memory = createMemory('hard', () => 0);
    memory.see(3, 7);
    memory.see(8, 7);
    const first = memory.first([1, 3, 8]);
    assert.deepEqual([first, memory.second([1, 3, 8], first, 7)].sort(), [3, 8]);
});

test('強いほど少ない回数でとり終わる', () => {
    const random = seeded(9);
    const average = (level) => Array.from({ length: 200 }, () => turnsToClear(level, random)).reduce((a, b) => a + b) / 200;
    const [easy, normal, hard] = ['easy', 'normal', 'hard'].map(average);
    assert.ok(hard < normal && normal < easy, JSON.stringify({ easy, normal, hard }));
});
