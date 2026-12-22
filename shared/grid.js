export const DIRS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
export const DIR_NAMES = Object.keys(DIRS);
export const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

export const createWalker = (x, y, speed, extra = {}) => ({ x, y, dir: null, face: 'down', t: 0, speed, ...extra });

export function position({ x, y, dir, t }) {
    const [dx, dy] = dir ? DIRS[dir] : [0, 0];
    return { x: x + dx * t, y: y + dy * t };
}

export const near = (a, b, range = 0.6) => {
    const p = position(a);
    const q = position(b);
    return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < range;
};

export function turnBack(walker) {
    const [dx, dy] = DIRS[walker.dir];
    walker.x += dx;
    walker.y += dy;
    walker.t = 1 - walker.t;
    walker.dir = OPPOSITE[walker.dir];
    walker.face = walker.dir;
}

export function advance(walker, dt, choose, onArrive = () => {}) {
    let move = walker.speed * dt;
    while (move > 0) {
        if (!walker.dir) {
            const dir = choose(walker);
            if (!dir) return;
            walker.dir = dir;
            walker.face = dir;
            walker.t = 0;
        }
        const rest = 1 - walker.t;
        if (move < rest) {
            walker.t += move;
            return;
        }
        move -= rest;
        const [dx, dy] = DIRS[walker.dir];
        walker.x += dx;
        walker.y += dy;
        walker.dir = null;
        walker.t = 0;
        onArrive(walker);
    }
}

export function distances(width, height, from, passable) {
    const map = new Int16Array(width * height).fill(-1);
    map[from.y * width + from.x] = 0;
    const queue = [from];
    for (const { x, y } of queue) {
        for (const [dx, dy] of Object.values(DIRS)) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            if (map[ny * width + nx] !== -1 || !passable(nx, ny)) continue;
            map[ny * width + nx] = map[y * width + x] + 1;
            queue.push({ x: nx, y: ny });
        }
    }
    return (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? -1 : map[y * width + x]);
}

export function seeded(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const pick = (items, random) => items[Math.floor(random() * items.length)];
