import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWalker, seeded } from '../shared/grid.js';
import { BASE, BRICK, EMPTY, SIZE, SPAWNS, START, STEEL, createMap, createWorld, step, tile } from './logic.js';

const idle = { dir: null, pressed: false, action: false };
const run = (world, input, sec) => {
    const events = [];
    for (let i = 0; i < sec * 60; i++) events.push(...step(world, input, 1 / 60));
    return events;
};
const arena = () => {
    const world = createWorld(() => 0.5);
    world.tiles.fill(EMPTY);
    world.queue = [];
    world.foes = [createWalker(12, 0, 0, { kind: 'normal', hp: 1, wait: 999, reload: 999 })];
    world.safe = 0;
    return world;
};

test('地図は出現場所と開始地点があいていて、基地まで届く', () => {
    for (let seed = 0; seed < 200; seed++) {
        const world = { tiles: createMap(seeded(seed)) };
        for (const { x, y } of [...SPAWNS, START]) assert.equal(tile(world, x, y), EMPTY);
    }
});

test('弾はレンガをこわすが、鉄はこわせない', () => {
    for (const [kind, after] of [[BRICK, EMPTY], [STEEL, STEEL]]) {
        const world = arena();
        world.tiles[9 * SIZE + START.x] = kind;
        run(world, { ...idle, pressed: true }, 1 / 60);
        run(world, idle, 1);
        assert.equal(tile(world, START.x, 9), after);
    }
});

test('かたい敵は 3 発で倒れる', () => {
    const world = arena();
    world.foes.push(createWalker(START.x, 8, 0, { kind: 'heavy', hp: 3, wait: 999, reload: 999 }));
    const events = run(world, { ...idle, action: true }, 2.5);
    assert.equal(events.filter((e) => e.type === 'defeat').length, 1);
    assert.equal(world.score, 400);
});

test('自分の弾では基地がこわれず、敵の弾 3 発で終わる', () => {
    const world = arena();
    const shot = (mine) => world.shots.push({ x: BASE.x, y: BASE.y - 2, dir: 'down', mine });
    shot(true);
    run(world, idle, 0.5);
    assert.equal(world.baseHp, 3);
    for (let i = 0; i < 3; i++) {
        shot(false);
        run(world, idle, 0.5);
    }
    run(world, idle, 2);
    assert.equal(world.status, 'over');
});

test('向かい合った弾は打ち消し合う', () => {
    const world = arena();
    world.shots = [{ x: 8, y: 9, dir: 'up', mine: true }, { x: 8, y: 5, dir: 'down', mine: false }];
    const events = run(world, idle, 0.5);
    assert.ok(events.some((e) => e.type === 'cancel'));
    assert.equal(world.shots.length, 0);
});

test('敵を全部倒すと次のステージへ進む', () => {
    const world = arena();
    world.foes = [];
    run(world, idle, 2);
    assert.equal(world.stage, 1);
});

test('車どうしは重ならない', () => {
    const world = createWorld(seeded(9));
    for (let i = 0; i < 60 * 90 && world.status === 'play'; i++) {
        step(world, { ...idle, dir: ['up', 'left', 'right', 'down'][Math.floor(i / 40) % 4], action: true }, 1 / 60);
        const cells = world.foes.map((f) => `${f.x},${f.y}`);
        assert.equal(new Set(cells).size, cells.length);
    }
});

test('基地の隣に着いた敵は基地をねらい、放っておくと負ける', () => {
    const world = arena();
    world.foes = [createWalker(BASE.x, BASE.y - 1, 1.7, { kind: 'normal', hp: 1, wait: 0, reload: 1, face: 'left' })];
    run(world, idle, 20);
    assert.equal(world.status, 'over');
    assert.equal(world.baseHp, 0);
});

test('出現場所に自分がいても、別の場所から敵が出てくる', () => {
    const world = arena();
    world.queue = [{ kind: 'normal', carries: false }];
    Object.assign(world.player, SPAWNS[world.spawned]);
    run(world, idle, 1.5);
    assert.equal(world.queue.length, 0);
});
