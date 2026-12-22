import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWalker, distances } from '../shared/grid.js';
import { COLS, ROWS, START, createWorld, loadStage, rockAt, step } from './logic.js';
import { PALETTE } from '../shared/pixel.js';
import { SPRITES } from './sprites.js';

const run = (world, dir, sec) => {
    const events = [];
    for (let i = 0; i < sec * 60; i++) events.push(...step(world, { dir }, 1 / 60));
    return events;
};
const empty = () => Object.assign(createWorld(() => 0.5), { foes: [createWalker(0, 13, 0, { kind: 'worm', wait: 999 })], rocks: [], gems: [{ x: 10, y: 13 }], safe: 0 });

test('進んだ先の土が掘れ、宝石をとると得点になる', () => {
    const world = empty();
    world.gems.push({ x: START.x + 1, y: START.y });
    const events = run(world, 'right', 0.5);
    assert.ok(events.some((e) => e.type === 'dig'));
    assert.equal(world.score, 50);
});

test('下を掘られた岩は少し待ってから落ち、下の敵をつぶす', () => {
    const world = empty();
    world.rocks = [{ x: 2, y: 4, state: 'rest', t: 0, crushed: 0 }];
    for (const y of [5, 6, 7]) world.dirt[y * COLS + 2] = 0;
    world.foes.push(createWalker(2, 7, 0, { kind: 'worm', wait: 999 }));
    run(world, null, 0.5);
    assert.equal(world.foes.length, 2);
    const events = run(world, null, 1);
    assert.equal(world.foes.length, 1);
    assert.ok(events.some((e) => e.type === 'crush' && e.score === 200));
    assert.equal(world.rocks.length, 0);
});

test('落ちてきた岩に当たるとやられる', () => {
    const world = empty();
    world.rocks = [{ x: START.x, y: START.y - 1, state: 'rest', t: 0, crushed: 0 }];
    run(world, null, 1);
    assert.equal(world.lives, 2);
});

test('岩のあるマスには進めない', () => {
    const world = empty();
    world.rocks = [{ x: START.x + 1, y: START.y, state: 'rest', t: 0, crushed: 0 }];
    run(world, 'right', 0.5);
    assert.equal(world.player.x, START.x);
});

test('敵に触れると残りが減り、なくなると終わる', () => {
    const world = empty();
    world.lives = 1;
    world.foes = [createWalker(START.x, START.y, 0, { kind: 'worm', wait: 999 })];
    run(world, null, 2);
    assert.equal(world.status, 'over');
});

test('どのステージも、岩を動かさずにすべての宝石へ届く', () => {
    const world = createWorld(() => 0.5);
    for (let stage = 0; stage < 40; stage++) {
        loadStage(world, stage);
        const reach = distances(COLS, ROWS, START, (x, y) => !rockAt(world, x, y));
        for (const gem of world.gems) assert.ok(reach(gem.x, gem.y) >= 0, `stage ${stage}`);
        for (const rock of world.rocks) assert.ok(!world.gems.some((g) => g.x === rock.x && g.y === rock.y));
    }
});

test('ドット絵は 12×12 で、色がすべて定義されている', () => {
    for (const [name, rows] of Object.entries(SPRITES)) {
        assert.equal(rows.length, 12, name);
        for (const row of rows) {
            assert.equal(row.length, 12, `${name}: ${row}`);
            for (const key of row) assert.ok(key === '.' || PALETTE[key], `${name}: ${key}`);
        }
    }
});
