import { DIRS, DIR_NAMES, OPPOSITE, advance, createWalker, distances, near, pick, position, seeded, turnBack } from '../shared/grid.js';

export const COLS = 11;
export const ROWS = 13;
export const FLOOR = 0;
export const PILLAR = 1;
export const CRATE = 2;
export const START = { x: 1, y: 1 };
const FUSE_SEC = 2.4;
const FIRE_SEC = 0.5;
const CHAIN_SEC = 0.08;
const SAFE_SEC = 2.5;
const DOWN_SEC = 1.4;
const CLEAR_SEC = 1.6;
const BASE_SPEED = 3.8;
const FOE_SCORE = { slime: 100, bat: 200, oni: 400 };
const ITEMS = ['fire', 'bomb', 'speed'];

export const tile = (world, x, y) => world.tiles[y * COLS + x];
const bombAt = (world, x, y) => world.bombs.some((b) => b.x === x && b.y === y);
export const burning = (world, x, y) => world.fires.some((f) => f.x === x && f.y === y);

const foeKinds = (stage) => {
    const count = Math.min(3 + stage, 8);
    return Array.from({ length: count }, (_, i) => (stage >= 4 && i % 4 === 3 ? 'oni' : stage >= 1 && i % 3 === 2 ? 'bat' : 'slime'));
};

export function loadStage(world, stage) {
    const random = seeded(stage + 21);
    const tiles = new Uint8Array(COLS * ROWS);
    const free = [];
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const i = y * COLS + x;
            if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 || (x % 2 === 0 && y % 2 === 0)) tiles[i] = PILLAR;
            else if (x + y > 4) free.push({ x, y });
        }
    }
    const take = (ok = () => true) => {
        const options = free.filter(ok);
        const spot = pick(options, random);
        free.splice(free.indexOf(spot), 1);
        return spot;
    };
    Object.assign(world, { stage, tiles, bombs: [], fires: [], items: [], status: 'play', timer: 0, safe: SAFE_SEC });
    world.foes = foeKinds(stage).map((kind) => {
        const { x, y } = take((s) => s.x + s.y > 9);
        return createWalker(x, y, { slime: 1.5, bat: 2.4, oni: 2.1 }[kind] + Math.min(stage * 0.06, 0.6), { kind, wait: 1 });
    });
    const crates = Array.from({ length: Math.min(30 + stage, 40) }, () => take());
    for (const { x, y } of crates) tiles[y * COLS + x] = CRATE;
    world.hidden = new Map(crates.slice(1, 6).map(({ x, y }, i) => [y * COLS + x, ITEMS[i % ITEMS.length]]));
    world.exit = { ...crates[0], open: false };
    world.player = createWalker(START.x, START.y, BASE_SPEED + world.speed * 0.5);
    return world;
}

export const createWorld = (random = Math.random) => loadStage({ score: 0, lives: 3, fire: 1, bomb: 1, speed: 0, random }, 0);

const walkable = (world, x, y, flying = false) => {
    const t = tile(world, x, y);
    return (t === FLOOR || (flying && t === CRATE)) && !bombAt(world, x, y);
};

export function blastCells(world, bomb) {
    const cells = [{ x: bomb.x, y: bomb.y }];
    for (const [dx, dy] of Object.values(DIRS)) {
        for (let i = 1; i <= bomb.power; i++) {
            const x = bomb.x + dx * i;
            const y = bomb.y + dy * i;
            const t = tile(world, x, y);
            if (t === PILLAR) break;
            cells.push({ x, y });
            if (t === CRATE) break;
        }
    }
    return cells;
}

function explode(world, bomb, events) {
    world.bombs.splice(world.bombs.indexOf(bomb), 1);
    const cells = blastCells(world, bomb);
    events.push({ type: 'boom', x: bomb.x, y: bomb.y });
    for (const { x, y } of cells) {
        const i = y * COLS + x;
        world.items = world.items.filter((item) => item.x !== x || item.y !== y);
        for (const other of world.bombs) if (other.x === x && other.y === y) other.fuse = Math.min(other.fuse, CHAIN_SEC);
        if (world.tiles[i] === CRATE) {
            world.tiles[i] = FLOOR;
            world.score += 10;
            events.push({ type: 'crate', x, y });
            if (world.hidden.has(i)) world.items.push({ x, y, kind: world.hidden.get(i) });
        }
        world.fires.push({ x, y, time: FIRE_SEC });
    }
}

function movePlayer(world, input, dt, events) {
    const { player } = world;
    const leftBomb = bombAt(world, player.x, player.y) && player.t >= 0.5;
    if (player.dir && input.dir === OPPOSITE[player.dir] && !leftBomb) turnBack(player);
    advance(
        player,
        dt,
        ({ x, y }) => {
            if (!input.dir) return null;
            player.face = input.dir;
            return walkable(world, x + DIRS[input.dir][0], y + DIRS[input.dir][1]) ? input.dir : null;
        },
        ({ x, y }) => {
            const item = world.items.find((i) => i.x === x && i.y === y);
            if (item) {
                world.items.splice(world.items.indexOf(item), 1);
                world[item.kind] = Math.min(world[item.kind] + 1, item.kind === 'speed' ? 4 : 6);
                player.speed = BASE_SPEED + world.speed * 0.5;
                world.score += 50;
                events.push({ type: 'item', x, y, kind: item.kind });
            }
        },
    );
    if (input.pressed && world.bombs.length < world.bomb) {
        const p = position(player);
        const at = { x: Math.round(p.x), y: Math.round(p.y) };
        if (!bombAt(world, at.x, at.y) && !(world.exit.x === at.x && world.exit.y === at.y)) {
            world.bombs.push({ ...at, fuse: FUSE_SEC, power: world.fire });
            events.push({ type: 'place' });
        }
    }
}

function moveFoe(world, foe, dt) {
    if (foe.wait > 0) {
        foe.wait -= dt;
        return;
    }
    const flying = foe.kind === 'bat';
    advance(foe, dt, ({ x, y }) => {
        const options = DIR_NAMES.filter((name) => walkable(world, x + DIRS[name][0], y + DIRS[name][1], flying));
        if (!options.length) return null;
        if (foe.kind === 'oni' && world.random() < 0.75) {
            const p = position(world.player);
            const reach = distances(COLS, ROWS, { x: Math.round(p.x), y: Math.round(p.y) }, (cx, cy) => walkable(world, cx, cy));
            const cost = (name) => reach(x + DIRS[name][0], y + DIRS[name][1]);
            const toward = options.filter((name) => cost(name) >= 0);
            if (toward.length) return toward.reduce((a, b) => (cost(b) < cost(a) ? b : a));
        }
        if (options.includes(foe.face) && world.random() < 0.7) return foe.face;
        const forward = options.filter((name) => name !== OPPOSITE[foe.face]);
        return pick(forward.length ? forward : options, world.random);
    });
}

const inFire = (world, walker) => {
    const p = position(walker);
    return burning(world, Math.round(p.x), Math.round(p.y));
};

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
            world.player = createWalker(START.x, START.y, BASE_SPEED + world.speed * 0.5);
            world.bombs = [];
            world.fires = [];
            world.safe = SAFE_SEC;
            world.status = 'play';
        }
        return events;
    }
    world.safe = Math.max(0, world.safe - dt);
    movePlayer(world, input, dt, events);
    for (const foe of world.foes) moveFoe(world, foe, dt);
    for (const fire of world.fires) fire.time -= dt;
    world.fires = world.fires.filter((f) => f.time > 0);
    for (const bomb of world.bombs) bomb.fuse -= dt;
    for (const bomb of world.bombs.filter((b) => b.fuse <= 0)) explode(world, bomb, events);

    const burnt = world.foes.filter((foe) => inFire(world, foe));
    burnt.forEach((foe, i) => {
        const score = FOE_SCORE[foe.kind] * 2 ** Math.min(i, 3);
        world.score += score;
        events.push({ type: 'defeat', ...position(foe), score });
    });
    world.foes = world.foes.filter((foe) => !burnt.includes(foe));
    if (!world.exit.open && !world.foes.length) {
        world.exit.open = true;
        events.push({ type: 'open', hidden: tile(world, world.exit.x, world.exit.y) === CRATE });
    }

    const { player, exit } = world;
    if (world.safe <= 0 && (inFire(world, player) || world.foes.some((foe) => near(foe, player, 0.65)))) {
        world.lives -= 1;
        world.status = 'down';
        world.timer = DOWN_SEC;
        world.fire = Math.max(1, world.fire - 1);
        events.push({ type: 'die', ...position(player) });
    } else if (exit.open && player.t < 0.3 && player.x === exit.x && player.y === exit.y) {
        world.score += 500;
        world.status = 'clear';
        world.timer = CLEAR_SEC;
        events.push({ type: 'clear' });
    }
    return events;
}
