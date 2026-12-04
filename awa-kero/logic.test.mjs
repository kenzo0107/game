import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    BUBBLE_LIFE,
    BUBBLE_R,
    CLEAR_DELAY,
    COLS,
    ENEMY_H,
    EXTEND_SCORE,
    GHOST_AT,
    HEIGHT,
    HURRY_AT,
    PLAYER_H,
    RESPAWN,
    ROWS,
    STAGES,
    TILE,
    TRAP_LIFE,
    WALL,
    WIDTH,
    chainScore,
    createWorld,
    enemySpeed,
    loadStage,
    moveBody,
    parseStage,
    popChain,
    solidAt,
    step,
    stickDirs,
} from './logic.js';

const IDLE = { left: false, right: false, jump: false, jumpPressed: false, fire: false };
const fixedRng = () => 0.99;

const run = (world, seconds, input = IDLE) => {
    const events = [];
    for (let t = 0; t < seconds; t += 1 / 60) events.push(...step(world, input, 1 / 60));
    return events;
};

const quietWorld = (stage = 0) => {
    const world = createWorld({ stage, rng: fixedRng });
    world.enemies = [];
    world.player.invuln = 0;
    return world;
};

const floorRow = ROWS - 1;
const floorY = floorRow * TILE;

test('すべてのステージは 32x26 マスで、主人公と敵の出現位置を持つ', () => {
    for (let i = 0; i < STAGES.length; i++) {
        const { rows } = STAGES[i];
        assert.equal(rows.length, ROWS);
        for (const row of rows) assert.equal(row.length, COLS);
        const parsed = parseStage(i);
        assert.ok(parsed.spawn, `${parsed.name} に主人公がいない`);
        assert.ok(parsed.enemies.length >= 4, `${parsed.name} の敵が少ない`);
    }
});

test('敵の出現位置の真下には足場がある', () => {
    for (let i = 0; i < STAGES.length; i++) {
        const world = createWorld({ stage: i });
        for (const e of parseStage(i).enemies) {
            const row = (e.y + ENEMY_H) / TILE;
            const cols = [Math.floor((e.x + 1) / TILE), Math.floor((e.x + 10) / TILE)];
            assert.ok(cols.some((c) => solidAt(world, c, row)), `${world.name} (${e.x}, ${e.y})`);
        }
    }
});

test('落ちた体は床に着地して止まる', () => {
    const world = quietWorld();
    const p = world.player;
    p.y = floorY - PLAYER_H - 30;
    run(world, 1);
    assert.equal(p.y, floorY - PLAYER_H);
    assert.ok(p.onGround);
});

test('足場は下からジャンプですり抜けて上に乗れる', () => {
    const world = quietWorld();
    const p = world.player;
    p.x = 3 * TILE;
    p.y = floorY - PLAYER_H;
    p.onGround = true;
    step(world, { ...IDLE, jumpPressed: true }, 1 / 60);
    run(world, 1.2);
    assert.equal(p.y + PLAYER_H, 20 * TILE, '1つ上の段 (20行目) に乗る');
});

test('床の穴から落ちると画面の上から出てくる', () => {
    const world = quietWorld();
    const body = { x: 15 * TILE, y: HEIGHT - 2, w: 12, h: 14, vx: 0, vy: 100 };
    moveBody(world, body, 1 / 30);
    assert.ok(body.y < 0, `y=${body.y}`);
});

test('壁より外へは歩いていけない', () => {
    const world = quietWorld();
    world.bubbles.push({ id: 1, x: WIDTH / 2, y: TILE + BUBBLE_R, vx: 0, t: 0, shoot: false, trapped: { kind: 'puni', angry: false } });
    run(world, 1, { ...IDLE, left: true });
    assert.equal(world.player.x, WALL);
    run(world, 5, { ...IDLE, right: true });
    assert.equal(world.player.x, WIDTH - WALL - world.player.w);
});

test('あわを敵に当てると閉じ込める', () => {
    const world = quietWorld();
    const p = world.player;
    world.enemies = [{ kind: 'puni', x: p.x + 30, y: p.y + 1, w: 12, h: 13, vx: 0, vy: 0, dir: 1, angry: false, onGround: true, think: 99 }];
    const events = run(world, 0.3, { ...IDLE, fire: true });
    assert.ok(events.some((e) => e.type === 'trap'));
    assert.equal(world.enemies.length, 0);
    assert.ok(world.bubbles.some((b) => b.trapped?.kind === 'puni'));
});

test('とじこめた敵は時間がたつと怒って出てくる', () => {
    const world = quietWorld();
    world.bubbles.push({ id: 1, x: 120, y: 60, vx: 0, t: 0, shoot: false, trapped: { kind: 'pyon', angry: false } });
    const events = run(world, TRAP_LIFE + 0.1);
    assert.ok(events.some((e) => e.type === 'escape'));
    assert.equal(world.enemies.length, 1);
    assert.ok(world.enemies[0].angry);
    assert.ok(enemySpeed(world, world.enemies[0]) > enemySpeed(world, { ...world.enemies[0], angry: false }));
});

test('からのあわは時間がたつと消える', () => {
    const world = quietWorld();
    world.enemies = [{ kind: 'puni', x: 200, y: 4 * TILE - ENEMY_H, w: 12, h: 13, vx: 0, vy: 0, dir: 1, angry: false, onGround: true, think: 99 }];
    world.bubbles.push({ id: 1, x: 120, y: 60, vx: 0, t: 0, shoot: false, trapped: null });
    const events = run(world, BUBBLE_LIFE + 0.1);
    assert.ok(events.some((e) => e.type === 'fizz'));
    assert.equal(world.bubbles.length, 0);
});

test('くっついたあわはまとめて割れ、閉じ込めた数が多いほど点が倍になる', () => {
    assert.deepEqual([0, 1, 2, 3].map(chainScore), [0, 1000, 3000, 7000]);
    const world = quietWorld();
    const bubble = (x, trapped) => ({ id: x, x, y: 40, vx: 0, t: 0, shoot: false, trapped: trapped ? { kind: 'puni', angry: false } : null });
    world.bubbles = [bubble(100, true), bubble(100 + BUBBLE_R * 2, true), bubble(100 + BUBBLE_R * 4, false), bubble(200, true)];
    const events = [];
    popChain(world, world.bubbles[0], events);
    assert.equal(world.bubbles.length, 1, '離れたあわは残る');
    assert.equal(world.items.length, 2);
    assert.equal(world.score, chainScore(2) + 10);
    assert.equal(events[0].trapped, 2);
});

test('ジャンプを押したまま上から乗ると、あわは割れずにはねる', () => {
    const world = quietWorld();
    const p = world.player;
    world.bubbles.push({ id: 1, x: p.x + p.w / 2, y: p.y + p.h + BUBBLE_R - 2, vx: 0, t: 0, shoot: false, trapped: null });
    p.vy = 50;
    const events = step(world, { ...IDLE, jump: true }, 1 / 60);
    assert.ok(events.some((e) => e.type === 'bounce'));
    assert.equal(world.bubbles.length, 1);
    assert.ok(p.vy < 0);
});

test('ジャンプを押さずにあわにふれると割れる', () => {
    const world = quietWorld();
    const p = world.player;
    world.bubbles.push({ id: 1, x: p.x + p.w + 4, y: p.y + p.h / 2, vx: 0, t: 0, shoot: false, trapped: { kind: 'puni', angry: false } });
    const events = step(world, IDLE, 1 / 60);
    assert.equal(events.find((e) => e.type === 'pop')?.trapped, 1);
    assert.equal(world.bubbles.length, 0);
});

test('敵にさわるとミスになり、残りがなくなるとゲームオーバー', () => {
    const world = quietWorld();
    world.lives = 0;
    const p = world.player;
    world.enemies = [{ kind: 'puni', x: p.x, y: p.y, w: 12, h: 13, vx: 0, vy: 0, dir: 1, angry: false, onGround: true, think: 99 }];
    const events = run(world, RESPAWN + 0.1);
    assert.ok(events.some((e) => e.type === 'die'));
    assert.ok(events.some((e) => e.type === 'over'));
    assert.equal(world.status, 'over');
});

test('ミスしても残りがあれば出発地点から無敵でやりなおす', () => {
    const world = quietWorld();
    const p = world.player;
    world.enemies = [{ kind: 'puni', x: p.x, y: p.y, w: 12, h: 13, vx: 0, vy: 0, dir: 1, angry: false, onGround: true, think: 99 }];
    run(world, RESPAWN + 0.1);
    assert.equal(world.lives, 2);
    assert.equal(world.player.dead, 0);
    assert.ok(world.player.invuln > 0);
    assert.equal(world.player.x, world.spawn.x);
});

test('のこりの敵がいなくなるとステージクリアし、少しして次へ進む', () => {
    const world = createWorld({ rng: fixedRng });
    world.enemies = [];
    assert.ok(step(world, IDLE, 1 / 60).some((e) => e.type === 'clear'));
    run(world, CLEAR_DELAY + 0.1);
    assert.equal(world.status, 'next');
    loadStage(world, world.stage + 1);
    assert.equal(world.status, 'play');
    assert.equal(world.name, STAGES[1].name);
});

test('時間がかかると敵が怒り、さらに待つとおばけが出る', () => {
    const world = createWorld({ rng: fixedRng });
    world.player.invuln = 999;
    world.enemies = world.enemies.slice(0, 1);
    world.enemies[0].x = 200;
    const events = run(world, GHOST_AT + 0.1);
    const hurry = events.findIndex((e) => e.type === 'hurry');
    const ghost = events.findIndex((e) => e.type === 'ghost');
    assert.ok(hurry >= 0 && ghost > hurry);
    assert.ok(HURRY_AT < GHOST_AT);
    assert.ok(world.ghost);
});

test('5まわり目以降は同じステージでも敵が速い', () => {
    const first = createWorld({ stage: 0 });
    const again = createWorld({ stage: STAGES.length });
    assert.equal(again.name, first.name);
    assert.ok(enemySpeed(again, again.enemies[0]) > enemySpeed(first, { ...again.enemies[0] }));
});

test('点数がふえると残りがふえる', () => {
    const world = quietWorld();
    const events = [];
    world.score = EXTEND_SCORE - 500;
    world.bubbles = [{ id: 1, x: 100, y: 40, vx: 0, t: 0, shoot: false, trapped: { kind: 'puni', angry: false } }];
    popChain(world, world.bubbles[0], events);
    assert.equal(world.lives, 4);
    assert.ok(events.some((e) => e.type === 'extend'));
});

test('レバーは中心付近では どの向きにも入らない', () => {
    assert.deepEqual(stickDirs(5, -5, 60), { left: false, right: false, up: false, down: false });
});

test('レバーは倒した向きの 8方向で入り、斜めは2つの向きが同時に入る', () => {
    assert.deepEqual(stickDirs(-50, 0, 60), { left: true, right: false, up: false, down: false });
    assert.deepEqual(stickDirs(50, 0, 60), { left: false, right: true, up: false, down: false });
    assert.deepEqual(stickDirs(0, -50, 60), { left: false, right: false, up: true, down: false });
    assert.deepEqual(stickDirs(0, 50, 60), { left: false, right: false, up: false, down: true });
    assert.deepEqual(stickDirs(40, -40, 60), { left: false, right: true, up: true, down: false });
});

test('レバーを少し上ぎみに倒して移動しても ジャンプは入らない', () => {
    assert.deepEqual(stickDirs(55, -15, 60), { left: false, right: true, up: false, down: false });
});

test('レバーは円の外まで指を動かしても 向きだけで決まる', () => {
    assert.deepEqual(stickDirs(-300, 0, 60), stickDirs(-50, 0, 60));
});
