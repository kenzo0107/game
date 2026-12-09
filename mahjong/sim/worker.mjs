import { parentPort, workerData } from 'node:worker_threads';
import { playHanchan } from './engine.js';
import { POLICIES } from './policies.js';

const { hero, field, seed, games } = workerData;
const out = games.map((i) => {
    const seat = i % 4;
    const policies = [0, 1, 2, 3].map((q) => POLICIES[q === seat ? hero : field]);
    const r = playHanchan(policies, seed + i);
    return { i, rank: r.ranks[seat], score: r.scores[seat], stats: r.stats[seat] };
});
parentPort.postMessage(out);
