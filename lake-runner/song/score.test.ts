import { describe, expect, test } from 'vitest';
import { BARS, CHORDS, HARMONY, LEAD, STEPS } from './score';

const total = (notes: [number, number][]) => notes.reduce((sum, [, steps]) => sum + steps, 0);

describe('BGM の 譜面', () => {
    test('どの 小節も 16分音符 16こ ぶん', () => {
        for (const bar of BARS) for (const part of [bar.guitar, bar.kick, bar.snare, bar.hat, bar.tom]) expect(part).toHaveLength(STEPS);
    });

    test('ギターの 記号は すべて 鳴らせる', () => {
        for (const bar of BARS) for (const mark of bar.guitar) expect('Pm-.' + Object.keys(CHORDS).join('')).toContain(mark);
    });

    test('メロディと ハモりは 伴奏と 同じ 長さ', () => {
        expect(total(LEAD)).toBe(BARS.length * STEPS);
        expect(total(HARMONY)).toBe(BARS.length * STEPS);
    });

    test('ハモりは いつも メロディの 3度 下', () => {
        const melody = LEAD.slice(-HARMONY.length + 1);
        HARMONY.slice(1).forEach(([midi], i) => expect([3, 4]).toContain(melody[i][0] - midi));
    });
});
