import { STAGES } from './stages.js';

export const VIEW_W = 360;
export const VIEW_H = 300;
export const BODY = { w: 18, h: 26 };
export const GRIP_MAX = 3;
export const KEY_SEC = 8;

const GRAVITY = 900;
const JUMP = 335;
const RUN = 125;
const GROUND_ACCEL = 1100;
const AIR_ACCEL = 600;
const COYOTE = 0.09;
const BUFFER = 0.12;
const RAIL_SPEED = 80;
const REGRAB = 0.35;
const REGRAB_SAME = 0.8;
const RESPAWN_TIME_RATIO = 0.5;
const CRUMBLE_SEC = 0.55;
const CRUMBLE_BACK = 2.5;
const SPRING = 480;
const PIT_Y = VIEW_H + 20;
const DOWN_SEC = 1.1;
const CLEAR_SEC = 1.8;
const TAU = Math.PI * 2;
const FLOORS = new Set(['block', 'move', 'belt', 'crumble', 'spring', 'orbit']);

export const isFloor = (part) => FLOORS.has(part.kind);
export const swingAngle = (part, t) => part.amp * Math.sin((t / part.period + part.phase) * TAU);

export function tip(part, t) {
    const angle = swingAngle(part, t);
    return { x: part.x + Math.sin(angle) * part.len, y: part.y + Math.cos(angle) * part.len };
}

export function floorAt(part, t) {
    const angle = (t / part.period + part.phase) * TAU;
    if (part.kind === 'move') return { x: part.x + part.ax * Math.sin(angle), y: part.y + part.ay * Math.sin(angle) };
    if (part.kind === 'orbit') return { x: part.cx + part.r * Math.cos(angle) - part.w / 2, y: part.cy + part.r * Math.sin(angle) };
    return { x: part.x, y: part.y };
}

export const spanOf = (world) => Math.max(...world.parts.filter((p) => p.kind === 'block').map((p) => p.x + p.w));

const newPlayer = ({ x, y }) => ({ x, y, vx: 0, vy: 0, face: 1, on: null, hang: null, grip: GRIP_MAX, coyote: 0, buffer: 0, regrab: 0, letGo: null, letGoFor: 0, stun: 0, rising: false });

export function loadStage(world, stage) {
    const lap = Math.floor(stage / STAGES.length);
    const data = STAGES[stage % STAGES.length];
    world.stage = stage;
    world.name = data.name;
    world.parts = structuredClone(data.parts);
    world.pace = 1 + Math.min(lap, 3) * 0.1;
    world.timeMax = data.time / world.pace;
    world.start = { x: 40, y: data.parts[0].y };
    respawn(world, true);
    world.fresh = true;
}

function respawn(world, rewind) {
    world.time = rewind ? world.timeMax : Math.max(world.time, world.timeMax * RESPAWN_TIME_RATIO);
    world.player = newPlayer(world.start);
    world.status = 'play';
    world.wait = 0;
    for (const part of world.parts) if (part.kind === 'crumble') Object.assign(part, { fuse: 0, gone: 0 });
}

export function createWorld() {
    const world = { score: 0, lives: 3, t: 0 };
    loadStage(world, 0);
    return world;
}

const approach = (value, target, amount) => (value < target ? Math.min(value + amount, target) : Math.max(value - amount, target));

function lose(world, reason, events) {
    world.lives -= 1;
    world.status = 'down';
    world.wait = DOWN_SEC;
    world.reason = reason;
    events.push({ type: 'die', reason, x: world.player.x, y: Math.min(world.player.y, VIEW_H - 20) });
}

function tickCrumbles(world, dt, events) {
    for (const part of world.parts) {
        if (part.kind !== 'crumble') continue;
        if (part.gone > 0) part.gone = Math.max(0, part.gone - dt);
        else if (part.fuse > 0) {
            part.fuse -= dt;
            if (part.fuse > 0) continue;
            part.fuse = 0;
            part.gone = CRUMBLE_BACK;
            if (world.player.on === part) world.player.on = null;
            events.push({ type: 'crumble', x: part.x + part.w / 2, y: part.y });
        }
    }
}

function release(p, vx, vy) {
    p.letGo = p.hang;
    p.letGoFor = REGRAB_SAME;
    p.hang = null;
    p.regrab = REGRAB;
    p.vx = vx;
    p.vy = vy;
    p.buffer = 0;
}

function hangOn(world, input, dt, before) {
    const p = world.player;
    const dir = input.dir === 'right' ? 1 : input.dir === 'left' ? -1 : 0;
    if (dir) p.face = dir;
    if (p.hang.kind === 'swing') {
        const now = tip(p.hang, world.t);
        const last = tip(p.hang, before);
        p.x = now.x;
        p.y = now.y + BODY.h;
        if (p.buffer > 0) release(p, ((now.x - last.x) / dt) * 0.75 + dir * 40, -250);
        return;
    }
    p.x = Math.max(p.hang.x, Math.min(p.hang.x + p.hang.w, p.x + dir * RAIL_SPEED * dt));
    p.grip -= dt;
    if (p.buffer > 0) release(p, dir * RUN, -170);
    else if (p.grip <= 0 || input.dir === 'down') release(p, dir * RAIL_SPEED, 0);
}

function tryGrab(world, events) {
    const p = world.player;
    if (p.regrab > 0 || p.stun > 0 || p.on) return;
    const hand = { x: p.x, y: p.y - BODY.h };
    for (const part of world.parts) {
        if (part === p.letGo && p.letGoFor > 0) continue;
        const at = part.kind === 'swing' ? tip(part, world.t) : null;
        const touching = at
            ? Math.hypot(at.x - hand.x, at.y - hand.y) < 17
            : part.kind === 'rail' && p.grip > 0.3 && Math.abs(part.y - hand.y) < 9 && hand.x >= part.x - 4 && hand.x <= part.x + part.w + 4;
        if (!touching) continue;
        Object.assign(p, { hang: part, vx: 0, vy: 0, rising: false, buffer: 0 });
        p.y = (at?.y ?? part.y) + BODY.h;
        events.push({ type: 'grab', x: p.x, y: hand.y });
        return;
    }
}

function land(world, before, oldY, events) {
    const p = world.player;
    if (p.vy < 0) return;
    for (const part of world.parts) {
        if (!isFloor(part) || part.gone > 0) continue;
        const now = floorAt(part, world.t);
        const last = floorAt(part, before);
        if (p.x + BODY.w / 2 <= now.x || p.x - BODY.w / 2 >= now.x + part.w) continue;
        if (oldY > last.y + 3 || p.y < now.y) continue;
        p.y = now.y;
        if (part.kind === 'spring') {
            p.vy = -SPRING;
            p.rising = false;
            part.hit = world.t;
            events.push({ type: 'spring', x: p.x, y: p.y });
            return;
        }
        p.vy = 0;
        p.on = part;
        p.grip = GRIP_MAX;
        p.letGoFor = 0;
        if (part.kind === 'crumble' && !part.fuse) part.fuse = CRUMBLE_SEC;
        return;
    }
}

function walk(world, input, dt, before, events) {
    const p = world.player;
    const dir = p.stun > 0 ? 0 : input.dir === 'right' ? 1 : input.dir === 'left' ? -1 : 0;
    if (dir) p.face = dir;
    if (p.on) {
        const now = floorAt(p.on, world.t);
        const last = floorAt(p.on, before);
        p.x += now.x - last.x + (p.on.push ?? 0) * dt;
        p.y = now.y;
        p.coyote = COYOTE;
        if (p.x + BODY.w / 2 <= now.x || p.x - BODY.w / 2 >= now.x + p.on.w) p.on = null;
    }
    if (dir || p.on) p.vx = approach(p.vx, dir * RUN, (p.on ? GROUND_ACCEL : AIR_ACCEL) * dt);
    if (p.buffer > 0 && p.coyote > 0 && p.stun <= 0) {
        Object.assign(p, { vy: -JUMP, on: null, coyote: 0, buffer: 0, rising: true });
        events.push({ type: 'jump' });
    }
    if (p.rising && !input.action && p.vy < -130) p.vy = -130;
    if (p.vy >= 0) p.rising = false;
    p.x = Math.max(BODY.w / 2, Math.min(spanOf(world) - BODY.w / 2, p.x + p.vx * dt));
    if (p.on) return;
    const oldY = p.y;
    p.vy = Math.min(p.vy + GRAVITY * dt, 520);
    p.y += p.vy * dt;
    land(world, before, oldY, events);
    tryGrab(world, events);
}

function touchParts(world, events) {
    const p = world.player;
    const mid = p.y - BODY.h / 2;
    for (const part of world.parts) {
        if (part.taken) continue;
        if (part.kind === 'hammer') {
            const at = tip(part, world.t);
            if (p.stun > 0 || Math.hypot(at.x - p.x, at.y - mid) > 24) continue;
            Object.assign(p, { vx: at.x < p.x ? 190 : -190, vy: -190, on: null, hang: null, stun: 0.45, rising: false, coyote: 0 });
            events.push({ type: 'knock', x: p.x, y: mid });
            continue;
        }
        const reach = part.kind === 'bolt' || part.kind === 'key' ? 20 : part.kind === 'flag' || part.kind === 'goal' ? 22 : 0;
        if (!reach || Math.abs(part.x - p.x) > reach || Math.abs((part.kind === 'flag' || part.kind === 'goal' ? part.y - 13 : part.y) - mid) > reach + 4) continue;
        if (part.kind === 'goal' && !p.on) continue;
        part.taken = true;
        if (part.kind === 'bolt') world.score += 50;
        if (part.kind === 'key') world.time = Math.min(world.timeMax, world.time + KEY_SEC);
        if (part.kind === 'flag') world.start = { x: part.x, y: part.y };
        if (part.kind === 'goal') {
            const bonus = 500 + Math.ceil(world.time) * 20;
            world.score += bonus;
            world.status = 'clear';
            world.wait = CLEAR_SEC;
            events.push({ type: 'goal', x: part.x, y: part.y - 30, bonus, last: (world.stage + 1) % STAGES.length === 0 });
            return;
        }
        events.push({ type: part.kind, x: part.x, y: part.y - 10 });
    }
}

export function step(world, input, dt) {
    const events = [];
    if (world.fresh) {
        world.fresh = false;
        events.push({ type: 'stage', name: world.name });
    }
    const before = world.t;
    world.t += dt * world.pace;
    tickCrumbles(world, dt, events);
    if (world.status !== 'play') {
        world.wait -= dt;
        if (world.wait > 0) return events;
        if (world.status === 'clear') loadStage(world, world.stage + 1);
        else if (world.lives <= 0) world.status = 'over';
        else respawn(world, world.reason === 'time');
        return events;
    }
    const p = world.player;
    for (const timer of ['coyote', 'buffer', 'regrab', 'letGoFor', 'stun']) p[timer] = Math.max(0, p[timer] - dt);
    if (input.pressed) p.buffer = BUFFER;
    if (p.hang) hangOn(world, input, dt, before);
    else walk(world, input, dt, before, events);
    touchParts(world, events);
    if (world.status !== 'play') return events;
    world.time -= dt;
    if (p.y > PIT_Y) lose(world, 'fall', events);
    else if (world.time <= 0) {
        world.time = 0;
        lose(world, 'time', events);
    }
    return events;
}
