export const DIRS = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 },
};

export function parseLevel(rows) {
    const height = rows.length;
    const width = Math.max(...rows.map((r) => r.length));
    const walls = new Set();
    const goals = new Set();
    const boxes = [];
    let player = -1;
    rows.forEach((row, y) => {
        [...row.padEnd(width)].forEach((ch, x) => {
            const i = y * width + x;
            if (ch === '#') walls.add(i);
            if (ch === '.' || ch === '*' || ch === '+') goals.add(i);
            if (ch === '$' || ch === '*') boxes.push(i);
            if (ch === '@' || ch === '+') player = i;
        });
    });
    if (player < 0) throw new Error('プレイヤーがいない');
    if (boxes.length !== goals.size) throw new Error(`箱 ${boxes.length} と ゴール ${goals.size} の数が合わない`);
    const level = { width, height, walls, goals, floor: new Set() };
    level.floor = reachable(level, player, new Set());
    return { level, state: { player, boxes: boxes.sort((a, b) => a - b), moves: 0, pushes: 0 } };
}

export function neighbor(level, i, dir) {
    const { dx, dy } = DIRS[dir];
    const x = (i % level.width) + dx;
    const y = Math.floor(i / level.width) + dy;
    if (x < 0 || y < 0 || x >= level.width || y >= level.height) return -1;
    return y * level.width + x;
}

function isOpen(level, i, boxes) {
    return i >= 0 && !level.walls.has(i) && !boxes.has(i);
}

export function reachable(level, from, boxes) {
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length) {
        const i = queue.shift();
        for (const dir of Object.keys(DIRS)) {
            const n = neighbor(level, i, dir);
            if (isOpen(level, n, boxes) && !seen.has(n)) {
                seen.add(n);
                queue.push(n);
            }
        }
    }
    return seen;
}

export function move(level, state, dir) {
    const next = neighbor(level, state.player, dir);
    if (next < 0 || level.walls.has(next)) return null;
    const boxIndex = state.boxes.indexOf(next);
    if (boxIndex < 0) {
        return { ...state, player: next, moves: state.moves + 1, pushed: null };
    }
    const beyond = neighbor(level, next, dir);
    if (!isOpen(level, beyond, new Set(state.boxes))) return null;
    const boxes = state.boxes.map((b) => (b === next ? beyond : b)).sort((a, b) => a - b);
    return {
        player: next,
        boxes,
        moves: state.moves + 1,
        pushes: state.pushes + 1,
        pushed: { from: next, to: beyond },
    };
}

export function isSolved(level, state) {
    return state.boxes.every((b) => level.goals.has(b));
}

export function boxesOnGoal(level, state) {
    return state.boxes.filter((b) => level.goals.has(b)).length;
}

export function rank(pushes, best) {
    if (pushes <= best) return 3;
    if (pushes <= Math.ceil(best * 1.3)) return 2;
    return 1;
}

export function stuckBoxes(level, state) {
    const wall = (i, dir) => {
        const n = neighbor(level, i, dir);
        return n < 0 || level.walls.has(n);
    };
    return state.boxes.filter(
        (b) => !level.goals.has(b) && (wall(b, 'up') || wall(b, 'down')) && (wall(b, 'left') || wall(b, 'right')),
    );
}

export function pathTo(level, state, target) {
    const boxes = new Set(state.boxes);
    const prev = new Map([[state.player, null]]);
    const queue = [state.player];
    while (queue.length) {
        const i = queue.shift();
        if (i === target) break;
        for (const dir of Object.keys(DIRS)) {
            const n = neighbor(level, i, dir);
            if (n >= 0 && !level.walls.has(n) && !boxes.has(n) && !prev.has(n)) {
                prev.set(n, [i, dir]);
                queue.push(n);
            }
        }
    }
    if (!prev.has(target)) return null;
    const dirs = [];
    for (let i = target; prev.get(i); i = prev.get(i)[0]) dirs.unshift(prev.get(i)[1]);
    return dirs;
}
