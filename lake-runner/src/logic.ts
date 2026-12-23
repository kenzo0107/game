import { BAG_GAP, BAG_LEN, DIAMOND_GAP, DIAMOND_SHARP, DIAMOND_WIDE, HOLDS, LADDER_STEP, RAIL_COUNT, REACH, ROPE_LEN, RUNG_GAP, SPIDER_STEP, STAGES, WALL_DEPTH, WALL_H, bagOf, barOf, diamondOf, holdOf, pivotOf, plateOf, railOf, rungOf, trampolineOf, wallHeight } from './course';
import type { Section, Stage } from './course';
import { collide } from './solids';

export type Button = 'A' | 'B';
export type Pose = 'idle' | 'run' | 'walk' | 'air' | 'balance' | 'hang' | 'rope' | 'climb' | 'ladder' | 'cliff' | 'spider' | 'glide' | 'scramble' | 'wallrun' | 'slide' | 'ledge' | 'fall' | 'knock' | 'cheer';
export interface Input {
    a: boolean;
    b: boolean;
    pressed: Button[];
}
export type GameEvent =
    | { type: 'area'; name: string }
    | { type: 'go' | 'jump' | 'land' | 'grab' | 'step' | 'slip' | 'knock' | 'splash' | 'timeup' | 'slide' | 'skid' | 'bump' }
    | { type: 'passed' }
    | { type: 'rate'; just: boolean; points: number }
    | { type: 'clear'; bonus: number };

/** 画面に 出す 操作の 案内。gauge は 0〜1 の 目印と 緑の 範囲 */
export interface Prompt {
    text: string;
    button: Button | 'AB' | null;
    mash?: boolean;
    gauge?: { at: number; from: number; to: number; just?: number; justTo?: number };
}

interface Arc { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; h: number; t: number; T: number; then: string }

export interface Body { x: number; y: number; z: number; speed: number; pose: Pose; since: number; tilt: number }

export interface World {
    stage: number;
    score: number;
    lives: number;
    time: number;
    t: number;
    status: 'ready' | 'play' | 'down' | 'clear' | 'over' | 'done';
    wait: number;
    index: number;
    phase: string;
    pt: number;
    n: number;
    /** いまの ひしがたで のりかえた 角の 数 */
    hops: number;
    /** ひしがたの 中心から 前へ 進んだ 距離（m）。手前の はしでは 負に なる */
    lead: number;
    /** B を 1回 押した ぶんの、のこりの 歩く 時間 */
    stride: number;
    /** よじのぼりで ひしがたの 回転が 遅れた 時間 */
    lag: number;
    /** 連打ごとの 段つきを ならした、よじのぼりの 進み（0〜1） */
    reach: number;
    /** バーとびのぼりで B を 押しつづけて いる 時間と、はなして からの 時間 */
    charge: number;
    slack: number;
    /** バーの、いま かけて いる 段からの 高さと、フックから 手前へ はなれた 幅（m） */
    lift: number;
    apart: number;
    letters: Button[];
    grip: number;
    power: number;
    amp: number;
    swingT: number;
    tiltV: number;
    beat: number;
    buffered: Button | null;
    arc: Arc | null;
    vx: number;
    vy: number;
    vz: number;
    body: Body;
    timedOut: boolean;
    /** 1つの 障害だけを、ライフと 時間を 減らさずに くり返す */
    practice: boolean;
    random: () => number;
}

export const READY_SEC = 3.6;
export const DOWN_SEC = 2.2;
const PRACTICE_READY_SEC = 1;
const RUN = 4.8;
const WALK = 1.7;
const GRAVITY = 9.8;
const LEAP = { listen: 2.8, good: 1.45, just: 0.6 };
const HOP_SEC = 0.55;
const REACH_SEC = 0.3;
const DASH_SEC = 0.6;
export const HOLD_SEC = 0.34;
export const LEDGE_SEC = 0.5;
export const SPIDER_SEC = 0.2;
const KIP = { period: 1.3, good: 0.7, just: 0.9 };
export const SWING_PERIOD = 2.5;
const SWING_MAX = 0.75;
export const SWING_NEED = 0.5;
export const PLATE_SLOPE = 0.45;
const DEG = Math.PI / 180;
/** 角度は、広い角が 真上に 来た ときを 0 とした ひしがたの 回り（rad） */
export const DIAMOND = { flight: 1.15, high: 2, wide: 22 * DEG, land: 30 * DEG, caught: 45 * DEG, faster: 4 / 3 };
/** ひしがたの 上の 立ち位置（m、m/s）。near より 手前からは つぎへ 届かず、brink を こえると すべり落ちる */
export const LEAD = { land: -1.6, near: 0.9, brink: 2.4, settle: 3, walk: 2.2, stride: 0.2, back: 0.5, from: -60 * DEG };
/** とがった角の よじのぼり。もとの 回転の ままだと 連打が 間に 合わないので、登る 間は slow 倍に 遅らせる */
export const SCALE = { from: 40 * DEG, slip: 84 * DEG, just: 66 * DEG, slow: 0.3, pull: 0.092, slide: 0.076 };
const BOUNCE = { high: 0.35, deep: 0.45, idle: 0.55 };
/** これより みじかい 長押しは、さわっただけと みなして 跳ばない */
const CHARGE = { period: 2.4, tap: 0.15 };
/** バーは 上の 段を over だけ こえる 高さまで 上がり、段の snap 下から はめられる。slack は A と 同時に B を はなしても 許す 時間 */
const LADDER = { period: 1.6, slack: 0.12, gravity: 5, over: 0.2, snap: 0.06, just: 0.15, rest: 0.2, apart: 0.12 };
const GLIDE = { speed: 2, accel: 0.8, good: 1.7, just: 0.75 };
/** ななめいたに 着く 前後で 受けつける 時間（late は すべり落ちるまでの 時間に 対する 割合）。echo までの 押下は、前の 1打の はずみと みなす */
const BEAT = { early: 0.18, just: 0.1, late: 0.25, echo: 0.12, slide: 0.35 };
const lateSec = (sec: Section & { kind: 'steps' }) => sec.hold * BEAT.late;
const BUMP = 2;
const FALL_LIMIT = 5;
const PULL_COUNT = 9;
const WALL_NEED = 0.55;
const WALL_LINE = 1.8;

export const stageOf = (w: World): Stage => STAGES[w.stage];
export const sectionOf = (w: World): Section | undefined => stageOf(w).sections[w.index];
export const swingAngle = (w: World) => w.amp * Math.sin((w.swingT / SWING_PERIOD) * Math.PI * 2);
export const bagAngle = (sec: Section & { kind: 'bags' }, i: number, t: number) => 0.85 * Math.sin((t / sec.period + i * 0.37) * Math.PI * 2);

type Diamond = Section & { kind: 'diamond' };
/** 2つめを 4/3 の 速さに すると、広い角どうしが そろうのは 3回に 1回に なる */
const diamondSpin = (sec: Diamond, i: number) => sec.spin * DIAMOND.faster ** i;
export const diamondTurn = (sec: Diamond, i: number, t: number) => diamondSpin(sec, i) * (t - i * DIAMOND.flight);
const fromWide = (turn: number) => turn - Math.round(turn / Math.PI) * Math.PI;
export const diamondClock = (w: World) => w.t - w.lag;
export const diamondTilt = (sec: Diamond, i: number, t: number) => fromWide(diamondTurn(sec, i, t));
/** 中心から 前へ lead 進んだ ところの、上の 面の 高さ */
function diamondTop(tilt: number, lead: number): number {
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    const faces = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({
        rise: (a * s) / DIAMOND_SHARP + (b * c) / DIAMOND_WIDE,
        run: (a * c) / DIAMOND_SHARP - (b * s) / DIAMOND_WIDE,
    }));
    return Math.min(...faces.filter(({ rise }) => rise > 1e-6).map(({ rise, run }) => (1 - lead * run) / rise));
}
const onDiamond = (sec: Diamond, i: number, t: number, lead: number) => {
    const { x, y } = diamondOf(sec, i);
    return { x: x + lead, y: y + diamondTop(diamondTilt(sec, i, t), lead) };
};

/** 広い角から とがった角までの 面の 上で、u（0〜1）まで 登った ところ。ひしがたの 中心から はかる */
export const onFace = (tilt: number, u: number) => ({
    x: u * DIAMOND_SHARP * Math.cos(tilt) - (1 - u) * DIAMOND_WIDE * Math.sin(tilt),
    y: u * DIAMOND_SHARP * Math.sin(tilt) + (1 - u) * DIAMOND_WIDE * Math.cos(tilt),
});
const underfoot = (tilt: number, lead: number) => Math.max(0, (lead + DIAMOND_WIDE * Math.sin(tilt)) / (DIAMOND_SHARP * Math.cos(tilt) + DIAMOND_WIDE * Math.sin(tilt)));

/** いまの 広い角が 真上に 来た とき、つぎへ 跳べる めぐり合わせか */
function diamondOpen(w: World, sec: Diamond): boolean {
    if (!w.hops) return false;
    if (w.n === sec.n) return true;
    const now = diamondClock(w);
    const top = now - diamondTilt(sec, w.n - 1, now) / diamondSpin(sec, w.n - 1);
    return Math.abs(diamondTilt(sec, w.n, top + DIAMOND.flight)) < DIAMOND.land / 2;
}

export const kip = (sec: number, period = KIP.period) => (1 - Math.cos((Math.max(0, sec) / period) * Math.PI * 2)) / 2;
const charged = (w: World) => (w.phase === 'charge' ? kip(w.pt, CHARGE.period) : 0);
export const onTrampoline = (w: World) => w.phase === 'bounce' || w.phase === 'charge';
/** トランポリンの しずみぐあい（0〜1） */
export const sinking = (w: World) => (w.phase === 'charge' ? charged(w) : BOUNCE.idle * kip(w.pt));

/** バーとびのぼりの はんどうの たまりぐあい（0〜1） */
export const ladderPower = (w: World) => kip(w.charge, LADDER.period);
export const hookable = (w: World) => w.phase === 'rise' && w.lift >= LADDER_STEP - LADDER.snap;
function chargeLadder(w: World, input: Input, dt: number) {
    w.slack = input.b ? 0 : w.slack + dt;
    if (input.b) w.charge += dt;
    else if (w.slack > LADDER.slack) w.charge = 0;
}

/** ポーズ中に 指が はなれた ぶんで 跳ばせない */
export function cancelCharge(w: World) {
    w.charge = 0;
    if (w.phase === 'charge') go(w, 'bounce');
}
export const crossesLedge = (i: number) => i > 0 && i % HOLDS === 0;
export const cliffSec = (w: World) => (crossesLedge(w.n) ? LEDGE_SEC : HOLD_SEC);

export function createWorld(stage = 0, random: () => number = Math.random, score = 0): World {
    const w = { stage, score, lives: 3, time: STAGES[stage].time, t: 0, lag: 0, random, timedOut: false, practice: false } as World;
    enter(w, 0);
    w.status = 'ready';
    w.wait = READY_SEC;
    return w;
}

export function createPractice(stage: number, index: number, random: () => number = Math.random): World {
    const w = createWorld(stage, random);
    enter(w, index);
    return Object.assign(w, { practice: true, wait: PRACTICE_READY_SEC });
}

function enter(w: World, index: number) {
    const stage = STAGES[w.stage];
    const sec = stage.sections[index];
    Object.assign(w, {
        index, phase: 'approach', pt: 0, n: 0, hops: 0, lead: 0, stride: 0, reach: 0, charge: 0, slack: 0, lift: 0, apart: 0, grip: 1, power: 0, amp: 0.45, swingT: 0, tiltV: 0, beat: 1, buffered: null, arc: null, vx: 0, vy: 0, vz: 0,
        letters: Array.from({ length: 40 }, (_, i): Button => (sec && plateOf(sec, i + 1).z > 0 ? 'B' : 'A')),
        body: { x: (sec?.x0 ?? stage.goalX) + 0.4, y: sec?.y ?? stage.goalY, z: 0, speed: 0, pose: 'idle', since: 0, tilt: 0 },
    });
}

function setPose(w: World, pose: Pose) {
    if (w.body.pose === pose) return;
    w.body.pose = pose;
    w.body.since = 0;
}

function go(w: World, phase: string) {
    w.phase = phase;
    w.pt = 0;
}

function runTo(w: World, x: number, dt: number, speed = RUN): boolean {
    setPose(w, speed > 2.5 ? 'run' : 'walk');
    w.body.speed = speed;
    w.body.x = Math.min(x, w.body.x + speed * dt);
    return w.body.x >= x;
}

function jump(w: World, x1: number, y1: number, T: number, h: number, then: string, events: GameEvent[], z1 = 0) {
    w.arc = { x0: w.body.x, y0: w.body.y, z0: w.body.z, x1, y1, z1, h, t: 0, T, then };
    w.body.since = 0;
    setPose(w, 'air');
    go(w, 'air');
    events.push({ type: 'jump' });
}

function rate(w: World, just: boolean, events: GameEvent[]) {
    const points = just ? 100 : 50;
    w.score += points;
    events.push({ type: 'rate', just, points });
}

function drop(w: World, vx: number, vy: number, pose: Pose = 'fall') {
    w.vx = vx;
    w.vy = vy;
    w.vz = 0;
    w.arc = null;
    w.body.since = 0;
    setPose(w, pose);
    go(w, 'falling');
}

function lose(w: World, events: GameEvent[], timedOut: boolean) {
    if (!w.practice) w.lives -= 1;
    w.status = 'down';
    w.wait = DOWN_SEC;
    w.timedOut = timedOut;
    events.push({ type: timedOut ? 'timeup' : 'splash' });
}

const wrong = (events: GameEvent[]) => events.push({ type: 'slip' });

function expected(w: World): Button | null {
    const kind = sectionOf(w)?.kind;
    if (kind === 'steps') {
        const early = w.arc && w.arc.T - w.arc.t > BEAT.early;
        return w.n === 0 || early || w.phase === 'skid' || w.arc?.then === 'skid' ? null : w.letters[w.n - 1];
    }
    if (kind === 'cliff' && crossesLedge(w.n + 1)) return null;
    return kind === 'bars' || kind === 'cliff' || kind === 'spider' ? nextHand(w) : null;
}

// 最後の 1打で 上書きすると、速い 交互押しで 正しい 1打が 消えて 誤入力に なる
function remember(w: World, input: Input) {
    const next = expected(w);
    if (next && input.pressed.includes(next)) w.buffered = next;
}

/** 着く 前の 早すぎる 押しと、色ちがいの 押しは、着いた とたんに すべらせる */
function stumble(w: World, input: Input, events: GameEvent[]) {
    const { arc } = w;
    if (arc?.then !== 'stand' || w.buffered || arc.t < BEAT.echo || !input.pressed.length) return;
    arc.then = 'skid';
    events.push({ type: 'skid' });
}

function take(w: World, input: Input, ready: boolean): Button | null {
    if (!ready) {
        remember(w, input);
        return null;
    }
    const got = w.buffered ?? input.pressed.at(-1) ?? null;
    w.buffered = null;
    return got;
}

type Handler<K extends Section['kind']> = (w: World, sec: Section & { kind: K }, input: Input, dt: number, events: GameEvent[]) => void;

const handlers: { [K in Section['kind']]: Handler<K> } = {
    leap(w, sec, input, dt, events) {
        const ran = runTo(w, sec.start + 0.15, dt);
        const left = sec.start - w.body.x;
        if (input.pressed.includes('B') && left < LEAP.listen) {
            const good = left <= LEAP.good;
            if (good) rate(w, left <= LEAP.just, events);
            if (good) jump(w, sec.end + 0.7, sec.endY, 0.85, 1.1, 'leave', events);
            else jump(w, sec.start + sec.gap * 0.6, -0.5, 0.85, 1.3, 'drown', events);
        } else if (ran) drop(w, 0.9, 0);
    },
    steps(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (!runTo(w, sec.start - 0.35, dt)) return;
            w.n = 1;
            const { x, z } = plateOf(sec, 1);
            jump(w, x, sec.y - 0.12, HOP_SEC, 0.55, 'stand', events, z);
            return;
        }
        const skidding = w.phase === 'skid';
        if (!skidding && w.phase !== 'stand') return;
        setPose(w, skidding ? 'slide' : 'idle');
        const slid = skidding ? 0.45 * (w.pt / BEAT.slide) ** 2 : 0;
        w.body.z = plateOf(sec, w.n).z * (1 - slid / 0.6);
        w.body.y = sec.y - 0.12 - slid * PLATE_SLOPE;
        if (skidding) {
            if (w.pt > BEAT.slide) drop(w, 0.4, 0);
            return;
        }
        const press = take(w, input, true);
        if (press ? press !== w.letters[w.n - 1] : w.pt > lateSec(sec)) {
            events.push({ type: 'skid' });
            go(w, 'skid');
        } else if (press) {
            rate(w, w.pt < BEAT.just, events);
            const last = w.n === sec.n;
            w.n += 1;
            jump(w, last ? sec.end + 0.6 : plateOf(sec, w.n).x, last ? sec.endY : sec.y - 0.12, HOP_SEC, 0.55, last ? 'leave' : 'stand', events, last ? 0 : plateOf(sec, w.n).z);
        }
    },
    beam(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, sec.start, dt, 3)) {
                go(w, 'cross');
                w.tiltV = 0.25;
            }
            return;
        }
        setPose(w, 'balance');
        w.body.speed = WALK;
        const push = (input.b ? 1 : 0) - (input.a ? 1 : 0);
        const sway = Math.sin(w.pt * 2.1 + w.stage) + 0.6 * Math.sin(w.pt * 3.7);
        w.tiltV += (2.2 * w.body.tilt + sec.roll * sway + 3.4 * push - 1.6 * w.tiltV) * dt;
        w.body.tilt += w.tiltV * dt;
        w.power = Math.max(w.power, Math.abs(w.body.tilt));
        w.body.x += WALK * dt;
        if (Math.abs(w.body.tilt) > 1) {
            w.body.z = Math.sign(w.body.tilt) * 0.3;
            drop(w, 0.5, 0.5);
            w.vz = Math.sign(w.body.tilt) * 2.4;
        } else if (w.body.x >= sec.end + 0.4) {
            w.body.tilt = 0;
            rate(w, w.power < 0.5, events);
            go(w, 'leave');
        }
    },
    swing(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            const pivot = pivotOf(sec, 0);
            const angle = -w.amp;
            if (runTo(w, sec.start - 0.2, dt)) jump(w, pivot.x + Math.sin(angle) * ROPE_LEN, pivot.y - Math.cos(angle) * ROPE_LEN - REACH, 0.5, 0.35, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0) {
            w.swingT = -SWING_PERIOD / 4;
            events.push({ type: 'grab' });
        }
        setPose(w, 'rope');
        w.swingT += dt;
        w.grip -= dt / 16;
        const turn = (w.swingT / SWING_PERIOD) * Math.PI * 2;
        for (const press of input.pressed) {
            if (press === 'A') {
                const good = Math.cos(turn) > 0.55;
                if (good && w.amp < SWING_MAX) {
                    w.amp = Math.min(SWING_MAX, w.amp + 0.14);
                    events.push({ type: 'step' });
                } else if (!good) wrong(events);
                continue;
            }
            const reach = swingAngle(w);
            const pivot = pivotOf(sec, w.n);
            if (reach < SWING_NEED) {
                drop(w, Math.cos(turn) * w.amp * 6, 0.6);
                return;
            }
            rate(w, reach > SWING_NEED + 0.13, events);
            w.n += 1;
            if (w.n >= sec.n) jump(w, sec.end + 0.7, sec.endY, 0.7, 0.7, 'leave', events);
            else {
                const next = pivotOf(sec, w.n);
                w.amp = 0.45;
                jump(w, next.x - Math.sin(w.amp) * ROPE_LEN, pivot.y - Math.cos(w.amp) * ROPE_LEN - REACH, 0.5, 0.3, 'hang', events);
            }
            return;
        }
        const pivot = pivotOf(sec, w.n);
        const angle = swingAngle(w);
        w.body.x = pivot.x + Math.sin(angle) * ROPE_LEN;
        w.body.y = pivot.y - Math.cos(angle) * ROPE_LEN - REACH;
        w.body.tilt = angle;
        if (w.grip <= 0) drop(w, 0, 0);
    },
    diamond(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, sec.start - 0.35, dt)) go(w, 'stand');
            return;
        }
        const leap = () => {
            const last = w.n === sec.n;
            const to = last ? { x: sec.end + 0.6, y: sec.endY } : onDiamond(sec, w.n, diamondClock(w) + DIAMOND.flight, LEAD.land);
            w.n += 1;
            w.hops = 0;
            w.lead = LEAD.land;
            jump(w, to.x, to.y, DIAMOND.flight, DIAMOND.high, last ? 'leave' : 'stand', events);
        };
        if (w.n === 0) {
            setPose(w, 'idle');
            if (input.pressed.includes('B')) leap();
            return;
        }
        const i = w.n - 1;
        const spin = diamondSpin(sec, i);
        if (w.phase === 'climb') w.lag += dt * (1 - SCALE.slow);
        const turn = diamondTurn(sec, i, diamondClock(w));
        const tilt = fromWide(turn);
        if (w.phase === 'climb' || w.phase === 'over') {
            const taps = w.phase === 'climb' ? input.pressed.filter((b) => b === 'A').length : 0;
            if (taps) events.push({ type: 'step' });
            if (w.phase === 'climb') w.power = Math.max(0, w.power + taps * SCALE.pull - dt * SCALE.slide);
            w.reach += (Math.min(1, w.power) - w.reach) * Math.min(1, dt * 18);
            // とがった角が 真上を すぎると、tilt は つぎの 広い角から はかった 負の 値に 変わる
            const passed = tilt < 0;
            if (!passed) {
                const { x, y } = diamondOf(sec, i);
                const face = onFace(tilt, w.reach);
                Object.assign(w.body, { x: x + face.x, y: y + face.y, speed: 0 });
            }
            if (w.phase === 'climb') {
                setPose(w, 'scramble');
                if (w.power >= 1) {
                    rate(w, tilt < SCALE.just, events);
                    events.push({ type: 'grab' });
                    go(w, 'over');
                } else if (passed || tilt > SCALE.slip) {
                    wrong(events);
                    drop(w, -2, 0.5);
                }
                return;
            }
            setPose(w, 'walk');
            if (!passed) return;
            w.hops += 1;
            w.lead = w.stride = 0;
            go(w, 'stand');
        }
        if (w.pt === 0 && w.hops === 0) {
            if (Math.abs(tilt) > DIAMOND.caught) {
                wrong(events);
                return drop(w, -2.2, 1);
            }
            rate(w, Math.abs(tilt) < DIAMOND.land / 2, events);
        }
        setPose(w, 'walk');
        const before = w.lead;
        // とがった角を こえた 直後は 前の 面が 急で、立って 歩けない
        const walkable = w.hops > 0 && tilt >= LEAD.from && tilt <= DIAMOND.wide;
        w.stride = walkable && input.pressed.includes('B') ? LEAD.stride : Math.max(0, w.stride - dt);
        const walking = walkable && (input.b || w.stride > 0);
        if (!w.hops) w.lead = Math.min(0, w.lead + LEAD.settle * dt);
        else {
            // まんなかまで もどすと、「とべ」が 光ってから 押すまでの 間に 跳べない 位置へ 下がって しまう
            const floor = w.lead >= LEAD.near ? LEAD.near : 0;
            w.lead = Math.max(floor, w.lead + (walking ? LEAD.walk : -LEAD.back) * spin * dt);
        }
        w.body.speed = spin * diamondTop(tilt, 0) + (w.lead - before) / dt;
        Object.assign(w.body, onDiamond(sec, i, diamondClock(w), w.lead));
        if (w.lead > LEAD.brink) {
            events.push({ type: 'skid' });
            return drop(w, 1.5, 0);
        }
        if (tilt >= SCALE.from) {
            w.reach = underfoot(tilt, w.lead);
            // 手前の はしから 登る ぶんまで 連打を 求めると、遅めに 乗った ときに 間に 合わない
            w.power = underfoot(tilt, Math.max(0, w.lead));
            go(w, 'climb');
            return;
        }
        if (!w.hops && input.pressed.includes('B')) return wrong(events);
        // よじのぼりの 連打の 残りや、つぎの 連打の 早押しで 跳ぶと、ねらって いないのに 落ちて しまう
        if (!input.pressed.includes('A') || w.lead < LEAD.near || tilt > DIAMOND.wide) return;
        if (tilt >= -DIAMOND.wide) return leap();
        events.push({ type: 'slide' });
        jump(w, w.body.x + DIAMOND_GAP / 2, -0.5, DIAMOND.flight, 0.5, 'drown', events);
    },
    glider(w, sec, input, dt, events) {
        const pressed = input.pressed.includes('B');
        if (w.phase === 'approach') {
            const bed = trampolineOf(sec);
            if (runTo(w, sec.start - 0.15, dt)) jump(w, bed.x, bed.y + BOUNCE.high, 0.4, 0.4, 'bounce', events);
            return;
        }
        if (onTrampoline(w)) {
            setPose(w, 'idle');
            const goal = trampolineOf(sec).y + BOUNCE.high - (BOUNCE.high + BOUNCE.deep) * sinking(w);
            w.body.y += (goal - w.body.y) * Math.min(1, dt * 14);
            if (w.phase === 'bounce') {
                if (input.b) go(w, 'charge');
                return;
            }
            if (input.b) return;
            if (w.pt < CHARGE.tap) {
                wrong(events);
                go(w, 'bounce');
                return;
            }
            const power = charged(w);
            const bar = railOf(sec, 0);
            if (power < KIP.good) {
                events.push({ type: 'slide' });
                jump(w, bar.x0 - 0.3, -0.5, 0.75, 0.4 + 0.7 * power, 'drown', events);
                return;
            }
            rate(w, power >= KIP.just, events);
            jump(w, bar.x0, bar.y0 - REACH, 0.55, 0.5, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0) events.push({ type: 'grab' });
        setPose(w, 'glide');
        const rail = railOf(sec, w.n);
        const speed = GLIDE.speed + GLIDE.accel * w.pt;
        const x = rail.x0 + GLIDE.speed * w.pt + (GLIDE.accel * w.pt ** 2) / 2;
        const left = rail.x1 - x;
        w.body.x = Math.min(x, rail.x1);
        w.body.y = rail.y0 + ((w.body.x - rail.x0) / (rail.x1 - rail.x0)) * (rail.y1 - rail.y0) - REACH;
        w.body.tilt = 0.4 * Math.sin(w.pt * 4.2) * Math.exp(-w.pt * 0.9);
        if (pressed ? left > GLIDE.good : left < 0) {
            if (pressed) wrong(events);
            w.body.tilt = 0;
            drop(w, speed, pressed ? 1 : 0);
        } else if (pressed) {
            rate(w, left <= GLIDE.just, events);
            w.n += 1;
            if (w.n === RAIL_COUNT) jump(w, sec.end + 0.7, sec.endY, 0.6, 0.45, 'leave', events);
            else {
                const next = railOf(sec, w.n);
                jump(w, next.x0, next.y0 - REACH, 0.6, 0.3, 'hang', events);
            }
        }
    },
    bars(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            const rung = rungOf(sec, 0);
            if (runTo(w, sec.start - 0.3, dt)) jump(w, rung.x, rung.y - REACH, 0.4, 0.15, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0 && w.n === 0) events.push({ type: 'grab' });
        setPose(w, 'hang');
        w.grip -= dt / 13;
        const ready = w.n === 0 || w.pt >= REACH_SEC;
        const last = w.n >= sec.n - 1;
        const press = last ? null : take(w, input, ready);
        if (press && press === nextHand(w)) {
            rate(w, w.pt < REACH_SEC + 0.16, events);
            w.n += 1;
            go(w, 'hang');
            events.push({ type: 'step' });
        } else if (press) {
            w.grip -= 0.09;
            wrong(events);
        }
        const k = w.n === 0 ? 1 : Math.min(1, w.pt / REACH_SEC);
        w.body.x = rungOf(sec, 0).x + RUNG_GAP * Math.max(0, w.n - 1 + k * (w.n > 0 ? 1 : 0));
        w.body.y = rungOf(sec, 0).y - REACH;
        if (w.grip <= 0) drop(w, 0.3, 0);
        else if (last && w.pt >= REACH_SEC) jump(w, sec.end + 0.7, sec.endY, 0.45, 0.1, 'leave', events);
    },
    ladder(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            const { x, y } = barOf(sec, 0);
            if (runTo(w, sec.start - 0.3, dt)) jump(w, x, y - REACH, 0.5, 0.35, 'hang', events);
            return;
        }
        setPose(w, 'ladder');
        w.grip -= dt / 30;
        if (w.phase === 'hang') {
            if (w.pt === 0) events.push({ type: 'grab' });
            w.lift *= Math.max(0, 1 - dt * 20);
            if (w.n >= sec.n) {
                if (w.pt >= LADDER.rest) return jump(w, sec.end + 0.7, sec.endY, 0.55, 0.3, 'leave', events);
            } else if (input.pressed.includes('A')) {
                if (ladderPower(w) >= KIP.good) {
                    w.vy = Math.sqrt(2 * LADDER.gravity * (LADDER_STEP + LADDER.over));
                    go(w, 'rise');
                    events.push({ type: 'jump' });
                } else {
                    w.grip -= 0.1;
                    wrong(events);
                }
                w.charge = 0;
            } else chargeLadder(w, input, dt);
        } else {
            w.vy -= LADDER.gravity * dt;
            w.lift += w.vy * dt;
            const over = w.lift - LADDER_STEP;
            if (w.phase === 'rise' && over >= -LADDER.snap && input.pressed.includes('B')) {
                rate(w, over >= LADDER.just, events);
                w.n += 1;
                w.lift = over;
                go(w, 'hang');
            } else if (w.phase === 'rise' && (input.pressed.includes('B') || (w.vy < 0 && over < -LADDER.snap))) {
                w.grip -= 0.2;
                events.push({ type: 'skid' });
                go(w, 'miss');
            } else if (w.lift <= 0) {
                w.lift = 0;
                go(w, 'hang');
            }
        }
        const clear = w.phase !== 'hang' && w.lift > 0.1 ? LADDER.apart : 0;
        w.apart += (clear - w.apart) * Math.min(1, dt * 20);
        const bar = barOf(sec, w.n);
        w.body.x = bar.x;
        w.body.y = bar.y + w.lift - REACH;
        if (w.grip <= 0) drop(w, -0.3, 0);
    },
    cliff(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            const hold = holdOf(sec, 0);
            if (runTo(w, sec.start - 0.3, dt)) jump(w, hold.x, hold.y - REACH, 0.45, 0.15, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0 && w.n === 0) events.push({ type: 'grab' });
        setPose(w, 'cliff');
        w.grip -= dt / 20;
        const span = cliffSec(w);
        const k = w.n ? Math.min(1, w.pt / span) : 1;
        const from = holdOf(sec, Math.max(0, w.n - 1));
        const to = holdOf(sec, w.n);
        w.body.x = from.x + (to.x - from.x) * k;
        w.body.y = from.y + (to.y - from.y) * k - REACH + (crossesLedge(w.n) ? 0.8 * k * (1 - k) : 0);
        if (w.grip <= 0) return drop(w, 0, 0);
        const last = w.n >= sec.n * HOLDS - 1;
        if (last) {
            if (k >= 1) jump(w, sec.end + 0.7, sec.endY, 0.5, 0.15, 'leave', events);
            return;
        }
        if (crossesLedge(w.n + 1)) {
            if (k < 1 || !input.pressed.includes('B')) return;
            const power = kip(w.pt - span);
            if (power < KIP.good) {
                w.grip -= 0.12;
                return wrong(events);
            }
            rate(w, power > KIP.just, events);
            w.n += 1;
            go(w, 'hang');
            events.push({ type: 'jump' });
            return;
        }
        const press = take(w, input, k >= 1);
        if (press && press !== nextHand(w)) {
            w.grip -= 0.08;
            wrong(events);
        } else if (press) {
            w.score += 20;
            w.n += 1;
            go(w, 'hang');
            events.push({ type: 'step' });
        }
    },
    spider(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, sec.start - 0.3, dt)) jump(w, sec.start + 0.8, sec.y + 0.15, 0.45, 0.35, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0 && w.n === 0) events.push({ type: 'grab' });
        setPose(w, 'spider');
        w.grip -= dt / 15;
        const k = w.n ? Math.min(1, w.pt / SPIDER_SEC) : 1;
        const gone = SPIDER_STEP * Math.max(0, w.n - 1 + k);
        w.body.x = sec.start + 0.8 + (sec.up ? 0 : gone);
        w.body.y = sec.y + 0.15 + (sec.up ? gone : 0);
        if (w.grip <= 0) return drop(w, 0, 0);
        if (w.n >= sec.n) {
            if (k >= 1) jump(w, sec.end + 0.7, sec.endY, 0.5, 0.3, 'leave', events);
            return;
        }
        const press = take(w, input, k >= 1);
        if (press && press !== nextHand(w)) {
            w.grip -= 0.08;
            wrong(events);
        } else if (press) {
            w.score += 20;
            w.n += 1;
            go(w, 'hang');
            events.push({ type: 'step' });
        }
    },
    bags(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, sec.start, dt)) go(w, 'watch');
            return;
        }
        if (w.phase === 'watch') {
            setPose(w, 'idle');
            if (input.pressed.includes('A')) {
                go(w, 'dash');
                events.push({ type: 'step' });
            }
            return;
        }
        w.body.x = sec.start + BAG_GAP * (w.n + Math.min(1, w.pt / DASH_SEC));
        w.body.speed = BAG_GAP / DASH_SEC;
        setPose(w, 'run');
        const bag = bagOf(sec, w.n);
        const side = Math.sin(bagAngle(sec, w.n, w.t)) * BAG_LEN;
        if (Math.abs(w.body.x - bag.x) < 0.55 && Math.abs(side) < 0.72) {
            const way = Math.cos((w.t / sec.period + w.n * 0.37) * Math.PI * 2) > 0 ? 1 : -1;
            drop(w, 0.6, 2.6, 'knock');
            w.vz = way * 3;
            events.push({ type: 'knock' });
        } else if (w.pt >= DASH_SEC) {
            rate(w, Math.abs(side) > 1.6, events);
            w.n += 1;
            go(w, w.n >= sec.n ? 'leave' : 'watch');
        }
    },
    wall(w, sec, input, dt, events) {
        const taps = input.pressed.filter((b) => b === 'A').length;
        if (w.phase === 'approach' || w.phase === 'sprint') {
            w.phase = 'sprint';
            w.power = Math.max(0, Math.min(1, w.power + taps * 0.13 - dt * 0.42));
            const speed = 2.7 + 3 * w.power;
            const done = runTo(w, sec.start, dt, speed);
            const left = sec.start - w.body.x;
            const jumped = input.pressed.includes('B') && left < WALL_LINE;
            if (jumped || done) {
                if (jumped && w.power >= WALL_NEED) rate(w, left < 0.8, events);
                w.n = jumped && w.power >= WALL_NEED ? 1 : 0;
                w.vx = sec.start - left;
                go(w, 'scale');
                events.push({ type: 'jump' });
            }
        } else if (w.phase === 'scale') {
            const T = 0.75;
            const top = w.n ? 1 : 0.35 + 0.35 * w.power;
            const k = Math.min(1, w.pt / T);
            const along = w.vx + (sec.start + WALL_DEPTH - 0.35 - w.vx) * top * (1 - (1 - k) ** 1.6);
            w.body.x = along;
            w.body.y = sec.y + Math.max(wallHeight(along - sec.start), w.n ? (WALL_H - REACH) * k ** 1.4 : 0);
            setPose(w, 'wallrun');
            if (k >= 1) {
                go(w, w.n ? 'ledge' : 'slip');
                events.push({ type: w.n ? 'grab' : 'slide' });
                w.n = 0;
            }
        } else if (w.phase === 'slip') {
            setPose(w, 'slide');
            w.body.x -= 3.4 * dt;
            w.body.y = sec.y + wallHeight(w.body.x - sec.start);
            if (w.body.x < sec.start - 0.6) {
                w.body.x = sec.start - 0.6;
                go(w, 'back');
            }
        } else if (w.phase === 'back') {
            setPose(w, 'walk');
            w.body.speed = -3;
            w.body.x -= 5 * dt;
            w.power = 0;
            if (w.body.x <= sec.x0 + 0.4) go(w, 'sprint');
        } else {
            setPose(w, 'ledge');
            w.n = Math.max(0, w.n + taps - dt * 1.2);
            if (taps) events.push({ type: 'step' });
            const k = Math.min(1, w.n / PULL_COUNT);
            w.body.x = sec.end - 0.32 + k * 0.7;
            w.body.y = sec.y + WALL_H - REACH * (1 - k);
            if (k >= 1) {
                w.body.y = sec.endY;
                go(w, 'leave');
            }
        }
    },
    climb(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, sec.start - 0.5, dt)) jump(w, sec.start + 0.35, sec.y + 0.6, 0.4, 0.3, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0) events.push({ type: 'grab' });
        setPose(w, 'climb');
        w.grip -= dt / 30;
        for (const press of input.pressed) {
            if (press === nextHand(w)) {
                w.n += 1;
                w.beat = 0;
                w.power += 0.34;
                w.score += 10;
                events.push({ type: 'step' });
            } else {
                w.power = Math.max(0, w.power - 0.25);
                w.grip -= 0.03;
                wrong(events);
            }
        }
        w.power = Math.max(0, w.power - 0.22 * dt);
        const goal = sec.y + 0.6 + w.power;
        w.body.y += (goal - w.body.y) * Math.min(1, dt * 10);
        if (w.grip <= 0) {
            drop(w, 0, 0);
            // まっすぐ 落とすと 手前の 足場に 引っかかり、なかなか 水に 落ちない
            w.vz = nextHand(w) === 'A' ? -2.4 : 2.4;
        } else if (w.body.y > sec.endY - 0.7) jump(w, sec.end + 0.7, sec.endY, 0.6, 0.5, 'leave', events);
    },
};

/** 左手が A、右手が B。画面の ボタンの 左右と そろえる */
export const nextHand = (w: World): Button => (w.n % 2 === 0 ? 'A' : 'B');

function fly(w: World, dt: number, events: GameEvent[]) {
    const arc = w.arc!;
    arc.t += dt;
    const k = Math.min(1, arc.t / arc.T);
    w.body.x = arc.x0 + (arc.x1 - arc.x0) * k;
    w.body.z = arc.z0 + (arc.z1 - arc.z0) * k;
    w.body.y = arc.y0 + (arc.y1 - arc.y0) * k + arc.h * 4 * k * (1 - k);
    w.body.tilt *= Math.max(0, 1 - dt * 6);
    // 放物線の まま 水まで 運ぶと、下りで 障害物を すり抜ける
    if (arc.then === 'drown' && k >= 0.5) return drop(w, (arc.x1 - arc.x0) / arc.T, (arc.y1 - arc.y0 + arc.h * 4 * (1 - 2 * k)) / arc.T);
    if (k < 1) return;
    w.arc = null;
    if (arc.then !== 'hang') events.push({ type: 'land' });
    go(w, arc.then);
}

function finish(w: World, events: GameEvent[]) {
    const bonus = 500 + Math.ceil(w.time) * 20;
    w.score += bonus;
    w.status = 'clear';
    w.wait = 4;
    setPose(w, 'cheer');
    events.push({ type: 'clear', bonus });
}

function play(w: World, input: Input, dt: number, events: GameEvent[]) {
    const sec = sectionOf(w);
    if (w.phase === 'falling') {
        w.vy -= GRAVITY * dt;
        w.body.x += w.vx * dt;
        w.body.y += w.vy * dt;
        w.body.z += w.vz * dt;
        w.pt += dt;
        if (collide(w, dt) > BUMP) events.push({ type: 'bump' });
        if (w.body.y < -0.6 || w.pt > FALL_LIMIT) lose(w, events, false);
        return;
    }
    if (w.phase === 'air') {
        remember(w, input);
        if (sec?.kind === 'steps') stumble(w, input, events);
        return fly(w, dt, events);
    }
    if (!sec) {
        if (runTo(w, stageOf(w).goalX, dt)) finish(w, events);
        return;
    }
    if (w.phase === 'leave') {
        w.body.tilt = 0;
        if (!runTo(w, sec.x1, dt)) return;
        if (w.practice) {
            events.push({ type: 'passed' });
            return enter(w, w.index);
        }
        const { x } = w.body;
        const next = w.index + 1;
        enter(w, next);
        w.body.x = x;
        setPose(w, 'run');
        const area = sectionOf(w);
        if (area) events.push({ type: 'area', name: area.name });
        return;
    }
    const { phase, n } = w;
    (handlers[sec.kind] as Handler<typeof sec.kind>)(w, sec as never, input, dt, events);
    if (w.phase === phase && w.n === n) w.pt += dt;
}

export function step(w: World, input: Input, dt: number): GameEvent[] {
    const events: GameEvent[] = [];
    w.t += dt;
    w.body.since += dt;
    w.beat += dt;
    if (w.status === 'ready') {
        w.wait -= dt;
        if (w.wait > 0) return events;
        w.status = 'play';
        events.push({ type: 'go' }, { type: 'area', name: sectionOf(w)!.name });
        return events;
    }
    if (w.status === 'down') {
        w.wait -= dt;
        if (w.wait > 0) return events;
        if (w.lives <= 0) {
            w.status = 'over';
            return events;
        }
        w.time = w.timedOut ? stageOf(w).time : Math.max(w.time, stageOf(w).time * 0.4);
        enter(w, w.index);
        w.status = 'play';
        return events;
    }
    if (w.status === 'clear') {
        w.wait -= dt;
        if (w.wait <= 0) w.status = 'done';
        return events;
    }
    if (w.status !== 'play') return events;
    play(w, input, dt, events);
    if (w.status !== 'play' || w.practice) return events;
    w.time -= dt;
    if (w.time <= 0) {
        w.time = 0;
        lose(w, events, true);
    }
    return events;
}

export function promptOf(w: World): Prompt | null {
    const sec = sectionOf(w);
    if (w.status !== 'play' || !sec || w.phase === 'leave' || w.phase === 'falling') return null;
    const { x } = w.body;
    switch (sec.kind) {
        case 'leap': {
            if (w.phase === 'air') return null;
            const at = (d: number) => 1 - d / 7;
            const left = sec.start - x;
            const ready = left <= LEAP.good;
            return { text: ready ? 'いまだ！ B で ジャンプ！' : 'みどりで B！ ジャンプ', button: ready ? 'B' : null, gauge: { at: at(left), from: at(LEAP.good), to: 1, just: at(LEAP.just) } };
        }
        case 'steps': {
            if (w.phase === 'approach') return { text: 'いたに ついた しゅんかん いたの いろを おせ！', button: null };
            if (w.phase === 'skid' || w.arc?.then === 'skid') return { text: 'つるっ！ タイミングが ずれた', button: null };
            if (w.arc?.then === 'leave') return null;
            const late = lateSec(sec);
            const left = w.arc ? w.arc.T - w.arc.t : -w.pt;
            const at = (before: number) => (HOP_SEC - before) / (HOP_SEC + late);
            return { text: 'ついた しゅんかん いたの いろを おせ！', button: expected(w), gauge: { at: at(left), from: at(BEAT.early), to: 1, just: at(BEAT.early), justTo: at(-BEAT.just) } };
        }
        case 'beam': return { text: 'A ひだり ／ B みぎ で バランス', button: 'AB', gauge: { at: 0.5 + w.body.tilt / 2, from: 0.3, to: 0.7 } };
        case 'swing': {
            if (w.phase !== 'hang') return { text: 'ロープへ とびつけ！', button: null };
            const turn = (w.swingT / SWING_PERIOD) * Math.PI * 2;
            const gauge = { at: 0.5 + swingAngle(w) / 1.6, from: 0.5 + SWING_NEED / 1.6, to: 1, just: 0.5 + (SWING_NEED + 0.13) / 1.6 };
            if (w.amp < SWING_MAX) return { text: 'まえへ ゆれるとき A で いきおい', button: Math.cos(turn) > 0.55 ? 'A' : null, gauge };
            return { text: 'みどりで B！ とびうつれ', button: swingAngle(w) >= SWING_NEED ? 'B' : null, gauge };
        }
        case 'diamond': {
            if (w.phase === 'climb') return { text: 'A れんだ！ とがった かどを よじのぼれ', button: 'A', mash: true, gauge: { at: w.power, from: 0.92, to: 1 } };
            if (w.phase !== 'stand') return { text: w.phase === 'over' ? 'のりこえた！' : w.arc?.then === 'leave' ? 'むこうぎしへ！' : 'まわる ひしがたへ！', button: null };
            const { land, wide } = DIAMOND;
            const at = (tilt: number) => 0.5 + tilt / (132 * DEG);
            if (w.n === 0) {
                const landing = diamondTilt(sec, 0, diamondClock(w) + DIAMOND.flight);
                return { text: 'ひろい かどへ B で とびのれ！', button: Math.abs(landing) <= land ? 'B' : null, gauge: { at: at(landing), from: at(-land), to: at(land) } };
            }
            const tilt = diamondTilt(sec, w.n - 1, diamondClock(w));
            if (tilt <= wide && diamondOpen(w, sec)) {
                const gauge = { at: w.lead / LEAD.brink, from: LEAD.near / LEAD.brink, to: 1 };
                if (w.lead < LEAD.near) return { text: 'チャンス！ B で すこし まえへ あるけ', button: tilt >= LEAD.from ? 'B' : null, gauge };
                return tilt < -wide ? { text: 'とまって まて！ いきすぎると おちる', button: null, gauge } : { text: 'いまだ！ A で とべ', button: 'A', gauge };
            }
            return { text: 'とがった かどが くるぞ！', button: null };
        }
        case 'glider': {
            if (onTrampoline(w)) {
                const power = charged(w);
                const enough = power >= KIP.good;
                const text = w.phase === 'bounce' ? 'B を ながおしして ちからを ためろ！' : enough ? 'いまだ！ B を はなせ' : 'まだ はなすな！ みどりまで ためろ';
                return { text, button: enough ? null : 'B', gauge: { at: power, from: KIP.good, to: 1, just: KIP.just } };
            }
            if (w.phase !== 'hang') return { text: w.n ? 'つぎの バーを つかめ！' : w.arc?.then === 'hang' ? 'バーを つかめ！' : 'トランポリンへ！', button: null };
            const rail = railOf(sec, w.n);
            const at = (left: number) => 1 - left / (rail.x1 - rail.x0);
            const from = at(GLIDE.good);
            const now = at(rail.x1 - x);
            return { text: w.n ? 'みどりで B！ むこうぎしへ' : 'みどりで B！ つぎの バーへ', button: now >= from ? 'B' : null, gauge: { at: now, from, to: 1, just: at(GLIDE.just) } };
        }
        case 'bars': return { text: 'A ひだりて ・ B みぎて を こうごに', button: w.phase === 'hang' ? nextHand(w) : null };
        case 'bags': return { text: 'ハンマーが はなれたら A で ダッシュ', button: w.phase === 'watch' ? 'A' : null };
        case 'wall': {
            if (w.phase === 'ledge') return { text: 'A れんだで よじのぼれ！', button: 'A', mash: true };
            if (w.phase !== 'sprint' && w.phase !== 'approach') return null;
            const near = sec.start - x < WALL_LINE;
            return { text: near ? 'いま！ B で とびつけ' : 'A れんだで かそく → しろい せんで B', button: near ? 'B' : 'A', mash: !near, gauge: { at: w.power, from: WALL_NEED, to: 1 } };
        }
        case 'ladder': {
            if (w.phase === 'rise') {
                const peak = LADDER_STEP + LADDER.over;
                const gauge = { at: w.lift / peak, from: (LADDER_STEP - LADDER.snap) / peak, to: 1, just: (LADDER_STEP + LADDER.just) / peak };
                return hookable(w) ? { text: 'いまだ！ B で うえの だんに はめろ', button: 'B', gauge } : { text: 'B を はなして… みどりで もういちど B！', button: null, gauge };
            }
            if (w.phase === 'miss') return { text: 'はまらなかった！ もういちど', button: null };
            if (w.phase !== 'hang') return { text: 'バーへ とびつけ！', button: null };
            if (w.n >= sec.n) return { text: 'のぼりきった！', button: null };
            const power = ladderPower(w);
            const gauge = { at: power, from: KIP.good, to: 1 };
            return power >= KIP.good ? { text: 'いまだ！ A で とびあがれ', button: 'A', gauge } : { text: 'B を ながおしして みどりまで ためろ！', button: 'B', gauge };
        }
        case 'cliff': {
            if (w.phase !== 'hang') return { text: 'ゆびさきで つかまれ！', button: null };
            if (!crossesLedge(w.n + 1)) return { text: 'A・B こうごに ゆびを はこべ', button: nextHand(w) };
            const power = kip(w.pt - cliffSec(w));
            return { text: 'みどりで B！ つぎの でっぱりへ', button: w.n + 1 < sec.n * HOLDS && power >= KIP.good ? 'B' : null, gauge: { at: power, from: KIP.good, to: 1, just: KIP.just } };
        }
        case 'spider': return { text: 'てと あしを つっぱって A・B こうごに', button: w.phase === 'hang' ? nextHand(w) : null };
        case 'climb': return w.phase === 'air' ? null : { text: 'A・B こうごに れんだ！', button: w.phase === 'hang' ? nextHand(w) : null, mash: true };
    }
}

export const usesGrip = (w: World) => ['hang', 'rise', 'miss'].includes(w.phase) && ['bars', 'swing', 'climb', 'ladder', 'cliff', 'spider'].includes(sectionOf(w)?.kind ?? '');
