import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BODY, GRIP_MAX, createWorld, loadStage, step } from './logic.js';
import { STAGES } from './stages.js';

const DT = 1 / 60;
const idle = { dir: null, action: false, pressed: false };
const run = (world, input, sec) => {
    const events = [];
    for (let i = 0; i < sec * 60; i++) events.push(...step(world, input, DT));
    return events;
};
const arena = (...parts) => {
    const world = createWorld();
    world.parts = [{ kind: 'block', x: 0, y: 220, w: 200 }, ...parts];
    return world;
};
const types = (events) => events.map((e) => e.type);

const MOVES = ['right', null, 'left'].flatMap((dir) => [{ dir, jump: false }, { dir, jump: true }]);
const HOLD_TICKS = 8;
const BEAM = 300;

function solve(stage) {
    const first = createWorld();
    loadStage(first, stage);
    let beam = [first];
    for (let depth = 0; depth < 600 && beam.length; depth++) {
        const seen = new Map();
        for (const world of beam) {
            for (const { dir, jump } of MOVES) {
                const next = structuredClone(world);
                for (let i = 0; i < HOLD_TICKS && next.status === 'play'; i++) step(next, { dir, action: jump, pressed: jump && i === 0 }, DT);
                if (next.status === 'clear') return true;
                if (next.status !== 'play') continue;
                const { x, y, vy, hang } = next.player;
                const id = [Math.round(x / 8), Math.round(y / 8), Math.round(vy / 80), hang ? 1 : 0].join();
                if (!seen.has(id)) seen.set(id, next);
            }
        }
        const ranked = [...seen.values()].sort((a, b) => b.player.x - a.player.x);
        // 進んだ順だけで残すと、足場を待つ手が捨てられて動く足場の手前で行きづまる
        const spread = ranked.filter((_, i) => i % Math.ceil(ranked.length / (BEAM / 2)) === 0);
        beam = [...new Set([...ranked.slice(0, BEAM / 2), ...spread])];
    }
    return false;
}

STAGES.forEach((data, i) => {
    for (const lap of [0, 3]) {
        test(`${data.name}（${lap + 1}周目）は 落ちずに 時間内に ゴールできる`, () => {
            assert.ok(solve(i + lap * STAGES.length));
        });
    }
});

test('長押しすると 短押しより 高く とぶ', () => {
    const peak = (hold) => {
        const world = arena();
        run(world, idle, 0.1);
        step(world, { dir: null, action: true, pressed: true }, DT);
        let top = world.player.y;
        for (let i = 0; i < 40; i++) {
            step(world, { dir: null, action: hold, pressed: false }, DT);
            top = Math.min(top, world.player.y);
        }
        return 220 - top;
    };
    assert.ok(peak(true) > peak(false) + 20);
});

test('落ちると ライフが 減り、チェックポイントから 再開する', () => {
    const world = arena({ kind: 'flag', x: 100, y: 220 });
    world.player.x = 100;
    assert.ok(types(run(world, idle, 0.1)).includes('flag'));
    world.player.x = 190;
    world.player.y = 400;
    world.player.on = null;
    run(world, idle, 1.5);
    assert.equal(world.lives, 2);
    assert.equal(world.player.x, 100);
});

test('ぜんまいが 切れると ミスになり、巻きが 満タンに もどる', () => {
    const world = arena();
    world.time = 0.05;
    assert.ok(run(world, idle, 1.3).some((e) => e.type === 'die' && e.reason === 'time'));
    assert.ok(world.time > world.timeMax - 1);
});

test('ミスが 3回で ゲームオーバー', () => {
    const world = arena();
    for (let i = 0; i < 3; i++) {
        world.player.y = 400;
        world.player.on = null;
        run(world, idle, 1.3);
    }
    assert.equal(world.status, 'over');
});

test('まきカギを 取ると 残り時間が 増えるが、上限は 超えない', () => {
    const world = arena({ kind: 'key', x: 40, y: 205 });
    world.time = 10;
    step(world, idle, DT);
    assert.ok(world.time > 17.9);
    world.parts.push({ kind: 'key', x: 40, y: 205 });
    world.time = world.timeMax - 1;
    step(world, idle, DT);
    assert.ok(world.time <= world.timeMax);
});

test('くずれる板は 乗ると 落ち、しばらくすると もどる', () => {
    const plank = { kind: 'crumble', x: 220, y: 220, w: 44 };
    const world = arena(plank, { kind: 'block', x: 400, y: 220, w: 50 });
    world.player.x = 240;
    world.player.y = 219;
    assert.ok(types(run(world, idle, 0.7)).includes('crumble'));
    assert.ok(plank.gone > 0);
    run(world, idle, 3);
    assert.equal(plank.gone, 0);
});

test('レールに つかまり続けると 力つきて 落ちる', () => {
    const world = arena({ kind: 'rail', x: 20, y: 120, w: 100 });
    Object.assign(world.player, { x: 60, y: 120 + BODY.h, on: null });
    run(world, idle, 0.1);
    assert.equal(world.player.hang?.kind, 'rail');
    run(world, idle, GRIP_MAX + 0.1);
    assert.equal(world.player.hang, null);
});

test('木づちに 当たると はじきとばされる', () => {
    const world = arena({ kind: 'hammer', x: 50, y: 107, len: 100, amp: 0, period: 2, phase: 0 });
    world.player.x = 60;
    assert.ok(types(run(world, idle, 0.05)).includes('knock'));
    assert.ok(world.player.vx > 0);
});

test('残り時間が 少ないときに 落ちても、すぐ 時間切れに ならない', () => {
    const world = arena();
    world.time = 1;
    Object.assign(world.player, { y: 400, on: null });
    run(world, idle, 3);
    assert.equal(world.lives, 2);
    assert.ok(world.time > world.timeMax * 0.3);
});

test('レールの まんなかで ジャンプすると、同じ レールを つかみ直さない', () => {
    const world = arena({ kind: 'rail', x: 20, y: 120, w: 150 });
    Object.assign(world.player, { x: 95, y: 120 + BODY.h, on: null });
    run(world, idle, 0.1);
    const events = [...step(world, { dir: null, action: true, pressed: true }, DT), ...run(world, idle, 1)];
    assert.ok(!types(events).includes('grab'));
    assert.ok(world.player.on);
});

test('レールに つかまっていても、木づちに 当たると 落ちる', () => {
    const world = arena({ kind: 'rail', x: 20, y: 120, w: 150 }, { kind: 'hammer', x: 60, y: 33, len: 100, amp: 0, period: 2, phase: 0 });
    Object.assign(world.player, { x: 70, y: 120 + BODY.h, on: null });
    const events = types(run(world, idle, 0.3));
    assert.ok(events.includes('knock'));
    assert.equal(world.player.hang, null);
});
