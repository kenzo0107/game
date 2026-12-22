import { DIRS, DIR_NAMES, advance, createWalker, distances, near, pick, position, seeded, turnBack } from '../shared/grid.js';

export const COLS = 11;
export const ROWS = 14;
export const START = { x: 5, y: 7 };
const PLAYER_SPEED = 4.6;
const ROCK_WOBBLE_SEC = 0.7;
const ROCK_SPEED = 8;
const RESPAWN_SEC = 1.4;
const CLEAR_SEC = 1.6;
const SAFE_SEC = 2.5;
const GEM_SCORE = 50;
const CRUSH_SCORE = [200, 500, 1000, 2000];

const inside = (x, y) => x >= 0 && y >= 1 && x < COLS && y < ROWS;
export const isOpen = (world, x, y) => x >= 0 && x < COLS && (y === 0 || (y < ROWS && y > 0 && !world.dirt[y * COLS + x]));
export const rockAt = (world, x, y) => world.rocks.find((r) => r.state !== 'fall' && r.x === x && r.y === y);

function dig(world, x, y) {
    const i = y * COLS + x;
    if (y === 0 || !world.dirt[i]) return false;
    world.dirt[i] = 0;
    return true;
}

export function loadStage(world, stage) {
    const random = seeded(stage + 11);
    const taken = new Set();
    const spot = (minY, maxY, gap = 0) => {
        for (;;) {
            const x = Math.floor(random() * COLS);
            const y = minY + Math.floor(random() * (maxY - minY + 1));
            if (taken.has(`${x},${y}`) || Math.abs(x - START.x) + Math.abs(y - START.y) < 2 + gap) continue;
            taken.add(`${x},${y}`);
            return { x, y };
        }
    };
    Object.assign(world, { stage, dirt: new Uint8Array(COLS * ROWS).fill(1), rocks: [], gems: [], foes: [], status: 'play', timer: 0, safe: SAFE_SEC });
    world.dirt.fill(0, 0, COLS);
    for (let y = 1; y <= START.y; y++) dig(world, START.x, y);
    for (let y = 1; y < START.y; y++) taken.add(`${START.x},${y}`);

    const foes = Math.min(3 + Math.floor(stage / 2), 7);
    for (let i = 0; i < foes; i++) {
        const { x, y } = spot(3, ROWS - 2, 2);
        for (const dx of [-1, 0, 1]) {
            if (!inside(x + dx, y)) continue;
            dig(world, x + dx, y);
            taken.add(`${x + dx},${y}`);
        }
        const digger = i % 3 === 2;
        world.foes.push(createWalker(x, y, (digger ? 1.7 : 2.1) + Math.min(stage * 0.12, 1.2), { kind: digger ? 'digger' : 'worm', wait: 1 + i * 0.6 }));
    }
    for (let i = 0; i < 5 + Math.min(stage, 3); i++) {
        const { x, y } = spot(2, ROWS - 3);
        world.dirt[y * COLS + x] = 1;
        world.rocks.push({ x, y, state: 'rest', t: 0, crushed: 0 });
    }
    for (let i = 0; i < 8 + Math.min(stage, 4); i++) world.gems.push({ ...spot(1, ROWS - 1), color: i % 3 });
    world.player = createWalker(START.x, START.y, PLAYER_SPEED);
    return world;
}

export const createWorld = (random = Math.random) => loadStage({ score: 0, lives: 3, random }, 0);

function movePlayer(world, dir, dt, events) {
    const { player } = world;
    if (player.dir && dir && DIRS[dir][0] === -DIRS[player.dir][0] && DIRS[dir][1] === -DIRS[player.dir][1]) turnBack(player);
    advance(
        player,
        dt,
        ({ x, y }) => {
            if (!dir) return null;
            player.face = dir;
            const nx = x + DIRS[dir][0];
            const ny = y + DIRS[dir][1];
            if (ny < 0 || (ny > 0 && !inside(nx, ny)) || nx < 0 || nx >= COLS || rockAt(world, nx, ny)) return null;
            if (dig(world, nx, ny)) events.push({ type: 'dig', x: nx, y: ny });
            return dir;
        },
        ({ x, y }) => {
            const gem = world.gems.findIndex((g) => g.x === x && g.y === y);
            if (gem < 0) return;
            world.gems.splice(gem, 1);
            world.score += GEM_SCORE;
            events.push({ type: 'gem', x, y, score: GEM_SCORE });
        },
    );
}

function moveFoe(world, foe, dt) {
    if (foe.wait > 0) {
        foe.wait -= dt;
        return;
    }
    const target = position(world.player);
    const goal = { x: Math.round(target.x), y: Math.round(target.y) };
    advance(foe, dt, ({ x, y }) => {
        const free = (cx, cy) => !rockAt(world, cx, cy);
        const tunnel = distances(COLS, ROWS, goal, (cx, cy) => isOpen(world, cx, cy) && free(cx, cy));
        const canDig = foe.kind === 'digger';
        const reach = tunnel(x, y) >= 0 || !canDig ? tunnel : distances(COLS, ROWS, goal, free);
        const options = DIR_NAMES.map((name) => ({ name, x: x + DIRS[name][0], y: y + DIRS[name][1] })).filter(
            (o) => o.x >= 0 && o.x < COLS && o.y >= 0 && o.y < ROWS && free(o.x, o.y) && (canDig || isOpen(world, o.x, o.y)),
        );
        if (!options.length) return null;
        const chasing = reach(x, y) > 0 && world.random() < Math.min(0.55 + world.stage * 0.05, 0.85);
        const near = options.filter((o) => reach(o.x, o.y) >= 0);
        const openOptions = options.filter((o) => isOpen(world, o.x, o.y));
        const next = chasing && near.length ? near.reduce((a, b) => (reach(b.x, b.y) < reach(a.x, a.y) ? b : a)) : pick(openOptions.length ? openOptions : options, world.random);
        dig(world, next.x, next.y);
        return next.name;
    });
}

function moveRocks(world, dt, events) {
    for (const rock of world.rocks) {
        const below = Math.floor(rock.y) + 1;
        const blocked = () => !isOpen(world, rock.x, below) || world.rocks.some((r) => r !== rock && r.x === rock.x && Math.ceil(r.y) === below);
        if (rock.state === 'rest') {
            if (below < ROWS && !blocked()) Object.assign(rock, { state: 'wobble', t: ROCK_WOBBLE_SEC });
        } else if (rock.state === 'wobble') {
            rock.t -= dt;
            if (rock.t <= 0) {
                rock.state = 'fall';
                dig(world, rock.x, rock.y);
            }
        } else if (rock.state === 'fall') {
            const floor = Math.floor(rock.y);
            const next = rock.y + ROCK_SPEED * dt;
            if (next >= floor + 1 || rock.y === floor) {
                const at = next >= floor + 1 ? floor + 1 : floor;
                rock.y = at;
                if (!isOpen(world, rock.x, at + 1) || world.rocks.some((r) => r !== rock && r.x === rock.x && Math.ceil(r.y) === at + 1)) {
                    rock.state = 'broken';
                    events.push({ type: 'land', x: rock.x, y: at });
                    continue;
                }
            }
            rock.y = next;
            const hit = (walker) => {
                const p = position(walker);
                return Math.abs(p.x - rock.x) < 0.6 && p.y > rock.y - 0.3 && p.y - rock.y < 0.8;
            };
            for (const foe of world.foes.filter(hit)) {
                const score = CRUSH_SCORE[Math.min(rock.crushed, CRUSH_SCORE.length - 1)];
                rock.crushed += 1;
                world.score += score;
                world.foes.splice(world.foes.indexOf(foe), 1);
                events.push({ type: 'crush', ...position(foe), score, count: rock.crushed });
            }
            if (world.status === 'play' && hit(world.player)) die(world, events);
        }
    }
    world.rocks = world.rocks.filter((rock) => rock.state !== 'broken');
}

function die(world, events) {
    world.lives -= 1;
    world.status = 'down';
    world.timer = RESPAWN_SEC;
    events.push({ type: 'die', ...position(world.player) });
}

export function step(world, input, dt) {
    const events = [];
    if (world.status !== 'play') {
        world.timer -= dt;
        if (world.timer > 0) return events;
        if (world.status === 'clear') {
            loadStage(world, world.stage + 1);
            events.push({ type: 'stage' });
        } else if (world.lives <= 0) world.status = 'over';
        else {
            world.player = createWalker(START.x, START.y, PLAYER_SPEED);
            world.rocks = world.rocks.filter((r) => r.x !== START.x || Math.round(r.y) !== START.y);
            world.safe = SAFE_SEC;
            world.status = 'play';
        }
        return events;
    }
    world.safe = Math.max(0, world.safe - dt);
    movePlayer(world, input.dir, dt, events);
    moveRocks(world, dt, events);
    if (world.status !== 'play') return events;
    for (const foe of world.foes) moveFoe(world, foe, dt);
    if (world.safe <= 0 && world.foes.some((foe) => near(foe, world.player))) die(world, events);
    else if (!world.gems.length || !world.foes.length) {
        const bonus = world.foes.length ? 500 : 1000;
        world.score += bonus;
        world.status = 'clear';
        world.timer = CLEAR_SEC;
        events.push({ type: 'clear', bonus, crushedAll: !world.foes.length });
    }
    return events;
}
