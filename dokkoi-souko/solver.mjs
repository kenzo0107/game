import { DIRS, neighbor, reachable } from './logic.js';

function deadSquares(level) {
    const live = new Set(level.goals);
    const queue = [...level.goals];
    while (queue.length) {
        const i = queue.shift();
        for (const dir of Object.keys(DIRS)) {
            const prev = neighbor(level, i, dir);
            const puller = neighbor(level, prev, dir);
            if (prev < 0 || puller < 0 || level.walls.has(prev) || level.walls.has(puller)) continue;
            if (!level.floor.has(prev) || live.has(prev)) continue;
            live.add(prev);
            queue.push(prev);
        }
    }
    return new Set([...level.floor].filter((i) => !live.has(i)));
}

function normalize(level, player, boxes) {
    const area = reachable(level, player, boxes);
    return { area, key: `${Math.min(...area)}|${[...boxes].sort((a, b) => a - b).join(',')}` };
}

export function solvePushes(level, state, limit = 2_000_000) {
    const dead = deadSquares(level);
    if (state.boxes.some((b) => dead.has(b) && !level.goals.has(b))) return null;
    const start = new Set(state.boxes);
    const first = normalize(level, state.player, start);
    const seen = new Set([first.key]);
    let frontier = [{ boxes: start, area: first.area }];
    for (let depth = 0; frontier.length; depth++) {
        const next = [];
        for (const { boxes, area } of frontier) {
            if ([...boxes].every((b) => level.goals.has(b))) return depth;
            for (const box of boxes) {
                for (const dir of Object.keys(DIRS)) {
                    const to = neighbor(level, box, dir);
                    const { dx, dy } = DIRS[dir];
                    const from = box - dx - dy * level.width;
                    if (!area.has(from) || to < 0 || level.walls.has(to) || boxes.has(to) || dead.has(to)) continue;
                    const moved = new Set(boxes);
                    moved.delete(box);
                    moved.add(to);
                    const n = normalize(level, box, moved);
                    if (seen.has(n.key)) continue;
                    seen.add(n.key);
                    if (seen.size > limit) throw new Error('探索が上限を超えた');
                    next.push({ boxes: moved, area: n.area });
                }
            }
        }
        frontier = next;
    }
    return null;
}
