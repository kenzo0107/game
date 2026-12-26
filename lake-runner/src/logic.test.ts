import { describe, expect, test } from 'vitest';
import { BANK, CROSS, DIAMOND_SHARP, DIAMOND_WIDE, HOIST, LADDER_STEP, LATCH, REACH, STAGES, diamondOf, hoistOf, onHill, plateOf, trampolineOf } from './course';
import type { Section } from './course';
import { SPIDER, barLean, cancelCharge, createPractice, createWorld, diamondClock, diamondTilt, diamondTurn, heldCorner, hookable, nextHand, promptOf, screwTurn, sectionOf, step, swingAngle } from './logic';
import type { Button, GameEvent, Input, World } from './logic';
import { HIP, LEAN, leanOf } from './solids';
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
    test.each(['steps', 'seesaw', 'beam', 'swing', 'ladder', 'cliff', 'spider', 'climb', 'fly', 'pillar', 'pipe', 'board', 'swim', 'belt'] as const)('%s では 水に 落ちる', (kind) => {
        const w = at(kind);
        run(w, () => none, lost, 40);
        expect(w.status).toBe('down');
        expect(w.timedOut).toBe(false);
    });

    test.each(['hill', 'screw', 'bones', 'diamond', 'glider', 'hoist', 'lift', 'wall'] as const)('%s では 落ちずに 待てる', (kind) => {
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

test('ロープを 後ろで はなすと 落ちる', () => {
    const w = at('swing');
    run(w, () => (w.phase === 'hang' && swingAngle(w) < 0 && w.pt > 0.2 ? { ...none, pressed: ['B'] } : none), lost, 10);
    expect(w.status).toBe('down');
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
    const w = at('pillar');
    run(w, () => none, lost, 40);
    run(w, () => none, () => w.status === 'play');
    expect(w.lives).toBe(2);
    expect(sectionOf(w)?.kind).toBe('pillar');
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

const holdB: Input = { a: false, b: true, pressed: [] };
const pressing = (button: Button): Input => ({ a: button === 'A', b: button === 'B', pressed: [button] });

test.each([24, 28, 32, 40, 48])('ななめいたは 跳んで %i コマ後（着く 前後）に その板の 色を 押すと つぎへ 渡れる', (delay) => {
    const w = at('steps');
    run(w, player(), () => w.n === 1);
    expect(w.phase).toBe('air');
    let ticks = 0;
    run(w, () => (++ticks === delay ? pressing(w.letters[0]) : none), () => w.n === 2 || lost(w), 3);
    expect(w.n).toBe(2);
});

test.each([10, 16, 21, 52, 60])('ななめいたは 跳んで %i コマ後（早すぎ・遅すぎ）に 押すと 足を すべらせて 落ちる', (delay) => {
    const w = at('steps');
    run(w, player(), () => w.n === 1);
    let ticks = 0;
    const events = run(w, () => (++ticks === delay ? pressing(w.letters[0]) : none), () => w.n === 2 || lost(w), 5);
    expect([w.n, w.status]).toEqual([1, 'down']);
    expect(events.filter((e) => e.type === 'skid')).toHaveLength(1);
});

test.each([28, 40])('ななめいたは 着く 前後（%i コマ後）でも ちがう 色を 押すと すべる', (delay) => {
    const w = at('steps');
    run(w, player(), () => w.n === 1);
    let ticks = 0;
    run(w, () => (++ticks === delay ? pressing(w.letters[0] === 'A' ? 'B' : 'A') : none), () => w.n === 2 || lost(w), 5);
    expect([w.n, w.status]).toEqual([1, 'down']);
});

test('ななめいたを 連打だけでは 渡れない', () => {
    const w = at('steps');
    let ticks = 0;
    run(w, () => (++ticks % 8 ? none : pressing(w.letters[Math.max(0, w.n - 1)])), () => w.phase === 'leave' || lost(w), 10);
    expect(w.status).toBe('down');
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

describe('あたらしい 障害', () => {
    test('ぐらぐら さんかくやまは ななめいた とびの つぎに ある', () => {
        const kinds = STAGES[0].sections.map((sec) => sec.kind);
        expect(kinds[kinds.indexOf('steps') + 1]).toBe('seesaw');
    });

    const flickB: Input = { a: false, b: true, pressed: [], flicked: ['B'] };
    const toTop = () => {
        const w = at('seesaw');
        run(w, player(), () => w.phase === 'top' || lost(w), 15);
        expect(w.phase).toBe('top');
        return w;
    };

    test('ぐらぐら さんかくやまは A で 手前、B で むこうへ かたむく', () => {
        const near = at('seesaw');
        run(near, () => none, () => near.phase === 'near');
        const far = structuredClone({ ...near, random: undefined }) as unknown as World;
        run(near, () => ({ a: true, b: false, pressed: [] }), () => near.pt > 0.5);
        run(far, () => holdB, () => far.pt > 0.5);
        expect(near.reach).toBeLessThan(-0.1);
        expect(far.reach).toBeGreaterThan(0.1);
    });

    test.each(['A', 'B'] as const)('ぐらぐら さんかくやまは %s を 押しっぱなしだと バランスを くずして 落ちる', (button) => {
        const w = at('seesaw');
        run(w, () => ({ a: button === 'A', b: button === 'B', pressed: [] }), lost, 10);
        expect(w.status).toBe('down');
    });

    test('ぐらぐら さんかくやまは バランスを とる 間、ボタンを 押さなくても 少しずつ 前へ 進む', () => {
        const w = at('seesaw');
        const auto = player();
        run(w, auto, () => w.phase === 'near');
        let lead = w.lead;
        run(w, (now) => {
            expect(now.lead).toBeGreaterThanOrEqual(lead);
            lead = now.lead;
            return auto(now);
        }, () => w.phase === 'top' || lost(w), 15);
        expect(w.phase).toBe('top');
    });

    test.each([0.2, 0.3, 0.4])('ぐらぐら さんかくやまは 反応が %f 秒 おくれても 頂上に 着けて、A・B を 3回 以上 押しかえる', (delay) => {
        const w = at('seesaw');
        const seen: (Button | null)[] = [];
        let held: Button | null = null;
        let presses = 0;
        run(w, (now) => {
            if (promptOf(now)?.button !== 'AB') return none;
            const lean = now.reach + now.tiltV * 0.25;
            seen.push(lean > 0.1 ? 'A' : lean < -0.1 ? 'B' : null);
            const hold = seen.at(-Math.round(delay / DT)) ?? null;
            if (hold && hold !== held) presses += 1;
            held = hold;
            return { a: hold === 'A', b: hold === 'B', pressed: [] };
        }, () => w.phase === 'top' || lost(w), 15);
        expect(w.phase).toBe('top');
        expect(presses).toBeGreaterThanOrEqual(3);
    });

    test('ぐらぐら さんかくやまは なにも 押さないと 3秒 以内に くずれる', () => {
        const w = at('seesaw');
        run(w, () => none, () => w.phase === 'near');
        run(w, () => none, () => w.phase === 'falling', 3);
        expect(w.phase).toBe('falling');
    });

    /** 反応が delay 秒 おくれる 人の、頂上での バランス */
    const balancing = (delay: number) => {
        const seen: (Button | null)[] = [];
        return (w: World): Input => {
            const lean = w.reach + w.tiltV * 0.25;
            seen.push(lean > 0.1 ? 'A' : lean < -0.1 ? 'B' : null);
            const hold = seen.at(-Math.round(delay / DT)) ?? null;
            return { a: hold === 'A', b: hold === 'B', pressed: [] };
        };
    };

    test.each([0.2, 0.3, 0.4])('ぐらぐら さんかくやまの 頂上では 反応が %f 秒 おくれても バランスを たもてて、0.5秒より 長い みどりが 3回 くる', (delay) => {
        const w = toTop();
        const balance = balancing(delay);
        const windows: number[] = [];
        let open = 0;
        run(w, () => {
            if (promptOf(w)?.flick) open += DT;
            else {
                windows.push(open);
                open = 0;
            }
            return balance(w);
        }, () => windows.filter((sec) => sec > 0.5).length >= 3 || open > 3 || lost(w), 20);
        expect(w.phase).toBe('top');
        expect(open > 3 || windows.filter((sec) => sec > 0.5).length >= 3).toBe(true);
    });

    test('ぐらぐら さんかくやまは 頂上で 止まり、とぶまで むこうの 坂へ 進まない', () => {
        const w = toTop();
        const balance = balancing(0.2);
        run(w, balance, () => w.phase !== 'top', 5);
        expect(w.phase).toBe('top');
        expect(w.lead).toBe(0);
    });

    test('ぐらぐら さんかくやまの 頂上で なにも 押さないと くずれる', () => {
        const w = toTop();
        run(w, () => none, lost, 8);
        expect(w.status).toBe('down');
    });

    test('ぐらぐら さんかくやまは 頂上の みどりで B を 上へ フリックすると まるたの おかに 着く', () => {
        const w = toTop();
        let [x, y] = [w.body.x, w.body.y];
        let widest = 0;
        const track = () => {
            widest = Math.max(widest, Math.hypot(w.body.x - x, w.body.y - y));
            [x, y] = [w.body.x, w.body.y];
        };
        const auto = player();
        run(w, () => { track(); return auto(w); }, () => sectionOf(w)?.kind === 'hill' || lost(w), 10);
        run(w, () => { track(); return none; }, () => w.pt > 0.2, 1);
        expect([sectionOf(w)?.kind, w.phase]).toEqual(['hill', 'up']);
        expect(widest).toBeLessThan(0.15);
    });

    test('ぐらぐら さんかくやまと まるたの おかの 間に 足場は ない', () => {
        const w = at('seesaw');
        const next = STAGES[w.stage].sections[w.index + 1];
        expect(next.kind).toBe('hill');
        expect(next.start).toBe(sectionOf(w)!.end);
    });

    const climbing = (w: World) => (w.phase === 'up' && promptOf(w)?.button ? pressing(nextHand(w)) : none);

    const descended = (steps: number) => {
        const w = at('hill');
        run(w, climbing, () => w.phase === 'down', 20);
        run(w, () => (w.hops < steps && w.phase === 'down' ? pressing('A') : none), () => w.hops === steps && w.phase === 'down', 5);
        expect(w.hops).toBe(steps);
        return w;
    };
    const holding = (until: number) => (w: World): Input => ({ a: false, b: w.phase === 'down' || (w.phase === 'crouch' && w.pt < until), pressed: [] });

    test('まるたの おかで 落ちると、まるたの 上から 始まる', () => {
        const w = descended(3);
        run(w, holding(0.3), lost, 5);
        run(w, () => none, () => w.status === 'play', 5);
        expect(w.phase).toBe('up');
        expect(w.body.y).toBeGreaterThan(sectionOf(w)!.y);
        expect(w.body.x).toBeGreaterThan(sectionOf(w)!.start);
    });

    test('ぐらぐら さんかくやまは みどりの 外で フリックすると とどかずに 落ちる', () => {
        const w = toTop();
        const events = run(w, () => (w.phase === 'top' && w.pt > 1.2 && !promptOf(w)?.flick ? flickB : none), () => w.phase === 'leave' || lost(w), 10);
        expect(w.status).toBe('down');
        expect(events.some((e) => e.type === 'slide')).toBe(true);
    });

    test('ぐらぐら さんかくやまは 頂上に 着いた とたんの フリックや、ただの B では とばない', () => {
        const w = toTop();
        step(w, flickB, DT);
        expect(w.phase).toBe('top');
        run(w, player(), () => !!promptOf(w)?.flick, 10);
        step(w, pressing('B'), DT);
        expect(w.phase).toBe('top');
    });

    test('ぐらぐら さんかくやまは 頂上に 着いても かたむきが とばない', () => {
        const w = at('seesaw');
        const auto = player();
        let tilt = 0;
        let widest = 0;
        run(w, (now) => {
            widest = Math.max(widest, Math.abs(now.reach - tilt));
            tilt = now.reach;
            return auto(now);
        }, () => (w.phase === 'top' && w.pt > 0.6) || lost(w), 15);
        expect(w.phase).toBe('top');
        expect(widest).toBeLessThan(0.12);
    });

    test.each([4, 6, 10, 16, 24])('まるたの おかは A・B の 交互の 連打（%i コマごと）だけでは のぼれない', (every) => {
        const w = at('hill');
        let ticks = 0;
        const events = run(w, () => (++ticks % every ? none : pressing((ticks / every) % 2 ? 'A' : 'B')), () => w.phase !== 'up', 30);
        expect(w.phase).toBe('up');
        expect(events.some((e) => e.type === 'slip')).toBe(true);
    });

    test('まるたの おかは みどりで 交互に 押すと、はって 5秒 以内に のぼれる', () => {
        const w = at('hill');
        const poses = new Set<string>();
        const start = w.t;
        run(w, () => {
            if (w.phase === 'up' && w.pt > DT) poses.add(w.body.pose);
            return climbing(w);
        }, () => w.phase === 'down' || lost(w), 20);
        expect(w.phase).toBe('down');
        expect(w.t - start).toBeLessThan(5);
        expect([...poses]).toEqual(['crawl']);
    });

    test('まるたの おかは みどりを 1回 とおる 間に 1歩しか のぼれない', () => {
        const w = at('hill');
        run(w, () => none, () => promptOf(w)?.button === 'A', 5);
        step(w, pressing('A'), DT);
        expect(w.n).toBe(1);
        expect(promptOf(w)?.button).toBeNull();
        step(w, pressing('B'), DT);
        expect(w.n).toBe(1);
    });

    test.each([
        ['みどりの 外で 押す', () => 'A' as Button, null],
        ['みどりで 逆の ボタンを 押す', () => 'B' as Button, 'A'],
    ])('まるたの おかは %s と ずり落ちる', (_, button, shown) => {
        const w = at('hill');
        run(w, climbing, () => w.n === 2, 10);
        run(w, () => none, () => w.beat > 0.5 && (promptOf(w)?.button ?? null) === shown, 5);
        const before = w.power;
        const events = step(w, pressing(button()), DT);
        expect(events.some((e) => e.type === 'slip')).toBe(true);
        expect(w.power).toBeLessThan(before - 0.2);
    });

    test('まるたの おかは みどりで 押しつづけると、一定の 拍で のぼる', () => {
        const w = at('hill');
        const beats: number[] = [];
        run(w, () => {
            const input = climbing(w);
            if (input.pressed.length) beats.push(w.t);
            return input;
        }, () => w.phase === 'down', 20);
        const gaps = beats.slice(1).map((t, i) => t - beats[i]);
        expect(gaps.length).toBeGreaterThan(3);
        expect(Math.max(...gaps)).toBeLessThan(0.65);
        expect(Math.min(...gaps)).toBeGreaterThan(0.55);
    });

    test('まるたの おかの くだりは A 1回で 1段だけ、おしりを つけたまま おりる', () => {
        const w = at('hill');
        run(w, climbing, () => w.phase === 'down', 20);
        run(w, () => none, () => promptOf(w)?.button === 'A', 2);
        const { x, y } = w.body;
        let last = x;
        let widest = 0;
        const poses = new Set<string>();
        const lifts: number[] = [];
        step(w, pressing('A'), DT);
        run(w, () => {
            widest = Math.max(widest, Math.abs(w.body.x - last));
            last = w.body.x;
            poses.add(w.body.pose);
            lifts.push(Math.abs(w.body.y - onHill(sectionOf(w)!, w.lead).y));
            return none;
        }, () => false, 2);
        expect([...poses]).toEqual(['sit']);
        expect(Math.max(...lifts)).toBeLessThan(0.001);
        expect(w.hops).toBe(1);
        expect(w.body.x - x).toBeGreaterThan(0.4);
        expect(w.body.x - x).toBeLessThan(0.6);
        expect(w.body.y).toBeLessThan(y);
        expect(widest).toBeLessThan(0.05);
    });

    test.each([3, 4])('まるたの おかは %i段 おりて B を ながおしし、みどりで はなすと とびこえる', (steps) => {
        const w = descended(steps);
        const events = run(w, (now) => ({ ...none, b: promptOf(now)?.button === 'B' }), () => w.phase === 'leave' || lost(w), 5);
        expect(w.phase).toBe('leave');
        expect(events.some((e) => e.type === 'rate')).toBe(true);
    });

    test('まるたの おかは 2段までしか おりて いないと ためられない', () => {
        const w = descended(2);
        run(w, () => ({ ...none, b: true }), () => false, 1);
        expect(w.phase).toBe('down');
    });

    test('まるたの おかは 4段より 下へは おりない', () => {
        const w = descended(4);
        run(w, () => pressing('A'), () => false, 1);
        expect([w.hops, w.phase]).toEqual([4, 'down']);
    });

    test.each([['ためが たりずに', 0.35], ['ためすぎて', 1.6]])('まるたの おかは %s はなすと とどかずに 落ちる', (_, sec) => {
        const w = descended(3);
        const events = run(w, holding(sec), () => w.phase === 'leave' || lost(w), 6);
        expect(w.status).toBe('down');
        expect(events.some((e) => e.type === 'slide')).toBe(true);
    });

    test('まるたの おかは B に さわっただけや、ポーズでは とばない', () => {
        const w = descended(3);
        run(w, () => ({ ...none, b: true }), () => w.phase === 'crouch' && w.pt > 0.05, 1);
        step(w, none, DT);
        expect(w.phase).toBe('down');
        run(w, () => ({ ...none, b: true }), () => w.pt > 0.8, 2);
        expect(w.phase).toBe('crouch');
        cancelCharge(w);
        step(w, none, DT);
        expect(w.phase).toBe('down');
    });

    test('バーごと とんで 早めに A を 押しても 体は 受け皿まで なめらかに うごく', () => {
        const w = at('fly');
        run(w, player(), () => w.phase === 'soar');
        let x = w.body.x;
        let widest = 0;
        run(w, () => {
            widest = Math.max(widest, Math.abs(w.body.x - x));
            x = w.body.x;
            return promptOf(w)?.button === 'A' ? pressing('A') : none;
        }, () => w.n === 1 && w.phase === 'hang' && w.pt > 0.1, 3);
        expect(w.n).toBe(1);
        expect(widest).toBeLessThan(0.1);
    });

    test('まるたの おかの つぎは ねじねじ わたり', () => {
        const names = STAGES[0].sections.map(({ name }) => name);
        expect(names[names.indexOf('まるたの おか') + 1]).toBe('ねじねじ わたり');
    });

    describe('ねじねじ わたり', () => {
        const until = (phase: string) => {
            const w = at('screw');
            run(w, player(), () => w.phase === phase, 10);
            expect(w.phase).toBe(phase);
            return w;
        };

        test('つかまる ところは 手前を むいて 待ち、ボタンを 押すと 左まわりに 半周 回って 止まる', () => {
            const w = until('watch');
            const sec = sectionOf(w) as Section & { kind: 'screw' };
            run(w, () => none, () => false, 3);
            expect(screwTurn(w, sec)).toBe(0);
            step(w, pressing('A'), DT);
            expect(screwTurn(w, sec, 1)).toBeGreaterThan(0);
            expect(screwTurn(w, sec, 60)).toBeCloseTo(Math.PI);
        });

        const dash = (every: number, leap: (w: World) => boolean) => {
            const w = until('dash');
            const poses = new Set<string>();
            let ticks = 0;
            run(w, () => {
                poses.add(w.body.pose);
                return leap(w) ? pressing('B') : ++ticks % every ? none : pressing('A');
            }, () => w.phase === 'hang' || lost(w), 8);
            return { w, poses };
        };
        const lit = (w: World) => w.phase === 'dash' && promptOf(w)?.button === 'B';

        test('ボタンを 押しただけでは 走らず、A を れんだするほど 速く 走る', () => {
            const ran = (every: number) => {
                const w = until('dash');
                const { z } = w.body;
                let ticks = 0;
                run(w, () => (++ticks % every ? none : pressing('A')), () => false, 1);
                return w.body.z - z;
            };
            expect(ran(Infinity)).toBe(0);
            expect(ran(15)).toBeGreaterThan(0.5);
            expect(ran(8)).toBeGreaterThan(ran(15) * 1.5);
        });

        test.each([8, 10, 12, 15])('%iコマに 1回 A を れんだすれば まにあい、B で よこぼうへ とびつける', (every) => {
            expect(dash(every, lit).w.phase).toBe('hang');
        });

        test('毎秒 6回の れんだなら、立ちどまらずに とびつける', () => {
            const { w, poses } = dash(10, lit);
            expect(w.phase).toBe('hang');
            expect([...poses].slice(-2)).toEqual(['run', 'air']);
        });

        test.each([20, 30])('れんだが %iコマに 1回だと おそくて、ぼうに のりおくれて 落ちる', (every) => {
            expect(dash(every, lit).w.status).toBe('down');
        });

        test('ゲージは A を おすと ふえ、やめると へる', () => {
            const w = until('dash');
            step(w, pressing('A'), DT);
            const tapped = promptOf(w)!.gauge!.at;
            expect(tapped).toBeGreaterThan(0);
            run(w, () => none, () => false, 0.5);
            expect(promptOf(w)!.gauge!.at).toBeLessThan(tapped);
        });

        test('ぼうが 90° あたりまで 回って 横むきに なる まで とびつけず、とびつくと ななめ足場の 手前の はしの よこで つかまる', () => {
            const w = until('dash');
            const sec = sectionOf(w) as Section & { kind: 'screw' };
            Object.assign(w, { power: 1 });
            w.body.z = BANK.end - 0.5;
            step(w, pressing('B'), DT);
            expect(w.phase).toBe('dash');
            const grabbed = until('hang');
            const turned = (screwTurn(grabbed, sec) * 180) / Math.PI;
            expect(turned).toBeGreaterThan(75);
            expect(turned).toBeLessThan(125);
            expect(Math.abs(grabbed.body.z - BANK.end)).toBeLessThan(0.8);
            expect(grabbed.body.x).toBeGreaterThan(sec.start + BANK.line + BANK.low);
        });

        test('はしに いても ゲージが 基準に たりないと とびつけず、れんだで ためなおせば とびつける', () => {
            const w = until('dash');
            w.body.z = BANK.end - 0.5;
            const events = step(w, pressing('B'), DT);
            expect(w.phase).toBe('dash');
            expect(events.some((e) => e.type === 'slip')).toBe(true);
            let ticks = 0;
            run(w, () => (++ticks % 8 ? none : pressing('A')), () => lit(w), 3);
            expect(promptOf(w)!.gauge!.at).toBeGreaterThanOrEqual(promptOf(w)!.gauge!.from);
            step(w, pressing('B'), DT);
            expect(w.arc?.then).toBe('hang');
        });

        test('のりおくれて 落ちる ときは、ぼうが 通りすぎてから とぶ', () => {
            const w = until('dash');
            let ticks = 0;
            run(w, () => (++ticks % 8 ? none : pressing('A')), () => w.phase === 'air', 8);
            expect(screwTurn(w, sectionOf(w) as Section & { kind: 'screw' })).toBeGreaterThan(0.3);
            run(w, () => none, () => lost(w), 8);
            expect(w.status).toBe('down');
        });

        test('はしに 近づく 前に B を 押しても とばない', () => {
            const w = until('dash');
            const events = step(w, pressing('B'), DT);
            expect(w.phase).toBe('dash');
            expect(events.some((e) => e.type === 'slip')).toBe(true);
        });

        test('ダッシュ中の いつ B を 押しても、早すぎて 落ちる ことは ない', () => {
            const outcomes = Array.from({ length: 150 }, (_, ticks): string => {
                const w = until('dash');
                for (let i = 0; i < ticks; i++) step(w, i % 8 ? none : pressing('A'), DT);
                step(w, pressing('B'), DT);
                if (w.phase === 'dash') return 'wait';
                run(w, () => holdB, () => w.phase === 'hang' || lost(w), 3);
                return w.phase;
            });
            expect(new Set(outcomes)).toEqual(new Set(['wait', 'hang']));
            expect(outcomes.lastIndexOf('wait')).toBeLessThan(outcomes.indexOf('hang'));
        });

        test('ボタンを 押して ダッシュしないと 落ちる', () => {
            const w = until('dash');
            const events = run(w, () => none, lost, 8);
            expect(w.status).toBe('down');
            expect(events.some((e) => e.type === 'grab')).toBe(false);
        });

        const letGo = (turn: number) => {
            const w = until('hang');
            run(w, () => holdB, () => w.swingT >= turn);
            step(w, none, DT);
            return w;
        };

        test.each([0.6, 0.7, 0.78])('みどりより 早く はなすと 落ちる（%fπ）', (turn) => {
            const w = letGo(Math.PI * turn);
            run(w, () => none, lost, 8);
            expect(w.status).toBe('down');
        });

        test('とびついてから 半周 あたりで はなすと、柱の むこうがわの デッキに おりて そのまま 進む', () => {
            const w = letGo(Math.PI * 0.95);
            run(w, () => none, () => w.phase === 'leave', 2);
            expect(w.phase).toBe('leave');
            expect(w.body.x).toBeGreaterThan(sectionOf(w)!.end);
            expect(w.body.y).toBeCloseTo(sectionOf(w)!.endY);
            expect(w.body.z).toBeCloseTo(0);
        });

        test('ボタンから 90° 回った ぼうの よこまで、ななめ足場の 上を 奥から 手前へ 走る', () => {
            const w = until('dash');
            const { x, z } = w.body;
            expect(z).toBeLessThan(-2);
            run(w, player(), () => w.phase === 'air', 8);
            expect(w.arc!.x0).toBe(x);
            expect(w.arc!.z0).toBeGreaterThan(z + 4);
        });

        test('B を はなして いる 間だけ ぼうの 先へ すべり、はなし つづけると 落ちる', () => {
            const slid = (input: Input, sec: number) => {
                const w = until('hang');
                run(w, () => input, () => w.phase !== 'hang', sec);
                return w;
            };
            const [held, loose] = [slid(holdB, 0.4), slid(none, 0.4)];
            expect(loose.phase).toBe('hang');
            expect(loose.lift).toBeGreaterThan(held.lift + 0.2);
            expect(slid(none, 1).phase).toBe('falling');
            expect(slid(holdB, 1).phase).toBe('hang');
        });

        test('とびつく ときに 押した B を おしつづければ、すべらない', () => {
            const w = until('dash');
            const auto = player();
            run(w, auto, () => w.phase === 'air', 5);
            run(w, () => holdB, () => w.swingT >= Math.PI * 0.9 && w.phase === 'hang', 5);
            expect(w.phase).toBe('hang');
            expect(w.lift).toBe(0);
        });

        test('すべっても、とちゅうで B を おしなおせば とまり、むこうの デッキへ おりられる', () => {
            const w = until('hang');
            run(w, () => none, () => false, 0.4);
            const slid = w.lift;
            run(w, () => holdB, () => w.swingT >= Math.PI * 0.9);
            expect(w.lift).toBe(slid);
            step(w, none, DT);
            expect(w.arc?.then).toBe('leave');
        });

        test('ポーズで 指が はなれても、とびおりない', () => {
            const w = until('hang');
            run(w, () => holdB, () => w.swingT >= Math.PI);
            cancelCharge(w);
            step(w, none, DT);
            expect(w.phase).toBe('hang');
        });

        test('半周で 止まった あとも つかまって いられ、はなせば むこうの デッキに おりる', () => {
            const w = until('hang');
            run(w, () => holdB, () => false, 10);
            expect(w.phase).toBe('hang');
            expect(w.swingT).toBeCloseTo(Math.PI);
            step(w, none, DT);
            expect(w.arc?.then).toBe('leave');
        });

        test('回りながら 下がり、体は 一瞬で とばない', () => {
            const w = until('hang');
            const high = w.body.y;
            let [last, widest] = [{ ...w.body }, 0];
            const auto = player();
            run(w, (now) => {
                widest = Math.max(widest, Math.hypot(now.body.x - last.x, now.body.y - last.y, now.body.z - last.z));
                last = { ...now.body };
                return auto(now);
            }, () => w.phase === 'air', 8);
            expect(last.y).toBeLessThan(high - 0.15);
            expect(widest).toBeLessThan(0.12);
        });
    });

    describe('さかなのほね くぐり', () => {
        const ready = (n: number) => {
            const w = at('bones');
            run(w, player(), () => (n ? w.n === n && w.phase === 'stand' : w.phase === 'watch') || lost(w), 30);
            expect(w.status).toBe('play');
            return w;
        };

        test('ねじねじ わたりの つぎに ある', () => {
            const names = STAGES[0].sections.map(({ name }) => name);
            expect(names[names.indexOf('ねじねじ わたり') + 1]).toBe('さかなのほね くぐり');
        });

        const between = [1, 2, 3, 4, 5, 6];

        test.each(between)('%i 番目の 足場からは ふみだす タイミングで 通れたり はじき落とされたり する', (n) => {
            const passed = Array.from({ length: 24 }, (_, i) => {
                const w = ready(n);
                run(w, () => none, () => w.pt > 0.4 + i * 0.21);
                step(w, pressing('A'), DT);
                run(w, () => none, () => w.phase !== 'air', 3);
                return w.phase === 'stand' || w.phase === 'leave';
            }).filter(Boolean).length;
            expect(passed).toBeGreaterThanOrEqual(6);
            expect(passed).toBeLessThanOrEqual(18);
        });

        test.each(between)('%i 番目の 足場で A が 光ってから 0.2秒 おくれて 押しても 通れる', (n) => {
            for (const late of [0, 0.1, 0.2]) for (let i = 0; i < 10; i++) {
                const w = ready(n);
                run(w, () => none, () => w.pt > 0.4 + i * 0.2 && promptOf(w)?.button === 'A', 10);
                const lit = w.pt;
                run(w, () => none, () => w.pt >= lit + late - 1e-6);
                step(w, pressing('A'), DT);
                expect(w.phase).toBe('air');
                run(w, () => none, () => w.phase !== 'air', 3);
                expect(['stand', 'leave']).toContain(w.phase);
            }
        });

        test('ほねと ほねの 間では、どの 足場でも 落ちずに 待てる', () => {
            for (const n of between) {
                const w = ready(n);
                run(w, () => none, lost, 12);
                expect([w.status, w.n]).toEqual(['play', n]);
            }
        });

        test('タイミングを 見ずに 連打すると はじき落とされる ことが 多い', () => {
            const tries = 120;
            const passed = Array.from({ length: tries }, (_, i) => {
                const w = ready(0);
                run(w, () => none, () => w.pt > i * 0.17);
                let ticks = 0;
                run(w, () => (++ticks % 8 ? none : pressing('A')), () => w.phase === 'leave' || lost(w), 10);
                return !lost(w);
            }).filter(Boolean).length;
            expect(passed / tries).toBeLessThanOrEqual(1 / 3);
        });

        test('円筒の 上は とびはねず、1歩ずつ 歩いて 渡る', () => {
            const w = ready(0);
            const auto = player();
            const paths: { x: number; y: number }[] = [];
            const events = run(w, (now) => {
                if (now.phase === 'air') paths.push({ x: now.body.x, y: now.body.y });
                return auto(now);
            }, () => w.phase === 'leave' || lost(w), 30);
            expect(w.phase).toBe('leave');
            expect(events.filter((e) => e.type === 'jump')).toHaveLength(0);
            const heights = paths.map(({ y }) => y);
            expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.15);
            expect((paths.at(-1)!.x - paths[0].x) / 7).toBeLessThan(0.85);
        });

        test('前半の ほねは 手前へ、後半の ほねは 奥へ はじきとばす', () => {
            for (const [n, way] of [[1, 1], [3, 1], [4, -1], [6, -1]]) {
                const sides = Array.from({ length: 20 }, (_, i) => {
                    const w = ready(n);
                    run(w, () => none, () => w.pt > 0.4 + i * 0.1);
                    step(w, pressing('A'), DT);
                    const events = run(w, () => none, () => w.phase !== 'air', 3);
                    return events.some((e) => e.type === 'knock') ? Math.sign(w.vz) : 0;
                }).filter(Boolean);
                expect(new Set(sides)).toEqual(new Set([way]));
            }
        });

        test('さいごの 1歩で はじかれたら 点は 入らない', () => {
            const hits = Array.from({ length: 40 }, (_, i) => {
                const w = ready(6);
                run(w, () => none, () => w.pt >= i * 0.05 || lost(w));
                if (lost(w)) return null;
                const { score } = w;
                step(w, pressing('A'), DT);
                const events = run(w, () => none, () => w.phase === 'leave' || lost(w), 3);
                return lost(w) ? { gained: w.score - score, rated: events.some((e) => e.type === 'rate') } : null;
            }).filter((hit) => hit !== null);
            expect(hits.length).toBeGreaterThan(0);
            for (const hit of hits) expect(hit).toEqual({ gained: 0, rated: false });
        });

        test('前半を 連打で 渡っても 4番目の 足場を 通りすぎない', () => {
            const w = ready(3);
            let ticks = 0;
            run(w, () => (++ticks % 8 ? none : pressing('A')), () => w.n === 4 && w.phase === 'stand' || lost(w), 3);
            run(w, () => (++ticks % 8 ? none : pressing('A')), () => w.pt > 0.3, 1);
            expect([w.phase, w.n]).toEqual(['stand', 4]);
        });
    });

    const mash = (gap: number, buttons: Button[]) => {
        let ticks = 0;
        return () => (++ticks % gap ? none : pressing(buttons[(ticks / gap) % buttons.length]));
    };
    const squatted = (kind: 'hoist' | 'lift') => {
        const w = at(kind);
        run(w, () => none, () => w.phase === 'heave', 10);
        expect(w.phase).toBe('heave');
        return w;
    };

    describe.each(['hoist', 'lift'] as const)('おもかべを もちあげる（%s）', (kind) => {
        test('もちあげる 前の かべは ほぼ 地面に つき、もちあげきると 下を くぐれる 高さに なる', () => {
            const w = squatted(kind);
            const bottom = () => HOIST.foot + w.lift * HOIST.rise;
            expect(bottom()).toBeLessThan(0.1);
            run(w, mash(8, ['A']), () => w.phase === 'pass' || w.phase === 'crawl', 10);
            expect(bottom()).toBeGreaterThan(0.9);
        });

        test('B の れんだでは もちあがらない', () => {
            const w = squatted(kind);
            run(w, mash(6, ['B']), () => false, 3);
            expect([w.phase, w.power]).toEqual(['heave', 0]);
        });

        test('もちあげる とちゅうで れんだを やめると かべが 下がる', () => {
            const w = squatted(kind);
            run(w, mash(8, ['A']), () => w.power > 0.5, 5);
            const { lift } = w;
            run(w, () => none, () => false, 1);
            expect(w.lift).toBeLessThan(lift);
            expect(w.phase).toBe('heave');
        });

        test('おくの かべほど おもく、もちあげるのに 時間が かかる', () => {
            const w = squatted(kind);
            const secs = [0, 1, 2].map((n) => {
                run(w, player(), () => w.phase === 'heave' && w.n === n, 20);
                const from = w.t;
                run(w, mash(8, ['A']), () => w.phase === 'lock', 10);
                return w.t - from;
            });
            expect(secs[0]).toBeLessThan(secs[1]);
            expect(secs[1]).toBeLessThan(secs[2]);
        });
    });

    describe('おもかべ くぐり', () => {
        const lifted = () => {
            const w = squatted('hoist');
            run(w, mash(8, ['A']), () => w.phase === 'pass', 10);
            expect(w.phase).toBe('pass');
            return w;
        };
        const released = () => {
            const w = lifted();
            run(w, mash(6, ['A', 'B']), () => w.phase !== 'pass', 10);
            expect(w.phase).toBe('under');
            return w;
        };

        test.each([6, 9, 15])('A で もちあげ、A と B を %i コマおきに かわるがわる 押すと 3まいとも くぐれる', (gap) => {
            const w = squatted('hoist');
            const [heave, pass] = [mash(gap, ['A']), mash(gap, ['A', 'B'])];
            const events = run(w, () => (w.phase === 'pass' ? pass() : heave()), () => w.phase === 'leave', 60);
            expect([w.phase, w.n]).toEqual(['leave', HOIST.count]);
            expect(events.filter((e) => e.type === 'knock')).toHaveLength(HOIST.count);
            expect(events.filter((e) => e.type === 'bump')).toHaveLength(0);
        });

        test('頭の 上まで もちあげきってから 下へ 進みはじめる', () => {
            expect(lifted().lift).toBeGreaterThan(0.9);
        });

        test('A だけでは ささえられるが 前へ 進まない', () => {
            const w = lifted();
            const { x } = w.body;
            run(w, mash(8, ['A']), () => false, 4);
            expect(w.phase).toBe('pass');
            expect(w.body.x - x).toBeLessThan(0.1);
        });

        test('B を 押すたびに 前へ 進む', () => {
            const w = lifted();
            const xs = [0, 1, 2, 3].map(() => {
                run(w, mash(6, ['A', 'B']), () => false, 0.4);
                return w.body.x;
            });
            expect(xs).toEqual([...xs].sort((a, b) => a - b));
            expect(xs[3] - xs[0]).toBeGreaterThan(0.2);
        });

        test.each([3, 4, 6, 9])('B だけを %i コマおきに 押すと ささえきれず、かべの 手前へ おしもどされる', (gap) => {
            const w = lifted();
            const events = run(w, mash(gap, ['B']), () => w.phase !== 'pass', 5);
            expect(w.phase).toBe('heave');
            expect(events.some((e) => e.type === 'bump')).toBe(true);
            run(w, () => none, () => false, 0.5);
            expect(w.body.x).toBeLessThan(hoistOf(sectionOf(w)!, 0) - HOIST.thick / 2);
            expect(w.status).toBe('play');
        });

        test('おしもどされても もういちど もちあげれば くぐれる', () => {
            const w = lifted();
            run(w, () => none, () => w.phase === 'heave', 5);
            run(w, player(), () => w.n === 1, 15);
            expect(w.n).toBe(1);
        });

        test('落ちて くる かべが 地面に つく 前に 体が 通りぬけ、とまらず 走りつづける', () => {
            const w = released();
            const wall = hoistOf(sectionOf(w)!, 0);
            let last = w.lift;
            const events = run(w, () => none, () => {
                if (w.n > 0) return true;
                expect(w.lift).toBeLessThanOrEqual(last);
                // せなかの 高さより 下がる ときには、かべの 下に いない
                if (HOIST.foot + w.lift * HOIST.rise < 1) expect(w.body.x).toBeGreaterThan(wall + HOIST.thick / 2 + 0.2);
                last = w.lift;
                return false;
            }, 3);
            expect(events.at(-1)!.type).toBe('knock');
            expect(w.body.pose).toBe('run');
            expect(w.body.speed).toBeGreaterThan(3);
        });
    });

    describe('おもかべ もちあげ', () => {
        const flickUp: Input = { ...holdB, flicked: ['B'] };
        const latched = () => {
            const w = squatted('lift');
            const events = run(w, mash(8, ['A']), () => w.phase === 'crawl', 10);
            expect(w.phase).toBe('crawl');
            expect(events.filter((e) => e.type === 'latch')).toHaveLength(1);
            return w;
        };

        test('もちあげきった かべは、A を はなしても とちゅうの 高さで 止まった まま', () => {
            const w = latched();
            expect(w.lift).toBe(LATCH.lift);
            run(w, () => none, () => false, 10);
            expect([w.phase, w.lift]).toEqual(['crawl', LATCH.lift]);
        });

        test('かべが 止まった あとは A では 進まず、B で はって 進む', () => {
            const w = latched();
            const { x } = w.body;
            run(w, mash(6, ['A']), () => false, 2);
            expect(w.body.x).toBe(x);
            run(w, mash(6, ['B']), () => false, 0.5);
            expect(w.body.x).toBeGreaterThan(x + 0.5);
            expect(w.body.pose).toBe('crawl');
        });

        test.each([4, 9, 20])('A の あと B を %i コマおきに 押し、上へ フリックすると 3まいとも くぐれる', (gap) => {
            const w = squatted('lift');
            const [heave, crawl] = [mash(Math.min(gap, 9), ['A']), mash(gap, ['B'])];
            const events = run(w, () => (promptOf(w)?.flick ? flickUp : w.phase === 'crawl' ? crawl() : heave()), () => w.phase === 'leave', 60);
            expect([w.phase, w.n]).toEqual(['leave', HOIST.count]);
            expect(events.filter((e) => e.type === 'latch')).toHaveLength(HOIST.count);
            expect(events.filter((e) => e.type === 'bump')).toHaveLength(0);
        });

        test('B 3回と 上フリックで くぐりぬける', () => {
            const w = latched();
            const taps = [1, 2, 3].map(() => {
                step(w, pressing('B'), DT);
                run(w, () => none, () => false, 0.2);
                return !!promptOf(w)?.flick;
            });
            expect(taps).toEqual([false, false, true]);
            run(w, () => flickUp, () => w.phase === 'rise', 1);
            expect(w.phase).toBe('rise');
        });

        test('ぬけきっても、上へ フリックするまでは ふせた まま まつ', () => {
            const w = latched();
            run(w, mash(6, ['B']), () => false, 5);
            expect([w.phase, w.body.pose, promptOf(w)?.flick]).toEqual(['crawl', 'crawl', true]);
            step(w, flickUp, DT);
            expect(w.phase).toBe('rise');
        });

        test('かべの 下で フリックしても 立ち上がらず、ぬけた あとに もちこさない', () => {
            const w = latched();
            step(w, flickUp, DT);
            run(w, mash(6, ['B']), () => false, 5);
            expect(w.phase).toBe('crawl');
        });

        test('さいごの B を そのまま 上へ はらっても、ぬけきってから 立ち上がる', () => {
            const w = latched();
            const wall = hoistOf(sectionOf(w)!, 0);
            run(w, mash(6, ['B']), () => !!promptOf(w)?.flick, 5);
            step(w, flickUp, DT);
            expect(w.phase).toBe('crawl');
            run(w, () => none, () => w.body.pose !== 'crawl', 1);
            expect(w.phase).toBe('rise');
            expect(w.body.x).toBeGreaterThan(wall + HOIST.thick / 2 + 0.7);
        });

        test('ぬけた あとは 立ち止まらず、そのまま 走りだして つぎの かべへ 向かう', () => {
            const w = latched();
            run(w, mash(6, ['B']), () => !!promptOf(w)?.flick, 5);
            run(w, () => flickUp, () => w.phase === 'rise', 1);
            const { x } = w.body;
            run(w, () => none, () => w.phase !== 'rise', 2);
            expect([w.phase, w.body.pose]).toEqual(['approach', 'run']);
            expect(w.body.x).toBeGreaterThan(x + 0.3);
        });
    });

    test('すいそうは 同じ 手だけでは 進めず、いきが 減る', () => {
        const w = at('swim');
        run(w, () => none, () => w.phase === 'swim');
        const { n } = w;
        const wrongHand: Button = nextHand(w) === 'A' ? 'B' : 'A';
        const { grip } = w;
        for (let i = 0; i < 10; i++) step(w, pressing(wrongHand), DT);
        expect(w.n).toBe(n);
        expect(w.grip).toBeLessThan(grip - 0.25);
    });

    test('ぎゃくそうベルトは 急流の あいだ B で ふんばると ほとんど 流されない', () => {
        const drift = (input: Input) => {
            const w = at('belt');
            run(w, player(), () => promptOf(w)?.button === 'B');
            const from = w.power;
            run(w, () => input, () => w.pt > 0 && promptOf(w)?.button !== 'B' || lost(w), 3);
            return from - w.power;
        };
        expect(drift(holdB)).toBeLessThan(drift(none) / 4);
    });

    test('バーごと とんだ あと A を 押さないと 受け皿に かからず 落ちる', () => {
        const w = at('fly');
        run(w, player(), () => w.phase === 'soar');
        run(w, () => none, lost, 5);
        expect(w.status).toBe('down');
    });

    test('まわる はしらは 前を むく 前に とぶと 落ちる', () => {
        const w = at('pillar');
        run(w, () => none, () => w.phase === 'hang' && w.pt > 0);
        step(w, pressing('B'), DT);
        run(w, () => none, lost, 5);
        expect(w.status).toBe('down');
    });

    test('パイプすべりは ゆれが 足りない ときに 押すと 進まず 握力が 減る', () => {
        const w = at('pipe');
        run(w, () => none, () => w.phase === 'hang' && w.pt > 0);
        const { grip } = w;
        step(w, pressing('A'), DT);
        expect([w.phase, w.n]).toEqual(['hang', 0]);
        expect(w.grip).toBeLessThan(grip - 0.1);
    });

    test('かべの でっぱりは ちがう 色を 押すと のぼれず 握力が 減る', () => {
        const w = at('board');
        run(w, () => none, () => w.phase === 'hang' && w.pt > 0);
        const { grip } = w;
        step(w, pressing(w.letters[0] === 'A' ? 'B' : 'A'), DT);
        expect(w.n).toBe(0);
        expect(w.grip).toBeLessThan(grip - 0.02);
    });
});

describe('バー とびのぼり', () => {
    const hanging = () => {
        const w = at('ladder');
        run(w, () => none, () => w.phase === 'hang' && w.pt > 0);
        return w;
    };
    const rising = () => {
        const w = hanging();
        run(w, player(), () => w.phase === 'rise');
        return w;
    };
    const chargeFor = (w: World, sec: number) => {
        for (let i = 0; i < sec * 60; i++) step(w, holdB, DT);
    };
    const pushAfter = (w: World, ticks: number) => {
        for (let i = 0; i < ticks; i++) step(w, none, DT);
        step(w, pressing('B'), DT);
    };

    test.each([0.55, 0.8, 1.05])('B を %f 秒 ためて A で バーごと とびあがる', (sec) => {
        const w = hanging();
        chargeFor(w, sec);
        step(w, { a: true, b: true, pressed: ['A'] }, DT);
        expect(w.phase).toBe('rise');
    });

    test.each([0, 0.3, 1.4])('B を %f 秒 ためただけ（足りない・ためすぎ）では とべず 握力が 減る', (sec) => {
        const w = hanging();
        chargeFor(w, sec);
        const { grip } = w;
        step(w, { a: true, b: true, pressed: ['A'] }, DT);
        expect([w.phase, w.n]).toEqual(['hang', 0]);
        expect(w.grip).toBeLessThan(grip - 0.08);
    });

    test.each([[4, 'rise'], [12, 'hang']])('ためた B を はなして %i コマ後に A を 押すと %s に なる', (ticks, phase) => {
        const w = hanging();
        chargeFor(w, 0.8);
        for (let i = 0; i < ticks; i++) step(w, none, DT);
        step(w, pressing('A'), DT);
        expect(w.phase).toBe(phase);
    });

    test.each([10, 30, 47])('とんで %i コマ後に B を 押すと 上の 段に はまる', (ticks) => {
        const w = rising();
        pushAfter(w, ticks);
        expect([w.phase, w.n]).toEqual(['hang', 1]);
    });

    test.each([3, 6, 56])('とんで %i コマ後（早すぎ・遅すぎ）に B を 押すと バーが 外れて 落ちる', (ticks) => {
        const w = rising();
        pushAfter(w, ticks);
        run(w, () => none, lost, 5);
        expect([w.n, w.status]).toEqual([0, 'down']);
    });

    test('早すぎる B では バーが かたむいてから 落ちる', () => {
        const w = rising();
        pushAfter(w, 3);
        expect(w.phase).toBe('miss');
        run(w, () => none, () => w.phase !== 'miss' || barLean(w) > 0.3, 1);
        expect(w.phase).toBe('miss');
    });

    test('上の 段を のがして 下がって いる 間は、もう B を さそわない', () => {
        const w = rising();
        run(w, () => none, () => w.vy < 0 && !hookable(w), 2);
        expect(promptOf(w)).toMatchObject({ text: 'とどかない！', button: null });
    });

    const onTop = () => {
        const w = hanging();
        run(w, player(), () => w.phase === 'hang' && w.n === ladder(w).n && w.pt > 0);
        return w;
    };
    const ladder = (w: World) => sectionOf(w) as Section & { kind: 'ladder' };
    const descending = () => {
        const w = onTop();
        run(w, player(), () => w.phase === 'hang' && w.n > ladder(w).n && w.pt > 0);
        return w;
    };

    test('のぼりきると、おなじ 高さに ある くだり用の ラダーの いちばん上の バーへ とびうつる', () => {
        const w = onTop();
        const { x, y } = w.body;
        const { n } = w;
        run(w, player(), () => w.phase === 'hang' && w.n > n && w.pt > 0);
        expect(w.n).toBe(n + 1);
        expect(w.body.x).toBeGreaterThan(x + 1.5);
        expect(w.body.y).toBeCloseTo(y, 1);
    });

    test('てっぺんで ためずに A を 押しても とびうつれない', () => {
        const w = onTop();
        const { n } = w;
        step(w, pressing('A'), DT);
        expect([w.phase, w.n]).toEqual(['hang', n]);
    });

    test('くだりは バーごと 1段ずつ おりる', () => {
        const w = descending();
        const { n, body: { x, y } } = w;
        run(w, player(), () => w.n === n + 1, 5);
        run(w, () => none, () => w.pt > 0.8);
        expect(w.body.x).toBeCloseTo(x);
        expect(y - w.body.y).toBeCloseTo(LADDER_STEP, 1);
    });

    test('くだりは のぼりの 逆で、A を ためて B で はずし、A で はめる', () => {
        const w = descending();
        const { n } = w;
        run(w, () => ({ ...none, a: true }), () => w.charge > 0.8, 2);
        step(w, { a: true, b: true, pressed: ['B'] }, DT);
        expect(w.phase).toBe('sink');
        run(w, () => none, () => hookable(w), 3);
        step(w, pressing('A'), DT);
        expect([w.phase, w.n]).toEqual(['hang', n + 1]);
    });

    test('くだりで はめられる 時間と JUST の 時間は のぼりと 同じ', () => {
        const outcomes = (start: () => World, button: Button) => Array.from({ length: 62 }, (_, ticks) => {
            const w = start();
            for (let i = 0; i < ticks; i++) step(w, none, DT);
            const events = step(w, pressing(button), DT);
            return [w.phase, events.find((e) => e.type === 'rate')];
        });
        const up = outcomes(rising, 'B');
        const down = outcomes(() => {
            const w = descending();
            run(w, player(), () => w.phase === 'sink', 3);
            return w;
        }, 'A');
        expect(up.filter(([phase]) => phase === 'hang').length).toBeGreaterThan(30);
        expect(down).toEqual(up);
    });

    test('のぼりも くだりも、段に はめた ときだけ 鉄の 音が なる', () => {
        const w = at('ladder');
        const auto = player();
        const latched: number[] = [];
        for (let i = 0; i < 40 * 60 && w.phase !== 'leave' && !lost(w) && w.arc?.then !== 'leave'; i++) if (step(w, auto(w), DT).some((e) => e.type === 'latch')) latched.push(w.n);
        const { n, down } = ladder(w);
        expect(latched).toEqual([...Array.from({ length: n }, (_, i) => i + 1), ...Array.from({ length: down }, (_, i) => n + 2 + i)]);
    });

    test('くだりで のぼりと おなじく B を ためて A を 押しても はずれない', () => {
        const w = descending();
        const { n } = w;
        chargeFor(w, 0.8);
        step(w, { a: true, b: true, pressed: ['A'] }, DT);
        expect([w.phase, w.n]).toEqual(['hang', n]);
    });

    test.each([['早すぎる A', pressing('A')], ['A を 押さない', none], ['ためる ときから A を 押しっぱなし', { ...none, a: true }]])('くだりは %s だと 落ちる', (_, input) => {
        const w = descending();
        run(w, player(), () => w.phase === 'sink', 3);
        expect(w.phase).toBe('sink');
        run(w, () => input, () => w.phase === 'falling', 6);
        expect(w.spilled).toBe(true);
        run(w, () => none, lost, 5);
        expect(w.status).toBe('down');
    });

    test('B を 押しっぱなしの ままでは はまらない', () => {
        const w = rising();
        run(w, () => holdB, lost, 5);
        expect([w.n, w.status]).toEqual([0, 'down']);
    });

    test('A・B の 連打だけでは のぼれない', () => {
        const w = hanging();
        let ticks = 0;
        run(w, () => (++ticks % 5 ? none : pressing(ticks % 10 ? 'A' : 'B')), lost, 40);
        expect([w.n, w.status]).toEqual([0, 'down']);
    });

    test('とぶときも はめるときも 体が 飛んで うごかない', () => {
        const w = hanging();
        const auto = player();
        let { y } = w.body;
        run(w, (now) => {
            expect(Math.abs(now.body.y - y)).toBeLessThan(0.1);
            y = now.body.y;
            return auto(now);
        }, () => w.phase === 'leave' || lost(w), 40);
        expect(w.phase).toBe('leave');
    });

    test('ポーズすると ためた ちからが なくなる', () => {
        const w = hanging();
        chargeFor(w, 0.8);
        cancelCharge(w);
        step(w, pressing('A'), DT);
        expect(w.phase).toBe('hang');
    });
});

describe('デバッグ モード', () => {
    const all = STAGES.flatMap((stage, i) => stage.sections.map((sec, index) => [i, index, sec.name] as const));

    test.each(all)('%i 面 %i ばんめの %s だけを くり返せる', (stage, index) => {
        const w = createPractice(stage, index, seeded(7));
        const { time } = w;
        const auto = player();
        let passed = 0;
        for (let i = 0; i < 120 * 60 && passed < 2; i++) passed += step(w, auto(w), DT).filter((e) => e.type === 'passed').length;
        expect([passed, w.index, w.status]).toEqual([2, index, 'play']);
        expect([w.lives, w.time]).toEqual([3, time]);
    });

    test('なんど 落ちても 終わらない', () => {
        const w = createPractice(1, 1, seeded(7));
        let falls = 0;
        for (let i = 0; i < 300 * 60 && falls < 5; i++) falls += step(w, none, DT).filter((e) => e.type === 'splash').length;
        expect([falls, w.lives, w.index]).toEqual([5, 3, 1]);
    });
});

test('ゆびさき わたりは 反動が つく前に とぶと 握力だけ 減る', () => {
    const w = at('cliff');
    run(w, player(), () => w.phase === 'hang' && w.n === 2 && w.pt > 0);
    run(w, () => none, () => w.pt > 0.4);
    const { grip, n } = w;
    step(w, pressing('B'), DT);
    expect(w.n).toBe(n);
    expect(w.grip).toBeLessThan(grip - 0.08);
});

describe('りょうかべ つっぱり', () => {
    const both: Input = { a: true, b: true, pressed: [] };
    const lifted: Input = { a: false, b: true, pressed: [] };
    const braced = () => {
        const w = at('spider');
        run(w, () => both, () => w.phase === 'hang' && w.pt > 0.4, 10);
        expect(w.phase).toBe('hang');
        return w;
    };
    const hold = (w: World, input: Input, sec: number) => run(w, () => input, lost, sec);

    test('両方 おしたままなら ずり落ちないが、進まない', () => {
        const w = braced();
        hold(w, both, 3);
        expect([w.phase, w.n, w.lift]).toEqual(['hang', 0, 0]);
    });

    test('片方を はなして みどりで おしなおすと 1歩 進む', () => {
        const w = braced();
        const { x } = w.body;
        hold(w, lifted, 0.5);
        hold(w, both, 0.5);
        expect(w.n).toBe(1);
        expect(w.body.x).toBeGreaterThan(x + 0.35);
    });

    test.each([['早すぎる', 0.1], ['おそすぎる', 1.5]])('%s おしなおしでは 進まず、握力が 減る', (_, sec) => {
        const w = braced();
        const { grip } = w;
        const events = [...hold(w, lifted, sec), ...hold(w, both, 0.2)];
        expect(w.n).toBe(0);
        expect(w.grip).toBeLessThan(grip - SPIDER.wrong - sec / SPIDER.tire);
        expect(events.some((e) => e.type === 'slip')).toBe(true);
    });

    test('A と B を こうごに 連打する だけでは ずり落ちる', () => {
        const w = braced();
        let tick = 0;
        run(w, () => {
            const beat = tick++ % 24;
            return { a: beat < 6, b: beat >= 12 && beat < 18, pressed: beat === 0 ? ['A'] : beat === 12 ? ['B'] : [] };
        }, lost, 15);
        expect(w.n).toBe(0);
        expect(w.status).toBe('down');
        expect(w.timedOut).toBe(false);
    });

    const sunk = () => {
        const w = braced();
        run(w, () => none, () => w.lift >= 0.3, 2);
        hold(w, both, 0.3);
        return w;
    };
    const flick: Input = { ...both, flicked: ['A', 'B'] };
    /** フリックして とびあがり、a 秒で A、b 秒で B を おして そのまま はなさない */
    const hop = (w: World, a: number, b: number, sec = 1.5) => {
        const events = step(w, flick, DT);
        let t = 0;
        return [...events, ...run(w, () => {
            const input: Input = { a: t >= a, b: t >= b, pressed: [...(t >= a && t - DT < a ? ['A' as const] : []), ...(t >= b && t - DT < b ? ['B' as const] : [])] };
            t += DT;
            return input;
        }, lost, sec)];
    };

    test('ずり落ちた あとは、両方 おしても そこで 止まるだけで 上へ もどらない', () => {
        const w = sunk();
        const { lift } = w;
        hold(w, both, 2);
        expect(w.lift).toBe(lift);
    });

    test.each([['ぴったり', 0.5, 0.5], ['少し ずれて', 0.4, 0.5]])('上へ フリックして みどりで 両方を %s おすと、上で 止まり、握力が 大きく 減る', (_, a, b) => {
        const w = sunk();
        const { lift, grip } = w;
        hop(w, a, b, 0.7);
        const stopped = w.lift;
        expect(w.phase).toBe('hang');
        expect(stopped).toBeLessThan(lift * 0.2);
        expect(w.grip).toBeLessThan(grip - SPIDER.hop.cost);
        hold(w, both, 1);
        expect(w.lift).toBe(stopped);
    });

    test.each([['早すぎる', 0.15, 0.15], ['おそすぎる', 1.1, 1.1], ['A と B が ばらばら', 0.35, 0.8], ['おさない', 9, 9]])('とびあがっても %s と 止まれずに 落ちるが、つづけられる', (_, a, b) => {
        const w = sunk();
        hop(w, a, b, 1.21);
        hold(w, both, 1);
        expect(w.lift).toBeGreaterThanOrEqual(SPIDER.hop.fall);
        expect(w.phase).toBe('hang');
    });

    test.each([['A だけ フリック', { ...both, flicked: ['A'] }], ['おしなおすだけ', { ...both, pressed: ['A', 'B'] }]] as [string, Input][])('%s では とびあがらない', (_, input) => {
        const w = sunk();
        hold(w, input, 0.5);
        expect(w.phase).toBe('hang');
    });

    test('下がって いなければ、フリックしても とびあがらない', () => {
        const w = braced();
        step(w, flick, DT);
        expect(w.phase).toBe('hang');
    });

    test('握力が たりないと、とびあがった ところで 落ちる', () => {
        const w = sunk();
        w.grip = SPIDER.hop.cost;
        hop(w, 0.5, 0.5);
        expect(w.status === 'down' || w.phase === 'falling').toBe(true);
    });

    test('下がった ところから でも、案内どおりに 押せば わたりきれる', () => {
        const w = sunk();
        run(w, player(), () => w.phase === 'leave' || lost(w), 30);
        expect(w.phase).toBe('leave');
    });

    /** 案内を 見てから おすまでが おそく、指を まちがえたり 両方 はなしたり する 子の まね */
    const beginner = (seed: number) => {
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const between = (from: number, to: number) => from + (to - from) * random();
        const plan = (w: World): { sec: number; input: Input }[] => {
            if (w.phase === 'hop') {
                const onlyA: Input = { a: true, b: false, pressed: [] };
                return [{ sec: SPIDER.hop.from + between(0.15, 0.45), input: none }, { sec: 0, input: { ...onlyA, pressed: ['A'] } }, { sec: between(0, 0.2), input: onlyA }, { sec: 0, input: { ...both, pressed: ['B'] } }];
            }
            if (promptOf(w)?.flick) return [{ sec: between(0.4, 0.9), input: both }, { sec: 0, input: { ...both, flicked: ['A'] } }, { sec: between(0.05, 0.2), input: both }, { sec: 0, input: { ...both, flicked: ['B'] } }];
            const next = nextHand(w);
            const luck = random();
            const only: Input = { a: next !== 'A', b: next !== 'B', pressed: [] };
            const other: Input = { a: next === 'A', b: next === 'B', pressed: [] };
            const lift = luck < 0.1 ? { sec: between(0.3, 0.6), input: none } : luck < 0.2 ? { sec: between(0.4, 0.8), input: other } : { sec: SPIDER.from + between(0.2, 0.8), input: only };
            return [{ sec: between(0.4, 1), input: both }, lift, { sec: 0.1, input: both }];
        };
        let queue: { sec: number; input: Input }[] = [];
        let phase = '';
        return (w: World): Input => {
            if (w.phase !== phase) queue = [];
            phase = w.phase;
            if (w.phase !== 'hang' && w.phase !== 'hop') return both;
            if (!queue.length) queue = plan(w);
            const now = queue[0];
            now.sec -= DT;
            if (now.sec <= 0) queue.shift();
            return now.input;
        };
    };

    test('反応が おそく おしまちがえも する 子でも、ほとんど わたりきれる', () => {
        const crossed = Array.from({ length: 100 }, (_, seed) => {
            const w = braced();
            run(w, beginner(seed + 1), () => w.phase === 'leave' || lost(w), 90);
            return w.phase === 'leave';
        }).filter(Boolean).length;
        expect(crossed).toBeGreaterThanOrEqual(95);
    });

    test('ポーズで 指が はなれても、おきなおすまで ずり落ちない', () => {
        const w = braced();
        cancelCharge(w);
        hold(w, none, 1);
        hold(w, both, 0.5);
        expect([w.phase, w.lift]).toEqual(['hang', 0]);
    });
});

test('最後の 面は 塔の 上で 終わる', () => {
    const last = STAGES.at(-1)!;
    expect(last.goalY - last.sections[0].y).toBeGreaterThan(15);
});

const pressWhenButton = (button: Button, ok: (w: World) => boolean) => {
    let done = false;
    return (w: World) => {
        if (done || !ok(w)) return none;
        done = true;
        return pressing(button);
    };
};

describe('まわる ひしがた', () => {
    type Diamond = Section & { kind: 'diamond' };
    /** late 秒 おそく 着いて、とびのる 前 */
    const standing = (late = 0) => {
        const w = at('diamond');
        run(w, () => none, () => w.phase === 'stand', 30);
        w.t += late;
        return w;
    };
    /** とがった 角が 右に くる ゆるい 面へ B で とびのった ところ */
    const riding = (late = 0) => {
        const w = standing(late);
        run(w, player(), () => w.phase === 'ride' || lost(w), 12);
        expect([w.phase, w.n]).toEqual(['ride', 1]);
        return w;
    };
    const tiltOf = (w: World) => diamondTilt(sectionOf(w) as Diamond, 0, diamondClock(w));
    /** 「D」が ひとまわりする 間を こまかく 分けた、着く ときの ずれ（秒） */
    const arrivals = Array.from({ length: 38 }, (_, i) => i * 0.2);
    /** A を every コマごとに おし、とびどきに B を ながおしして、とどく 角度の まん中で はなす */
    const mashing = (every: number) => {
        let ticks = 0;
        const balance = player();
        return (w: World) => {
            if (w.phase === 'over') return balance(w);
            if (w.phase === 'aim') {
                const { at, from, to } = promptOf(w)!.gauge!;
                return at < (from + to) / 2 ? holdB : none;
            }
            const jumping = w.phase === 'brink' || (w.n === 1 && promptOf(w)?.button === 'B');
            if (jumping) return pressing('B');
            return ['ride', 'poise', 'cling', 'dash'].includes(w.phase) && ticks++ % every === 0 ? pressing('A') : none;
        };
    };
    const DEG = Math.PI / 180;
    /** 「D」が tilt（度）まで かたむいたら B を おし、hold コマ おしつづけて はなす */
    const leaping = (tilt: number, hold: number, every = 9) => {
        let ticks = 0;
        let held = 0;
        return (w: World) => {
            if (w.phase === 'aim') return held++ < hold ? holdB : none;
            if (w.phase !== 'ride' && w.phase !== 'poise') return none;
            if (tiltOf(w) >= tilt * DEG) return pressing('B');
            return ticks++ % every === 0 ? pressing('A') : none;
        };
    };
    const landed = (tilt: number, hold: number, every = 9) => {
        const w = riding();
        run(w, leaping(tilt, hold, every), () => w.phase === 'cling' || w.phase === 'over' || lost(w), 14);
        return w;
    };
    /** ためる 長さを 変えて ためして、「X」に とどいた もの */
    const holds = (tilt: number, every = 9) => Array.from({ length: 24 }, (_, i) => i * 3).filter((hold) => landed(tilt, hold, every).phase === 'cling');
    const clinging = () => {
        const w = riding();
        run(w, mashing(9), () => w.phase === 'cling' || lost(w), 12);
        expect(w.phase).toBe('cling');
        return w;
    };
    const crossed = () => {
        const w = clinging();
        run(w, mashing(9), () => w.phase === 'dash' || lost(w), 12);
        expect(w.phase).toBe('dash');
        return w;
    };

    test('B を おさなければ、いつまでも 足場で 待てる', () => {
        const w = standing();
        run(w, () => pressing('A'), () => w.phase !== 'stand', 20);
        expect([w.phase, w.n, promptOf(w)?.button]).toEqual(['stand', 0, 'B']);
    });

    /** late 秒 おそく 着いて すぐに B を おし、「D」へ とんで 着いた ところ。clear は、とんで いる 間の 足と 角の いちばん 小さい はなれ */
    const hopped = (late: number) => {
        const w = standing(late);
        const sec = sectionOf(w) as Diamond;
        const o = diamondOf(sec, 0);
        let clear = Infinity;
        step(w, pressing('B'), DT);
        expect(w.phase, `${late}秒`).toBe('air');
        run(w, () => none, () => {
            const turn = diamondTurn(sec, 0, diamondClock(w));
            for (let k = 0; k < 4; k++) {
                const [r, angle] = [k % 2 ? DIAMOND_WIDE : DIAMOND_SHARP, turn + (k * Math.PI) / 2];
                if (Math.abs(o.x + r * Math.cos(angle) - w.body.x) < 0.15) clear = Math.min(clear, w.body.y - o.y - r * Math.sin(angle));
            }
            return w.phase !== 'air';
        }, 2);
        return { w, clear, tilt: tiltOf(w) / DEG };
    };

    test('よほど きつい かたむきで なければ、どちらの 面にも とびのれて、手前の 角を つきぬけない', () => {
        const faces = new Set<boolean>();
        for (const late of arrivals) {
            const { w, clear, tilt } = hopped(late);
            if (tilt < -33 || tilt > 30) continue;
            expect(w.phase, `${late}秒 ${tilt}度`).toBe('ride');
            expect(clear, `${late}秒 ${tilt}度`).toBeGreaterThan(-0.1);
            faces.add(Math.sin(2 * diamondTurn(sectionOf(w) as Diamond, 0, diamondClock(w))) > 0);
        }
        expect(faces.size).toBe(2);
    });

    test('きつい かたむきの ときに とびのると、すべり落ちる', () => {
        let slipped = 0;
        for (const late of arrivals) {
            const { w, tilt } = hopped(late);
            if (tilt > -38 && tilt < 35) continue;
            slipped++;
            const events = run(w, () => none, lost, 12);
            expect(events.some((e) => e.type === 'skid'), `${late}秒 ${tilt}度`).toBe(true);
            expect(w.status).toBe('down');
        }
        expect(slipped).toBeGreaterThan(3);
    });

    test.each([9, 12])('とびのれれば、どこで のっても %i コマおきの 連打で わたりきれる', (every) => {
        for (const late of arrivals) {
            const { w } = hopped(late);
            if (w.phase !== 'ride') continue;
            run(w, mashing(every), () => w.phase === 'leave' || lost(w), 60);
            expect(w.phase, `${late}秒`).toBe('leave');
        }
    });

    test.each([1, 2])('%i つめで 何も しないと ふり落とされる', (n) => {
        const w = n === 1 ? riding() : clinging();
        const events = run(w, () => none, lost, 14);
        expect([w.n, w.status]).toEqual([n, 'down']);
        expect(events.some((e) => e.type === 'skid')).toBe(true);
    });

    test('いつ 着いても、A の 連打で 走り、B を はなして とびつけば 「X」へ よじのぼって 足場へ わたれて、体が 飛んで うごかない', () => {
        for (const late of arrivals) {
            const w = riding(late);
            const visited: string[] = [];
            let farthest = 0;
            let [x, y] = [w.body.x, w.body.y];
            run(w, mashing(9), () => {
                farthest = Math.max(farthest, Math.hypot(w.body.x - x, w.body.y - y));
                [x, y] = [w.body.x, w.body.y];
                if (visited.at(-1) !== w.phase) visited.push(w.phase);
                return ['leave', 'falling'].includes(w.phase);
            }, 25);
            expect(visited.filter((phase) => phase !== 'poise'), `${late}秒`).toEqual(['ride', 'aim', 'air', 'cling', 'dash', 'brink', 'air', 'dash', 'brink', 'air', 'leave']);
            expect(farthest).toBeLessThan(0.16);
        }
    });

    test('1秒に 5回の 連打でも、いつ 着いても わたりきれる', () => {
        for (const late of arrivals) {
            const w = riding(late);
            run(w, mashing(12), () => w.phase === 'leave' || lost(w), 30);
            expect(w.phase, `${late}秒`).toBe('leave');
        }
    });

    test.each([1, 2])('%i つめで 連打が おそいと 落ちる', (n) => {
        const w = n === 1 ? riding() : clinging();
        run(w, mashing(30), () => w.phase === 'leave' || lost(w), 14);
        expect([w.n, w.status]).toEqual([n, 'down']);
    });

    /** B を おさずに、はしで 角を こえるのを 待つ */
    const skipping = () => {
        let ticks = 0;
        const balance = player();
        return (w: World) => (w.phase === 'over' ? balance(w) : w.phase === 'ride' && ticks++ % 9 === 0 ? pressing('A') : none);
    };
    const poised = () => {
        const w = riding();
        run(w, skipping(), () => w.phase === 'poise' || lost(w), 12);
        expect(w.phase).toBe('poise');
        return w;
    };

    test('A を 連打する だけでは、どんな 速さでも 「X」へ うつれない', () => {
        const start = riding();
        const reached: string[] = [];
        for (let every = 3; every <= 24; every++) {
            for (let shift = 0; shift < every; shift += 2) {
                const w = { ...structuredClone({ ...start, random: undefined }), random: seeded(7) } as unknown as World;
                let ticks = shift;
                run(w, () => (ticks++ % every === 0 ? pressing('A') : none), () => w.n === 2 || lost(w), 14);
                if (w.n === 2) reached.push(`${every}コマおき ${shift}`);
            }
        }
        expect(reached).toEqual([]);
    });

    test.each([10, 15, 20])('右の 角が %i度 上がった ときに とびだすと、「X」に とどく 角度が ある', (tilt) => {
        expect(holds(tilt).length).toBeGreaterThan(3);
    });

    test.each([0, 35])('右の 角が %i度の ときに とびだすと、どの 角度でも とどかない', (tilt) => {
        expect(holds(tilt)).toEqual([]);
    });

    test('ダッシュしないと、どの 角度でも 「X」に とどかない', () => {
        for (const tilt of [10, 15, 20]) expect(holds(tilt, Infinity)).toEqual([]);
    });

    test('B を おす 長さで とぶ 角度が 変わり、ひくすぎても 高すぎても とどかない', () => {
        const good = holds(15);
        expect(good[0]).toBeGreaterThan(0);
        expect(good.at(-1)).toBeLessThan(69);
        expect(good.at(-1)! - good[0]).toBe((good.length - 1) * 3);
    });

    test('ためて いる 間は、A を おしても 助走の 速さが 変わらない', () => {
        const w = riding();
        run(w, leaping(12, 999), () => w.phase === 'aim' || lost(w), 12);
        expect(w.phase).toBe('aim');
        const speed = w.reach;
        for (let i = 0; i < 20; i++) step(w, { a: true, b: true, pressed: ['A'] }, DT);
        expect([w.phase, w.reach]).toEqual(['aim', speed]);
    });

    test('ためて いる ときに ポーズしても、かってに とびださない', () => {
        const w = riding();
        run(w, leaping(12, 999), () => w.phase === 'aim' || lost(w), 12);
        cancelCharge(w);
        step(w, none, DT);
        expect([w.phase, w.n]).toEqual(['ride', 1]);
    });

    /** 広い 角を こえて、右の 先が とがった 面に のった ところ */
    const pastWide = () => {
        const w = crossingOver(1);
        run(w, player(), () => w.phase !== 'over', 10);
        expect(w.phase).toBe('ride');
        return w;
    };

    test('広い 角を こえると ダッシュの ゲージが 出て、A の 連打で みどりまで たまってから B の 合図が 出る', () => {
        const w = pastWide();
        const first = promptOf(w)!;
        expect(first.button).toBe('A');
        expect(first.gauge!.at).toBeLessThan(first.gauge!.from);
        const tap = mashing(9);
        run(w, tap, () => promptOf(w)?.button === 'B' || lost(w), 10);
        const { button, gauge } = promptOf(w)!;
        expect(button).toBe('B');
        expect(gauge!.at).toBeGreaterThanOrEqual(gauge!.from);
    });

    test('広い 角を こえても ダッシュしないと、ゲージは へって B の 合図は 出ない', () => {
        const w = pastWide();
        const before = promptOf(w)!.gauge!.at;
        for (let i = 0; i < 30; i++) step(w, none, DT);
        expect(promptOf(w)!.gauge!.at).toBeLessThan(before);
        const buttons = new Set<unknown>();
        run(w, () => none, () => {
            buttons.add(promptOf(w)?.button);
            return w.phase !== 'ride' && w.phase !== 'poise';
        }, 20);
        expect(buttons.has('B')).toBe(false);
    });

    test('右の 先が みじかい 角の 面では、ダッシュの ゲージが 出ない', () => {
        const w = crossingOver();
        run(w, player(), () => w.phase !== 'over', 10);
        expect([w.phase, promptOf(w)?.gauge]).toEqual(['ride', undefined]);
    });

    test('右の 先が みじかい 角の 面では、とびつく 合図が 出ない', () => {
        const w = crossingOver();
        run(w, player(), () => w.phase !== 'over', 10);
        const buttons = new Set<string | null>();
        run(w, skipping(), () => {
            if (w.phase === 'ride' || w.phase === 'poise') buttons.add(promptOf(w)!.button);
            return w.phase === 'over' || lost(w);
        }, 20);
        expect([w.phase, ...buttons]).toEqual(['over', 'A']);
    });

    // 角を 2回 こえると、また 右の 先が とがった 面に なる
    test.each([2, 4])('とびつく ときを のがしても、角を %i 回 こえれば もういちど とびつける', (misses) => {
        const w = poised();
        const tap = mashing(9);
        const missing = skipping();
        let missed = 0;
        let farthest = 0;
        let phase = w.phase;
        let [x, y] = [w.body.x, w.body.y];
        run(w, (now) => (missed < misses ? missing(now) : tap(now)), () => {
            if (w.phase === 'over' && phase !== 'over') missed++;
            phase = w.phase;
            farthest = Math.max(farthest, Math.hypot(w.body.x - x, w.body.y - y));
            [x, y] = [w.body.x, w.body.y];
            return w.phase === 'leave' || lost(w);
        }, 60);
        expect([missed, w.phase]).toEqual([misses, 'leave']);
        expect(farthest).toBeLessThan(0.16);
    });

    /** misses 回 角を こえてから、つぎの 角に さしかかった ところ */
    const crossingOver = (misses = 0) => {
        const w = poised();
        const missing = skipping();
        let met = 0;
        let phase = w.phase;
        run(w, (now) => missing(now), () => {
            if (w.phase === 'over' && phase !== 'over') met++;
            phase = w.phase;
            return met > misses || lost(w);
        }, 60);
        expect(w.phase).toBe('over');
        return w;
    };
    const greenWidth = (w: World) => {
        const { from, to } = promptOf(w)!.gauge!;
        return to - from;
    };

    test('とがった 角の ほうが、バーを たもつ みどりが せまい', () => {
        const [first, second] = [crossingOver(0), crossingOver(1)];
        const sharpFirst = Math.abs(Math.sin(diamondTurn(sectionOf(first) as Diamond, 0, diamondClock(first)))) > Math.SQRT1_2;
        const [sharp, wide] = sharpFirst ? [first, second] : [second, first];
        expect(greenWidth(sharp)).toBeLessThan(greenWidth(wide) * 0.7);
    });

    test.each([0, 1])('角を こえる ときに 何も しないと、バーが 左へ はみだして 落ちる（%i 番目の 角）', (corner) => {
        const w = crossingOver(corner);
        let at = 1;
        const events = run(w, () => none, () => {
            if (w.phase === 'over') at = promptOf(w)!.gauge!.at;
            return w.phase !== 'over';
        }, 10);
        expect(at).toBeLessThan(0.5);
        expect(w.phase).toBe('falling');
        expect(events.some((e) => e.type === 'skid')).toBe(true);
        run(w, () => none, lost, 10);
        expect([w.n, w.status]).toEqual([1, 'down']);
    });

    test.each([0, 1])('角を こえる ときに A を 連打しすぎると、バーが 右へ はみだして 落ちる（%i 番目の 角）', (corner) => {
        const w = crossingOver(corner);
        let ticks = 0;
        let at = 0;
        run(w, () => (ticks++ % 8 === 0 ? pressing('A') : none), () => {
            if (w.phase === 'over') at = promptOf(w)!.gauge!.at;
            return w.phase !== 'over';
        }, 10);
        expect(at).toBeGreaterThan(0.5);
        expect(w.phase).toBe('falling');
    });

    test.each([0, 1])('バーが 左へ よるたびに 0.2秒 おくれて A を おせば、角を こえて つぎの 面に のれる（%i 番目の 角）', (corner) => {
        const w = crossingOver(corner);
        let waited = 0;
        run(w, (now) => {
            waited = promptOf(now)?.button === 'A' ? waited + 1 : 0;
            return waited > 0 && waited % 12 === 0 ? pressing('A') : none;
        }, () => w.phase !== 'over', 10);
        expect([w.phase, w.body.tilt]).toEqual(['ride', 0]);
    });

    test('角を 2回 こえた あと、A の 連打と B だけで 「X」へ とびうつれる', () => {
        const w = crossingOver(1);
        run(w, player(), () => w.phase !== 'over', 10);
        const phases: string[] = [];
        const tap = mashing(9);
        run(w, tap, () => {
            if (phases.at(-1) !== w.phase) phases.push(w.phase);
            return w.phase === 'cling' || lost(w);
        }, 12);
        expect(phases.filter((phase) => phase !== 'poise')).toEqual(['ride', 'aim', 'air', 'cling']);
    });

    test('つぎの 面に のった あと 何も しないと ふり落とされる', () => {
        const w = crossingOver();
        run(w, player(), () => w.phase === 'ride' || lost(w), 10);
        run(w, () => none, lost, 20);
        expect([w.n, w.status]).toEqual([1, 'down']);
    });

    test('「X」の 角に 手で ぶらさがり、A の 連打で うでの 上へ よじのぼれる', () => {
        const w = clinging();
        const sec = sectionOf(w) as Diamond;
        w.reach = w.power = 0;
        step(w, none, DT);
        const corner = heldCorner(w, sec);
        expect(w.body.pose).toBe('ledge');
        expect(corner.y - w.body.y).toBeCloseTo(REACH, 1);
        const from = w.body.y;
        run(w, mashing(9), () => w.phase !== 'cling', 5);
        expect(w.phase).toBe('dash');
        expect(w.body.y - from).toBeGreaterThan(1.5);
        expect(w.body.y - diamondOf(sec, 1).y).toBeGreaterThan(CROSS.half * 2);
    });

    test('高く とぶほど、「X」の 高い ところに つかまれる', () => {
        const good = holds(15);
        const [low, high] = [good[0], good.at(-1)!].map((hold) => landed(15, hold).reach);
        expect(high).toBeGreaterThan(low + 0.2);
    });

    test('「X」に ぶらさがった まま B を 連打しても のぼれない', () => {
        const w = clinging();
        run(w, () => pressing('B'), () => w.phase !== 'cling', 14);
        expect([w.phase, w.reach]).toEqual(['falling', 0]);
    });

    test('よじのぼった うでの 上を A の 連打で はしまで 走れる', () => {
        const w = crossed();
        const from = w.body.x;
        run(w, mashing(9), () => w.phase !== 'dash', 5);
        expect(w.phase).toBe('brink');
        expect(w.body.x - from).toBeGreaterThan(1);
    });

    test.each([0, 1])('「X」の うでを %i 回 とびうつった あと B を おさないと、うでから 落ちる', (hops) => {
        const w = crossed();
        const dash = mashing(9);
        let jumps = 0;
        run(w, (now) => {
            if (now.phase !== 'brink') return dash(now);
            return jumps < hops ? (jumps++, pressing('B')) : none;
        }, lost, 14);
        expect([jumps, w.n, w.status]).toEqual([hops, 2, 'down']);
    });

    test('「X」の うでの はしで B を 2回 おすと 足場へ うつれる', () => {
        const w = crossed();
        const dash = mashing(9);
        let jumps = 0;
        run(w, (now) => (now.phase === 'brink' ? (jumps++, pressing('B')) : dash(now)), () => w.phase === 'leave' || lost(w), 14);
        expect([jumps, w.phase]).toEqual([2, 'leave']);
    });

    test('角の 上で バランスを くずして 落ちはじめる ときに、体の むきと 腰の 位置が とばない', () => {
        const w = crossingOver();
        const hip = () => [w.body.x + Math.sin(LEAN * w.body.tilt) * HIP, w.body.y + Math.cos(LEAN * w.body.tilt) * HIP];
        let before = hip();
        run(w, () => none, () => {
            if (w.phase === 'falling') return true;
            before = hip();
            return false;
        }, 5);
        expect(leanOf(w).pitch).toBeCloseTo(LEAN, 1);
        expect(Math.hypot(w.body.x - before[0], w.body.y + HIP - before[1])).toBeLessThan(0.1);
    });

    test('「X」に のった あと B を 連打するだけでは はしへ すすめない', () => {
        const w = crossed();
        run(w, () => pressing('B'), () => w.phase === 'leave' || lost(w), 14);
        expect(w.status).toBe('down');
    });

    test('「D」と「X」は、どこまで 回っても ぶつからない', () => {
        const sec = sectionOf(at('diamond')) as Diamond;
        const [d, x] = [diamondOf(sec, 0), diamondOf(sec, 1)];
        const turned = (points: number[][], a: number, o: { x: number; y: number }) => points.map(([px, py]) => [o.x + px * Math.cos(a) - py * Math.sin(a), o.y + px * Math.sin(a) + py * Math.cos(a)]);
        const { len, half } = CROSS;
        const tips = [[len, half], [len, -half], [half, len], [-half, len], [-len, half], [-len, -half], [half, -len], [-half, -len]];
        for (let t = 0; t < 8; t += 0.02) {
            const right = Math.max(...turned([[DIAMOND_SHARP, 0], [0, DIAMOND_WIDE], [-DIAMOND_SHARP, 0], [0, -DIAMOND_WIDE]], diamondTurn(sec, 0, t), d).map(([px]) => px));
            const left = Math.min(...turned(tips, diamondTurn(sec, 1, t), x).map(([px]) => px));
            expect(left).toBeGreaterThan(right);
        }
    });

    test.each([0, 1])('%i ばんめは、上の 面が 手前へ くる 向きに 回る', (i) => {
        const w = at('diamond');
        const sec = sectionOf(w) as Diamond;
        expect(diamondTurn(sec, i, 1)).toBeGreaterThan(diamondTurn(sec, i, 0));
    });

    test('人が とべる 高さより 高く とばない', () => {
        const w = at('diamond');
        let highest = 0;
        let foot = 0;
        const auto = player();
        run(w, (now) => {
            if (now.phase !== 'air') foot = now.body.y;
            else highest = Math.max(highest, now.body.y - foot);
            return auto(now);
        }, () => w.phase === 'leave' || lost(w), 60);
        expect(w.phase).toBe('leave');
        expect(highest).toBeGreaterThan(0);
        expect(highest).toBeLessThan(0.7);
    });
});

test('ななめいたの ボタンは 押して うけつける 間だけ 光る', () => {
    const w = at('steps');
    const auto = player();
    run(w, (now) => {
        const prompt = promptOf(now);
        if (now.arc?.then === 'leave') expect(prompt).toBeNull();
        else if (now.arc && now.n > 0) expect(prompt?.button ?? null).toBe(now.arc.T - now.arc.t > 0.18 ? null : now.letters[now.n - 1]);
        return auto(now);
    }, () => w.phase === 'leave', 20);
    expect(w.phase).toBe('leave');
});

describe('レールの すべりわたり', () => {
    const both: Input = { a: true, b: true, pressed: [] };
    const flick: Input = { a: false, b: false, pressed: [], flicked: ['A', 'B'] };
    /** a 秒で A、b 秒で B を おし、そのまま はなさない */
    const holdFrom = (t: number, a: number, b: number): Input => ({ a: t >= a, b: t >= b, pressed: [...(t >= a && t - DT < a ? ['A' as const] : []), ...(t >= b && t - DT < b ? ['B' as const] : [])] });
    const inGreen = (w: World) => promptOf(w)?.button === 'AB';
    const onRail = (n: number) => {
        const w = at('glider');
        run(w, player(), () => w.n === n && w.phase === 'hang' && w.pt > 0);
        expect(w.status).toBe('play');
        return w;
    };

    test('バーを つかんでも しっぱいの 合図は 出ない', () => {
        const w = at('glider');
        const events = run(w, player(), () => w.phase === 'leave', 20);
        expect(events.filter((e) => e.type === 'grab')).toHaveLength(2);
        expect(events.some((e) => e.type === 'slide')).toBe(false);
    });

    const grabbing = (w: World) => () => (w.arc?.then === 'hang' ? holdFrom(w.arc.t, 0.7, 1.4) : w.phase === 'hang' ? both : none);

    const letGoAt = (sec: number) => {
        const w = at('glider');
        run(w, player(), () => w.phase === 'bounce');
        step(w, pressing('B'), DT);
        run(w, () => holdB, () => w.phase === 'charge' && w.pt >= sec, 5);
        return w;
    };

    test.each([0.2, 0.4, 0.6, 0.7])('長押しが %f 秒だと ゲージが たりず バーを つかめない', (sec) => {
        const w = letGoAt(sec);
        const events = run(w, grabbing(w), () => lost(w) || w.body.pose === 'glide', 6);
        expect(w.status).toBe('down');
        expect(events.some((e) => e.type === 'slide')).toBe(true);
    });

    test.each([0.8, 1, 1.2, 1.5])('%f 秒 ためてから はなすと バーを つかめる', (sec) => {
        const w = letGoAt(sec);
        expect(promptOf(w)?.button).toBeNull();
        run(w, grabbing(w), () => lost(w) || w.body.pose === 'glide', 6);
        expect(w.body.pose).toBe('glide');
    });

    test('ためすぎて 緑を すぎると つかめない', () => {
        const w = letGoAt(1.8);
        run(w, grabbing(w), () => lost(w) || w.body.pose === 'glide', 6);
        expect(w.status).toBe('down');
    });

    test('ちょんと さわっただけでも、ためが たりず 落ちる', () => {
        const w = letGoAt(0.05);
        run(w, () => none, lost, 6);
        expect(w.status).toBe('down');
    });

    test('ためている とちゅうで ポーズしても 跳ばない', () => {
        const w = letGoAt(0.5);
        cancelCharge(w);
        run(w, () => none, lost, 3);
        expect(w.phase).toBe('bounce');
    });

    test('なにも おさなくても トランポリンに とびのり、落ちずに まつ', () => {
        const w = at('glider');
        run(w, () => none, () => w.phase === 'bounce' && w.pt > 2, 10);
        expect(w.phase).toBe('bounce');
    });

    test('とびのる 前から B を おしつづけて いても、トランポリンで ためが はじまる', () => {
        const w = at('glider');
        run(w, () => holdB, () => w.phase === 'charge', 6);
        expect(w.phase).toBe('charge');
    });

    test.each([0, 1])('%i 本目の レールは、急に 下って はやくなり、底から 少し 上って おわる', (n) => {
        const w = onRail(n);
        const track: { y: number; dx: number }[] = [];
        for (let x = w.body.x; w.phase === 'hang'; x = w.body.x) {
            step(w, both, DT);
            if (w.phase === 'hang') track.push({ y: w.body.y, dx: w.body.x - x });
        }
        const bottom = track.reduce((low, p, i) => (p.y < track[low].y ? i : low), 0);
        expect(track[0].y - track[bottom].y).toBeGreaterThan(0.7);
        expect(track.at(-1)!.y - track[bottom].y).toBeGreaterThan(0.2);
        expect(track[bottom].dx).toBeGreaterThan(track[0].dx * 1.3);
    });

    test.each([
        ['なにも おさない', 9, 9],
        ['A だけ', 0.7, 9],
        ['B だけ', 9, 1.4],
        ['B → A の ぎゃく', 1.4, 0.7],
        ['いちどに 両方', 0.7, 0.7],
    ])('とんだ あとに %s では どちらの バーも つかめない', (_, a, b) => {
        for (const n of [0, 1]) {
            const w = at('glider');
            const auto = player();
            const events = run(w, () => {
                if (w.n !== n || w.arc?.then !== 'hang') return auto(w);
                return holdFrom(w.arc.t, a, b);
            }, lost, 15);
            expect(events.some((e) => e.type === 'ungripped')).toBe(true);
            expect(w.n).toBe(n);
        }
    });

    const pressAt = (a: number, b: number) => {
        const w = letGoAt(1);
        let t = 0;
        run(w, () => {
            if (w.phase !== 'air') return none;
            t += DT;
            return holdFrom(t, a, b);
        }, () => lost(w) || w.body.pose === 'glide', 6);
        return w.body.pose === 'glide';
    };

    test.each([[0.35, 1.25], [0.35, 1.95], [1, 1.25], [1, 1.95]])('赤の 範囲（%f 秒）で A、青の 範囲（%f 秒）で B なら つかめる', (a, b) => {
        expect(pressAt(a, b)).toBe(true);
    });

    test.each([[0.2, 1.4], [1.08, 1.4], [0.7, 1.1], [0.7, 2.1]])('%f 秒で A、%f 秒で B だと、範囲から はずれて つかめない', (a, b) => {
        expect(pressAt(a, b)).toBe(false);
    });

    test('範囲の 前に おしても、範囲の 中で おしなおせば つかめる', () => {
        const w = letGoAt(1);
        run(w, () => {
            const t = w.arc?.t ?? 0;
            return t > 0.1 && t < 0.2 ? { ...none, a: true, pressed: ['A'] } : holdFrom(t, 0.7, 1.4);
        }, () => lost(w) || w.body.pose === 'glide', 6);
        expect(w.body.pose).toBe('glide');
    });

    test('A と B の ゲージは べつべつに 左から 右へ すすみ、赤の つぎに 青を とおる', () => {
        const w = letGoAt(1);
        const seen: string[] = [];
        const last = { A: 0, B: 0 };
        run(w, () => {
            for (const { button, at, from, to } of promptOf(w)?.grips ?? []) {
                expect(at).toBeGreaterThanOrEqual(last[button]);
                last[button] = at;
                if (at >= from && at <= to && seen.at(-1) !== button) seen.push(button);
            }
            return grabbing(w)();
        }, () => lost(w) || w.body.pose === 'glide', 6);
        expect(seen).toEqual(['A', 'B']);
    });

    test('両手が そろった コマから すべる 姿勢に なる', () => {
        const w = letGoAt(1);
        run(w, grabbing(w), () => w.phase === 'hang' || lost(w), 6);
        expect(w.body.pose).toBe('glide');
    });

    test('A を ずっと おしつづけて いるだけでは、範囲で おした ことに ならない', () => {
        const w = letGoAt(1);
        run(w, () => ({ ...holdFrom(w.arc?.t ?? 0, 9, 1.4), a: true }), () => lost(w) || w.body.pose === 'glide', 6);
        expect(w.status).toBe('down');
    });

    test('B を おす 前に A を はなすと つかめない', () => {
        const w = letGoAt(1);
        run(w, () => {
            const t = w.arc?.t ?? 0;
            return { ...holdFrom(t, 0.7, 1.4), a: t >= 0.7 && t < 1.1 };
        }, () => lost(w) || w.body.pose === 'glide', 6);
        expect(w.status).toBe('down');
    });

    test('両手で おしつづけて いる 間は 落ちない', () => {
        const w = onRail(0);
        run(w, () => both, () => inGreen(w) || lost(w), 5);
        expect(w.body.pose).toBe('glide');
    });

    test.each(['A', 'B'] as const)('すべって いる 間に %s を はなすと 落ちる', (button) => {
        const w = onRail(0);
        const events = run(w, () => ({ ...both, a: button !== 'A', b: button !== 'B' }), lost, 5);
        expect(events.some((e) => e.type === 'ungripped')).toBe(true);
    });

    test('ポーズの あとは、指を おきなおすまで まつ', () => {
        const w = onRail(0);
        cancelCharge(w);
        run(w, () => none, () => w.pt > 0.8);
        run(w, () => both, () => inGreen(w) || lost(w), 5);
        expect(w.body.pose).toBe('glide');
    });

    test.each([0, 1])('%i 本目の バーは フリックが 早くても おそくても 落ちる', (n) => {
        const early = onRail(n);
        run(early, () => (early.pt > 0.4 ? flick : both), lost, 5);
        expect(early.status).toBe('down');
        const late = onRail(n);
        run(late, () => both, lost, 5);
        expect(late.status).toBe('down');
        expect(late.n).toBe(n);
    });

    test.each([['はなすだけ', []], ['A だけ フリック', ['A']], ['B だけ フリック', ['B']]] as [string, Button[]][])('緑で %s では とびうつれない', (_, flicked) => {
        const w = onRail(0);
        run(w, () => (inGreen(w) ? { ...none, flicked } : both), lost, 6);
        expect(w.n).toBe(0);
        expect(w.status).toBe('down');
    });

    test.each([[0.2, 1], [0.5, 0]])('A と B の フリックが %f 秒 ずれると、わたれた 数は %i', (gap, n) => {
        const w = onRail(0);
        let t = -1;
        run(w, () => {
            if (inGreen(w)) t = t < 0 ? 0 : t + DT;
            return t < 0 ? both : { a: false, b: t < gap, pressed: [], flicked: t === 0 ? ['A'] : t >= gap ? ['B'] : [] };
        }, () => w.n === 1 || lost(w), 5);
        expect(w.n).toBe(n);
    });

    test('フリックの あとに 指を のこした ままでは、2本目を つかめない', () => {
        const w = onRail(0);
        run(w, () => (inGreen(w) ? { ...both, flicked: ['A', 'B'] } : both), lost, 6);
        expect(w.n).toBe(1);
        expect(w.status).toBe('down');
    });

    test.each([0, 8, 16, 24])('緑に 入って %i コマ後に フリックしても 渡りきれる', (delay) => {
        const w = onRail(0);
        for (const n of [1, 2]) {
            let green = 0;
            run(w, () => (w.phase === 'hang' && inGreen(w) && green++ === delay ? flick : grabbing(w)()), () => (w.n === n && w.phase !== 'air') || lost(w), 6);
        }
        expect(w.phase).toBe('leave');
    });
});

test('ななめいたへ 跳んで すぐの 早押しは 受けつけず、着いた しゅんかんは ぴったりに なる', () => {
    const early = at('steps');
    run(early, player(), () => early.n === 1);
    run(early, pressWhenButton(early.letters[0], () => true), () => early.phase === 'stand' && early.pt > 0.3);
    expect(early.n).toBe(1);
    const just = at('steps');
    run(just, player(), () => just.n === 1);
    const events = run(just, pressWhenButton(just.letters[0], () => just.phase === 'stand'), () => just.n === 2);
    expect(events).toContainEqual({ type: 'rate', just: true, points: 100 });
});

describe('落ちる 体は 障害物を すり抜けない', () => {
    const falling = (kind: Section['kind'], place: (sec: Section) => [number, number, number]) => {
        const w = at(kind);
        const sec = sectionOf(w)!;
        const [x, y, z] = place(sec);
        Object.assign(w.body, { x, y, z, pose: 'fall', since: 0 });
        Object.assign(w, { phase: 'falling', pt: 0, arc: null, vx: 0, vy: 0, vz: 0 });
        return { w, sec };
    };
    const track = (w: World) => {
        const path: [number, number, number][] = [];
        const events = run(w, () => { path.push([w.body.x, w.body.y, w.body.z]); return none; }, lost, 8);
        return { path, events };
    };

    test('まるたの 真上から 落ちると 横へ それて 水に 落ちる', () => {
        const { w, sec } = falling('beam', (s) => [(s.start + s.end) / 2, s.y + 1.5, 0.05]);
        const { path, events } = track(w);
        const passing = path.filter(([, y]) => y + 0.95 < sec.y && y + 0.95 > sec.y - 0.6);
        expect(passing.length).toBeGreaterThan(0);
        for (const [, , z] of passing) expect(Math.abs(z)).toBeGreaterThan(0.3);
        expect(events.some((e) => e.type === 'bump')).toBe(true);
        expect(w.status).toBe('down');
    });

    test.each(['A', 'B'] as const)('まるたで %s へ かたむきすぎると その がわの 水に 落ちる', (button) => {
        const w = at('beam');
        run(w, player(), () => w.phase === 'cross');
        const way = button === 'B' ? 1 : -1;
        run(w, () => ({ a: button === 'A', b: button === 'B', pressed: [] }), lost, 8);
        expect(w.body.z * way).toBeGreaterThan(0.6);
    });

    test('トランポリンから 早く とびすぎても 台の 中を 通らない', () => {
        const w = at('glider');
        const bed = trampolineOf(sectionOf(w) as Section & { kind: 'glider' });
        const auto = player();
        run(w, () => (w.phase === 'charge' && w.pt >= 0.2 ? none : auto(w)), () => w.phase === 'falling', 6);
        const { path } = track(w);
        for (const [x, y, z] of path) if (Math.abs(y + 0.95 - bed.y) < 0.3) expect(Math.abs(x - bed.x) > 0.8 || Math.abs(z) > 0.8).toBe(true);
        expect(w.status).toBe('down');
    });

    test('つなのぼりで 力つきると 足場に 引っかからず 水に 落ちる', () => {
        const w = at('climb');
        run(w, () => none, () => w.phase === 'falling', 40);
        run(w, () => none, lost, 8);
        expect(w.pt).toBeLessThan(2.5);
    });

    test('ななめいたの 真上から 落ちても 板の 中を 通らない', () => {
        const { w, sec } = falling('steps', (s) => [plateOf(s, 1).x, s.y + 1.2, plateOf(s, 1).z]);
        const { x, z } = plateOf(sec, 1);
        for (const [bx, by, bz] of track(w).path) if (Math.abs(by + 0.95 - (sec.y - 0.2)) < 0.1) expect(Math.abs(bx - x) > 0.5 || Math.abs(bz - z) > 0.6).toBe(true);
        expect(w.status).toBe('down');
    });

    test.each(STAGES.flatMap(({ sections }, stage) => sections.map((sec, index) => [sec.name, stage, index] as const)))('%s（%i 面 %i）の どこで 落ちても 5秒 待たずに 水に 落ちる', (_, stage, index) => {
        const sec = STAGES[stage].sections[index];
        for (let k = 0.1; k < 1; k += 0.2) for (const z of [-0.6, 0, 0.6]) {
            const w = createWorld(stage, seeded(7));
            Object.assign(w, { status: 'play', index, phase: 'falling' });
            Object.assign(w.body, { x: sec.start + (sec.end - sec.start) * k, y: sec.y + 0.5, z, pose: 'fall', since: 0 });
            let ticks = 0;
            run(w, () => { ticks++; return none; }, lost, 8);
            expect(ticks / 60, `${k} ${z}`).toBeLessThan(sec.y > 8 ? 5 : 4.5);
        }
    });
});
