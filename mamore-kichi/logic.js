import { DIRS, DIR_NAMES, OPPOSITE, advance, createWalker, distances, pick, position, seeded, turnBack } from '../shared/grid.js';

export const SIZE = 13;
export const EMPTY = 0;
export const BRICK = 1;
export const STEEL = 2;
export const WATER = 3;
export const BUSH = 4;
export const BASE = { x: 6, y: 12 };
export const START = { x: 4, y: 12 };
export const SPAWNS = [{ x: 6, y: 0 }, { x: 0, y: 0 }, { x: 12, y: 0 }];
export const BASE_HP = 3;
const PLAYER_SPEED = 4;
const SHOT_SPEED = 9;
const RELOAD_SEC = 0.28;
const SAFE_SEC = 2.5;
const RESPAWN_SEC = 1.2;
const SPAWN_GAP_SEC = 2.4;
const FREEZE_SEC = 6;
const CLEAR_SEC = 1.8;
const RETHINK_SEC = 0.35;
const KINDS = {
    normal: { speed: 1.7, hp: 1, score: 100 },
    fast: { speed: 3, hp: 1, score: 200 },
    heavy: { speed: 1.3, hp: 3, score: 400 },
};
const ITEMS = ['star', 'freeze', 'repair', 'heart'];
const FORT = [[5, 12], [5, 11], [6, 11], [7, 11], [7, 12]];

export const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
export const tile = (world, x, y) => world.tiles[y * SIZE + x];
const isBase = (x, y) => x === BASE.x && y === BASE.y;
const drivable = (world, x, y) => inside(x, y) && !isBase(x, y) && (tile(world, x, y) === EMPTY || tile(world, x, y) === BUSH);
const breakable = (world, x, y) => drivable(world, x, y) || (inside(x, y) && !isBase(x, y) && tile(world, x, y) === BRICK);
const routeToBase = (world) => distances(SIZE, SIZE, BASE, (x, y) => breakable(world, x, y));

const buildFort = (tiles, kind) => {
    for (const [x, y] of FORT) tiles[y * SIZE + x] = kind;
};

export function createMap(random) {
    for (;;) {
        const tiles = new Uint8Array(SIZE * SIZE);
        const put = (x, y, kind) => {
            for (const cx of [x, SIZE - 1 - x]) if (inside(cx, y)) tiles[y * SIZE + cx] = kind;
        };
        for (let i = 0; i < 13; i++) {
            const x = Math.floor(random() * 7);
            const y = 1 + Math.floor(random() * 10);
            const kind = pick([BRICK, BRICK, BRICK, BRICK, STEEL, WATER, BUSH, BUSH], random);
            const across = random() < 0.5;
            const length = kind === STEEL ? 1 : 2 + Math.floor(random() * 2);
            for (let k = 0; k < length; k++) put(across ? Math.min(x + k, 6) : x, across ? y : Math.min(y + k, 10), kind);
        }
        for (const { x, y } of [...SPAWNS, START, { x: SIZE - 1 - START.x, y: START.y }]) tiles[y * SIZE + x] = EMPTY;
        buildFort(tiles, BRICK);
        const world = { tiles };
        const reach = routeToBase(world);
        if ([...SPAWNS, START].every(({ x, y }) => reach(x, y) >= 0)) return tiles;
    }
}

const kindOf = (stage, i) => (stage >= 2 && i % 5 === 4 ? 'heavy' : stage >= 1 && i % 3 === 2 ? 'fast' : 'normal');

const newPlayer = () => createWalker(START.x, START.y, PLAYER_SPEED, { face: 'up', reload: 0 });

export function loadStage(world, stage) {
    Object.assign(world, {
        stage,
        tiles: createMap(seeded(stage + 5)),
        player: newPlayer(),
        foes: [],
        shots: [],
        items: [],
        queue: Array.from({ length: Math.min(8 + stage * 2, 20) }, (_, i) => ({ kind: kindOf(stage, i), carries: i % 4 === 3 })),
        spawned: 0,
        spawnIn: 1,
        baseHp: BASE_HP,
        freeze: 0,
        safe: SAFE_SEC,
        respawn: 0,
        status: 'play',
        timer: 0,
    });
    world.total = world.queue.length;
    return world;
}

export const createWorld = (random = Math.random) => loadStage({ score: 0, lives: 3, star: 0, random }, 0);

export const remaining = (world) => world.queue.length + world.foes.length;

const occupies = (tank, x, y) => {
    if (tank.x === x && tank.y === y) return true;
    return tank.dir !== null && tank.x + DIRS[tank.dir][0] === x && tank.y + DIRS[tank.dir][1] === y;
};
const blockedByTank = (world, self, x, y) => [world.respawn > 0 ? null : world.player, ...world.foes].some((tank) => tank && tank !== self && occupies(tank, x, y));

function shoot(world, tank, mine) {
    const p = position(tank);
    world.shots.push({ x: p.x, y: p.y, dir: tank.face, mine, owner: tank });
}

function movePlayer(world, input, dt, events) {
    const { player } = world;
    player.reload -= dt;
    if (player.dir && input.dir === OPPOSITE[player.dir] && !blockedByTank(world, player, player.x, player.y)) turnBack(player);
    advance(
        player,
        dt,
        ({ x, y }) => {
            if (!input.dir) return null;
            player.face = input.dir;
            const nx = x + DIRS[input.dir][0];
            const ny = y + DIRS[input.dir][1];
            return drivable(world, nx, ny) && !blockedByTank(world, player, nx, ny) ? input.dir : null;
        },
        ({ x, y }) => takeItem(world, x, y, events),
    );
    const flying = world.shots.filter((s) => s.mine).length;
    if ((input.pressed || input.action) && player.reload <= 0 && flying < 1 + Math.min(world.star, 2)) {
        player.reload = RELOAD_SEC;
        shoot(world, player, true);
        events.push({ type: 'shoot' });
    }
}

function takeItem(world, x, y, events) {
    const index = world.items.findIndex((i) => i.x === x && i.y === y);
    if (index < 0) return;
    const [{ kind }] = world.items.splice(index, 1);
    if (kind === 'star') world.star = Math.min(world.star + 1, 2);
    if (kind === 'freeze') world.freeze = FREEZE_SEC;
    if (kind === 'heart') world.lives = Math.min(world.lives + 1, 5);
    if (kind === 'repair') {
        world.baseHp = BASE_HP;
        for (const [fx, fy] of FORT) if (![world.player, ...world.foes].some((t) => occupies(t, fx, fy))) world.tiles[fy * SIZE + fx] = BRICK;
    }
    world.score += 200;
    events.push({ type: 'item', x, y, kind });
}

function spawn(world, dt) {
    world.spawnIn -= dt;
    if (world.spawnIn > 0 || !world.queue.length || world.foes.length >= Math.min(3 + Math.floor(world.stage / 3), 5)) return;
    const place = SPAWNS.map((_, i) => SPAWNS[(world.spawned + i) % SPAWNS.length]).find(({ x, y }) => !blockedByTank(world, null, x, y));
    if (!place) return;
    const { kind, carries } = world.queue.shift();
    world.foes.push(createWalker(place.x, place.y, KINDS[kind].speed + Math.min(world.stage * 0.05, 0.6), { kind, carries, hp: KINDS[kind].hp, wait: 0.8, reload: 1.5 }));
    world.spawned += 1;
    world.spawnIn = SPAWN_GAP_SEC;
}

function moveFoe(world, foe, dt) {
    foe.reload -= dt;
    if (foe.reload <= 0) {
        foe.reload = Math.max(0.9, 1.9 - world.stage * 0.08) + world.random() * 0.9;
        shoot(world, foe, false);
    }
    if (foe.wait > 0) {
        foe.wait -= dt;
        return;
    }
    advance(foe, dt, ({ x, y }) => {
        const atBase = DIR_NAMES.find((name) => isBase(x + DIRS[name][0], y + DIRS[name][1]));
        if (atBase) {
            foe.face = atBase;
            foe.wait = RETHINK_SEC;
            return null;
        }
        const options = DIR_NAMES.filter((name) => breakable(world, x + DIRS[name][0], y + DIRS[name][1]));
        if (!options.length) return null;
        let next = foe.face;
        const roll = world.random();
        if (roll < 0.5) {
            const reach = routeToBase(world);
            const cost = (name) => reach(x + DIRS[name][0], y + DIRS[name][1]);
            const toward = options.filter((name) => cost(name) >= 0);
            if (toward.length) next = toward.reduce((a, b) => (cost(b) < cost(a) ? b : a));
        }
        if (roll > 0.85 || !options.includes(next)) next = pick(options, world.random);
        foe.face = next;
        const nx = x + DIRS[next][0];
        const ny = y + DIRS[next][1];
        if (drivable(world, nx, ny) && !blockedByTank(world, foe, nx, ny)) return next;
        foe.wait = RETHINK_SEC;
        if (tile(world, nx, ny) === BRICK) foe.reload = Math.min(foe.reload, 0.3);
        return null;
    });
}

function hurtFoe(world, foe, events) {
    foe.hp -= 1;
    const p = position(foe);
    if (foe.hp > 0) return events.push({ type: 'clink', ...p });
    world.foes.splice(world.foes.indexOf(foe), 1);
    const { score } = KINDS[foe.kind];
    world.score += score;
    events.push({ type: 'defeat', ...p, score });
    if (foe.carries) {
        const free = world.tiles.reduce((list, _, i) => (drivable(world, i % SIZE, Math.floor(i / SIZE)) && i >= SIZE * 3 ? [...list, i] : list), []);
        const reach = distances(SIZE, SIZE, { x: Math.round(position(world.player).x), y: Math.round(position(world.player).y) }, (x, y) => breakable(world, x, y));
        const cell = pick(free.filter((i) => reach(i % SIZE, Math.floor(i / SIZE)) > 0), world.random);
        if (cell !== undefined) {
            world.items.push({ x: cell % SIZE, y: Math.floor(cell / SIZE), kind: pick(ITEMS, world.random) });
            events.push({ type: 'drop' });
        }
    }
}

const touches = (shot, tank) => {
    const p = position(tank);
    return Math.abs(p.x - shot.x) < 0.55 && Math.abs(p.y - shot.y) < 0.55;
};

function moveShots(world, dt, events) {
    // 1 回で進めると、向かい合った弾どうしがすり抜ける
    for (let part = 0; part < 2; part++) {
        for (const shot of world.shots) {
            if (shot.gone) continue;
            shot.x += (DIRS[shot.dir][0] * SHOT_SPEED * dt) / 2;
            shot.y += (DIRS[shot.dir][1] * SHOT_SPEED * dt) / 2;
            const x = Math.round(shot.x);
            const y = Math.round(shot.y);
            if (!inside(x, y)) {
                shot.gone = true;
                continue;
            }
            const t = tile(world, x, y);
            if (t === BRICK || t === STEEL) {
                shot.gone = true;
                if (t === BRICK) world.tiles[y * SIZE + x] = EMPTY;
                events.push({ type: t === BRICK ? 'brick' : 'clink', x, y });
            } else if (isBase(x, y)) {
                shot.gone = true;
                // 自分の弾で基地がこわれると、守っているつもりの子どもが理由のわからないまま負ける
                if (shot.mine) continue;
                world.baseHp -= 1;
                events.push({ type: 'base', x, y, hp: world.baseHp });
            } else if (shot.mine) {
                const foe = world.foes.find((f) => touches(shot, f));
                if (foe) {
                    shot.gone = true;
                    hurtFoe(world, foe, events);
                }
            } else if (world.respawn <= 0 && touches(shot, world.player)) {
                shot.gone = true;
                if (world.safe <= 0) {
                    world.lives -= 1;
                    world.star = Math.max(0, world.star - 1);
                    world.respawn = RESPAWN_SEC;
                    events.push({ type: 'die', ...position(world.player) });
                }
            }
        }
        for (const a of world.shots.filter((s) => s.mine && !s.gone)) {
            const b = world.shots.find((s) => !s.mine && !s.gone && Math.abs(s.x - a.x) + Math.abs(s.y - a.y) < 0.4);
            if (!b) continue;
            a.gone = true;
            b.gone = true;
            events.push({ type: 'cancel', x: a.x, y: a.y });
        }
        world.shots = world.shots.filter((s) => !s.gone);
    }
}

export function step(world, input, dt) {
    const events = [];
    if (world.status !== 'play') {
        world.timer -= dt;
        if (world.timer > 0) return events;
        if (world.status === 'clear') {
            loadStage(world, world.stage + 1);
            events.push({ type: 'stage' });
        } else world.status = 'over';
        return events;
    }
    world.safe = Math.max(0, world.safe - dt);
    world.freeze = Math.max(0, world.freeze - dt);
    if (world.respawn > 0) {
        world.respawn -= dt;
        if (world.respawn <= 0) {
            if (world.foes.some((f) => occupies(f, START.x, START.y))) world.respawn = dt;
            else {
                world.player = newPlayer();
                world.safe = SAFE_SEC;
            }
        }
    } else movePlayer(world, input, dt, events);
    spawn(world, dt);
    if (world.freeze <= 0) for (const foe of world.foes) moveFoe(world, foe, dt);
    moveShots(world, dt, events);

    if (world.lives <= 0 || world.baseHp <= 0) {
        world.status = 'lost';
        world.timer = CLEAR_SEC;
        events.push({ type: 'lost', base: world.baseHp <= 0 });
    } else if (!remaining(world)) {
        const bonus = 300 + world.baseHp * 200;
        world.score += bonus;
        world.status = 'clear';
        world.timer = CLEAR_SEC;
        events.push({ type: 'clear', bonus });
    }
    return events;
}
