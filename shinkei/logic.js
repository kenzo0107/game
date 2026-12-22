import { SUITS, shuffle } from '../shared/cards.js';

const RECALL = { easy: 0.25, normal: 0.6, hard: 0.95 };

export function deal(pairs, random = Math.random) {
    const ranks = shuffle(Array.from({ length: 13 }, (_, i) => i + 1), random).slice(0, pairs);
    return shuffle(ranks.flatMap((rank) => shuffle(SUITS, random).slice(0, 2).map((suit) => ({ rank, suit }))), random);
}

export function createMemory(level, random = Math.random) {
    const known = new Map();
    const pick = (items) => items[Math.floor(random() * items.length)];
    return {
        see(index, rank) {
            if (random() < RECALL[level]) known.set(index, rank);
        },
        forget(index) {
            known.delete(index);
        },
        first(open) {
            const seen = new Map();
            for (const [index, rank] of known) {
                if (seen.has(rank)) return index;
                seen.set(rank, index);
            }
            const unknown = open.filter((i) => !known.has(i));
            return pick(unknown.length ? unknown : open);
        },
        second(open, first, rank) {
            const rest = open.filter((i) => i !== first);
            const match = rest.find((i) => known.get(i) === rank);
            if (match !== undefined) return match;
            const unknown = rest.filter((i) => !known.has(i));
            return pick(unknown.length ? unknown : rest);
        },
    };
}
