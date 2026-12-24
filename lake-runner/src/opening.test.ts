import { describe, expect, it } from 'vitest';
import { MOVE_SEC, PSYCH_SEC, SHOUT_AT, STRETCH_SEC, psychAt, stretchAt } from './opening';

describe('オープニング', () => {
    it('ストレッチは どの しゅるいも 立ち姿から はじまり 立ち姿で おわる', () => {
        for (let i = 0; i <= 2; i++) for (const t of [i * MOVE_SEC, (i + 1) * MOVE_SEC - 1e-6]) {
            const { overhead, lean, cross, squat, dip } = stretchAt(t);
            for (const value of [overhead, lean, cross, squat, dip]) expect(value).toBeCloseTo(0, 4);
        }
    });

    it('のび・うで・くっしんを じゅんに ひとつずつ 見せて、気合いに うつる', () => {
        const middles = [0, 1, 2].map((i) => stretchAt((i + 0.5) * MOVE_SEC));
        expect(middles.map((m) => [m.overhead, m.cross, m.squat])).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
        expect(STRETCH_SEC).toBeCloseTo(MOVE_SEC * middles.length);
    });

    it('しゃがんで ためてから、かけ声と いっしょに こぶしを つきあげる', () => {
        expect(psychAt(SHOUT_AT - 0.15).dip).toBeGreaterThan(0.2);
        expect(psychAt(SHOUT_AT - 0.15).burst).toBe(0);
        expect(psychAt(SHOUT_AT + 0.1).burst).toBe(1);
        expect(psychAt(PSYCH_SEC)).toMatchObject({ slap: 0, burst: 1 });
        expect(psychAt(PSYCH_SEC).dip).toBeCloseTo(0);
    });
});
