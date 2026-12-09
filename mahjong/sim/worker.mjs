import { parentPort, workerData } from 'node:worker_threads';
import { playHanchan } from './engine.js';
import { POLICIES } from './policies.js';

const { hero, field, seed, seeds } = workerData;
const out = seeds.map((i) => {
    const games = hero === field ? [playHanchan([0, 1, 2, 3].map(() => POLICIES[field]), seed + i)] : null;
    const rows = [0, 1, 2, 3].map((seat) => {
        const r = games?.[0] ?? playHanchan([0, 1, 2, 3].map((q) => POLICIES[q === seat ? hero : field]), seed + i);
        return { rank: r.ranks[seat], score: r.scores[seat], stats: r.stats[seat] };
    });
    return { i, rows };
});
parentPort.postMessage(out);
