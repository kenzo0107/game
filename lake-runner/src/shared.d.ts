declare module '*/shared/chiptune.js' {
    export interface Song { tempo: number; melody: number[]; bass: number[] }
    export function createChiptune(options: { on: boolean; song?: Song; volume?: number }): {
        unlock(): void;
        setOn(value: boolean): void;
        play(song?: Song): void;
        stop(): void;
        sfx(name: 'start' | 'pick' | 'crumb' | 'dig' | 'hit' | 'clink' | 'bounce' | 'shoot' | 'place' | 'boom' | 'power' | 'score' | 'miss' | 'clear' | 'over'): void;
    };
}
declare module '*/shared/store.js' {
    export const store: { get(key: string, fallback: string): string; set(key: string, value: string | number): void };
}
declare module '*/shared/audio-session.js';
declare module '*/shared/no-zoom.js';
