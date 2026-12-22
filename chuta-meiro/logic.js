import { DIRS, DIR_NAMES, OPPOSITE, advance, createWalker, distances, near, pick, position, seeded, turnBack } from '../shared/grid.js';

export const COLS = 13;
export const ROWS = 17;
export const START = { x: 6, y: 13 };
export const HOME = { x: 6, y: 7 };
export const CATS = ['chase', 'ambush', 'roam', 'shy'];
const PLAYER_SPEED = 5.6;
const CAT_SPEED = 4.2;
const SLEEP_SEC = 6;
const SAFE_SEC = 2;
const DOWN_SEC = 1.4;
const CLEAR_SEC = 1.6;
const FRUIT_SEC = 9;
const CRUMB_SCORE = 10;
const PET_SCORE = [200, 400, 800, 1600];

export function createMaze(random) {
    const wall = Array.from({ length: ROWS }, () => Array(COLS).fill(true));
    const middle = (COLS - 1) / 2;
    const inHalf = (x, y) => x > 0 && y > 0 && x <= middle && y < ROWS - 1;
    const carve = (x, y) => {
        wall[y][x] = false;
        wall[y][COLS - 1 - x] = false;
    };
    const stack = [[1, 1]];
    carve(1, 1);
    while (stack.length) {
        const [x, y] = stack.at(-1);
        const next = Object.values(DIRS).filter(([dx, dy]) => inHalf(x + dx * 2, y + dy * 2) && wall[y + dy * 2][x + dx * 2]);
        if (!next.length) {
            stack.pop();
            continue;
        }
        const [dx, dy] = pick(next, random);
        carve(x + dx, y + dy);
        carve(x + dx * 2, y + dy * 2);
        stack.push([x + dx * 2, y + dy * 2]);
    }
    for (const y of [1, HOME.y, START.y, ROWS - 2]) carve(middle, y);
    const exits = (x, y) => Object.values(DIRS).filter(([dx, dy]) => !wall[y + dy][x + dx]);
    for (let y = 1; y < ROWS; y += 2) {
        for (let x = 1; x <= middle; x += 2) {
            const closed = Object.values(DIRS).filter(([dx, dy]) => wall[y + dy][x + dx] && x + dx > 0 && x + dx < COLS - 1 && y + dy > 0 && y + dy < ROWS - 1);
            const missing = 2 - exits(x, y).length;
            for (let i = 0; i < missing; i++) {
                const [dx, dy] = closed.splice(Math.floor(random() * closed.length), 1)[0];
                carve(x + dx, y + dy);
            }
        }
    }
    for (const spot of [HOME, START]) {
        carve(spot.x, spot.y);
        carve(spot.x - 1, spot.y);
    }
    return wall;
}

export const isWall = (world, x, y) => world.maze[y]?.[x] ?? true;

function placeActors(world) {
    world.player = createWalker(START.x, START.y, PLAYER_SPEED);
    world.cats = CATS.slice(0, Math.min(2 + Math.ceil(world.stage / 2), 4)).map((kind, i) =>
        createWalker(HOME.x, HOME.y, Math.min(CAT_SPEED + world.stage * 0.15, 5.4) - i * 0.15, { kind, wait: 1 + i * 2, sleep: 0 }),
    );
    world.safe = SAFE_SEC;
}

export function loadStage(world, stage) {
    Object.assign(world, { stage, maze: createMaze(seeded(stage + 3)), crumbs: new Set(), powers: new Set(), fruit: null, petted: 0, status: 'play', timer: 0 });
    for (let y = 1; y < ROWS - 1; y++) {
        for (let x = 1; x < COLS - 1; x++) {
            if (!isWall(world, x, y) && !(x === START.x && y === START.y) && !(x === HOME.x && y === HOME.y)) world.crumbs.add(y * COLS + x);
        }
    }
    for (const [x, y] of [[1, 3], [COLS - 2, 3], [1, ROWS - 4], [COLS - 2, ROWS - 4]]) {
        world.crumbs.delete(y * COLS + x);
        world.powers.add(y * COLS + x);
    }
    world.fruitAt = Math.floor(world.crumbs.size / 2);
    placeActors(world);
    return world;
}

export const createWorld = (random = Math.random) => loadStage({ score: 0, lives: 3, random }, 0);

const openDirs = (world, x, y) => DIR_NAMES.filter((name) => !isWall(world, x + DIRS[name][0], y + DIRS[name][1]));

function eat(world, { x, y }, events) {
    const cell = y * COLS + x;
    if (world.crumbs.delete(cell)) {
        world.score += CRUMB_SCORE;
        events.push({ type: 'crumb', x, y });
        if (world.crumbs.size === world.fruitAt) {
            world.fruit = { ...HOME, time: FRUIT_SEC };
            events.push({ type: 'fruit' });
        }
    } else if (world.powers.delete(cell)) {
        world.score += 50;
        world.petted = 0;
        for (const cat of world.cats) if (cat.wait <= 0) cat.sleep = Math.max(3, SLEEP_SEC - world.stage * 0.3);
        events.push({ type: 'power', x, y });
    }
    if (world.fruit && world.fruit.x === x && world.fruit.y === y) {
        const score = 300 + world.stage * 100;
        world.score += score;
        world.fruit = null;
        events.push({ type: 'cheese', x, y, score });
    }
}

function movePlayer(world, want, dt, events) {
    const { player } = world;
    if (player.dir && want === OPPOSITE[player.dir]) turnBack(player);
    advance(
        player,
        dt,
        ({ x, y }) => {
            const open = openDirs(world, x, y);
            // 角の手前で早めに入れた向きを覚えておかないと、交差点ちょうどで操作しないと曲がれない
            if (open.includes(want)) return want;
            return open.includes(player.face) && world.moving ? player.face : null;
        },
        (p) => eat(world, p, events),
    );
    world.moving = Boolean(player.dir);
}

function goalOf(world, cat) {
    const p = position(world.player);
    const at = { x: Math.round(p.x), y: Math.round(p.y) };
    if (cat.kind === 'ambush') {
        const [dx, dy] = DIRS[world.player.face];
        for (let i = 4; i > 0; i--) if (!isWall(world, at.x + dx * i, at.y + dy * i)) return { x: at.x + dx * i, y: at.y + dy * i };
    }
    if (cat.kind === 'shy' && Math.abs(at.x - cat.x) + Math.abs(at.y - cat.y) < 4) return { x: 1, y: ROWS - 2 };
    return at;
}

function moveCat(world, cat, dt) {
    if (cat.wait > 0) {
        cat.wait -= dt;
        return;
    }
    if (cat.sleep > 0) {
        cat.sleep -= dt;
        return;
    }
    advance(cat, dt, ({ x, y }) => {
        const open = openDirs(world, x, y);
        const forward = open.filter((name) => name !== OPPOSITE[cat.face]);
        const options = forward.length ? forward : open;
        const straying = { chase: 0.1, ambush: 0.15, roam: 0.6, shy: 0.2 }[cat.kind];
        if (world.random() < straying) return pick(options, world.random);
        const reach = distances(COLS, ROWS, goalOf(world, cat), (cx, cy) => !isWall(world, cx, cy));
        const cost = (name) => reach(x + DIRS[name][0], y + DIRS[name][1]);
        return options.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    });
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
            placeActors(world);
            world.status = 'play';
            events.push({ type: 'retry' });
        }
        return events;
    }
    world.safe = Math.max(0, world.safe - dt);
    if (world.fruit && (world.fruit.time -= dt) <= 0) world.fruit = null;
    movePlayer(world, input.dir, dt, events);
    for (const cat of world.cats) {
        moveCat(world, cat, dt);
        if (!near(cat, world.player, 0.7)) continue;
        if (cat.sleep > 0) {
            const score = PET_SCORE[Math.min(world.petted, PET_SCORE.length - 1)];
            events.push({ type: 'pet', ...position(cat), score });
            world.petted += 1;
            world.score += score;
            Object.assign(cat, createWalker(HOME.x, HOME.y, cat.speed), { wait: 3, sleep: 0 });
        } else if (world.safe <= 0 && cat.wait <= 0) {
            world.lives -= 1;
            world.status = 'down';
            world.timer = DOWN_SEC;
            events.push({ type: 'die', ...position(world.player) });
            return events;
        }
    }
    if (!world.crumbs.size && !world.powers.size) {
        world.score += 500;
        world.status = 'clear';
        world.timer = CLEAR_SEC;
        events.push({ type: 'clear' });
    }
    return events;
}
