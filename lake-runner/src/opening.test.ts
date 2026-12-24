import { describe, expect, it } from 'vitest';
import { MOVE_SEC, PSYCH_SEC, SHOUT_AT, psychAt, stretchAt, stretchEnd } from './opening';

describe('オープニング', () => {
    it('ストレッチは どの しゅるいも 立ち姿から はじまり 立ち姿で おわる', () => {
        for (let i = 0; i <= 8; i++) for (const t of [i * MOVE_SEC, (i + 1) * MOVE_SEC - 1e-6]) {
            const { overhead, lean, cross, squat, dip } = stretchAt(t);
            for (const value of [overhead, lean, cross, squat, dip]) expect(value).toBeCloseTo(0, 4);
        }
    });

    it('ひとまわりの あいだに、のび・うで・くっしんを ぜんぶ 見せる', () => {
        const middles = [0, 1, 2, 3].map((i) => stretchAt((i + 0.5) * MOVE_SEC));
        expect(middles.map((m) => [m.overhead, m.cross, m.squat])).toEqual([[1, 0, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1]]);
        expect(middles[1].side).toBe(-middles[2].side);
    });

    it('気合いは ストレッチの きれめから はじまる', () => {
        for (const t of [0, 1, MOVE_SEC - 0.1, MOVE_SEC * 3.4]) {
            const end = stretchEnd(t, 1.2);
            expect(end - t).toBeGreaterThanOrEqual(1.2);
            expect(end - t).toBeLessThan(1.2 + MOVE_SEC);
            expect(stretchAt(end).overhead).toBeCloseTo(0, 4);
        }
    });

    it('しゃがんで ためてから、かけ声と いっしょに こぶしを つきあげる', () => {
        expect(psychAt(SHOUT_AT - 0.15).dip).toBeGreaterThan(0.2);
        expect(psychAt(SHOUT_AT - 0.15).burst).toBe(0);
        expect(psychAt(SHOUT_AT + 0.1).burst).toBe(1);
        expect(psychAt(PSYCH_SEC)).toMatchObject({ slap: 0, burst: 1 });
        expect(psychAt(PSYCH_SEC).dip).toBeCloseTo(0);
    });
});
