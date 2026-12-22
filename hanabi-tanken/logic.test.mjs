import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWalker, distances } from '../shared/grid.js';
import { COLS, CRATE, FLOOR, PILLAR, ROWS, START, blastCells, createWorld, loadStage, step, tile } from './logic.js';
import { PALETTE } from '../shared/pixel.js';
import { SPRITES } from './sprites.js';

const idle = { dir: null, pressed: false };
const run = (world, input, sec) => {
    const events = [];
    for (let i = 0; i < sec * 60; i++) events.push(...step(world, input, 1 / 60));
    return events;
};
const arena = () => {
    const world = createWorld(() => 0.5);
    world.tiles = world.tiles.map((t) => (t === CRATE ? FLOOR : t));
    world.foes = [createWalker(9, 11, 0, { kind: 'slime', wait: 999 })];
    world.exit = { x: 9, y: 9, open: false };
    world.hidden = new Map();
    world.safe = 0;
    return world;
};

test('炎は柱で止まり、箱は 1 つだけこわす', () => {
    const world = arena();
    world.tiles[1 * COLS + 3] = CRATE;
    world.tiles[1 * COLS + 4] = CRATE;
    const cells = blastCells(world, { x: 1, y: 1, power: 5 });
    assert.ok(cells.some((c) => c.x === 3 && c.y === 1));
    assert.ok(!cells.some((c) => c.x === 4));
    assert.ok(cells.every((c) => tile(world, c.x, c.y) !== PILLAR));
});

test('花火のそばの花火は誘爆し、敵を倒すと扉が開く', () => {
    const world = arena();
    world.player.x = 9;
    world.player.y = 1;
    world.bombs = [{ x: 9, y: 9, fuse: 0.01, power: 2 }, { x: 9, y: 8, fuse: 9, power: 1 }];
    const events = run(world, idle, 0.3);
    assert.equal(events.filter((e) => e.type === 'boom').length, 2);
    assert.equal(world.foes.length, 0);
    assert.ok(world.exit.open);
});

test('自分の炎でもやられ、逃げれば助かる', () => {
    const stay = arena();
    step(stay, { dir: null, pressed: true }, 1 / 60);
    run(stay, idle, 2.6);
    assert.equal(stay.lives, 2);
    const flee = arena();
    step(flee, { dir: null, pressed: true }, 1 / 60);
    run(flee, { ...idle, dir: 'right' }, 0.4);
    run(flee, { ...idle, dir: 'right' }, 3);
    assert.equal(flee.lives, 3);
});

test('花火のマスには外から入れない', () => {
    const world = arena();
    world.bombs = [{ x: 2, y: 1, fuse: 9, power: 1 }];
    run(world, { ...idle, dir: 'right' }, 0.5);
    assert.equal(world.player.x, 1);
});

test('扉を通り過ぎようとしても次のステージへ進む', () => {
    const world = arena();
    world.foes = [];
    world.exit = { x: 3, y: 1, open: true };
    run(world, { ...idle, dir: 'right' }, 3);
    assert.equal(world.stage, 1);
});

test('どのステージも、箱をこわせばすべての場所へ届き、開始地点に逃げ場がある', () => {
    const world = createWorld(() => 0.5);
    for (let stage = 0; stage < 40; stage++) {
        loadStage(world, stage);
        const reach = distances(COLS, ROWS, START, (x, y) => tile(world, x, y) !== PILLAR);
        for (const spot of [world.exit, ...world.foes]) assert.ok(reach(spot.x, spot.y) >= 0);
        assert.equal(tile(world, world.exit.x, world.exit.y), CRATE);
        for (const [x, y] of [[1, 1], [2, 1], [3, 1], [1, 2], [1, 3]]) assert.equal(tile(world, x, y), FLOOR);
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
