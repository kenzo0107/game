import { expect, test } from 'vitest';
import { createFlick } from './flick';

const swipe = (dx: number, dy: number, ms: number) => {
    const move = createFlick({ x: 0, y: 0, at: 0 });
    return Array.from({ length: 10 }, (_, i) => (i + 1) / 10).filter((k) => move({ x: dx * k, y: dy * k, at: ms * k })).length;
};

test('はやく 上へ はらうと フリックに なる', () => expect(swipe(5, -45, 100)).toBe(1));
test('1回の うごきだけでも フリックに なる', () => expect(createFlick({ x: 0, y: 0, at: 0 })({ x: 0, y: -40, at: 16 })).toBe(true));
test.each([
    ['ゆっくり 上へ ずれる', 0, -60, 1000],
    ['下へ はらう', 0, 60, 100],
    ['横へ はらう', 60, -35, 100],
    ['すこし ゆれる', 4, -12, 50],
])('%s だけでは フリックに ならない', (_, dx, dy, ms) => expect(swipe(dx, dy, ms)).toBe(0));
test('おしつづけた あとに はらっても フリックに なる', () => {
    const move = createFlick({ x: 0, y: 0, at: 0 });
    expect(move({ x: 0, y: -2, at: 2000 })).toBe(false);
    expect(move({ x: 0, y: -40, at: 2060 })).toBe(true);
});
test.each([
    ['はなした 位置しか とどかなくても', [[-40, 2016]]],
    ['とちゅうの うごきが 2回だけでも', [[-25, 2016], [-50, 2033]]],
])('じっと おしつづけた あとは、%s フリックに なる', (_, moves) => {
    const move = createFlick({ x: 0, y: 0, at: 0 });
    expect(moves.map(([y, at]) => move({ x: 0, y, at })).at(-1)).toBe(true);
});
