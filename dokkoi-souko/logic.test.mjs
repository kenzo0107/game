import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from './levels.js';
import { isSolved, move, parseLevel, pathTo, rank, stuckBoxes } from './logic.js';
import { solvePushes } from './solver.mjs';

const corridor = () => parseLevel(['#######', '#@ $ .#', '#######']);

test('あるくと ほすうだけ ふえ、にもつを おすと おした かずも ふえる', () => {
    const { level, state } = corridor();
    const walked = move(level, state, 'right');
    assert.deepEqual([walked.moves, walked.pushes, walked.pushed], [1, 0, null]);
    const pushed = move(level, walked, 'right');
    assert.deepEqual([pushed.moves, pushed.pushes], [2, 1]);
    assert.deepEqual(pushed.pushed, { from: 10, to: 11 });
});

test('かべには すすめない', () => {
    const { level, state } = corridor();
    assert.equal(move(level, state, 'left'), null);
    assert.equal(move(level, state, 'up'), null);
});

test('にもつの さきが かべや にもつだと おせない', () => {
    const { level, state } = parseLevel(['######', '#@$$.#', '#   .#', '######']);
    assert.equal(move(level, state, 'right'), null);
    const wall = parseLevel(['#####', '#@ $#', '#  .#', '#####']);
    const next = move(wall.level, move(wall.level, wall.state, 'right'), 'right');
    assert.equal(next, null);
});

test('にもつが ぜんぶ ゴールに のると クリア', () => {
    const { level, state } = corridor();
    const s1 = move(level, move(level, state, 'right'), 'right');
    assert.equal(isSolved(level, s1), false);
    assert.equal(isSolved(level, move(level, s1, 'right')), true);
});

test('かどに はまった にもつは うごかせないと わかる', () => {
    const { level, state } = parseLevel(['#####', '#$  #', '# @.#', '#####']);
    assert.deepEqual(stuckBoxes(level, state), [6]);
    const onGoal = parseLevel(['#####', '#*  #', '# @ #', '#####']);
    assert.deepEqual(stuckBoxes(onGoal.level, onGoal.state), []);
});

test('タップした ゆかまで にもつを よけて あるく みちを さがす', () => {
    const { level, state } = parseLevel(['######', '#@$  #', '#  # #', '#   .#', '######']);
    const path = pathTo(level, state, 9);
    assert.ok(path);
    let s = state;
    for (const dir of path) {
        s = move(level, s, dir);
        assert.equal(s.pushes, 0);
    }
    assert.equal(s.player, 9);
    assert.equal(pathTo(level, state, 0), null);
});

test('さいしょうの おした かずなら ほし3つ', () => {
    assert.equal(rank(10, 10), 3);
    assert.equal(rank(13, 10), 2);
    assert.equal(rank(14, 10), 1);
});

test('どの ステージも とけて、記録した さいしょう おした かずが ただしい', () => {
    LEVELS.forEach(({ map, best }, i) => {
        const { level, state } = parseLevel(map);
        assert.equal(isSolved(level, state), false, `STAGE ${i + 1} が はじめから クリアしている`);
        assert.equal(solvePushes(level, state), best, `STAGE ${i + 1}`);
    });
});

test('ステージは だんだん むずかしく なる', () => {
    const bests = LEVELS.map((l) => l.best);
    assert.deepEqual(bests, [...bests].sort((a, b) => a - b));
});

test('さいしょの 18 ステージは にもつ 3こまで、おす かず 6かいまでで とける', () => {
    LEVELS.slice(0, 18).forEach(({ map, best }, i) => {
        const { state } = parseLevel(map);
        assert.ok(state.boxes.length <= 3, `STAGE ${i + 1}`);
        assert.ok(best <= 6, `STAGE ${i + 1}`);
    });
});
