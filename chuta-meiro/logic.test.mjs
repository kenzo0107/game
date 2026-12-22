import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIRS, createWalker, distances, seeded } from '../shared/grid.js';
import { COLS, HOME, ROWS, START, createMaze, createWorld, isWall, loadStage, step } from './logic.js';
import { PALETTE } from '../shared/pixel.js';
import { SPRITES } from './sprites.js';

const run = (world, dir, sec) => {
    const events = [];
    for (let i = 0; i < sec * 60; i++) events.push(...step(world, { dir }, 1 / 60));
    return events;
};

test('迷路は左右対称で、行き止まりがなく、すべての道がつながっている', () => {
    for (let seed = 0; seed < 200; seed++) {
        const maze = createMaze(seeded(seed));
        const open = (x, y) => !maze[y][x];
        const reach = distances(COLS, ROWS, START, open);
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                assert.equal(maze[y][x], maze[y][COLS - 1 - x]);
                if (maze[y][x]) continue;
                assert.ok(x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1);
                assert.ok(reach(x, y) >= 0, `seed ${seed} ${x},${y}`);
                assert.ok(Object.values(DIRS).filter(([dx, dy]) => open(x + dx, y + dy)).length >= 2, `seed ${seed} 行き止まり ${x},${y}`);
            }
        }
    }
});

test('かけらと はっぱは道の上だけに置かれる', () => {
    const world = createWorld(() => 0.5);
    for (let stage = 0; stage < 30; stage++) {
        loadStage(world, stage);
        for (const cell of [...world.crumbs, ...world.powers]) assert.ok(!isWall(world, cell % COLS, Math.floor(cell / COLS)));
    }
});

test('かけらを食べると得点になる', () => {
    const world = createWorld(() => 0.5);
    world.cats = [];
    run(world, 'left', 0.3);
    assert.ok(world.score >= 10);
});

test('はっぱで ねこが眠り、さわると得点、ふだんは さわるとやられる', () => {
    const world = createWorld(() => 0.5);
    world.safe = 0;
    world.cats = [createWalker(START.x, START.y, 0, { kind: 'chase', wait: 0, sleep: 3 })];
    run(world, null, 0.1);
    assert.equal(world.score, 200);
    assert.deepEqual([world.cats[0].x, world.cats[0].y], [HOME.x, HOME.y]);
    world.cats = [createWalker(START.x, START.y, 0, { kind: 'chase', wait: 0, sleep: 0 })];
    run(world, null, 0.1);
    assert.equal(world.lives, 2);
    assert.equal(world.status, 'down');
});

test('全部食べると次のステージへ進む', () => {
    const world = createWorld(() => 0.5);
    world.cats = [];
    world.crumbs = new Set([START.y * COLS + START.x - 1]);
    world.powers = new Set();
    run(world, 'left', 2.5);
    assert.equal(world.stage, 1);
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
