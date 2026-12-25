import type { Vec } from './types';

/** パスが 通ったのに、相手が ボールに 触れられる きょりを 横切ると 矛盾して見える きょり */
export const PASS_CLEARANCE_M = 1.6;
/** 蹴った直後は、ボールを持つ選手へ寄せていた相手が すぐそばにいるのが自然なので比べない */
const PRESS_PHASE = 0.15;
const ARRIVAL_PHASE = 0.97;
const SAMPLES = 100;

/** 全力で 走る 人の 速さ。これより 速く 動くと、ボールの 動きに あわせて 瞬間移動したように 見える */
export const PLAYER_MAX_SPEED_MPS = 9;

export function distanceToSegment(p: Vec, a: Vec, b: Vec): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / (abx * abx + aby * aby)));
  return Math.hypot(a.x + abx * t - p.x, a.y + aby * t - p.y);
}

/** 強く 蹴った パスの 速さ。相手が これより 遅い パスにしか 追いつけないなら、カットは 「読めた」とは 言えない */
export const FASTEST_PASS_MPS = 30;

export function cutPoint(p: Vec, a: Vec, b: Vec): Vec {
  const ab = { x: b.x - a.x, y: b.y - a.y };
  const t = Math.max(0.15, Math.min(0.9, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / (ab.x * ab.x + ab.y * ab.y)));
  return lerpVec(a, b, t);
}

export function canCut(defender: Vec, from: Vec, to: Vec, reactionS = 0): boolean {
  const at = cutPoint(defender, from, to);
  const ballTime = Math.max(0, Math.hypot(at.x - from.x, at.y - from.y) / FASTEST_PASS_MPS - reactionS);
  return Math.hypot(at.x - defender.x, at.y - defender.y) <= PASS_CLEARANCE_M + PLAYER_MAX_SPEED_MPS * ballTime;
}

export function motionDuration(base: number, from: Record<string, Vec>, to: Record<string, Vec>): number {
  const farthest = Math.max(0, ...Object.keys(to).map((id) => (from[id] ? Math.hypot(to[id].x - from[id].x, to[id].y - from[id].y) : 0)));
  return Math.max(base, farthest / PLAYER_MAX_SPEED_MPS);
}

/** 見てから 動く 選手だけが まだ 元の 位置に いる、とちゅうの 並び */
export function beforeReaction(from: Record<string, Vec>, to: Record<string, Vec>, reacts: string[]): Record<string, Vec> {
  return { ...to, ...Object.fromEntries(reacts.map((id) => [id, from[id]])) };
}

/** 前の 場面で 寄せた 相手を、つぎの 場面の 位置まで うしろへ 下げない 並び */
export function keepClosing(now: Record<string, Vec>, next: Record<string, Vec>, closers: string[], ball: Vec): Record<string, Vec> {
  const gap = (p: Vec) => Math.hypot(p.x - ball.x, p.y - ball.y);
  return { ...next, ...Object.fromEntries(closers.filter((id) => gap(now[id]) < gap(next[id])).map((id) => [id, now[id]])) };
}

export const smooth = (t: number) => t * t * (3 - 2 * t);

export const ARRIVAL_SPEED_RATIO = 0.65;

export const ballProgress = (t: number) => 1 - (1 - t) * (1 - t) * (1 - ARRIVAL_SPEED_RATIO) - (1 - t) * ARRIVAL_SPEED_RATIO;

export function curvePoint(a: Vec, via: Vec, b: Vec, t: number): Vec {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * via.x + t * t * b.x, y: u * u * a.y + 2 * u * t * via.y + t * t * b.y };
}

/** 曲線の 上を、端から すきまなく 測れる 細かさで たどった 点 */
const curveSamples = (a: Vec, via: Vec, b: Vec): Vec[] => Array.from({ length: SAMPLES + 1 }, (_, i) => curvePoint(a, via, b, i / SAMPLES));

export const BEND_RUN = {
  mps: 5.5,
  /** ふくらみ終わる ときの、曲線の 進みぐあいの 速さ。0 だと パスを 待って 止まって しまう */
  leave: 1,
  arrive: 0.6,
};

/** 止まらずに つぎの 動きへ つなぐ 走り。start と end は、はじめと おわりの 進みぐあいの 速さ */
export interface RunOn {
  id: string;
  start: number;
  end: number;
}

export function bendDuration(from: Vec, via: Vec, spot: Vec): number {
  const points = curveSamples(from, via, spot);
  return points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0) / BEND_RUN.mps;
}

export const bendRun = (id: string): RunOn => ({ id, start: 0, end: BEND_RUN.leave });

/** ふくらんだ 走りの 終わりの 速さの まま、spot から to へ 走り続ける */
export function burstRun(id: string, via: Vec, spot: Vec, bendS: number, to: Vec, burstS: number): RunOn {
  const mps = (BEND_RUN.leave * 2 * Math.hypot(spot.x - via.x, spot.y - via.y)) / bendS;
  return { id, start: (mps * burstS) / Math.hypot(to.x - spot.x, to.y - spot.y), end: BEND_RUN.arrive };
}

export const runOnProgress = ({ start, end }: RunOn, t: number): number => smooth(t) + start * t * (1 - t) * (1 - t) - end * t * t * (1 - t);

/** 手から はなれた ボールが、はじめは ゆるく、だんだん 速く 落ちる 高さ */
export const fallHeight = (from: number, t: number) => from * (1 - t * t);

export const lerpVec = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export function closestApproach(ballFrom: Vec, ballTo: Vec, playerFrom: Vec, playerTo: Vec): number {
  let closest = Infinity;
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    if (t <= PRESS_PHASE || t >= ARRIVAL_PHASE) continue;
    const ball = lerpVec(ballFrom, ballTo, ballProgress(t));
    const p = lerpVec(playerFrom, playerTo, smooth(t));
    closest = Math.min(closest, Math.hypot(ball.x - p.x, ball.y - p.y));
  }
  return closest;
}

/** これより 短い ずれで 進む ほうへ 体を 回すと、相手を 背負う 選手が ボールに 背中を 向けて しまう */
const TURN_TO_RUN_M = 1;

export const turnsToRun = (from: Vec, to: Vec): boolean => Math.hypot(to.x - from.x, to.y - from.y) >= TURN_TO_RUN_M;

/** 受ける 足が ボールに ふれてから、体が 行く ほうへ 向ききるまで */
export const TRAP_S = 0.8;
const TRAP_CATCH = 0.35;
/** 足が ボールに ふれる 時刻 */
export const TRAP_CATCH_S = TRAP_S * TRAP_CATCH;
/** ふれてから、足を 引いて 勢いを 吸収し終える まで */
export const TRAP_CUSHION_S = 0.14;
/** 体から ボールまでの きょり（m）。ふれる ときは 前で むかえ、引いた 足と 一緒に 足元へ 寄せる */
export const TRAP_BALL_M = { catch: 0.85, feet: 0.7 };
/** これより 動かない トラップは、その場で 止める コントロールなので 体を 回さない */
const TRAP_TURN_MIN_M = 0.8;

export interface Trap {
  /** 受ける 前に 向いている、ボールが 来る ほう */
  from: Vec;
  /** ふれた あとに 向く、つぎへ 進む ほう */
  to: Vec;
  /** 先に 体を 開いて 待って いた。どちらへ 止めても、待って いた 向きで 決めた 足を 使う */
  opened?: boolean;
  /** 足の うらで ボールを 手前へ 引いてから、to へ 押し出す */
  vTurn?: boolean;
}

export const V_TURN = {
  /** ボールを 引き終わり、押し出しながら 走り始める 時刻 */
  pulledS: 0.68,
  /** 押し出した ボールが 走る 先へ 出る 時刻 */
  outS: 1,
  endS: 1.15,
  /** 体から ボールまでの きょり（m）。引く 幅が 短いと、まっすぐ 横へ 止めたのと 見分けが つかない */
  ballM: { catch: 1, pulled: 0.15 },
};

export const trapSeconds = (vTurn = false): number => (vTurn ? V_TURN.endS : TRAP_S);

const ramp = (v: number, from: number, to: number): number => smooth(Math.min(1, Math.max(0, (v - from) / (to - from))));

const unit = (v: Vec): Vec => {
  const l = Math.hypot(v.x, v.y);
  return { x: v.x / l, y: v.y / l };
};

const scale = (v: Vec, m: number): Vec => ({ x: v.x * m, y: v.y * m });

export function trapFor(ballFrom: Vec, at: Vec, next: Vec, opensTo?: Vec): Trap {
  const move = { x: next.x - at.x, y: next.y - at.y };
  const come = { x: ballFrom.x - at.x, y: ballFrom.y - at.y };
  const moves = Math.hypot(move.x, move.y) >= TRAP_TURN_MIN_M;
  const incoming = Math.hypot(come.x, come.y) > 0.1;
  const to = moves ? unit(move) : incoming ? unit(come) : { x: 0, y: 1 };
  if (opensTo) return { from: unit(opensTo), to, opened: true };
  return { from: incoming ? unit(come) : to, to };
}

/** elapsed 秒 たった ときの 体の 向き、ボールが 足に 収まった 割合、体から 見た ボールの 位置（m） */
export function trapPose(trap: Trap, elapsed: number): { dir: Vec; caught: number; ball: Vec } {
  const t = Math.min(1, Math.max(0, elapsed / TRAP_S));
  const start = Math.atan2(trap.from.y, trap.from.x);
  const turn = Math.atan2(trap.from.x * trap.to.y - trap.from.y * trap.to.x, trap.from.x * trap.to.x + trap.from.y * trap.to.y);
  const caught = Math.min(1, t / TRAP_CATCH);
  const heading = (angle: number): Vec => ({ x: Math.cos(angle), y: Math.sin(angle) });
  if (trap.vTurn) {
    const { pulledS, outS, ballM } = V_TURN;
    const pulled = scale(trap.from, ballM.catch + (ballM.pulled - ballM.catch) * ramp(elapsed, TRAP_CATCH_S, pulledS));
    const out = ramp(elapsed, pulledS, outS);
    return { dir: heading(start + turn * out), caught, ball: lerpVec(pulled, scale(trap.to, TRAP_BALL_M.feet), out) };
  }
  const dir = heading(start + turn * smooth(t));
  return { dir, caught, ball: scale(dir, TRAP_BALL_M.catch + (TRAP_BALL_M.feet - TRAP_BALL_M.catch) * ramp(elapsed, TRAP_CATCH_S, TRAP_CATCH_S + TRAP_CUSHION_S)) };
}

/** 止める 前に 走り出すと ボールを 追い越すため、ふれてから 進み始める */
export const trapRunProgress = (elapsed: number, duration: number, vTurn = false): number => {
  const startS = vTurn ? V_TURN.pulledS : TRAP_CATCH_S;
  return Math.min(1, Math.max(0, (elapsed - startS) / (duration - startS)));
};

/** ボールから はなれる ほうへ 走る 選手は、背中から 来る ボールを 走りながら 受けるので、止まって むかえない */
export const meetsBall = (ballFrom: Vec, from: Vec, to: Vec): boolean =>
  !turnsToRun(from, to) || (to.x - from.x) * (ballFrom.x - to.x) + (to.y - from.y) * (ballFrom.y - to.y) > 0;

/** パスが 受け手 at の 足元に 収まるまで。travel は、足に ふれる ところまで 転がった 割合 */
export function receivePass(ballFrom: Vec, at: Vec, elapsed: number, duration: number): { ball: Vec; travel: number } {
  const touchS = duration - TRAP_CUSHION_S;
  const travel = Math.min(1, Math.max(0, elapsed / touchS));
  const gap = Math.hypot(ballFrom.x - at.x, ballFrom.y - at.y);
  const touchAt = lerpVec(at, ballFrom, Math.min(1, (TRAP_BALL_M.catch - TRAP_BALL_M.feet) / Math.max(gap, 1e-6)));
  return { ball: lerpVec(lerpVec(ballFrom, touchAt, ballProgress(travel)), at, ramp(elapsed, touchS, duration)), travel };
}

/** 相手が 体の 正面か 真うしろに いて、どちらの 足も 遠いとは いえない 角度 */
const TRAP_INLINE_RAD = Math.PI / 18;

const leftOf = (dir: Vec, v: Vec): number => dir.x * v.y - dir.y * v.x;

/** いちばん 近い 相手から 遠い ほうの 足。相手が 左右の どちらでも ない ときは、体を 開ける 回る ほうの 足 */
export function trapFoot(trap: Trap, at: Vec, defenders: Vec[]): 'left' | 'right' {
  const facing = trap.opened ? trap.from : trapPose(trap, TRAP_CATCH_S).dir;
  const near = defenders.map((d) => ({ x: d.x - at.x, y: d.y - at.y })).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
  const side = near ? leftOf(facing, unit(near)) : 0;
  if (Math.abs(side) > Math.sin(TRAP_INLINE_RAD)) return side > 0 ? 'right' : 'left';
  return leftOf(trap.from, trap.to) > 1e-6 ? 'left' : 'right';
}

/** receive は 受ける 足、plant は 軸足、step は ボールへの 踏みこみ、balance は 上半身が、それぞれ 形に なっている 割合。sole は 受ける 足の うらが ボールの 上に のっている 割合 */
export function trapMotion(elapsed: number, vTurn = false): { receive: number; plant: number; step: number; balance: number; sole: number } {
  const hold = (up: number, down: number, end: number) => ramp(elapsed, 0, up) * (1 - ramp(elapsed, down, end));
  if (vTurn) {
    const { pulledS, outS, endS } = V_TURN;
    return {
      receive: hold(TRAP_CATCH_S * 0.9, outS - 0.1, endS),
      plant: hold(TRAP_CATCH_S * 0.7, pulledS, pulledS + 0.2),
      step: hold(TRAP_CATCH_S, pulledS, endS),
      balance: hold(TRAP_CATCH_S, pulledS, endS),
      sole: 1 - ramp(elapsed, pulledS - 0.04, pulledS + 0.1),
    };
  }
  return {
    receive: hold(TRAP_CATCH_S * 0.9, 0.46, 0.74),
    plant: hold(TRAP_CATCH_S * 0.7, 0.42, 0.66),
    step: hold(TRAP_CATCH_S, 0.42, TRAP_S),
    balance: hold(TRAP_CATCH_S, 0.44, TRAP_S),
    sole: 0,
  };
}

export const SHOULDER_CHECK = {
  /** 左右を 1回ずつ 見る 首の 動きが 目で 追える 長さ */
  runS: 2,
  /** 首だけでなく 肩も ひねって 届く 角度 */
  maxRad: 1.9,
  looks: [
    { from: 0.08, to: 0.46, side: 1 },
    { from: 0.46, to: 0.84, side: -1 },
  ],
};
const LOOK_TURN_PHASE = 0.35;

/** 走りの 進みぐあい t の ときに、進む ほうから 顔が それている 角度。左が プラス */
export function shoulderCheckYaw(t: number): number {
  const look = SHOULDER_CHECK.looks.find(({ from, to }) => t > from && t < to);
  if (!look) return 0;
  const k = (t - look.from) / (look.to - look.from);
  return look.side * SHOULDER_CHECK.maxRad * smooth(Math.min(1, Math.min(k, 1 - k) / LOOK_TURN_PHASE));
}

/** ボールが 真うしろに 近いと、見る 肩を かえる あいだ いったん 前を 向く 角度 */
const SWITCH_SHOULDER_RAD = 0.3;
const RUN_LOOK_PHASE = 0.15;

/** 走りながら 肩ごしに ボールを 見る 顔が、進む ほうから それている 角度。左が プラス */
export function lookBackYaw(run: RunOn, t: number, facing: Vec, toBall: Vec): number {
  const apart = Math.atan2(facing.x * toBall.y - facing.y * toBall.x, facing.x * toBall.x + facing.y * toBall.y);
  const seen = smooth(Math.min(1, (Math.PI - Math.abs(apart)) / SWITCH_SHOULDER_RAD));
  const phase = run.start === 0 ? t : 1 - t;
  return Math.max(-SHOULDER_CHECK.maxRad, Math.min(SHOULDER_CHECK.maxRad, apart)) * seen * smooth(Math.min(1, phase / RUN_LOOK_PHASE));
}

export const turnVec = (v: Vec, rad: number): Vec => ({ x: v.x * Math.cos(rad) - v.y * Math.sin(rad), y: v.x * Math.sin(rad) + v.y * Math.cos(rad) });

export const SIDE_ON = {
  /** 左右へ 1回ずつ フリックできる 長さ */
  runS: 3.4,
  /** ボールへ まっすぐ 向いた ところから、左右へ 体を 開く 角度 */
  openRad: Math.PI / 3,
  /** 体の 正面から 片側に 見えている 角度。目は ボールに 置いたまま、開いた 側の うしろの 相手まで 入る */
  sightRad: 2,
};

/** 手前の ボールを 見たまま、体を turn だけ 開いた 向きと、そこから 顔が それている 角度（左が プラス）。turn は -1 で 画面の 左、1 で 右へ 開ききる */
export function sideOnPose(at: Vec, ball: Vec, turn: number): { body: Vec; look: number } {
  const opened = turn * SIDE_ON.openRad;
  return { body: turnVec({ x: ball.x - at.x, y: ball.y - at.y }, opened), look: -opened };
}

export const BACK_STEP = {
  /** 両足で 踏みきって から、次に 踏みきる まで */
  periodS: 0.48,
  /** そのうち 足が 地面に ついて いる 割合 */
  planted: 0.4,
  /** これより 速く 動かすと、1回の はばが 広がりすぎて 足が 届かない */
  maxMps: 4,
};

export function backStepDuration(ids: string[], from: Record<string, Vec>, to: Record<string, Vec>): number {
  return Math.max(0, ...ids.map((id) => Math.hypot(to[id].x - from[id].x, to[id].y - from[id].y) / BACK_STEP.maxMps));
}

/** 両足で はねる 体の 高さ（-1〜1）。うく まん中で いちばん 高く、踏む まん中で いちばん しずむ */
export function backStepBounce(phase: number): number {
  return -Math.cos(2 * Math.PI * (phase - BACK_STEP.planted / 2));
}

/** 両足で はねる ときの 足の、体から 見た 進む 向きの ずれ（m）と 上げ具合（0〜1）。phase は 1 で 1回 はねる */
export function backStepFeet(phase: number, speed: number): StepFoot {
  return stepFoot(BACK_STEP, phase, speed);
}

export const SIDE_STEP = {
  /** 同じ 足が 地面に ついて から、つぎに つく まで */
  periodS: 0.56,
  /** 半分より 長くして、どちらかの 足が いつも 地面に つくように する */
  planted: 0.55,
  /** これより 速く 動かすと、よせた 足が 反対の 足と 交差する */
  maxMps: 1.3,
  /** ボールを つま先の 前へ 引き寄せる、また 蹴れる 所へ 出す のに かける 時間 */
  tuckS: 0.2,
};

/** 横へ ステップする あいだ、ボールを 蹴れる 所（0）から つま先の すぐ 前（1）へ 引き寄せる 割合。つぎに 蹴れるよう、止まる ときは 前へ もどす */
export function sideStepTuck(elapsed: number, duration: number): number {
  return ramp(elapsed, 0, SIDE_STEP.tuckS) * (1 - ramp(elapsed, duration - SIDE_STEP.tuckS, duration));
}

export function sideStepDuration(from: Vec, to: Vec): number {
  return Math.hypot(to.x - from.x, to.y - from.y) / SIDE_STEP.maxMps;
}

/** 横へ ステップする ときの 足。左右を 半周期 ずらし、開く・よせるを くり返す */
export function sideStepFeet(phase: number, speed: number): { left: StepFoot; right: StepFoot } {
  return { left: stepFoot(SIDE_STEP, phase, speed), right: stepFoot(SIDE_STEP, phase + 0.5, speed) };
}

interface StepFoot {
  along: number;
  lift: number;
}

function stepFoot({ periodS, planted }: { periodS: number; planted: number }, phase: number, speed: number): StepFoot {
  const reach = (speed * periodS * planted) / 2;
  const p = phase - Math.floor(phase);
  if (p < planted) return { along: reach * (1 - (2 * p) / planted), lift: 0 };
  const swing = (p - planted) / (1 - planted);
  return { along: reach * (2 * smooth(swing) - 1), lift: Math.sin(Math.PI * swing) };
}

const DEMO_GLANCES = [
  { from: 0.12, to: 0.48, side: -1 },
  { from: 0.48, to: 0.84, side: 1 },
];

/** お手本で、進みぐあい t の ときに 体を 開いて いる 向き */
export function demoGlance(t: number): number {
  const glance = DEMO_GLANCES.find(({ from, to }) => t > from && t < to);
  if (!glance) return 0;
  const k = (t - glance.from) / (glance.to - glance.from);
  return glance.side * smooth(Math.min(1, Math.min(k, 1 - k) / LOOK_TURN_PHASE));
}

export const DASH = { length: 0.6, gap: 0.4 };

/** 選手の 足元の 輪の ふちから 行き先の 輪の ふちまでを むすぶ 点線の、それぞれの 中心 */
export function dashCenters(from: Vec, to: Vec, fromRadius: number, toRadius: number): Vec[] {
  const total = Math.hypot(to.x - from.x, to.y - from.y);
  const room = total - fromRadius - toRadius;
  const count = Math.max(0, Math.floor((room + DASH.gap) / (DASH.length + DASH.gap)));
  const used = count * DASH.length + (count - 1) * DASH.gap;
  const start = fromRadius + (room - used) / 2 + DASH.length / 2;
  return Array.from({ length: count }, (_, i) => {
    const k = (start + i * (DASH.length + DASH.gap)) / total;
    return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
  });
}

/** 曲がって 走る 道の うち、at より 先に のこった 点線の 中心と 向き */
export function curveDashes(from: Vec, via: Vec, to: Vec, at: Vec, fromRadius: number, toRadius: number): { at: Vec; dir: Vec }[] {
  const gap = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
  const points = curveSamples(from, via, to);
  const passed = points.reduce((best, p, i) => (gap(p, at) < gap(points[best], at) ? i : best), 0);
  const dashes: { at: Vec; dir: Vec }[] = [];
  let since = 0;
  for (let i = passed + 1; i < points.length; i++) {
    since += gap(points[i], points[i - 1]);
    if (gap(points[i], to) < toRadius + DASH.length / 2) break;
    if (gap(points[i], at) < fromRadius + DASH.length / 2 || (dashes.length > 0 && since < DASH.length + DASH.gap)) continue;
    dashes.push({ at: points[i], dir: { x: points[i].x - points[i - 1].x, y: points[i].y - points[i - 1].y } });
    since = 0;
  }
  return dashes;
}
