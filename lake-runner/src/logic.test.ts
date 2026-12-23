import { describe, expect, test } from 'vitest';
import { STAGES } from './course';
import type { Section } from './course';
import { createWorld, nextHand, sectionOf, step, swingAngle } from './logic';
import type { Button, GameEvent, Input, World } from './logic';
import { player } from './autoplay';

const DT = 1 / 60;
const none: Input = { a: false, b: false, pressed: [] };
const seeded = (seed: number) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
};

function run(w: World, control: (w: World) => Input, until: (w: World) => boolean, sec = 150) {
    const events: GameEvent[] = [];
    for (let i = 0; i < sec * 60 && !until(w); i++) events.push(...step(w, control(w), DT));
    return events;
}

function at(kind: Section['kind']): World {
    const stage = STAGES.findIndex((s) => s.sections.some((sec) => sec.kind === kind));
    const w = createWorld(stage, seeded(7));
    const target = STAGES[stage].sections.findIndex((sec) => sec.kind === kind);
    run(w, player(), () => w.status === 'play' && w.index === target);
    expect(sectionOf(w)?.kind).toBe(kind);
    return w;
}
const lost = (w: World) => w.status === 'down';

describe('コース', () => {
    test.each(STAGES.flatMap((_, stage) => [1, 22, 333, 4444].map((seed) => [stage, seed])))('%i 面は 案内どおりに 押せば ミスなしで ゴールできる（乱数 %i）', (stage, seed) => {
        const w = createWorld(stage, seeded(seed));
        const events = run(w, player(), () => ['clear', 'down'].includes(w.status));
        expect(w.status, `${sectionOf(w)?.kind} ${w.phase} ${w.n}`).toBe('clear');
        expect(w.time).toBeGreaterThan(STAGES[stage].time * 0.2);
        expect(events.filter((e) => e.type === 'slip')).toHaveLength(0);
    });
});

describe('何も しないと', () => {
    test.each(['leap', 'beam', 'swing', 'bars', 'ladder', 'cliff', 'spider', 'climb'] as const)('%s では 水に 落ちる', (kind) => {
        const w = at(kind);
        run(w, () => none, lost, 40);
        expect(w.status).toBe('down');
        expect(w.timedOut).toBe(false);
    });

    test.each(['steps', 'bags', 'wall'] as const)('%s では 落ちずに 待てる', (kind) => {
        const w = at(kind);
        run(w, () => none, lost, 8);
        expect(w.status).toBe('play');
    });
});

test('ななめいたは 乗ったまま 待つと すべり落ちる', () => {
    const w = at('steps');
    const auto = player();
    run(w, auto, () => w.n === 2 && w.phase === 'stand');
    run(w, () => none, lost, 5);
    expect(w.status).toBe('down');
});

test('ジャンプが 早すぎると 届かず 落ちる', () => {
    const w = at('leap');
    const sec = sectionOf(w)!;
    run(w, () => (sec.start - w.body.x < 2.5 && w.phase !== 'air' ? { ...none, pressed: ['B'] } : none), lost, 5);
    expect(w.status).toBe('down');
});

test('ロープを 後ろで はなすと 落ちる', () => {
    const w = at('swing');
    run(w, () => (w.phase === 'hang' && swingAngle(w) < 0 && w.pt > 0.2 ? { ...none, pressed: ['B'] } : none), lost, 10);
    expect(w.status).toBe('down');
});

test('うんていで 手を まちがえると 握力が 減り、進まない', () => {
    const w = at('bars');
    run(w, () => none, () => w.phase === 'hang' && w.pt > 0);
    const { grip, n } = w;
    step(w, { ...none, pressed: [nextHand(w) === 'A' ? 'B' : 'A'] }, DT);
    expect(w.n).toBe(n);
    expect(w.grip).toBeLessThan(grip - 0.05);
});

test('助走が 足りないと 壁を すべり落ちるが、ライフは 減らず やり直せる', () => {
    const w = at('wall');
    const lives = w.lives;
    const events = run(w, () => none, () => w.phase === 'back', 10);
    expect(events.some((e) => e.type === 'slide')).toBe(true);
    run(w, player(), () => w.status === 'clear' || lost(w));
    expect(w.status).toBe('clear');
    expect(w.lives).toBe(lives);
});

test('落ちると ライフが 減り、同じ 障害の 手前から 始まる', () => {
    const w = at('bars');
    run(w, () => none, lost, 40);
    run(w, () => none, () => w.status === 'play');
    expect(w.lives).toBe(2);
    expect(sectionOf(w)?.kind).toBe('bars');
    expect(w.body.x).toBeCloseTo(sectionOf(w)!.x0 + 0.4);
});

test('時間切れで ミスになり、3回で 終わる', () => {
    const w = createWorld(1, seeded(1));
    const events = run(w, () => none, () => w.status === 'over', 400);
    expect(w.status).toBe('over');
    expect(w.lives).toBe(0);
    w.time = 0.01;
    expect(events.length).toBeGreaterThan(0);
    const timed = at('wall');
    timed.time = 0.02;
    expect(run(timed, () => none, lost, 1).some((e) => e.type === 'timeup')).toBe(true);
});

test('まるたの 上では 右の B で 右へ、左の A で 左へ かたむく', () => {
    const right = at('beam');
    run(right, player(), () => right.phase === 'cross');
    const left = structuredClone({ ...right, random: undefined }) as unknown as World;
    run(right, () => ({ a: false, b: true, pressed: [] }), () => right.pt > 0.5);
    run(left, () => ({ a: true, b: false, pressed: [] }), () => left.pt > 0.5);
    expect(right.body.tilt).toBeGreaterThan(0.1);
    expect(left.body.tilt).toBeLessThan(-0.1);
});

const pressing = (button: Button): Input => ({ a: button === 'A', b: button === 'B', pressed: [button] });

test.each([3, 8, 15, 25, 32])('ななめいたは 跳んで %i コマ後に 1回 押すだけで つぎへ 渡れる', (delay) => {
    const w = at('steps');
    run(w, player(), () => w.n === 1);
    let ticks = 0;
    run(w, () => (++ticks === delay ? pressing(w.letters[1]) : none), () => w.n === 2 || lost(w), 3);
    expect(w.n).toBe(2);
});

test.each([[2, 7], [2, 9], [2, 14]])('うんていは %i 面で %i コマごとの 速い 交互押しでも 渡れる', (stage, every) => {
    const w = createWorld(stage, seeded(7));
    const target = STAGES[stage].sections.findIndex((sec) => sec.kind === 'bars');
    run(w, player(), () => w.index === target && w.phase === 'hang');
    let ticks = 0;
    run(w, () => (++ticks % every ? none : pressing((ticks / every) % 2 ? 'A' : 'B')), () => w.phase === 'leave' || lost(w), 20);
    expect(w.phase).toBe('leave');
});

test('カーブウォールは 失敗しても はじめと 同じ 長さの 助走で やり直せる', () => {
    const w = at('wall');
    const from = sectionOf(w)!.x0 + 0.4;
    run(w, () => none, () => w.phase === 'back', 20);
    run(w, () => none, () => w.phase === 'sprint', 20);
    expect(w.body.x).toBeCloseTo(from, 0);
});

test('ななめいたは 光った ボタンの がわに ある', () => {
    const w = at('steps');
    const auto = player();
    for (const n of [1, 2, 3]) {
        const button = w.letters[n - 1];
        run(w, auto, () => w.n === n && w.phase === 'stand');
        expect(Math.sign(w.body.z)).toBe(button === 'B' ? 1 : -1);
    }
});

test.each([['ladder', 'A'], ['cliff', 'B']] as const)('%s は 反動が つく前に とぶと 握力だけ 減る', (kind, button) => {
    const w = at(kind);
    run(w, player(), () => w.phase === 'hang' && w.n === (kind === 'cliff' ? 2 : 0) && w.pt > 0);
    if (kind === 'cliff') run(w, () => none, () => w.pt > 0.4);
    const { grip, n } = w;
    step(w, pressing(button), DT);
    expect(w.n).toBe(n);
    expect(w.grip).toBeLessThan(grip - 0.08);
});

test('最後の 面は 塔の 上で 終わる', () => {
    const last = STAGES.at(-1)!;
    expect(last.goalY - last.sections[0].y).toBeGreaterThan(15);
});
