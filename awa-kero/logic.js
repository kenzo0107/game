import { STAGES } from './stages.js';

export { STAGES };

export const TILE = 8;
export const COLS = 32;
export const ROWS = 26;
export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;
export const WALL = 2 * TILE;

export const GRAVITY = 700;
export const MAX_FALL = 150;
export const WALK = 72;
export const JUMP_V = 270;
export const BOUNCE_V = JUMP_V * 0.85;
export const PLAYER_W = 12;
export const PLAYER_H = 14;
export const ENEMY_W = 12;
export const ENEMY_H = 13;
export const ITEM_SIZE = 10;

export const BUBBLE_R = 8;
export const SHOOT_SPEED = 220;
export const SHOOT_TIME = 0.32;
export const FIRE_COOLDOWN = 0.28;
export const FLOAT_SPEED = 22;
export const CEILING_DRIFT = 10;
export const BUBBLE_LIFE = 9;
export const TRAP_LIFE = 7;
export const CHAIN_GAP = 3;

export const START_LIVES = 3;
export const EXTEND_SCORE = 50000;
export const INVULN = 2.5;
export const RESPAWN = 1.4;
export const HURRY_AT = 35;
export const GHOST_AT = 45;
export const GHOST_SPEED = 38;
export const ITEM_LIFE = 8;
export const CLEAR_DELAY = 3;

export const ENEMY_SPEED = { puni: 42, pyon: 50 };
export const ANGRY_RATE = 1.6;
export const LOOP_RATE = 0.12;
export const FRUIT_SCORES = [500, 700, 1000, 2000, 4000, 8000];
const EMPTY_POP_SCORE = 10;
const TRAP_SCORE = 100;
const BOUNCE_WINDOW = 6;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const overlap = (a, b, inset = 0) =>
    a.x + inset < b.x + b.w && b.x + inset < a.x + a.w && a.y + inset < b.y + b.h && b.y + inset < a.y + a.h;

function circleHitsBox(cx, cy, r, b) {
    const dx = cx - clamp(cx, b.x, b.x + b.w);
    const dy = cy - clamp(cy, b.y, b.y + b.h);
    return dx * dx + dy * dy < r * r;
}

export const STICK_DEADZONE = 0.3;
const STICK_AXIS = Math.sin(Math.PI / 8);

export function stickDirs(dx, dy, radius) {
    const len = Math.hypot(dx, dy);
    if (len < radius * STICK_DEADZONE) return { left: false, right: false, up: false, down: false };
    const x = dx / len;
    const y = dy / len;
    return { left: x < -STICK_AXIS, right: x > STICK_AXIS, up: y < -STICK_AXIS, down: y > STICK_AXIS };
}

export function parseStage(index) {
    const { name, rows } = STAGES[index % STAGES.length];
    const solid = new Uint8Array(COLS * ROWS);
    const enemies = [];
    let spawn = null;
    rows.forEach((row, r) => {
        [...row].forEach((ch, c) => {
            if (ch === '#') solid[r * COLS + c] = 1;
            else if (ch === 'P') spawn = { x: c * TILE - 2, y: (r + 1) * TILE - PLAYER_H };
            else if (ch === 'e' || ch === 'h') {
                enemies.push({ kind: ch === 'e' ? 'puni' : 'pyon', x: c * TILE - 2, y: (r + 1) * TILE - ENEMY_H });
            }
        });
    });
    return { name, solid, spawn, enemies };
}

export function solidAt(world, col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    return world.solid[row * COLS + col] === 1;
}

function solidUnder(world, b, row) {
    const from = Math.floor((b.x + 1) / TILE);
    const to = Math.floor((b.x + b.w - 2) / TILE);
    for (let c = from; c <= to; c++) if (solidAt(world, c, row)) return true;
    return false;
}

// 足場の側面や裏に当たり判定を持たせないのは、頭がつかえると真下からのジャンプで上の段へ登れなくなるため
export function moveBody(world, b, dt) {
    b.vy = Math.min(b.vy + GRAVITY * dt, MAX_FALL);
    b.x = clamp(b.x + b.vx * dt, WALL, WIDTH - WALL - b.w);
    const prevBottom = b.y + b.h;
    b.y += b.vy * dt;
    b.onGround = false;
    if (b.vy >= 0) {
        const bottom = b.y + b.h;
        const row = Math.floor(bottom / TILE);
        const top = row * TILE;
        if (prevBottom <= top + 0.01 && solidUnder(world, b, row)) {
            b.y = top - b.h;
            b.vy = 0;
            b.onGround = true;
        }
    } else if (b.y < TILE && b.y + b.h > TILE && solidUnder(world, b, 0)) {
        b.y = TILE;
        b.vy = 0;
    }
    if (b.y > HEIGHT) b.y -= HEIGHT + b.h;
    else if (b.y + b.h < 0) b.y += HEIGHT + b.h;
}

function makeEnemy(kind, x, y, rng) {
    return { kind, x, y, w: ENEMY_W, h: ENEMY_H, vx: 0, vy: 0, dir: rng() < 0.5 ? -1 : 1, angry: false, onGround: false, think: 1 + rng() };
}

function makePlayer(spawn) {
    return { x: spawn.x, y: spawn.y, w: PLAYER_W, h: PLAYER_H, vx: 0, vy: 0, facing: 1, onGround: false, fireCd: 0, invuln: INVULN, dead: 0 };
}

export function createWorld({ stage = 0, score = 0, lives = START_LIVES, rng = Math.random } = {}) {
    const world = { rng, score, lives, nextExtend: EXTEND_SCORE * (1 + Math.floor(score / EXTEND_SCORE)), nextId: 1 };
    loadStage(world, stage);
    return world;
}

export function loadStage(world, stage) {
    const parsed = parseStage(stage);
    Object.assign(world, {
        stage,
        loop: Math.floor(stage / STAGES.length),
        name: parsed.name,
        solid: parsed.solid,
        spawn: parsed.spawn,
        player: makePlayer(parsed.spawn),
        enemies: parsed.enemies.map((e) => makeEnemy(e.kind, e.x, e.y, world.rng)),
        bubbles: [],
        items: [],
        ghost: null,
        time: 0,
        hurried: false,
        status: 'play',
        clearT: 0,
    });
}

function addScore(world, points, events) {
    world.score += points;
    while (world.score >= world.nextExtend) {
        world.lives++;
        world.nextExtend += EXTEND_SCORE;
        events.push({ type: 'extend' });
    }
}

export const chainScore = (trapped) => (trapped > 0 ? 1000 * (2 ** trapped - 1) : 0);

export function enemySpeed(world, e) {
    return ENEMY_SPEED[e.kind] * (e.angry ? ANGRY_RATE : 1) * (1 + LOOP_RATE * world.loop);
}

function killPlayer(world, events) {
    const p = world.player;
    world.lives--;
    p.dead = RESPAWN;
    p.vx = 0;
    p.vy = 0;
    events.push({ type: 'die', x: p.x + p.w / 2, y: p.y + p.h / 2 });
}

function updatePlayer(world, input, dt, events) {
    const p = world.player;
    if (p.dead > 0) {
        p.dead -= dt;
        if (p.dead > 0) return;
        p.dead = 0;
        if (world.lives < 0) {
            world.lives = 0;
            world.status = 'over';
            events.push({ type: 'over' });
            return;
        }
        Object.assign(p, makePlayer(world.spawn));
        return;
    }
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.vx = dir * WALK;
    if (dir) p.facing = dir;
    if (input.jumpPressed && p.onGround) {
        p.vy = -JUMP_V;
        events.push({ type: 'jump' });
    }
    moveBody(world, p, dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.fireCd -= dt;
    if (input.fire && p.fireCd <= 0) {
        p.fireCd = FIRE_COOLDOWN;
        const x = clamp(p.x + p.w / 2 + p.facing * 8, WALL + BUBBLE_R, WIDTH - WALL - BUBBLE_R);
        world.bubbles.push({ id: world.nextId++, x, y: p.y + p.h / 2, vx: p.facing * SHOOT_SPEED, t: 0, shoot: true, trapped: null });
        events.push({ type: 'shoot' });
    }
}

function updateEnemy(world, e, dt) {
    const speed = enemySpeed(world, e);
    if (e.onGround) {
        const footX = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
        const row = Math.floor((e.y + e.h + 1) / TILE);
        const atEdge = !solidAt(world, Math.floor(footX / TILE), row);
        const atWall = e.dir > 0 ? e.x + e.w >= WIDTH - WALL : e.x <= WALL;
        if (atWall || (atEdge && e.edgeChoice === undefined && world.rng() < 0.5)) e.dir = -e.dir;
        e.edgeChoice = atEdge ? true : undefined;
        e.think -= dt;
        if (e.think <= 0) {
            e.think = 0.8 + world.rng() * 1.4;
            const p = world.player;
            const playerAbove = p.dead === 0 && p.y + p.h < e.y - TILE && Math.abs(p.x - e.x) < 90;
            const wantsJump = e.kind === 'pyon' ? world.rng() < 0.7 : playerAbove && world.rng() < 0.6;
            if (wantsJump) e.vy = -JUMP_V;
            else if (p.dead === 0 && Math.abs(p.y - e.y) < TILE && world.rng() < 0.4) e.dir = p.x < e.x ? -1 : 1;
        }
    }
    e.vx = e.dir * speed;
    moveBody(world, e, dt);
}

function updateBubbles(world, dt, events) {
    for (const b of world.bubbles) {
        b.t += dt;
        if (b.shoot) {
            b.x += b.vx * dt;
            const lo = WALL + BUBBLE_R;
            const hi = WIDTH - WALL - BUBBLE_R;
            if (b.x <= lo || b.x >= hi || b.t >= SHOOT_TIME) {
                b.x = clamp(b.x, lo, hi);
                b.shoot = false;
            }
            const hit = world.enemies.find((e) => circleHitsBox(b.x, b.y, BUBBLE_R, e));
            if (hit) {
                world.enemies.splice(world.enemies.indexOf(hit), 1);
                Object.assign(b, { shoot: false, t: 0, trapped: { kind: hit.kind, angry: hit.angry } });
                addScore(world, TRAP_SCORE, events);
                events.push({ type: 'trap', x: b.x, y: b.y });
            }
            continue;
        }
        b.y = Math.max(TILE + BUBBLE_R, b.y - FLOAT_SPEED * dt);
        if (b.y === TILE + BUBBLE_R) {
            const toCenter = WIDTH / 2 - b.x;
            b.x += Math.sign(toCenter) * Math.min(Math.abs(toCenter), CEILING_DRIFT * dt);
        }
    }
    const floating = world.bubbles.filter((b) => !b.shoot);
    for (let i = 0; i < floating.length; i++) {
        for (let j = i + 1; j < floating.length; j++) {
            const a = floating[i];
            const c = floating[j];
            const dx = c.x - a.x;
            const dy = c.y - a.y;
            const d = Math.hypot(dx, dy) || 0.01;
            const push = (BUBBLE_R * 2 - d) / 2;
            if (push <= 0) continue;
            a.x -= (dx / d) * push;
            a.y -= (dy / d) * push;
            c.x += (dx / d) * push;
            c.y += (dy / d) * push;
        }
    }
    for (const b of floating) {
        b.x = clamp(b.x, WALL + BUBBLE_R, WIDTH - WALL - BUBBLE_R);
        b.y = Math.max(TILE + BUBBLE_R, b.y);
    }
    world.bubbles = world.bubbles.filter((b) => {
        if (b.trapped && b.t >= TRAP_LIFE) {
            const e = makeEnemy(b.trapped.kind, b.x - ENEMY_W / 2, b.y - ENEMY_H / 2, world.rng);
            e.angry = true;
            world.enemies.push(e);
            events.push({ type: 'escape', x: b.x, y: b.y });
            return false;
        }
        if (!b.trapped && b.t >= BUBBLE_LIFE) {
            events.push({ type: 'fizz', x: b.x, y: b.y });
            return false;
        }
        return true;
    });
}

export function popChain(world, start, events) {
    const popped = new Set([start]);
    const queue = [start];
    while (queue.length) {
        const a = queue.shift();
        for (const b of world.bubbles) {
            if (popped.has(b) || b.shoot) continue;
            if (Math.hypot(a.x - b.x, a.y - b.y) <= BUBBLE_R * 2 + CHAIN_GAP) {
                popped.add(b);
                queue.push(b);
            }
        }
    }
    world.bubbles = world.bubbles.filter((b) => !popped.has(b));
    const trapped = [...popped].filter((b) => b.trapped);
    const fruit = Math.min(trapped.length - 1, FRUIT_SCORES.length - 1);
    for (const b of trapped) {
        world.items.push({
            x: b.x - ITEM_SIZE / 2,
            y: b.y - ITEM_SIZE / 2,
            w: ITEM_SIZE,
            h: ITEM_SIZE,
            vx: (world.rng() - 0.5) * 80,
            vy: -180,
            fruit,
            t: 0,
            onGround: false,
        });
    }
    const points = chainScore(trapped.length) + EMPTY_POP_SCORE * (popped.size - trapped.length);
    addScore(world, points, events);
    events.push({ type: 'pop', x: start.x, y: start.y, bubbles: [...popped].map((b) => ({ x: b.x, y: b.y })), trapped: trapped.length, score: points });
}

function touchBubbles(world, input, events) {
    const p = world.player;
    if (p.dead > 0) return;
    for (const b of world.bubbles) {
        if (b.shoot || !circleHitsBox(b.x, b.y, BUBBLE_R, p)) continue;
        const sink = p.y + p.h - (b.y - BUBBLE_R);
        if (input.jump && p.vy >= 0 && sink >= 0 && sink <= BOUNCE_WINDOW) {
            p.vy = -BOUNCE_V;
            events.push({ type: 'bounce' });
            return;
        }
        popChain(world, b, events);
        return;
    }
}

function updateItems(world, dt, events) {
    const p = world.player;
    world.items = world.items.filter((it) => {
        it.t += dt;
        moveBody(world, it, dt);
        if (it.onGround) it.vx = 0;
        if (p.dead === 0 && overlap(p, it)) {
            const points = FRUIT_SCORES[it.fruit];
            addScore(world, points, events);
            events.push({ type: 'collect', x: it.x + it.w / 2, y: it.y, score: points });
            return false;
        }
        return it.t < ITEM_LIFE;
    });
}

const enemiesLeft = (world) => world.enemies.length + world.bubbles.filter((b) => b.trapped).length;

function updateGhost(world, dt, events) {
    if (world.status !== 'play') return;
    if (!world.hurried && world.time >= HURRY_AT) {
        world.hurried = true;
        for (const e of world.enemies) e.angry = true;
        events.push({ type: 'hurry' });
    }
    if (!world.ghost && world.time >= GHOST_AT) {
        world.ghost = { x: WIDTH / 2 - 7, y: TILE, w: 14, h: 14 };
        events.push({ type: 'ghost' });
    }
    const g = world.ghost;
    const p = world.player;
    if (!g || p.dead > 0) return;
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const d = Math.hypot(dx, dy) || 1;
    g.x += (dx / d) * GHOST_SPEED * (1 + LOOP_RATE * world.loop) * dt;
    g.y += (dy / d) * GHOST_SPEED * (1 + LOOP_RATE * world.loop) * dt;
}

export function step(world, input, dt) {
    const events = [];
    if (world.status === 'over' || world.status === 'next') return events;
    world.time += dt;
    updatePlayer(world, input, dt, events);
    if (world.status === 'over') return events;
    for (const e of world.enemies) updateEnemy(world, e, dt);
    updateBubbles(world, dt, events);
    touchBubbles(world, input, events);
    updateItems(world, dt, events);
    updateGhost(world, dt, events);

    const p = world.player;
    if (p.dead === 0 && p.invuln === 0) {
        const foe = world.enemies.find((e) => overlap(p, e, 2)) ?? (world.ghost && overlap(p, world.ghost, 3) ? world.ghost : null);
        if (foe) killPlayer(world, events);
    }

    if (world.status === 'play' && enemiesLeft(world) === 0) {
        world.status = 'clear';
        world.clearT = CLEAR_DELAY;
        world.ghost = null;
        events.push({ type: 'clear' });
    } else if (world.status === 'clear') {
        world.clearT -= dt;
        if (world.clearT <= 0) world.status = 'next';
    }
    return events;
}
