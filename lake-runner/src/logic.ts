import { BELT_FROM, BONE, CROSS, DIAMOND_SHARP, DIAMOND_WIDE, DRIVER, GRIP_STEP, HILL, HOLDS, LADDER_STEP, PERCH, PILLAR_R, PIPE, RAIL_COUNT, REACH, ROPE_LEN, SPIDER_STEP, SPINES, STAGES, BANK, DETOUR, HOIST, LATCH, WALL_DEPTH, WALL_H, barOf, lastBar, cradleOf, diamondOf, isCross, hillHeight, holdOf, logOf, onHill, onPrism, perchOf, pillarOf, pivotOf, plateOf, railOf, screwOf, detourPath, hoistOf, trampolineOf, wallHeight } from './course';
import type { Section, Stage } from './course';
import { HIP, LEAN, collide } from './solids';

export type Button = 'A' | 'B';
export type Pose = 'idle' | 'run' | 'walk' | 'air' | 'balance' | 'hang' | 'rope' | 'climb' | 'ladder' | 'cliff' | 'spider' | 'board' | 'hug' | 'swim' | 'crawl' | 'sit' | 'hoist' | 'glide' | 'wallrun' | 'slide' | 'ledge' | 'fall' | 'knock' | 'cheer' | 'stretch' | 'psych';
export interface Input {
    a: boolean;
    b: boolean;
    pressed: Button[];
    /** 上へ はらった ボタン */
    flicked?: Button[];
}
export type GameEvent =
    | { type: 'area'; name: string }
    | { type: 'go' | 'jump' | 'land' | 'grab' | 'step' | 'slip' | 'knock' | 'splash' | 'timeup' | 'slide' | 'skid' | 'bump' | 'ungripped' | 'latch' }
    | { type: 'passed' }
    | { type: 'rate'; just: boolean; points: number }
    | { type: 'clear'; bonus: number };

/** 画面に 出す 操作の 案内。gauge は 0〜1 の 目印と 緑の 範囲。heat が あると 目印まで ぬりつぶし、数が 大きいほど 熱い 色に する */
export interface Prompt {
    flick?: boolean;
    text: string;
    button: Button | 'AB' | null;
    mash?: boolean;
    gauge?: { at: number; from: number; to: number; just?: number; justTo?: number; heat?: number };
    /** 手ごとに べつの ゲージ。done は もう つかんだ 手 */
    grips?: { button: Button; at: number; from: number; to: number; done: boolean }[];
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
    /** まるたの おかで おりた 段の 数。まわる ひしがたでは「X」の 何本めの うでに いるか */
    hops: number;
    /** ひしがたの 中心から 前へ 進んだ 距離（m）。手前の はしでは 負に なる */
    lead: number;
    /** 乗った ときに 手前へ のびて いた「X」の うでが 何本めか */
    quarter: number;
    /** 乗った 体の 重みで ひしがたの 回転が 遅れた 時間 */
    lag: number;
    /** 連打ごとの 段つきを ならした 進み（0〜1）。まわる ひしがたの「D」では 助走の 速さ */
    reach: number;
    /** バーとびのぼりと ねじねじ わたりで B を 押しつづけて いる 時間と、はなして からの 時間 */
    charge: number;
    slack: number;
    /** バーの、いま かけて いる 段からの 高さ（ねじねじ わたりでは ぼうの 先へ すべった 長さ）と、フックから 手前へ はなれた 幅（m） */
    lift: number;
    apart: number;
    /** バーが フックから 外れて、体と いっしょに 落ちて いる */
    spilled: boolean;
    /** ねじねじ わたりの ボタンを 押した 時刻。押す 前は null */
    pushed: number | null;
    letters: Button[];
    grip: number;
    power: number;
    amp: number;
    swingT: number;
    tiltV: number;
    beat: number;
    buffered: Button | null;
    /** すべりわたりで、上へ はらった 手を バーに ある ことに する のこり時間 */
    flung: Record<Button, number>;
    /** すべりわたりで、どちらかの 手が はなれて からの 時間 */
    loose: number;
    /** ポーズの あと、指を おきなおすのを まつ のこり時間 */
    regrip: number;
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
const HOP_SEC = 0.55;
export const HOLD_SEC = 0.34;
export const LEDGE_SEC = 0.5;
/** 片方の 手足を はなしてから from〜to の 間に おしなおすと 1歩 進む（秒）。slip は 両方 はなれても ずり落ちない 時間、settled は つっぱってから つぎの 手足を はなせるまで、settle は とびついてから 指を おくのを まつ 時間、back は しくじった 手足が もどる 時間。sink は ずり落ちる 速さ（m/s）で、limit（m）まで 下がると 落ちる。hop は low（m）より 下がってから 上へ とびあがる 動きで、apex 秒で 元の 高さに とどき、from〜to の 間に A と B を apart 秒までの ずれで おすと 止まる。cost は 1回で つかう 握力、fall は 止まれなかった ときに 下がる 深さの 上限（m）で、しくじった すぐ あとに 落ちて しまわないように する。wrong は おしまちがいで へる 握力 */
export const SPIDER = { start: 0.8, tire: 60, wrong: 0.02, from: 0.2, to: 1.3, end: 1.6, slip: 0.2, settled: 0.2, settle: 0.8, back: 0.12, sink: { one: 0.15, both: 0.4, limit: 0.6 }, hop: { low: 0.2, apex: 0.6, from: 0.3, to: 1, just: 0.1, apart: 0.35, cost: 0.15, fall: 0.3 } };
const KIP = { period: 1.3, good: 0.7, just: 0.9 };
export const SWING_PERIOD = 2.5;
const SWING_MAX = 0.75;
export const SWING_NEED = 0.5;
export const PLATE_SLOPE = 0.45;
const DEG = Math.PI / 180;
/** 角度は、上の 面が 平らに なる ときを 0 とした かたむき（rad）。early〜late は 角を こえて つぎの 面に うつれる 角度。足場からは steep.down〜steep.up なら とびのれて、これより きついと すべり落ちる。inner は 手前の 角から 着く ところまでの はなれ（m）、clear は 手前の 角が 立って いる ぶん 高く とぶ 高さ（m/rad）、just は うまく とびのれたと みとめる ずれ。slow は 乗って いる 間の 回る 速さの 倍率 */
export const DIAMOND = { flight: 0.62, high: 0.47, early: -6 * DEG, late: 15 * DEG, steep: { down: -36 * DEG, up: 32 * DEG }, inner: 0.4, clear: 0.9, just: 5 * DEG, slow: 0.3 };
/** 「D」の 上の 立ち位置（m）。A 1回で stride 進み、回転に 1秒 back ずつ もどされる。せり上がる 角の brink 手前で 止まり、そこから leap までに 入ると ふみとどまって「X」を 待つ。steep（rad）より かたむくか、手前の 角まで もどされると すべり落ちるが、ふみとどまって いれば 角を こえて つぎの 面へ うつる。over は 角へ ふみだす 速さ（m/s） */
export const RIDE = { land: -1.6, brink: 0.15, leap: 0.35, stride: 0.55, grip: 4, fast: 6, start: 2.2, back: 0.9, steep: 43 * DEG, over: 2 };
/** 角を こえる ときの つりあい。長さは ゲージの 全体を 1 と した 大きさ。half は まん中から はみだすまでの はばで、とがった 角ほど せまい。バーは slide（毎秒）で 左へ ながれ、A 1回で tap だけ 右へ もどる。wave は ながれの むら、ramp は ながれだすまでの 時間、start は はじめに 右へ よせる わりあい、ease は 速さが なじむ 速さ */
const CORNER = { half: { sharp: 0.16, wide: 0.28 }, slide: 0.42, tap: 0.11, wave: 0.35, ramp: 0.8, start: 0.4, ease: 7 };
/** 「D」から 「X」への とびうつり。いちばん 上の うでの 先が 左へ at（rad）たおれた、角が 手の とどく 高さに ある ころに つかまる。early〜late は つかめる ずれ、slow は「X」に いる 間の 回る 速さの 倍率。near は、まん中だと うでに 体が かくれるので 手前へ よせる 幅 */
export const LEAP = { at: 15 * DEG, early: -10 * DEG, late: 8 * DEG, slow: 0.11, near: 1.05 };
/** 「D」の はしからの 大ジャンプ。とぶ 角度は B を おして いる 間、from から to まで sec 秒で 上がって また 下がる。とびだす 速さ（m/s）は base に、助走の 速さの gain 倍を 足す。green は、右の とがった 角が この かたむきまで 上がる ころが とびどき。short は 手が とどかなくても つかめたと みなす 高さ（m）、high は つかんだ ときに もう のぼって いる わりあいの 上限、miss は とどかない ときに 落ちはじめるまでの 時間の 2倍、roomy は とびどきと 知らせるのに いる、とどく 角度の はば（0〜1）。連打が おそいと 一しゅんだけ とどく ことが あり、そこで 知らせると はなす ころには とどかない */
export const AIM = { from: 15 * DEG, to: 75 * DEG, sec: 1.2, base: 4.3, gain: 0.22, settle: 3, green: { from: 10 * DEG, to: 20 * DEG }, short: 0.1, high: 0.85, miss: 0.6, roomy: 0.1 };
/** 「D」の ダッシュの ゲージ。empty から full までの 助走の 速さ（RIDE.fast を 1 と する）を 0〜1 で 見せ、need から みどり。これより おそいと、とびどきの はじめに「X」へ とどかない */
const RUNUP = { empty: 0.2, full: 0.7, need: 0.4 };
/** 「X」の 角に つかまって よじのぼる。out は 角から 体までの はなれ（m）。A 1回で pull のぼり、1秒 sag ずつ ずり落ちる。体は 1秒 rise までの 速さで ついて いく */
const CLING = { out: 0.32, pull: 0.28, sag: 0.25, rise: 1.6 };
/** 「X」の 2つの 面を、着く ところ from から はし to まで ダッシュする、うでを よこぎる 向きの 位置（m）。はしの 手前 reach から とべる。slope は、かたむくほど おしもどされる 速さで、steep（rad）まで たおれると すべり落ちる */
const ARMS = { faces: [{ from: -0.85, to: 0.95 }, { from: 1.9, to: 3.4 }], reach: 0.2, slope: 1.5, steep: 48 * DEG, hop: 0.5, high: 0.3, down: 0.75 };
const BOUNCE = { high: 0.35, deep: 0.45, idle: 0.55 };
/** これより みじかい 長押しは、さわっただけと みなして 跳ばない */
const CHARGE = { period: 2.4, tap: 0.15 };
/** バーは 上の 段を over だけ こえる 高さまで 上がり、段の snap 下から はめられる。sunk は くだりで バーが drop だけ すぐ 落ちてから slip（m/s）で ずりおちる 動き。slack は A と 同時に B を はなしても 許す 時間、across は くだり用の ラダーへ とびうつる 時間、topple は 片がわだけ 当たった バーが かたむいて 外れるまでの 時間 */
const LADDER = { period: 1.6, slack: 0.12, gravity: 5, over: 0.2, snap: 0.1, just: 0.15, rest: 0.2, apart: 0.12, across: 0.7, topple: 0.3, sunk: { drop: 0.34, sec: 0.1, slip: 0.12 } };
const LADDER_LEAP = Math.sqrt(2 * LADDER.gravity * (LADDER_STEP + LADDER.over));
/** flight は バーに とどくまでの 時間、right と left は とんでから A・B を おすと つかめる 時間の 範囲（左手は、右手で ぶらさがってから つかむ）、gauge は A・B の ゲージが うごく 時間の 範囲。slip は 手が はなれても 落ちない 時間、apart は A と B の フリックの ずれを 許す 時間、regrip は ポーズの あと 指を おきなおすのを まつ 時間 */
export const GLIDE = { speed: 2, pull: 4, good: 1.7, just: 0.75, flight: 1.1, right: [0.3, 1.05], left: [1.2, 2], gauge: { A: [0, 1.15], B: [0.8, 2.1] }, settle: 0.3, slip: 0.12, apart: 0.35, regrip: 2 };
/** ななめいたに 着く 前後で 受けつける 時間（late は すべり落ちるまでの 時間に 対する 割合）。echo までの 押下は、前の 1打の はずみと みなす */
const BEAT = { early: 0.18, just: 0.1, late: 0.25, echo: 0.12, slide: 0.35 };
const lateSec = (sec: Section & { kind: 'steps' }) => sec.hold * BEAT.late;
const BUMP = 2;
const FALL_LIMIT = 5;
/** period は のぼりの ゲージの 目印が 1往復する 時間（1歩は その 半分）、from〜to は その みどりの 範囲 */
const HILLING = { stride: 0.5, back: 0.15, period: 1.2, from: 0.2, to: 0.8 };
/** top は くだりはじめの まるた。ready 段 おりると 大ジャンプを ためられ、last 段より 下へは おりない。scoot は おしりを つけたまま 1段 おりる 時間 */
const DESCENT = { top: 6, ready: 3, last: 4, scoot: 0.75, settle: 0.8, period: 1.8 };
/** 立ち位置は まんなかから 前への 距離（m）。limit は かたむききった ときの、edge は はしで ゆれる 間の かたむき（rad、むこう側が 下がる 向きが 正）。grace までの 押下は、バランスの はずみと みなす */
const SEESAW = { land: -1.7, foot: 1.9, walk: 0.42, sway: { fall: 1.2, roll: 4, pace: 2.6, push: 4.5 }, kick: 0.25, tip: 0.6, limit: 0.6, period: 2.2, edge: { low: 0.26, high: -0.14 }, grace: 0.5, good: 0.7, just: 0.9 };
/** 角度は、手前の がわを 0、むこうぎしの がわを π と した、上から みて 左まわりの 腕の 回り（rad）。腕は 手前を むいて 待ち、ramp 秒かけて 速く なって、stop で 止まる。ぼうが 横むきに なる early から late までの 間だけ とびつける。from〜end は 手を はなす ゲージの 範囲で、止まった あとも 同じ 速さで 進む。B を はなして いる 間は slip の 速さ（m/s）で ぼうの 先へ すべり、grip（m）を こえると すっぽぬける */
const SCREW = { reach: 0.6, ramp: 0.6, early: 1.4, late: 2.1, slip: 0.65, grip: 0.45, from: 0.8 * Math.PI, just: 0.9 * Math.PI, justTo: 1.02 * Math.PI, stop: Math.PI, end: 1.2 * Math.PI };
/** ボタンから はしまでの ダッシュ。A を 1回 おすと tap だけ いきおいが つき、cool の 割合で さめる。いきおいが need に たりないと とびつけない。top は いきおい 1 の 速さ、still は 立ちどまって 見せる 速さ（m/s）、grip は 足の 速さが いきおいに 追いつく 割合 */
const DASH = { tap: 0.12, cool: 0.8, need: 0.55, top: 5, still: 0.3, grip: 6 };
/** hit より ほねが 近づくと はじかれる（m）。lags は 案内を 出す とき 見こむ、押すまでの おくれ。early は 着く 前に 受けつける 時間 */
const BONING = { step: 0.48, hit: 0.31, lags: [0, 0.1, 0.2], early: 0.2, rest: 0.35, just: 0.65 };
/** A 1回で taps もちあがり、1秒に back さがる。lock は うでを のばしきる 時間、duck は 手を はなして かがむまで、dash は 走る 速さに のるまで、fall は 上がりきった かべが 落ちきるまでの 時間（秒）。speed は 落ちて くる かべの 下を かけぬける 速さ（m/s） */
export const HOISTING = { taps: [0.13, 0.105, 0.085], back: 0.2, lock: 0.3, duck: 0.12, dash: 0.3, fall: 0.62, speed: 4.4 };
/** もちあげた かべの 下を、A で ささえながら B 1回で stride（m）ずつ、かべの 芯の 先 past（m）まで 進む。A 1回で taps ささえなおし、1秒に back と、B の 1歩ごとに load だけ さがる。B だけでは ぬけきれない 重さに して ある。hold を わると ふりだしへ もどり、warn より 下がったら 知らせる。just より 上で ぬければ しっかり ささえたと みとめる。shove は おしもどされる 速さ（m/s） */
export const BEARING = { taps: [0.17, 0.16, 0.15], back: 0.25, load: 0.07, stride: 0.116, past: 0.45, hold: 0.5, warn: 0.65, just: 0.8, shove: 4 };
/** 止まった かべの 下を、B 1回で stride（m）ずつ、地面 すれすれに はって 進む。lock は かべが 止まってから 手を はなすまで、duck は 飛びこんで ふせるまで、rise は 地面を けって 走りだす 時間、just は はいはじめから 立ち上がるまでで、しっかり くぐったと みとめる 時間（秒） */
export const CRAWLING = { lock: 0.4, duck: 0.35, rise: 0.35, stride: 0.67, just: 1.3 };
const SWIM = { from: 1, deep: 1, breath: 16, stroke: 0.36, back: 0.55 };
/** ながれが 強まる 前の warn から、B で ふんばる 案内を 出す */
const BELT = { from: 1.3, stride: 0.36, slow: 0.7, fast: 2.8, braced: 0.08, cycle: 3.4, warn: 1.8, surge: 2.3 };
const SOAR = { T: 0.7, from: 0.42, to: 0.88, just: 0.1 };
const HUG = { high: 0.6, spin: [1.9, 1.5, 2.4, 1.9], sinker: 1, good: 0.6, just: 0.88 };
const PIPING = { period: 1.2, slip: 0.45 };
export const BOARD_SEC = 0.16;
const PULL_COUNT = 9;
const WALL_NEED = 0.55;
const WALL_LINE = 1.8;

export const stageOf = (w: World): Stage => STAGES[w.stage];
export const sectionOf = (w: World): Section | undefined => stageOf(w).sections[w.index];
export const swingAngle = (w: World) => w.amp * Math.sin((w.swingT / SWING_PERIOD) * Math.PI * 2);
type Bones = Section & { kind: 'bones' };
const BODY = 1.7;
/** 軸の 回り（rad）。ほねが 真下へ 来た とき 0 で、手前へ ふれる 向きが 正 */
export const boneAngle = (sec: Bones, i: number, t: number) => SPINES[i].spin * (t / sec.period) * Math.PI * 2;
/** ほねを そろえて 回すと、すきまを 追いかけて 走れない */
export const boneTwist = (sec: Bones, i: number, rib: number) => -SPINES[i].spin * (rib / (BONE.wave * sec.period)) * Math.PI * 2;
function boneGap(sec: Bones, t: number, x: number, footY: number): number {
    const head = sec.y + BONE.high - footY - BODY;
    const gaps = SPINES.flatMap(({ ribs }, i) => ribs.filter((rib) => Math.abs(x - sec.start - rib) < 1).flatMap((rib) => Array.from({ length: BONE.arms }, (_, arm) => {
        const angle = boneAngle(sec, i, t) + boneTwist(sec, i, rib) + (arm / BONE.arms) * Math.PI * 2;
        const down = BONE.len * Math.cos(angle);
        const side = down > head ? head * Math.tan(angle) : Math.hypot(BONE.len * Math.sin(angle), head - down);
        return Math.hypot(x - sec.start - rib, side);
    })));
    return Math.min(1, ...gaps);
}
/** 前の 足を n 番目に ついた とき、体は うしろの 足との まんなかに ある */
const strideTo = (sec: Bones, n: number) => ({ x: perchOf(sec, n).x - PERCH.gap / 2, y: perchOf(sec, n).y });
/** いまから lag 秒 あとに ふみだして、つぎの ほねの 間まで すりぬけられるか */
function boneClear(w: World, sec: Bones, lag: number): boolean {
    const { x, y } = w.body;
    const to = strideTo(sec, w.n + 1);
    for (let s = 0; s <= BONING.step; s += 0.04) {
        const k = s / BONING.step;
        if (boneGap(sec, w.t + lag + s, x + (to.x - x) * k, y + (to.y - y) * k) < BONING.hit + 0.04) return false;
    }
    return true;
}
/** ほねに ふれずに 進んだかを、ここから かぞえなおす */
const freshStart = (n: number) => n <= 1 || n === PERCH.pocket;
/** 着いて すぐの まんなかの 足場は、連打の いきおいを うけながす */
const rested = (w: World) => w.n !== PERCH.pocket || w.pt >= BONING.rest;
const boneOpen = (w: World, sec: Bones) => rested(w) && BONING.lags.every((lag) => boneClear(w, sec, lag));
type Screw = Section & { kind: 'screw' };
/** ボタンの 立ち台へ それる ときの、前から 奥への 向き（rad） */
export const detourHeading = Math.atan2(DRIVER.run - BANK.end, DETOUR.turn - DETOUR.corner);
/** 止まらずに 回りつづけたと した ときの 角度 */
const screwSpin = (sec: Screw, sincePush: number) => ((Math.PI * 2) / sec.period) * (sincePush < SCREW.ramp ? sincePush ** 2 / (SCREW.ramp * 2) : sincePush - SCREW.ramp / 2);
export const screwAt = (sec: Screw, sincePush: number) => Math.min(SCREW.stop, screwSpin(sec, sincePush));
export const screwTurn = (w: World, sec: Screw, ahead = 0) => (w.pushed === null ? 0 : screwAt(sec, w.t - w.pushed + ahead));
const letGoAt = (w: World, sec: Screw) => (w.pushed === null ? 0 : Math.min(SCREW.end, screwSpin(sec, w.t - w.pushed)));
/** ぼうは 回りながら ねじの ように 下がる。1周で 下がりきる までの わりあい（0〜1） */
export const screwSunk = (turn: number) => turn / (Math.PI * 2);
const onScrew = (sec: Screw, turn: number, slid = 0) => {
    const { x, y, z } = screwOf(sec);
    const out = DRIVER.hold + slid;
    return { x: x - Math.cos(turn) * out, y: y - DRIVER.sink * screwSunk(turn), z: z + Math.sin(turn) * out };
};
const nearEdge = (w: World) => w.body.z >= BANK.end - DRIVER.leap;
const fired = (w: World) => w.power >= DASH.need;
const canLeap = (w: World, sec: Screw) => nearEdge(w) && fired(w) && screwTurn(w, sec, SCREW.reach) >= SCREW.early;
const beltClock = (w: World) => w.swingT % BELT.cycle;
export const beltSpeed = (w: World) => (beltClock(w) >= BELT.surge ? BELT.fast : BELT.slow);
export const pillarSpin = (i: number) => HUG.spin[i % HUG.spin.length];
const soarOpen = (w: World) => w.phase === 'soar' && !w.lead && w.pt >= SOAR.from && w.pt <= SOAR.to;

type Diamond = Section & { kind: 'diamond' };
const QUARTER = Math.PI / 2;
export const diamondClock = (w: World) => w.t - w.lag;
const nearest = (angle: number, every: number) => angle - Math.round(angle / every) * every;
const FACE = Math.atan2(DIAMOND_WIDE, DIAMOND_SHARP);
/** 「D」が 平らから これだけ かたむいた ときに、「X」の 角が つかめる 角度に なる（rad）。AIM.green で とびだして、とんで いる 間に 回る ぶんを 足して ある */
const MEET = 32 * DEG;
/** 「D」の 平らな 面は 等しい 間かくで こないので、「X」を 同じ 速さで 回すと、どちらの 面に 乗ったかで 角の くる ときが ずれる */
export const diamondTurn = (sec: Diamond, i: number, t: number) => {
    const turn = sec.spin * t;
    return isCross(i) ? turn + LEAP.at - MEET - QUARTER / 2 + (QUARTER / 2 - FACE) * Math.cos(2 * (turn - FACE - MEET)) : turn;
};
/** 「D」は いちばん 上の 面が 平らに なる とき、「X」は うでの 先が のれる 角度に なる ときから、どれだけ 回ったか */
export function diamondTilt(sec: Diamond, i: number, t: number): number {
    const turn = diamondTurn(sec, i, t);
    if (isCross(i)) return nearest(turn - LEAP.at, QUARTER);
    const [a, b] = [nearest(turn - FACE, Math.PI), nearest(turn + FACE, Math.PI)];
    return Math.abs(a) < Math.abs(b) ? a : b;
}
/** いま 上に ある「D」の 面の、右の 先が とがった 角か */
const sharpAhead = (sec: Diamond, t: number) => {
    const turn = diamondTurn(sec, 0, t);
    return Math.abs(nearest(turn - FACE, Math.PI)) < Math.abs(nearest(turn + FACE, Math.PI));
};
/** 「D」の 中心から 前へ lead 進んだ ところの、上の 面の 高さ */
function diamondTop(turn: number, lead: number): number {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const faces = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({
        rise: (a * s) / DIAMOND_SHARP + (b * c) / DIAMOND_WIDE,
        run: (a * c) / DIAMOND_SHARP - (b * s) / DIAMOND_WIDE,
    }));
    return Math.min(...faces.filter(({ rise }) => rise > 1e-6).map(({ rise, run }) => (1 - lead * run) / rise));
}
/** 「D」の 上がわの 角と いちばん 高い 角が、中心から どれだけ 前に あるか */
function diamondCorners(turn: number): { back: number; front: number; peak: number; sharp: boolean } {
    const corners = [0, 1, 2, 3].map((k) => {
        const [r, angle] = [k % 2 ? DIAMOND_WIDE : DIAMOND_SHARP, turn + k * QUARTER];
        return { x: r * Math.cos(angle), y: r * Math.sin(angle), sharp: k % 2 === 0 };
    });
    const upper = corners.filter(({ y }) => y > 0).map(({ x }) => x);
    const { x: peak, sharp } = corners.reduce((a, b) => (b.y > a.y ? b : a));
    return { back: Math.min(...upper), front: Math.max(...upper), peak, sharp };
}
/** こえている 角で、ゲージの まん中から はみだすまでの はば */
const cornerHalf = (sec: Diamond, t: number) => CORNER.half[diamondCorners(diamondTurn(sec, 0, t)).sharp ? 'sharp' : 'wide'];
const diamondOff = (sec: Diamond, t: number) => diamondCorners(diamondTurn(sec, 0, t)).front - RIDE.brink;
const onDiamond = (sec: Diamond, i: number, t: number, lead: number) => {
    const { x, y } = diamondOf(sec, i);
    return { x: x + lead, y: y + diamondTop(diamondTurn(sec, i, t), lead) };
};
/** 「X」の、左へ turn たおれた うでを よこぎる 向きに across、先へ 向かって along の ところ */
const onCross = (sec: Diamond, i: number, turn: number, across: number, along: number) => {
    const { x, y } = diamondOf(sec, i);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return { x: x + across * c - along * s, y: y + across * s + along * c };
};
/** 先の 面を こえると、つぎの うでの 横の 面に のる */
const onCrest = (sec: Diamond, i: number, turn: number, across: number) => onCross(sec, i, turn, across, across > CROSS.half ? CROSS.half : CROSS.len);
const crossTurn = (w: World, sec: Diamond, i: number, t = diamondClock(w)) => diamondTurn(sec, i, t) - w.quarter * QUARTER;
const cornerAt = (sec: Diamond, i: number, turn: number) => onCross(sec, i, turn, -CROSS.half, CROSS.len);
/** つかんで いる 「X」の 角 */
export const heldCorner = (w: World, sec: Diamond) => cornerAt(sec, w.n - 1, crossTurn(w, sec, w.n - 1));
/** 「X」から はなれるまでは、とびうつる 間も ゆっくり 回す */
const crossing = (w: World) => w.n > 0 && isCross(w.n - 1) && w.arc?.then !== 'cling';

/** いま とぶと、右の 先が とがった 角の、ゆるい 面に 着くか */
export const hoppable = (w: World, sec: Diamond) => Math.abs(nearest(diamondTurn(sec, 0, diamondClock(w) + DIAMOND.flight) - FACE, Math.PI)) <= DIAMOND.just;
/** 連打で 走る 速さ（m/s） */
const sprint = (speed: number, taps: number, dt: number) => Math.min(RIDE.fast, speed + taps * RIDE.stride * RIDE.grip) * Math.exp(-RIDE.grip * dt);
const boardable = (tilt: number) => tilt >= DIAMOND.early && tilt <= DIAMOND.late;
/** ためて いる 間の とぶ 角度（rad） */
export const aimAngle = (w: World) => AIM.from + (AIM.to - AIM.from) * (1 - Math.abs(1 - ((w.pt / AIM.sec) % 2)));
/** よじのぼる 道のりの、k（0〜1）まで のぼった ところ */
const onClimb = (sec: Diamond, i: number, turn: number, k: number) => {
    const corner = cornerAt(sec, i, turn);
    const top = onCrest(sec, i, turn, ARMS.faces[0].from);
    return { x: corner.x - CLING.out + (top.x - corner.x + CLING.out) * k ** 2, y: corner.y - REACH + (top.y - corner.y + REACH) * k };
};
/** いま angle で とびだした ときの 速さと、「X」の 角を つかめる ところ。とどかなければ catch は null */
function launch(w: World, sec: Diamond, angle: number) {
    const speed = AIM.base + AIM.gain * w.reach * RIDE.fast;
    const [vx, vy] = [speed * Math.cos(angle), speed * Math.sin(angle)];
    for (let T = 0.2; T < 2; T += 1 / 60) {
        const clock = diamondClock(w) + T * DIAMOND.slow;
        const tilt = diamondTilt(sec, 1, clock);
        const quarter = Math.round((diamondTurn(sec, 1, clock) - LEAP.at) / QUARTER);
        const turn = diamondTurn(sec, 1, clock) - quarter * QUARTER;
        const [low, top] = [onClimb(sec, 1, turn, 0), onClimb(sec, 1, turn, 1)];
        if (w.body.x + vx * T < low.x) continue;
        const above = w.body.y + vy * T - (GRAVITY * T ** 2) / 2 - low.y;
        if (above < -AIM.short || tilt < LEAP.early || tilt > LEAP.late) break;
        const climbed = Math.max(0, Math.min(AIM.high, above / (top.y - low.y)));
        return { vx, vy, catch: { T, quarter, climbed, ...onClimb(sec, 1, turn, climbed) } };
    }
    return { vx, vy, catch: null };
}
/** いま とぶと「X」に とどく 角度の 範囲（0〜1）。とどかなければ null */
function reachable(w: World, sec: Diamond) {
    const good = Array.from({ length: 31 }, (_, i) => i / 30).filter((k) => launch(w, sec, AIM.from + (AIM.to - AIM.from) * k).catch);
    return good.length ? { from: good[0], to: good[good.length - 1] } : null;
}

export const kip = (sec: number, period = KIP.period) => (1 - Math.cos((Math.max(0, sec) / period) * Math.PI * 2)) / 2;
const charged = (w: World) => (w.phase === 'charge' ? kip(w.pt, CHARGE.period) : 0);
export const onTrampoline = (w: World) => w.phase === 'bounce' || w.phase === 'charge';
/** トランポリンの しずみぐあい（0〜1） */
export const sinking = (w: World) => (w.phase === 'charge' ? charged(w) : BOUNCE.idle * kip(w.pt));

/** バーとびのぼりの はんどうの たまりぐあい（0〜1） */
export const ladderPower = (w: World) => kip(w.charge, LADDER.period);
/** バーを はずしてからの 時間で きまる、のぼりの バーの 高さ。くだりの 落ちる 高さで 判定すると、のぼりと 押す タイミングが ずれる */
const leapt = (w: World) => w.pt * (LADDER_LEAP - (LADDER.gravity * w.pt) / 2);
const unhooked = (w: World) => w.phase === 'rise' || w.phase === 'sink';
export const hookable = (w: World) => unhooked(w) && leapt(w) >= LADDER_STEP - LADDER.snap;
/** 片がわだけ 当たった バーの かたむき（rad） */
export const barLean = (w: World) => (w.phase === 'miss' ? 0.45 * Math.min(1, w.pt / LADDER.topple) : 0);
function spill(w: World) {
    w.spilled = true;
    drop(w, -0.3, w.vy);
}
/** ためて はめる ボタンと、とぶ ボタン。くだりは のぼりの 逆に なる */
const ladderKeys = (w: World, sec: Section & { kind: 'ladder' }): { hold: Button; leap: Button } => (w.n > sec.n ? { hold: 'A', leap: 'B' } : { hold: 'B', leap: 'A' });
function chargeLadder(w: World, held: boolean, dt: number) {
    w.slack = held ? 0 : w.slack + dt;
    if (held) w.charge += dt;
    else if (w.slack > LADDER.slack) w.charge = 0;
}

/** ポーズ中に 指が はなれた ぶんで 跳ばせない */
export function cancelCharge(w: World) {
    w.charge = 0;
    w.regrip = GLIDE.regrip;
    if (w.phase === 'charge') go(w, 'bounce');
    if (w.phase === 'aim') go(w, 'ride');
    if (w.phase === 'crouch') go(w, 'down');
}
/** まるたの おかで 大ジャンプを ためた ぐあい（0〜1） */
export const crouching = (w: World) => (w.phase === 'crouch' ? kip(w.pt, DESCENT.period) : 0);
const ease = (k: number, from: number, to: number) => {
    const t = Math.max(0, Math.min(1, (k - from) / (to - from)));
    return t * t * (3 - 2 * t);
};
/** おしりを つけて おりる 体の、おしり・さぐる 足・のこる 足・手の のぼりくちからの 距離（m）。足で さぐってから おしりを ずらし、手は さいごに はなす */
export function scootOf(w: World) {
    const to = DESCENT.top + w.hops;
    const k = w.phase === 'scoot' ? w.pt / DESCENT.scoot : 1;
    const slide = (ahead: number, from: number, end: number) => {
        const [x0, x1] = [logOf(to - 1 + ahead), logOf(to + ahead)];
        return x0 + (x1 - x0) * ease(k, from, end);
    };
    return { hip: slide(0, 0.3, 1), probe: slide(1, 0, 0.6), rest: slide(1, 0.45, 0.95), hand: slide(0, 0.6, 1) - 0.22 };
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
        index, phase: 'approach', pt: 0, n: 0, hops: 0, lead: 0, quarter: 0, reach: 0, charge: 0, slack: 0, lift: 0, apart: 0, spilled: false, pushed: null, grip: 1, power: 0, amp: 0.45, swingT: 0, tiltV: 0, beat: 1, buffered: null, flung: { A: 0, B: 0 }, loose: 0, regrip: 0, arc: null, vx: 0, vy: 0, vz: 0,
        letters: Array.from({ length: 40 }, (_, i): Button => ((sec?.kind === 'board' ? w.random() < 0.5 : sec && plateOf(sec, i + 1).z > 0) ? 'B' : 'A')),
        body: { x: (sec?.x0 ?? stage.goalX) + 0.4, y: sec?.y ?? stage.goalY, z: 0, speed: 0, pose: 'idle', since: 0, tilt: 0 },
    });
    if (sec?.kind !== 'hill') return;
    Object.assign(w, { phase: 'up', power: HILL.land, lead: HILL.land });
    Object.assign(w.body, onHill(sec, HILL.land));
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

function stride(w: World, x1: number, y1: number, T: number, then: string) {
    w.arc = { x0: w.body.x, y0: w.body.y, z0: w.body.z, x1, y1, z1: 0, h: 0, t: 0, T, then };
    setPose(w, 'walk');
    go(w, 'air');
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

/** 足もとを 軸に かたむいた 体を、腰を 軸に 回る 落ち方へ つなぐ */
function topple(w: World, events: GameEvent[]) {
    const way = Math.sign(w.body.tilt);
    w.body.x += way * HIP * Math.sin(LEAN);
    w.body.y -= HIP * (1 - Math.cos(LEAN));
    events.push({ type: 'skid' });
    drop(w, way * 2, 0.5);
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
    if (kind === 'bones') return w.arc?.then === 'stand' && w.n !== PERCH.pocket && w.arc.T - w.arc.t <= BONING.early ? 'A' : null;
    if (kind === 'hill') return w.phase === 'scoot' ? 'A' : null;
    if (kind === 'glider') {
        if (w.arc?.then !== 'hang' || w.buffered === 'B') return null;
        const [from, to] = w.buffered ? GLIDE.left : GLIDE.right;
        return w.arc.t >= from && w.arc.t <= to ? (w.buffered ? 'B' : 'A') : null;
    }
    if (kind === 'board') return w.letters[w.n];
    return kind === 'cliff' ? nextHand(w) : null;
}

// 最後の 1打で 上書きすると、速い 交互押しで 正しい 1打が 消えて 誤入力に なる
function remember(w: World, input: Input) {
    if (sectionOf(w)?.kind === 'glider') {
        const next = expected(w);
        if (next && input.pressed.includes(next)) w.buffered = next;
        if (w.regrip > 0) return;
        if (!input.a) w.buffered = null;
        else if (!input.b && w.buffered === 'B') w.buffered = 'A';
        return;
    }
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

/** のぼりの ゲージの 目印（0〜1） */
const hillGauge = (w: World) => kip(w.pt, HILLING.period);
/** 目印が みどりを 1回 とおる 間に のぼれるのは 1歩だけ */
function hillOpen(w: World): boolean {
    const at = hillGauge(w);
    return at >= HILLING.from && at <= HILLING.to && w.beat >= HILLING.period / 4;
}

type Handler<K extends Section['kind']> = (w: World, sec: Section & { kind: K }, input: Input, dt: number, events: GameEvent[]) => void;

/** 足もとの 三角柱の かたむき（rad） */
export const seesawTilt = (w: World) => w.reach * SEESAW.limit;
/** はしで ゆれる ゲージの 目印（0〜1）。はしが 上がるほど 大きい */
const seesawGauge = (w: World) => kip(w.pt, SEESAW.period);

/** fall は かたむくほど たおれこむ 強さ、roll は ゆれの 強さ、pace は ゆれの 速さの 倍率、push は A・B で おし返す 強さ */
type Sway = { fall: number; roll: number; pace: number; push: number };

/** A で 左、B で 右へ おし返す、ほうって おくと たおれる ゆれ。±1 で たおれきる */
function teeter(w: World, tilt: number, clock: number, { fall, roll, pace, push: power }: Sway, input: Input, dt: number): number {
    const push = (input.b ? 1 : 0) - (input.a ? 1 : 0);
    const sway = Math.sin(clock * pace * 2.1 + w.stage) + 0.6 * Math.sin(clock * pace * 3.7);
    w.tiltV += (fall * tilt + roll * sway + power * push - 1.6 * w.tiltV) * dt;
    return tilt + w.tiltV * dt;
}

/** ほねに 当たったら はじきとばす。当たったかを 返す */
function struck(w: World, sec: Bones, events: GameEvent[]): boolean {
    const near = boneGap(sec, w.t, w.body.x, w.body.y);
    w.reach = Math.min(w.reach, near);
    if (near >= BONING.hit) return false;
    const way = Math.sign(SPINES[w.n <= PERCH.pocket ? 0 : 1].spin);
    drop(w, 0.4, 2.2, 'knock');
    w.vz = way * 3.4;
    events.push({ type: 'knock' });
    return true;
}

const tapsOf = (input: Input, button: Button) => input.pressed.filter((b) => b === button).length;

/** おもかべを A れんだで もちあげる。もちあげきったかを 返す */
function heave(w: World, input: Input, dt: number, events: GameEvent[]): boolean {
    const taps = tapsOf(input, 'A');
    if (taps) events.push({ type: 'step' });
    w.power = Math.min(1, Math.max(0, w.power + taps * HOISTING.taps[w.n] - dt * HOISTING.back));
    return w.power >= 1;
}

const crawledOut = (w: World) => w.phase === 'crawl' && w.reach >= LATCH.past;

/** A で もちあげると かべが 止まり、手を はなして B で 下を はって ぬけ、上へ フリックして 立ち上がる */
function crawlUnder(w: World, sec: Section, input: Input, dt: number, events: GameEvent[]) {
    const wall = hoistOf(sec, w.n);
    const from = wall + HOIST.from;
    if (w.phase === 'approach') {
        if (runTo(w, from, dt, HOISTING.speed)) go(w, 'heave');
        return;
    }
    if (w.phase === 'heave' || w.phase === 'lock') {
        setPose(w, 'hoist');
        if (w.phase === 'heave' && heave(w, input, dt, events)) {
            events.push({ type: 'latch' });
            go(w, 'lock');
        }
        w.lift += (w.power * LATCH.lift - w.lift) * Math.min(1, dt * 9);
        w.body.x = from + HOIST.sway * w.lift ** 2;
        if (w.phase === 'lock' && w.pt >= CRAWLING.lock) {
            w.lift = LATCH.lift;
            w.lead = w.reach = w.body.x - wall;
            go(w, 'duck');
        }
        return;
    }
    if (w.phase === 'rise') {
        setPose(w, 'run');
        w.body.speed = HOISTING.speed * ease(w.pt, 0, CRAWLING.rise);
        w.body.x += w.body.speed * dt;
        if (w.pt < CRAWLING.rise) return;
        Object.assign(w, { n: w.n + 1, power: 0, lift: 0, lead: 0, reach: 0 });
        go(w, w.n >= HOIST.count ? 'leave' : 'approach');
        return;
    }
    setPose(w, 'crawl');
    w.body.speed = 0;
    if (w.phase === 'duck') {
        w.body.x = LATCH.from + wall + (w.lead - LATCH.from) * (1 - ease(w.pt, 0, CRAWLING.duck));
        if (w.pt < CRAWLING.duck) return;
        w.lead = w.reach = LATCH.from;
        w.buffered = null;
        go(w, 'crawl');
        return;
    }
    const taps = crawledOut(w) ? 0 : tapsOf(input, 'B');
    if (taps) {
        w.hops += taps;
        w.beat = 0;
        events.push({ type: 'step' });
    }
    w.reach = Math.min(LATCH.past, w.reach + taps * CRAWLING.stride);
    // さいごの B を そのまま はらうと、体が ぬけきる 前に フリックが とどく
    if (crawledOut(w)) w.buffered ??= input.flicked?.[0] ?? null;
    w.lead += (w.reach - w.lead) * Math.min(1, dt * 11);
    w.body.x = wall + w.lead;
    if (w.lead < LATCH.past - 0.02 || !w.buffered) return;
    w.buffered = null;
    rate(w, w.pt <= CRAWLING.just, events);
    go(w, 'rise');
}

/** A で もちあげ、A で ささえながら B で 下へ 進み、ぬけたら 手を はなして 落ちる かべの 先へ かけぬける */
function carry(w: World, sec: Section, input: Input, dt: number, events: GameEvent[]) {
    const from = hoistOf(sec, w.n) + HOIST.from;
    if (w.phase === 'approach') {
        if (runTo(w, from, dt, HOISTING.speed)) go(w, 'heave');
        return;
    }
    setPose(w, 'hoist');
    if (w.phase === 'under') {
        w.body.speed = HOISTING.speed * ease(w.pt, HOISTING.duck / 2, HOISTING.duck / 2 + HOISTING.dash);
        w.body.x += w.body.speed * dt;
        w.lift = Math.max(0, w.lift - (2 * w.pt * dt) / HOISTING.fall ** 2);
        if (w.lift > 0) return;
        events.push({ type: 'knock' });
        Object.assign(w, { n: w.n + 1, power: 0, lead: 0, reach: 0 });
        setPose(w, 'run');
        go(w, w.n >= HOIST.count ? 'leave' : 'approach');
        return;
    }
    w.lift += (w.power - w.lift) * Math.min(1, dt * 9);
    if (w.phase === 'pass') {
        const [props, steps] = [tapsOf(input, 'A'), tapsOf(input, 'B')];
        if (props + steps) events.push({ type: 'step' });
        w.power = Math.min(1, Math.max(0, w.power + props * BEARING.taps[w.n] - steps * BEARING.load - dt * BEARING.back));
        const end = BEARING.past - HOIST.from - HOIST.sway;
        w.reach = Math.min(end, w.reach + steps * BEARING.stride);
        w.lead += (w.reach - w.lead) * Math.min(1, dt * 14);
        w.body.x = from + HOIST.sway + w.lead;
        if (w.power < BEARING.hold) {
            events.push({ type: 'bump' });
            w.lead = w.body.x - from - HOIST.sway * w.lift ** 2;
            w.reach = 0;
            go(w, 'heave');
        } else if (w.lead > end - 0.02) {
            events.push({ type: 'grab' });
            rate(w, w.power >= BEARING.just, events);
            go(w, 'under');
        }
        return;
    }
    if (w.phase === 'heave') {
        w.lead = Math.max(0, w.lead - BEARING.shove * dt);
        if (heave(w, input, dt, events)) go(w, 'lock');
    }
    w.body.x = from + HOIST.sway * w.lift ** 2 + w.lead;
    if (w.phase !== 'lock' || w.pt < HOISTING.lock) return;
    w.lead = w.body.x - from - HOIST.sway;
    go(w, 'pass');
}

function carryPrompt(w: World, sec: Section): Prompt {
    if (sec.kind === 'lift' && (w.phase === 'lock' || w.phase === 'duck')) return { text: 'かべが とまった！ A を はなして 飛びこめ', button: null };
    if (crawledOut(w)) return { text: 'ぬけた！ うえへ フリックで 立ち上がれ', button: 'B', flick: true };
    if (w.phase === 'crawl') return { text: `B を あと ${Math.ceil((LATCH.past - w.reach) / CRAWLING.stride)}かい！ はって くぐりぬけろ`, button: 'B', mash: true };
    if (w.phase === 'rise') return { text: 'かけだせ！', button: null };
    if (w.phase === 'lock') return { text: 'うでを のばしきれ！', button: null };
    if (w.phase === 'under') return { text: 'かがんで かけぬけろー！', button: null };
    if (w.phase === 'heave') {
        const text = ['A れんだ！ もちあげろ', '2まいめは もっと おもい！ A れんだ', 'さいごだ！ ぜんりょくで A れんだ'][w.n];
        return { text, button: 'A', mash: true, gauge: { at: w.power, from: 0.94, to: 1, heat: w.n } };
    }
    if (w.phase !== 'pass') return { text: 'こしを おとして もちあげるぞ', button: null };
    const gauge = { at: w.power, from: BEARING.hold, to: 1, just: BEARING.just, heat: w.n };
    if (w.power < BEARING.warn) return { text: 'おちて くる！ A れんだ！', button: 'A', mash: true, gauge };
    return { text: 'れんだ！ A で ささえ、B で すすめ！', button: 'AB', mash: true, gauge };
}

const handlers: { [K in Section['kind']]: Handler<K> } = {
    seesaw(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (!runTo(w, sec.start - 0.2, dt)) return;
            const { x, y } = onPrism(sec, SEESAW.land, 0);
            w.lead = SEESAW.land;
            w.tiltV = -SEESAW.kick;
            return jump(w, x, y, 0.55, 0.5, 'near', events);
        }
        if (w.phase === 'edge') {
            const at = seesawGauge(w);
            const { low, high } = SEESAW.edge;
            w.reach = (low + (high - low) * at) / SEESAW.limit + w.slack * Math.exp(-w.pt * 6);
            Object.assign(w.body, onPrism(sec, w.lead, seesawTilt(w)));
            if (w.pt < SEESAW.grace || !input.pressed.length) return;
            if (!input.pressed.includes('B')) return wrong(events);
            const good = at >= SEESAW.good;
            if (good) rate(w, at >= SEESAW.just, events);
            else events.push({ type: 'slide' });
            if (!good) return jump(w, sec.end - 0.5, sec.endY, 0.7, 0.3, 'drown', events);
            return jump(w, sec.end + HILL.land, sec.endY + hillHeight(HILL.land), 0.7, 0.8, 'leave', events);
        }
        setPose(w, 'walk');
        w.body.speed = SEESAW.walk;
        w.lead = Math.min(SEESAW.foot, w.lead + SEESAW.walk * dt);
        w.swingT += dt;
        w.reach = teeter(w, w.reach, w.swingT, SEESAW.sway, input, dt);
        Object.assign(w.body, onPrism(sec, w.lead, seesawTilt(w)));
        if (Math.abs(w.reach) > 1) return drop(w, Math.sign(w.reach) * 1.6, 0);
        if (w.phase === 'near' && w.lead > 0) {
            w.tiltV += SEESAW.tip;
            go(w, 'far');
            events.push({ type: 'step' });
        } else if (w.lead >= SEESAW.foot) {
            w.slack = w.reach - SEESAW.edge.low / SEESAW.limit;
            w.body.speed = 0;
            setPose(w, 'idle');
            go(w, 'edge');
        }
    },
    hill(w, sec, input, dt, events) {
        if (w.phase === 'up') {
            setPose(w, 'crawl');
            for (const press of input.pressed) {
                if (press === nextHand(w) && hillOpen(w)) {
                    w.n += 1;
                    w.beat = 0;
                    w.power += HILLING.stride;
                    events.push({ type: 'step' });
                } else {
                    w.power = Math.max(HILL.land, w.power - HILLING.stride);
                    wrong(events);
                }
            }
            w.power = Math.max(HILL.land, w.power - HILLING.back * dt);
            w.lead += (w.power - w.lead) * Math.min(1, dt * 10);
            if (w.lead >= (HILL.up + HILL.flat) / 2) go(w, 'down');
        } else if (w.phase === 'scoot') {
            take(w, input, false);
            w.lead = scootOf(w).hip;
            if (w.pt >= DESCENT.scoot) go(w, 'down');
        } else if (w.lead < logOf(DESCENT.top)) {
            setPose(w, 'sit');
            w.lead = Math.min(logOf(DESCENT.top), w.lead + DESCENT.settle * dt);
        } else if (w.phase === 'down') {
            setPose(w, 'sit');
            w.body.speed = 0;
            const press = take(w, input, true);
            if (input.b && w.hops >= DESCENT.ready) {
                setPose(w, 'idle');
                go(w, 'crouch');
            } else if (press === 'A' && w.hops < DESCENT.last) {
                w.hops += 1;
                go(w, 'scoot');
                events.push({ type: 'step' });
            }
        } else if (!input.b) {
            const power = crouching(w);
            if (w.pt < CHARGE.tap) {
                wrong(events);
                return go(w, 'down');
            }
            if (power < KIP.good) {
                events.push({ type: 'slide' });
                return jump(w, sec.end - 0.5, sec.endY, 0.7, 0.5, 'drown', events);
            }
            rate(w, power >= KIP.just, events);
            return jump(w, sec.end + 0.7, sec.endY, 0.9, 1.2, 'leave', events);
        }
        Object.assign(w.body, onHill(sec, w.lead));
    },
    screw(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            const rounding = w.body.z < 0 && w.body.x < sec.start - DETOUR.corner;
            const there = runTo(w, sec.start + BANK.line, dt, rounding ? RUN * Math.cos(detourHeading) : RUN);
            w.body.speed = RUN;
            setPose(w, 'run');
            w.body.z = detourPath(sec, w.body.x);
            if (there) go(w, 'watch');
            return;
        }
        if (w.phase === 'watch') {
            setPose(w, 'idle');
            if (!input.pressed.includes('A')) return;
            w.pushed = w.t;
            w.power = 0;
            w.body.speed = 0;
            events.push({ type: 'step' });
            return go(w, 'dash');
        }
        if (w.phase === 'dash') {
            const landing = screwTurn(w, sec, SCREW.reach);
            const late = landing > SCREW.late;
            const taps = input.pressed.filter((b) => b === 'A').length;
            w.power = Math.min(1, w.power * Math.exp(-dt * DASH.cool) + taps * DASH.tap);
            // ぼうは もどって こず、のりおくれると 二度と とびつけないので、待たせずに とばせる
            const speed = w.body.speed + ((late ? RUN : DASH.top * w.power) - w.body.speed) * Math.min(1, dt * DASH.grip);
            const edge = BANK.end - 0.35;
            setPose(w, speed > 2.5 ? 'run' : 'walk');
            w.body.speed = speed;
            w.body.z = Math.min(edge, w.body.z + speed * dt);
            const atEdge = w.body.z >= edge;
            if (atEdge || w.body.speed < DASH.still) setPose(w, 'idle');
            if (!late) {
                // A で とばせると、れんだの いきおいで かってに とんで しまう
                if (!input.pressed.includes('B')) return;
                if (!canLeap(w, sec)) return wrong(events);
                const { x, y, z } = onScrew(sec, landing);
                w.lift = 0;
                w.swingT = landing;
                return jump(w, x, y, SCREW.reach, 0.3, 'hang', events, z);
            }
            if (!atEdge) return;
            events.push({ type: 'slide' });
            return jump(w, screwOf(sec).x - 0.3, sec.y, SCREW.reach, 0.3, 'drown', events, BANK.end);
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0) events.push({ type: 'grab' });
        setPose(w, 'hang');
        const released = !input.b && (w.charge > 0 || input.pressed.includes('B'));
        w.charge = input.b ? w.charge + dt : 0;
        w.swingT = screwTurn(w, sec);
        if (!input.b) w.lift += SCREW.slip * dt;
        Object.assign(w.body, onScrew(sec, w.swingT, w.lift));
        if (!released || w.swingT < SCREW.from) {
            if (w.lift < SCREW.grip) return;
            events.push({ type: 'skid' });
            drop(w, Math.sin(w.swingT) * 1.8, 0);
            w.vz = Math.cos(w.swingT) * 1.8;
            return;
        }
        const timing = letGoAt(w, sec);
        rate(w, timing >= SCREW.just && timing <= SCREW.justTo, events);
        w.lift = 0;
        jump(w, screwOf(sec).x + DRIVER.hold + 0.3, sec.endY, 0.45, 0.3, 'leave', events);
    },
    bones(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, perchOf(sec, 0).x, dt)) go(w, 'watch');
            return;
        }
        if (w.phase !== 'watch' && w.phase !== 'stand') return;
        setPose(w, 'idle');
        w.body.speed = 0;
        if (w.phase === 'stand') {
            if (w.pt === 0 && w.n === PERCH.pocket) rate(w, w.reach > BONING.just, events);
            if (struck(w, sec, events)) return;
        }
        const press = take(w, input, rested(w));
        if (press !== 'A') return;
        if (freshStart(w.n)) w.reach = Infinity;
        w.n += 1;
        const { x, y } = strideTo(sec, w.n);
        stride(w, x, y, BONING.step, w.n > PERCH.rise.length ? 'leave' : 'stand');
    },
    hoist: carry,
    swim(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, sec.start - 0.3, dt)) jump(w, sec.start + SWIM.from, sec.y - SWIM.deep, 0.55, 0.6, 'swim', events);
            return;
        }
        if (w.phase !== 'swim') return;
        setPose(w, 'swim');
        w.grip -= dt / SWIM.breath;
        for (const press of input.pressed) {
            if (press === nextHand(w)) {
                w.n += 1;
                w.beat = 0;
                w.power += SWIM.stroke;
                w.score += 10;
                events.push({ type: 'step' });
            } else {
                w.grip -= 0.03;
                wrong(events);
            }
        }
        w.power = Math.max(0, w.power - SWIM.back * dt);
        w.lead += (w.power - w.lead) * Math.min(1, dt * 8);
        w.body.x = sec.start + SWIM.from + w.lead;
        w.body.y = sec.y - SWIM.deep + 0.05 * Math.sin(w.t * 3);
        if (w.grip <= 0) lose(w, events, false);
        else if (w.body.x >= sec.end - 0.8) jump(w, sec.end + 0.7, sec.endY, 0.65, 1.1, 'leave', events);
    },
    belt(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, sec.start - 0.2, dt)) jump(w, sec.start + BELT_FROM + BELT.from, sec.y, 0.5, 0.3, 'crawl', events);
            return;
        }
        if (w.phase !== 'crawl') return;
        setPose(w, 'crawl');
        w.swingT += dt;
        const taps = input.b ? 0 : input.pressed.filter((b) => b === 'A').length;
        if (taps) {
            w.n += taps;
            w.beat = 0;
            events.push({ type: 'step' });
        }
        w.power += taps * BELT.stride - beltSpeed(w) * (input.b ? BELT.braced : 1) * dt;
        w.lead += (w.power - w.lead) * Math.min(1, dt * 14);
        w.body.x = sec.start + BELT_FROM + BELT.from + w.lead;
        if (w.lead < -BELT.from) {
            events.push({ type: 'skid' });
            drop(w, -0.4, 0);
            w.vz = 2.4;
        } else if (w.body.x >= sec.end + 0.3) go(w, 'leave');
    },
    lift: crawlUnder,
    fly(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            const { x, y } = cradleOf(sec, 0);
            if (runTo(w, sec.start - 0.3, dt)) jump(w, x, y - REACH, 0.5, 0.35, 'hang', events);
            return;
        }
        setPose(w, 'glide');
        const from = cradleOf(sec, w.n);
        if (w.phase === 'hang') {
            if (w.pt === 0) events.push({ type: 'grab' });
            w.grip -= dt / 24;
            const power = kip(w.pt);
            w.body.x = from.x;
            w.body.y = from.y - REACH;
            w.body.tilt = 0.45 * power - 0.1;
            if (w.grip <= 0) return drop(w, 0, 0);
            if (!input.pressed.includes('B')) return;
            const last = w.n === sec.n - 1;
            if (power < KIP.good) {
                events.push({ type: 'skid' });
                return drop(w, 1.2, 0.4);
            }
            rate(w, power >= KIP.just, events);
            if (last) return jump(w, sec.end + 0.7, sec.endY, 0.6, 0.4, 'leave', events);
            w.lead = 0;
            events.push({ type: 'jump' });
            go(w, 'soar');
            return;
        }
        if (w.phase !== 'soar') return;
        const to = cradleOf(sec, w.n + 1);
        const k = Math.min(1, w.pt / SOAR.T);
        w.body.x = from.x + (to.x - from.x) * k;
        w.body.y = from.y + (to.y - from.y) * k + 0.45 * 4 * k * (1 - k) - REACH;
        w.body.tilt *= 0.94;
        if (input.pressed.includes('A') && soarOpen(w)) {
            rate(w, Math.abs(w.pt - SOAR.T) < SOAR.just, events);
            w.lead = 1;
        } else if (!w.lead && (input.pressed.includes('A') || w.pt > SOAR.to)) {
            events.push({ type: 'skid' });
            return drop(w, 1.2, 0);
        }
        if (!w.lead || k < 1) return;
        w.n += 1;
        go(w, 'hang');
    },
    pillar(w, sec, input, dt, events) {
        const reach = PILLAR_R + 0.28;
        if (w.phase === 'approach') {
            if (runTo(w, sec.start - 0.3, dt)) jump(w, pillarOf(sec, 0) - reach, sec.y + HUG.high, 0.5, 0.35, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0) {
            w.swingT = 0;
            events.push({ type: 'grab' });
        }
        setPose(w, 'hug');
        w.grip -= dt / 16;
        w.swingT += pillarSpin(w.n) * dt;
        w.lift = w.n === HUG.sinker ? Math.min(0.8, w.pt * 0.16) : 0;
        w.body.x = pillarOf(sec, w.n) - Math.cos(w.swingT) * reach;
        w.body.y = sec.y + HUG.high - w.lift;
        w.body.z = Math.sin(w.swingT) * reach;
        if (w.grip <= 0) return drop(w, 0, 0);
        if (!input.pressed.includes('B')) return;
        const front = -Math.cos(w.swingT);
        if (front < HUG.good) {
            events.push({ type: 'skid' });
            drop(w, front * 2, 0.5);
            w.vz = Math.sin(w.swingT) * 2.4;
            return;
        }
        rate(w, front >= HUG.just, events);
        w.n += 1;
        if (w.n >= sec.n) jump(w, sec.end + 0.7, sec.endY, 0.6, 0.5, 'leave', events);
        else jump(w, pillarOf(sec, w.n) - reach, sec.y + HUG.high, 0.55, 0.35, 'hang', events);
    },
    pipe(w, sec, input, dt, events) {
        const at = sec.start + PIPE.from + PIPE.step * w.n;
        if (w.phase === 'approach') {
            if (runTo(w, sec.start - 0.3, dt)) jump(w, at, sec.y + 0.3, 0.5, 0.35, 'hang', events);
            return;
        }
        setPose(w, 'glide');
        w.grip -= dt / 24;
        if (w.phase === 'slip') {
            const k = Math.min(1, w.pt / PIPING.slip);
            w.body.x = at - PIPE.step * (1 - k) ** 2;
            w.body.tilt = 0.4 * (1 - k);
            if (k >= 1) go(w, 'hang');
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0 && w.n === 0) events.push({ type: 'grab' });
        const power = kip(w.pt, PIPING.period);
        w.body.x = at;
        w.body.tilt = 0.45 * power;
        if (w.grip <= 0) return drop(w, 0, 0);
        const last = w.n >= PIPE.slides;
        if (!input.pressed.includes(last ? 'B' : 'A')) return;
        if (power < KIP.good) {
            w.grip -= 0.12;
            return wrong(events);
        }
        rate(w, power >= KIP.just, events);
        if (last) return jump(w, sec.end + 0.7, sec.endY, 0.6, 0.4, 'leave', events);
        w.n += 1;
        go(w, 'slip');
        events.push({ type: 'step' });
    },
    board(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            if (runTo(w, sec.start - 0.3, dt)) jump(w, sec.start + 0.85, sec.y + 0.3, 0.45, 0.35, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0 && w.n === 0) events.push({ type: 'grab' });
        setPose(w, 'board');
        w.grip -= dt / 15;
        const k = w.n ? Math.min(1, w.pt / BOARD_SEC) : 1;
        w.body.y = sec.y + 0.3 + GRIP_STEP * Math.max(0, w.n - 1 + k);
        if (w.grip <= 0) {
            drop(w, -0.5, 0);
            w.vz = 2.4;
            return;
        }
        if (w.n >= sec.n) {
            if (k >= 1) jump(w, sec.end + 0.7, sec.endY, 0.65, 0.5, 'leave', events);
            return;
        }
        const press = take(w, input, k >= 1);
        if (press && press !== w.letters[w.n]) {
            w.grip -= 0.08;
            wrong(events);
        } else if (press) {
            rate(w, w.pt < BOARD_SEC + 0.2, events);
            w.n += 1;
            go(w, 'hang');
            events.push({ type: 'step' });
        }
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
        w.body.tilt = teeter(w, w.body.tilt, w.pt, { fall: 2.2, roll: sec.roll, pace: 1, push: 3.4 }, input, dt);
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
        if (w.phase === 'stand') {
            setPose(w, 'idle');
            if (!input.pressed.includes('B')) return;
            const at = diamondClock(w) + DIAMOND.flight;
            const tilt = diamondTilt(sec, 0, at);
            const stable = tilt >= DIAMOND.steep.down && tilt <= DIAMOND.steep.up;
            if (stable) rate(w, hoppable(w, sec), events);
            w.n += 1;
            const corners = diamondCorners(diamondTurn(sec, 0, at));
            w.lead = stable ? Math.max(RIDE.land, corners.back + DIAMOND.inner) : RIDE.land;
            w.power = RIDE.start;
            w.reach = RIDE.start / RIDE.fast;
            const to = onDiamond(sec, 0, at, w.lead);
            return jump(w, to.x, to.y, DIAMOND.flight, DIAMOND.high + Math.max(0, -tilt) * DIAMOND.clear, stable ? 'ride' : 'slip', events);
        }
        const i = w.n - 1;
        if (w.phase === 'slip') {
            events.push({ type: 'skid' });
            return drop(w, -2, 0.5);
        }
        if (w.phase === 'cling') {
            if (w.pt === 0) events.push({ type: 'grab' });
            setPose(w, 'ledge');
            w.lag += dt * (1 - LEAP.slow);
            const taps = input.pressed.filter((b) => b === 'A').length;
            if (taps) events.push({ type: 'step' });
            if (w.power < 1) w.power = Math.max(0, Math.min(1, w.power + taps * CLING.pull - dt * CLING.sag));
            w.reach = Math.min(w.power, w.reach + dt * CLING.rise);
            const turn = crossTurn(w, sec, i);
            Object.assign(w.body, onClimb(sec, i, turn, w.reach));
            if (turn > ARMS.steep) {
                events.push({ type: 'skid' });
                return drop(w, 0.3, 0);
            }
            if (w.reach < 1) return;
            w.lead = ARMS.faces[0].from;
            w.power = RIDE.start;
            return go(w, 'dash');
        }
        if (w.phase === 'dash' || w.phase === 'brink') {
            setPose(w, 'walk');
            w.lag += dt * (1 - LEAP.slow);
            const turn = crossTurn(w, sec, i);
            const { from, to } = ARMS.faces[w.hops];
            const dashing = w.phase === 'dash';
            const taps = dashing ? input.pressed.filter((b) => b === 'A').length : 0;
            if (taps) events.push({ type: 'step' });
            w.power = sprint(w.power, taps, dt);
            const pace = dashing ? w.power - RIDE.back - ARMS.slope * Math.sin(turn) : 0;
            w.lead = Math.max(from, Math.min(to, w.lead + pace * dt));
            w.body.speed = pace;
            Object.assign(w.body, onCrest(sec, i, turn, w.lead));
            if (turn > ARMS.steep) {
                events.push({ type: 'skid' });
                return drop(w, -2, 0.5);
            }
            if (dashing) {
                if (w.lead >= to - ARMS.reach) go(w, 'brink');
                return;
            }
            if (!input.pressed.includes('B')) return;
            if (w.hops === ARMS.faces.length - 1) return jump(w, sec.end + 0.4, sec.endY, ARMS.down, DIAMOND.high, 'leave', events);
            w.hops += 1;
            w.lead = ARMS.faces[w.hops].from;
            w.power = RIDE.start;
            const next = onCrest(sec, i, crossTurn(w, sec, i, diamondClock(w) + ARMS.hop * LEAP.slow), w.lead);
            return jump(w, next.x, next.y, ARMS.hop, ARMS.high, 'dash', events, LEAP.near);
        }
        w.lag += dt * (1 - DIAMOND.slow);
        if (w.phase === 'over') {
            setPose(w, 'walk');
            const clock = diamondClock(w);
            const turn = diamondTurn(sec, i, clock);
            const goal = Math.max(RIDE.land, diamondCorners(turn).peak + RIDE.brink);
            const move = Math.max(-RIDE.over * dt, Math.min(RIDE.over * dt, goal - w.lead));
            w.lead += move;
            w.body.speed = move / dt + sec.spin * DIAMOND.slow * diamondTop(turn, 0);
            Object.assign(w.body, onDiamond(sec, i, clock, w.lead));
            const taps = input.pressed.filter((b) => b === 'A').length;
            if (taps) events.push({ type: 'step' });
            const slide = CORNER.slide * Math.min(1, w.pt / CORNER.ramp) * (1 + CORNER.wave * Math.sin(w.pt * 4));
            w.tiltV += taps * CORNER.tap * CORNER.ease - (w.tiltV + slide) * Math.min(1, dt * CORNER.ease);
            w.body.tilt += (w.tiltV / cornerHalf(sec, clock)) * dt;
            if (Math.abs(w.body.tilt) > 1) return topple(w, events);
            if (!boardable(diamondTilt(sec, i, clock))) return;
            w.body.tilt = w.tiltV = 0;
            w.power = RIDE.start;
            w.reach = RIDE.start / RIDE.fast;
            return go(w, 'ride');
        }
        const aiming = w.phase === 'aim';
        const taps = aiming ? 0 : input.pressed.filter((b) => b === 'A').length;
        if (taps) events.push({ type: 'step' });
        // ためて いる 間に いきおいが さめると、角度を えらぶほど とどかなく なる
        if (!aiming) {
            w.power = sprint(w.power, taps, dt);
            w.reach += (w.power / RIDE.fast - w.reach) * Math.min(1, dt * AIM.settle);
        }
        setPose(w, 'walk');
        const clock = diamondClock(w);
        const off = diamondOff(sec, clock);
        const edge = w.phase === 'poise' || w.lead >= off - RIDE.leap;
        const pace = w.phase === 'poise' ? 0 : (aiming ? w.reach * RIDE.fast : w.power) - RIDE.back;
        w.lead = Math.min(off, w.lead + pace * dt);
        w.body.speed = (aiming && w.lead === off ? 0 : pace) + sec.spin * DIAMOND.slow * diamondTop(diamondTurn(sec, i, clock), 0);
        Object.assign(w.body, onDiamond(sec, i, clock, w.lead));
        if (diamondTilt(sec, i, clock) > RIDE.steep || w.lead < diamondCorners(diamondTurn(sec, i, clock)).back) {
            if (edge) {
                w.body.tilt = CORNER.start;
                w.tiltV = 0;
                return go(w, 'over');
            }
            events.push({ type: 'skid' });
            return drop(w, -2, 0.5);
        }
        if (!aiming) {
            if (input.pressed.includes('B')) return go(w, 'aim');
            if (w.phase === 'ride' && edge) go(w, 'poise');
            return;
        }
        if (input.b) return;
        const { vx, vy, catch: held } = launch(w, sec, aimAngle(w));
        const arch = (T: number) => (GRAVITY * T ** 2) / 8;
        if (!held) {
            const T = AIM.miss;
            events.push({ type: 'slide' });
            return jump(w, w.body.x + vx * T, w.body.y + vy * T - arch(T) * 4, T, arch(T), 'drown', events);
        }
        const tilt = diamondTilt(sec, i, clock);
        rate(w, tilt >= AIM.green.from && tilt <= AIM.green.to, events);
        w.n += 1;
        w.quarter = held.quarter;
        w.reach = w.power = held.climbed;
        jump(w, held.x, held.y, held.T, arch(held.T), 'cling', events, LEAP.near);
    },
    glider(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            const bed = trampolineOf(sec);
            if (runTo(w, sec.start - 0.15, dt)) jump(w, bed.x, bed.y + BOUNCE.high, 0.5, 0.4, 'bounce', events);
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
            const power = charged(w);
            const bar = railOf(sec, 0);
            if (power < KIP.good) {
                events.push({ type: 'slide' });
                jump(w, bar.x0 - 0.3, -0.5, 0.75, 0.4 + 0.7 * power, 'drown', events);
                return;
            }
            rate(w, power >= KIP.just, events);
            jump(w, bar.x0, bar.y0 - REACH, GLIDE.flight, 0.5, 'hang', events);
            return;
        }
        if (w.phase !== 'hang') return;
        if (w.pt === 0) {
            const last = w.buffered;
            w.buffered = null;
            if (last !== 'B') {
                events.push({ type: 'ungripped' });
                return drop(w, 1.6, -1.5);
            }
            events.push({ type: 'grab' });
        }
        setPose(w, 'glide');
        const rail = railOf(sec, w.n);
        const slope = rail.slopeAt(w.body.x);
        const speed = Math.sqrt((GLIDE.speed ** 2 + 2 * GLIDE.pull * Math.max(0, rail.y0 - rail.heightAt(w.body.x))) / (1 + slope ** 2));
        const x = w.body.x + speed * dt;
        const left = rail.x1 - x;
        w.body.x = Math.min(x, rail.x1);
        w.body.y = rail.heightAt(w.body.x) - REACH;
        w.body.tilt = 0.6 * slope + 0.3 * Math.sin(w.pt * 4.2) * Math.exp(-w.pt * 0.9);
        for (const button of ['A', 'B'] as const) w.flung[button] = input.flicked?.includes(button) ? GLIDE.apart : Math.max(0, w.flung[button] - dt);
        const leaping = w.flung.A > 0 && w.flung.B > 0 && w.pt > GLIDE.settle;
        const holding = (input.a || w.flung.A > 0) && (input.b || w.flung.B > 0);
        w.loose = holding || w.regrip > 0 ? 0 : w.loose + dt;
        if (w.loose > GLIDE.slip) {
            events.push({ type: 'ungripped' });
            w.body.tilt = 0;
            return drop(w, speed, 0);
        }
        if (leaping ? left > GLIDE.good : left < 0) {
            if (leaping) wrong(events);
            w.body.tilt = 0;
            drop(w, speed, leaping ? 1 : 0);
        } else if (leaping) {
            rate(w, left <= GLIDE.just, events);
            w.n += 1;
            w.flung = { A: 0, B: 0 };
            if (w.n === RAIL_COUNT) jump(w, sec.end + 0.7, sec.endY, 0.6, 0.45, 'leave', events);
            else {
                const next = railOf(sec, w.n);
                jump(w, next.x0, next.y0 - REACH, GLIDE.flight, 0.35, 'hang', events);
            }
        }
    },
    ladder(w, sec, input, dt, events) {
        if (w.phase === 'approach') {
            const { x, y } = barOf(sec, 0);
            if (runTo(w, sec.start - 0.3, dt)) jump(w, x, y - REACH, 0.5, 0.35, 'hang', events);
            return;
        }
        setPose(w, 'ladder');
        const { hold, leap } = ladderKeys(w, sec);
        w.grip -= dt / 30;
        if (w.phase === 'hang') {
            if (w.pt === 0) events.push({ type: w.lift ? 'latch' : 'grab' });
            w.lift *= Math.max(0, 1 - dt * 10);
            if (w.n >= lastBar(sec)) {
                if (w.pt >= LADDER.rest) return jump(w, sec.end + 0.7, sec.endY, 0.55, 0.3, 'leave', events);
            } else if (input.pressed.includes(leap)) {
                const ready = ladderPower(w) >= KIP.good;
                w.charge = 0;
                if (!ready) {
                    w.grip -= 0.1;
                    wrong(events);
                } else if (w.n > sec.n) {
                    go(w, 'sink');
                    events.push({ type: 'step' });
                } else if (w.n === sec.n) {
                    w.n += 1;
                    w.lift = 0;
                    w.apart = 0;
                    const { x, y } = barOf(sec, w.n);
                    return jump(w, x, y - REACH, LADDER.across, 0.3, 'hang', events);
                } else {
                    go(w, 'rise');
                    events.push({ type: 'jump' });
                }
            } else chargeLadder(w, hold === 'A' ? input.a : input.b, dt);
        } else if (w.phase === 'miss') {
            w.vy -= LADDER.gravity * dt;
            w.lift += w.vy * dt;
            if (w.pt >= LADDER.topple) return spill(w);
        } else {
            const down = w.phase === 'sink';
            const { drop: fall, sec: T, slip } = LADDER.sunk;
            const left = Math.exp(-w.pt / T);
            w.lift = down ? -fall * (1 - left) - slip * w.pt : leapt(w);
            w.vy = down ? (-fall * left) / T - slip : LADDER_LEAP - LADDER.gravity * w.pt;
            const hit = input.pressed.includes(hold);
            if (hit && hookable(w)) {
                rate(w, leapt(w) - LADDER_STEP >= LADDER.just, events);
                w.n += 1;
                w.lift += down ? LADDER_STEP : -LADDER_STEP;
                go(w, 'hang');
            } else if (hit) {
                events.push({ type: 'skid' });
                go(w, 'miss');
            } else if (leapt(w) < 0) {
                events.push({ type: 'slide' });
                return spill(w);
            }
        }
        const clear = w.phase === 'miss' || (w.phase !== 'hang' && Math.abs(w.lift) > 0.1) ? LADDER.apart : 0;
        w.apart += (clear - w.apart) * Math.min(1, dt * 20);
        const bar = barOf(sec, w.n);
        w.body.x = bar.x;
        w.body.y = bar.y + w.lift - REACH;
        if (w.grip <= 0) return w.phase === 'hang' ? drop(w, -0.3, 0) : spill(w);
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
        w.grip -= dt / (sec.thin ? 14 : 20);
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
            if (runTo(w, sec.start - 0.3, dt)) jump(w, sec.start + SPIDER.start, sec.y + 0.15, 0.45, 0.35, 'hang', events);
            return;
        }
        if (w.phase === 'hop' || w.phase === 'miss') return hopUp(w, sec, input, dt, events);
        if (w.phase !== 'hang') return;
        if (w.pt === 0 && w.n === 0) events.push({ type: 'grab' });
        setPose(w, 'spider');
        w.grip -= dt / SPIDER.tire;
        if (w.pt === 0 && w.n === 0) w.regrip = Math.max(w.regrip, SPIDER.settle);
        if (input.a && input.b) w.regrip = 0;
        const placing = w.regrip > 0;
        const moving = nextHand(w) === 'A' ? input.a : input.b;
        const staying = nextHand(w) === 'A' ? input.b : input.a;
        const settled = w.pt >= SPIDER.settled;
        const done = w.n >= sec.n;
        w.loose = done || (placing ? input.a && input.b : staying) ? 0 : w.loose + dt;
        if (placing || done || !staying) w.charge = 0;
        else if (!moving) w.charge += settled ? dt : 0;
        else if (w.charge > 0) {
            const { charge } = w;
            w.charge = 0;
            if (charge >= SPIDER.from && charge <= SPIDER.to) {
                w.score += 20;
                w.n += 1;
                w.reach = 0;
                go(w, 'hang');
                events.push({ type: 'land' });
            } else {
                w.grip -= SPIDER.wrong;
                wrong(events);
            }
        }
        w.reach = w.charge > 0 ? Math.min(1, w.charge / SPIDER.from) : Math.max(0, w.reach - dt / SPIDER.back);
        for (const button of ['A', 'B'] as const) w.flung[button] = input.flicked?.includes(button) ? GLIDE.apart : Math.max(0, w.flung[button] - dt);
        if (!done && w.flung.A > 0 && w.flung.B > 0 && w.lift >= SPIDER.hop.low) {
            Object.assign(w, { charge: 0, reach: 0, loose: 0, regrip: 0, power: w.lift, flung: { A: 0, B: 0 } });
            w.grip -= SPIDER.hop.cost;
            go(w, 'hop');
            events.push({ type: 'jump' });
            return;
        }
        const sink = placing || done ? 0 : w.loose > SPIDER.slip ? SPIDER.sink.both : w.charge > SPIDER.to ? SPIDER.sink.one : 0;
        w.lift += sink * dt;
        w.lead += (SPIDER_STEP * (w.n + 0.6 * w.reach) - w.lead) * Math.min(1, dt * 24);
        w.body.x = sec.start + SPIDER.start + w.lead;
        w.body.y = sec.y + 0.15 - w.lift;
        if (w.grip <= 0 || w.lift >= SPIDER.sink.limit) return drop(w, 0, 0);
        if (done && settled) jump(w, sec.end + 0.7, sec.endY, 0.5, 0.3, 'leave', events);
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

/** すべりわたりの バーに とどいたが、まだ 右手しか かかって いない */
function groping(w: World) {
    const { arc } = w;
    return sectionOf(w)?.kind === 'glider' && arc?.then === 'hang' && w.buffered === 'A' && arc.t <= GLIDE.left[1];
}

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
    if (k < 1 || groping(w)) return;
    w.arc = null;
    if (arc.then !== 'hang' && arc.then !== 'cling') events.push({ type: 'land' });
    // つぎの コマまで とぶ 姿勢の ままだと、バーを にぎった 右手が 一瞬 はずれて 見える
    if (sectionOf(w)?.kind === 'glider' && arc.then === 'hang' && w.buffered === 'B') setPose(w, 'glide');
    go(w, arc.then);
}

/** 両手 両足を 壁から はなして とびあがり、また つっぱるまで。w.power は とびあがる 前の 下がり（m） */
function hopUp(w: World, sec: Section, input: Input, dt: number, events: GameEvent[]) {
    const { apex, from, to, just, apart, fall } = SPIDER.hop;
    const floor = Math.min(w.power, fall);
    w.grip -= dt / SPIDER.tire;
    const rebrace = () => {
        go(w, 'hang');
        w.flung = { A: 0, B: 0 };
        // pt が 0 の ままだと、はじめて とびついた ときと みなされて 指を おく ゆうよが つく
        w.pt = dt;
    };
    if (w.phase === 'hop') {
        w.lift = (w.pt < apex ? w.power : floor) * (1 - w.pt / apex) ** 2;
        for (const button of ['A', 'B'] as const) w.flung[button] = input.pressed.includes(button) ? apart : Math.max(0, w.flung[button] - dt);
        if (w.flung.A > 0 && w.flung.B > 0 && input.a && input.b) {
            if (w.pt >= from && w.pt <= to) {
                rebrace();
                events.push({ type: 'land' });
                rate(w, Math.abs(w.pt - dt - apex) <= just, events);
            } else {
                w.grip -= SPIDER.wrong;
                go(w, 'miss');
                wrong(events);
            }
        }
    } else w.lift = Math.max(w.lift - SPIDER.sink.both * dt, Math.min(floor, w.lift + SPIDER.sink.both * dt));
    if (w.phase === 'miss' ? w.lift === floor : w.pt >= apex * 2) {
        w.lift = floor;
        rebrace();
        w.loose = SPIDER.slip;
    }
    w.body.y = sec.y + 0.15 - w.lift;
    if (w.grip <= 0) drop(w, 0, 0);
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
    w.regrip = Math.max(0, w.regrip - dt);
    if (w.phase === 'air') {
        remember(w, input);
        if (sec?.kind === 'steps') stumble(w, input, events);
        if (sec?.kind === 'diamond' && w.n > 0 && w.arc?.then !== 'ride' && w.arc?.then !== 'slip') w.lag += dt * (1 - (crossing(w) ? LEAP.slow : DIAMOND.slow));
        fly(w, dt, events);
        if (sec?.kind !== 'bones') return;
        if (!struck(w, sec, events) && !w.arc && w.n > PERCH.rise.length) rate(w, w.reach > BONING.just, events);
        return;
    }
    if (!sec) {
        if (runTo(w, stageOf(w).goalX, dt)) finish(w, events);
        return;
    }
    if (w.phase === 'leave') {
        w.body.tilt = 0;
        if (w.body.x < sec.x1 && !runTo(w, sec.x1, dt)) return;
        // 足場が なく すぐ つぎに 着くので、待たないと 練習では 着いた ところが 見えない
        if (w.practice && sec.x1 === sec.end && (w.pt += dt) < 0.6) return setPose(w, 'idle');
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
        case 'steps': {
            if (w.phase === 'approach') return { text: 'いたに ついた しゅんかん いたの いろを おせ！', button: null };
            if (w.phase === 'skid' || w.arc?.then === 'skid') return { text: 'つるっ！ タイミングが ずれた', button: null };
            if (w.arc?.then === 'leave') return null;
            const late = lateSec(sec);
            const left = w.arc ? w.arc.T - w.arc.t : -w.pt;
            const at = (before: number) => (HOP_SEC - before) / (HOP_SEC + late);
            return { text: 'ついた しゅんかん いたの いろを おせ！', button: expected(w), gauge: { at: at(left), from: at(BEAT.early), to: 1, just: at(BEAT.early), justTo: at(-BEAT.just) } };
        }
        case 'beam': return { text: 'A・B で バランスを とれ', button: 'AB', gauge: { at: 0.5 + w.body.tilt / 2, from: 0.3, to: 0.7 } };
        case 'swing': {
            if (w.phase !== 'hang') return { text: 'ロープへ とびつけ！', button: null };
            const turn = (w.swingT / SWING_PERIOD) * Math.PI * 2;
            const gauge = { at: 0.5 + swingAngle(w) / 1.6, from: 0.5 + SWING_NEED / 1.6, to: 1, just: 0.5 + (SWING_NEED + 0.13) / 1.6 };
            if (w.amp < SWING_MAX) return { text: 'まえへ ゆれるとき A で いきおい', button: Math.cos(turn) > 0.55 ? 'A' : null, gauge };
            return { text: 'みどりで B！ とびうつれ', button: swingAngle(w) >= SWING_NEED ? 'B' : null, gauge };
        }
        case 'diamond': {
            if (w.phase === 'aim') {
                const good = reachable(w, sec);
                return { text: good ? 'みどりで B を はなして とべ！' : 'いまは とどかない！', button: good ? 'B' : null, gauge: { at: (aimAngle(w) - AIM.from) / (AIM.to - AIM.from), from: good?.from ?? 0, to: good?.to ?? 0 } };
            }
            if (w.phase === 'over') {
                const half = cornerHalf(sec, diamondClock(w));
                return { text: 'A で バーを みどりに たもて！', button: w.body.tilt < 0 ? 'A' : null, gauge: { at: 0.5 + w.body.tilt * half, from: 0.5 - half, to: 0.5 + half } };
            }
            if (w.phase === 'ride' || w.phase === 'poise') {
                const tilt = diamondTilt(sec, 0, diamondClock(w));
                if (!sharpAhead(sec, diamondClock(w))) return { text: 'A で はしへ！ つぎの めんを まて！', button: 'A', mash: true };
                const range = reachable(w, sec);
                const open = tilt >= AIM.green.from && !!range && range.to - range.from >= AIM.roomy;
                if (tilt > AIM.green.to && !open) return { text: 'おそい！ つぎの めんを まて！', button: 'A', mash: true };
                const at = (reach: number) => Math.max(0, Math.min(1, (reach - RUNUP.empty) / (RUNUP.full - RUNUP.empty)));
                const gauge = { at: at(w.reach), from: at(RUNUP.need), to: 1, heat: 0 };
                if (w.reach < RUNUP.need) return { text: 'A れんだで みどりまで ダッシュ！', button: 'A', mash: true, gauge };
                if (open) return { text: 'いまだ！ B ながおしで ねらえ！', button: 'B', gauge };
                return { text: 'そのまま れんだ！ みぎが あがったら B！', button: 'A', mash: true, gauge };
            }
            if (w.phase === 'cling') return { text: 'A れんだで よじのぼれ！', button: 'A', mash: true, gauge: { at: w.reach, from: 0.92, to: 1 } };
            if (w.arc?.then === 'cling') return { text: 'かどを つかめ！', button: null };
            const last = w.hops === ARMS.faces.length - 1;
            if (w.phase === 'dash') {
                const { from, to } = ARMS.faces[w.hops];
                return { text: 'かたむく まえに A れんだで はしへ！', button: 'A', mash: true, gauge: { at: (w.lead - from) / (to - from), from: 1 - ARMS.reach / (to - from), to: 1 } };
            }
            if (w.phase === 'brink') return { text: last ? 'B で あしばへ とべ！' : 'B で つぎの うでへ とべ！', button: 'B' };
            if (w.arc?.then === 'dash') return { text: 'つぎの うでへ！', button: null };
            if (w.arc?.then === 'drown') return { text: 'とどかない！', button: null };
            if (w.phase !== 'stand') return { text: w.arc && w.arc.then !== 'ride' && w.arc.then !== 'slip' ? 'あしばへ！' : 'まわる ひしがたへ！', button: null };
            return { text: 'すきな ところで B！ とびのれ！', button: 'B' };
        }
        case 'glider': {
            if (w.phase === 'approach') return { text: 'トランポリンへ！', button: null };
            if (onTrampoline(w)) {
                const power = charged(w);
                const enough = power >= KIP.good;
                const text = w.phase === 'bounce' ? 'B を ながおしして ちからを ためろ！' : enough ? 'いまだ！ B を はなせ' : 'まだ はなすな！ みどりまで ためろ';
                return { text, button: enough ? null : 'B', gauge: { at: power, from: KIP.good, to: 1, just: KIP.just } };
            }
            if (w.arc?.then === 'hang') {
                const { t } = w.arc;
                const grips = ([['A', GLIDE.right, !!w.buffered], ['B', GLIDE.left, w.buffered === 'B']] as const).map(([button, [from, to], done]) => {
                    const [start, end] = GLIDE.gauge[button];
                    const at = (sec: number) => Math.max(0, Math.min(1, (sec - start) / (end - start)));
                    return { button, at: at(t), from: at(from), to: at(to), done };
                });
                const text = w.buffered === 'B' ? 'つかめ！' : w.buffered ? 'あおで B！ おしたまま' : t > GLIDE.right[1] ? 'みぎてが とどかない！' : 'あかで A！ おしたまま';
                return { text, button: expected(w), grips };
            }
            if (w.phase !== 'hang') return { text: w.arc?.then === 'bounce' ? 'トランポリンへ！' : w.arc?.then === 'drown' ? 'バーに とどかない！' : 'むこうぎしへ！', button: null };
            const rail = railOf(sec, w.n);
            const at = (left: number) => 1 - left / (rail.x1 - rail.x0);
            const from = at(GLIDE.good);
            const now = at(rail.x1 - x);
            const green = now >= from;
            return { text: green ? 'いまだ！ A も B も うえへ フリック！' : 'A も B も おしたまま！', button: green ? 'AB' : null, flick: green, gauge: { at: now, from, to: 1, just: at(GLIDE.just) } };
        }
        case 'seesaw': {
            if (w.phase === 'near' || w.phase === 'far') return { text: 'A・B で バランスを とれ', button: 'AB', gauge: { at: 0.5 + w.reach / 2, from: 0.3, to: 0.7 } };
            if (w.phase !== 'edge') return { text: w.arc?.then === 'near' || w.phase === 'approach' ? 'ゆれる シーソーに とびのれ！' : 'まるたの おかへ！', button: null };
            const at = seesawGauge(w);
            const good = at >= SEESAW.good;
            return { text: good ? 'いまだ！ B で とべ' : 'まて！ みどりに なったら B', button: good ? 'B' : null, gauge: { at, from: SEESAW.good, to: 1, just: SEESAW.just } };
        }
        case 'hill': {
            if (w.phase === 'up') return { text: `みどりで ${nextHand(w)}！ はって のぼれ`, button: hillOpen(w) ? nextHand(w) : null, gauge: { at: hillGauge(w), from: HILLING.from, to: HILLING.to } };
            if (w.phase === 'crouch') {
                const power = crouching(w);
                const enough = power >= KIP.good;
                return { text: enough ? 'いまだ！ B を はなせ' : 'まだ はなすな！ みどりまで ためろ', button: enough ? null : 'B', gauge: { at: power, from: KIP.good, to: 1, just: KIP.just } };
            }
            if (w.phase !== 'down' && w.phase !== 'scoot') return null;
            if (w.hops < DESCENT.ready) return { text: `すわって A で 1だんずつ… あと ${DESCENT.ready - w.hops}だん`, button: w.phase === 'down' && w.lead >= logOf(DESCENT.top) ? 'A' : null };
            return { text: 'B を ながおしして おおジャンプ！', button: w.phase === 'down' ? 'B' : null };
        }
        case 'screw': {
            if (w.phase === 'approach' || w.phase === 'watch') return { text: 'A で ボタンを おすと まわりだす！', button: w.phase === 'watch' ? 'A' : null };
            if (w.phase === 'dash') {
                const landing = screwTurn(w, sec, SCREW.reach);
                const gauge = { at: w.power, from: DASH.need, to: 1, heat: 0 };
                if (landing > SCREW.late) return { text: 'のりおくれた！', button: null, gauge };
                if (canLeap(w, sec)) return { text: 'いまだ！ B で よこから とびつけ！', button: 'B', gauge };
                const text = !nearEdge(w) ? 'A れんだで ダッシュ！ みどりまで ためろ' : fired(w) ? 'A れんだの まま ぼうを まて！' : 'ゲージが たりない！ A れんだ！';
                return { text, button: 'A', mash: true, gauge };
            }
            if (w.phase === 'leave') return null;
            if (w.phase !== 'hang') return { text: w.arc?.then === 'leave' ? 'むこうの あしばへ！' : w.arc?.then === 'drown' ? 'ぼうに とどかない！' : 'B を おしたまま ぶらさがれ！', button: null };
            const at = (turn: number) => turn / SCREW.end;
            const good = w.swingT >= SCREW.from;
            const holding = w.charge > 0;
            const text = good ? (holding ? 'いまだ！ B を はなせ' : 'B を おして はなせ！') : holding ? 'まだ はなすな！ みどりまで まて' : 'てが すべる！ B を おしつづけろ';
            return { text, button: holding ? null : 'B', gauge: { at: at(letGoAt(w, sec)), from: at(SCREW.from), to: 1, just: at(SCREW.just), justTo: at(SCREW.justTo) } };
        }
        case 'bones': {
            if (w.phase === 'watch') return { text: 'A で ほねの まえまで すすめ', button: 'A' };
            if (w.phase !== 'stand') return w.arc?.then === 'stand' ? { text: 'ほねの あいだへ！', button: null } : null;
            if (boneOpen(w, sec)) return { text: 'いまだ！ A で すりぬけろ', button: 'A' };
            return { text: w.n === PERCH.pocket ? 'こんどは ぎゃくまわり！ ほねを やりすごせ' : 'ほねの あいだで まて', button: null };
        }
        case 'hoist': case 'lift': return carryPrompt(w, sec);
        case 'swim': return w.phase === 'swim' ? { text: 'A・B こうごに みずを かけ！', button: nextHand(w), mash: true } : { text: 'さかながれの すいそうへ！', button: null };
        case 'belt': {
            if (w.phase !== 'crawl') return { text: 'ぎゃくそう ベルトへ！', button: null };
            return beltClock(w) >= BELT.warn ? { text: 'B を おしつづけて ふんばれ！', button: 'B' } : { text: 'A れんだで はって すすめ！', button: 'A', mash: true };
        }
        case 'fly': {
            if (w.phase === 'soar') {
                const at = (t: number) => t / SOAR.to;
                return { text: 'みどりで A！ うけざらに ひっかけろ', button: soarOpen(w) ? 'A' : null, gauge: { at: at(w.pt), from: at(SOAR.from), to: 1, just: at(SOAR.T - SOAR.just), justTo: at(SOAR.T + SOAR.just) } };
            }
            if (w.phase !== 'hang') return { text: w.arc?.then === 'leave' ? 'むこうぎしへ！' : 'バーを つかめ！', button: null };
            const power = kip(w.pt);
            return { text: 'ゆれて… みどりで B！ バーごと とべ', button: power >= KIP.good ? 'B' : null, gauge: { at: power, from: KIP.good, to: 1, just: KIP.just } };
        }
        case 'pillar': {
            if (w.phase !== 'hang') return { text: w.arc?.then === 'leave' ? 'むこうぎしへ！' : 'はしらに だきつけ！', button: null };
            const turn = Math.PI * 2;
            const half = (cos: number) => Math.acos(cos) / turn;
            return {
                text: 'まえに まわって きたら B で とびうつれ', button: -Math.cos(w.swingT) >= HUG.good ? 'B' : null,
                gauge: { at: (w.swingT % turn) / turn, from: 0.5 - half(HUG.good), to: 0.5 + half(HUG.good), just: 0.5 - half(HUG.just), justTo: 0.5 + half(HUG.just) },
            };
        }
        case 'pipe': {
            if (w.phase === 'slip') return { text: 'すべるぞ！', button: null };
            if (w.phase !== 'hang') return { text: w.arc?.then === 'leave' ? 'あかい マットへ！' : 'パイプに つかまれ！', button: null };
            const power = kip(w.pt, PIPING.period);
            const gauge = { at: power, from: KIP.good, to: 1, just: KIP.just };
            const last = w.n >= PIPE.slides;
            return { text: last ? 'みどりで B！ マットへ とべ' : 'からだを ゆすって みどりで A！', button: power < KIP.good ? null : last ? 'B' : 'A', gauge };
        }
        case 'board': return { text: 'ひかった でっぱりの いろを おせ！', button: w.phase === 'hang' && w.n < sec.n ? w.letters[w.n] : null };
        case 'wall': {
            if (w.phase === 'ledge') return { text: 'A れんだで よじのぼれ！', button: 'A', mash: true };
            if (w.phase !== 'sprint' && w.phase !== 'approach') return null;
            const near = sec.start - x < WALL_LINE;
            return { text: near ? 'いま！ B で とびつけ' : 'A れんだで かそく → しろい せんで B', button: near ? 'B' : 'A', mash: !near, gauge: { at: w.power, from: WALL_NEED, to: 1 } };
        }
        case 'ladder': {
            if (unhooked(w)) {
                const down = w.phase === 'sink';
                const hold = down ? 'A' : 'B';
                const peak = LADDER_STEP + LADDER.over;
                const gauge = { at: Math.max(0, leapt(w)) / peak, from: (LADDER_STEP - LADDER.snap) / peak, to: 1, just: (LADDER_STEP + LADDER.just) / peak };
                if (w.pt > LADDER_LEAP / LADDER.gravity && !hookable(w)) return { text: down ? 'とおりすぎた！' : 'とどかない！', button: null, gauge };
                return hookable(w) ? { text: `いまだ！ ${hold} で ${down ? 'したの' : 'うえの'} だんに はめろ`, button: hold, gauge } : { text: `${hold} を はなして… みどりで もういちど ${hold}！`, button: null, gauge };
            }
            if (w.phase === 'miss') return { text: 'かたがわしか かからない！', button: null };
            if (w.phase !== 'hang') return { text: w.arc?.then === 'leave' ? 'むこうぎしへ！' : w.n > sec.n ? 'くだりの ラダーへ！' : 'バーへ とびつけ！', button: null };
            if (w.n >= lastBar(sec)) return { text: sec.down ? 'おりきった！' : 'のぼりきった！', button: null };
            const power = ladderPower(w);
            const gauge = { at: power, from: KIP.good, to: 1 };
            if (w.n > sec.n) return power >= KIP.good ? { text: 'いまだ！ B で バーを はずせ', button: 'B', gauge } : { text: 'くだりは ぎゃく！ A を ながおしして ためろ', button: 'A', gauge };
            return power >= KIP.good ? { text: w.n === sec.n ? 'いまだ！ A で となりの バーへ とびうつれ' : 'いまだ！ A で とびあがれ', button: 'A', gauge } : { text: w.n === sec.n ? 'てっぺんだ！ B を ながおしして ためろ' : 'B を ながおしして みどりまで ためろ！', button: 'B', gauge };
        }
        case 'cliff': {
            if (w.phase !== 'hang') return { text: 'ゆびさきで つかまれ！', button: null };
            if (!crossesLedge(w.n + 1)) return { text: 'A・B こうごに ゆびを はこべ', button: nextHand(w) };
            const power = kip(w.pt - cliffSec(w));
            return { text: 'みどりで B！ つぎの でっぱりへ', button: w.n + 1 < sec.n * HOLDS && power >= KIP.good ? 'B' : null, gauge: { at: power, from: KIP.good, to: 1, just: KIP.just } };
        }
        case 'spider': {
            if (w.arc?.then === 'leave' || w.n >= sec.n) return { text: 'むこうぎしへ！', button: null };
            if (w.phase === 'miss') return { text: 'すべった！ A も B も おせ！', button: 'AB' };
            if (w.phase === 'hop') {
                const { apex, from, to, just } = SPIDER.hop;
                const at = (sec: number) => sec / (apex * 2);
                const green = w.pt >= from && w.pt <= to;
                return { text: green ? 'いまだ！ A も B も おせ！' : w.pt < from ? 'まだ！ みどりで A と B を いっしょに' : 'おそい！ A も B も おせ！', button: green ? 'AB' : null, gauge: { at: at(w.pt), from: at(from), to: at(to), just: at(apex - just), justTo: at(apex + just) } };
            }
            if (w.phase !== 'hang') return { text: 'A も B も おして つっぱれ！', button: 'AB' };
            const next = nextHand(w);
            const stay = next === 'A' ? 'B' : 'A';
            const gauge = { at: w.charge / SPIDER.end, from: SPIDER.from / SPIDER.end, to: SPIDER.to / SPIDER.end };
            if (w.loose > 0) return { text: 'すべる！ A も B も おせ！', button: 'AB', gauge };
            if (w.charge > SPIDER.to) return { text: `おそい！ ${next} を おして つっぱれ！`, button: 'AB', gauge };
            if (w.charge >= SPIDER.from) return { text: `いまだ！ ${next} を おして つっぱれ！`, button: 'AB', gauge };
            if (w.lift >= SPIDER.hop.low && !w.charge) return { text: 'おちる！ A も B も うえへ フリック', button: 'AB', flick: true };
            return { text: w.charge > 0 ? `まだ！ ${stay} は おしたまま` : `${next} だけ はなして まえへ！`, button: stay, gauge };
        }
        case 'climb': return w.phase === 'air' ? null : { text: 'A・B こうごに れんだ！', button: w.phase === 'hang' ? nextHand(w) : null, mash: true };
    }
}

export const usesGrip = (w: World) => ['hang', 'rise', 'miss', 'hop', 'sink', 'soar', 'slip', 'swim'].includes(w.phase) && ['fly', 'pillar', 'pipe', 'board', 'swim', 'swing', 'climb', 'ladder', 'cliff', 'spider'].includes(sectionOf(w)?.kind ?? '');
