import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seeded } from '../shared/grid.js';
import { COLS, HEIGHT, PADDLE_Y, STAGES, WIDTH, createWorld, loadStage, step } from './logic.js';

const idle = { dir: null, pressed: false, pointerX: null };

test('どのステージも横 10 マスで、こわせるブロックがある', () => {
    for (const rows of STAGES) {
        for (const row of rows) assert.match(row, /^[.1-5HX]{10}$/);
        assert.equal(rows[0].length, COLS);
        assert.match(rows.join(''), /[1-5H]/);
    }
});

test('発射するまで球はバーの上にある', () => {
    const world = createWorld(() => 0.5);
    step(world, { ...idle, pointerX: 60 }, 1 / 60);
    assert.equal(world.balls[0].x, 60);
    step(world, { ...idle, pointerX: 60, pressed: true }, 1 / 60);
    step(world, { ...idle, pointerX: 60 }, 1 / 60);
    assert.ok(world.balls[0].y < PADDLE_Y - 4);
});

test('かたいブロックは 2 回でこわれ、鉄のブロックはこわれない', () => {
    const world = createWorld(() => 0.5);
    world.bricks = [{ x: 96, y: 100, kind: 'hard', hp: 2, color: 0 }, { x: 0, y: 0, kind: 'steel', hp: 1, color: 0 }, { x: 200, y: 30, kind: 'plain', hp: 1, color: 1 }];
    const shoot = (x, y) => {
        world.balls = [{ x, y, vx: 0, vy: -170, stuck: false }];
        for (let i = 0; i < 20; i++) step(world, idle, 1 / 60);
    };
    shoot(108, 125);
    assert.equal(world.bricks.length, 3);
    shoot(108, 125);
    assert.equal(world.bricks.length, 2);
    shoot(12, 30);
    assert.equal(world.bricks.length, 2);
});

test('球を全部落とすと残りが減る', () => {
    const world = createWorld(() => 0.5);
    world.balls = [{ x: 10, y: HEIGHT, vx: 0, vy: 200, stuck: false }];
    for (let i = 0; i < 10; i++) step(world, idle, 1 / 60);
    assert.equal(world.lives, 2);
});

test('球を追い続ければ全ステージをクリアでき、球は画面の外へ出ない', () => {
    const random = seeded(5);
    const world = createWorld(random);
    for (let stage = 0; stage < STAGES.length; stage++) {
        loadStage(world, stage);
        world.lives = 99;
        let frames = 0;
        while (world.stage === stage) {
            const ball = world.balls.reduce((a, b) => (b.y > a.y ? b : a), world.balls[0] ?? { x: 0, y: 0 });
            const aim = Math.sin(frames / 47) * 18;
            step(world, { dir: null, pressed: true, pointerX: ball.x + aim }, 1 / 60);
            for (const b of world.balls) assert.ok(b.x >= 0 && b.x <= WIDTH && b.y >= 0 && Number.isFinite(b.vx));
            frames += 1;
            assert.ok(frames < 60 * 600, `stage ${stage} が 10 分で終わらない（残り ${world.bricks.length}）`);
        }
    }
});
