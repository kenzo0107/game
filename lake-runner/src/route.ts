import { STAGES } from './course';

export type Route = { to: 'title' } | { to: 'debug' } | { to: 'practice'; stage: number; index: number };

export const DEBUG_HASH = '#debug';

export const practiceHash = (stage: number, index: number) => `${DEBUG_HASH}/${stage + 1}-${index + 1}`;

export function routeOf(hash: string): Route {
    if (hash === DEBUG_HASH) return { to: 'debug' };
    for (const [stage, { sections }] of STAGES.entries()) {
        const index = sections.findIndex((_, i) => practiceHash(stage, i) === hash);
        if (index >= 0) return { to: 'practice', stage, index };
    }
    return { to: 'title' };
}
