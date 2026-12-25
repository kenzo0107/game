import { distanceToSegment } from './motion';
import type { ActionOption, Beat, DecisionRecord, Flick, Grade, Stage, Vec } from './types';

export const GOAL = { y: 52.5, halfWidth: 3.66 };
export const MAX_AIM_ERROR_DEG = 30;
export const METERS_PER_POWER = 9;
export const PASS_RANGE_RATIO = { min: 0.5, max: 3 };
export const PASS_OVERSHOOT_ALLOWANCE_M = 22;
export const AIM_MIN_M = 4;
export const AIM_M_PER_SCREEN = 40;
export const SHOT_MIN_POWER = 1.3;
/** 足を 伸ばせば 届く きょり。シュートが これより 近くを 通ると DF に 当たる */
export const SHOT_BLOCK_M = 1.2;
/** 左右の 足は 正反対に あり まちがえようが ないため、ほかの ねらいより 広く 受け付ける */
export const FOOT_AIM_ERROR_DEG = 75;
export const FOOT_MARK_M = 2.2;
export const HOLD_MS = 450;
export const GRADE_POINTS: Record<Grade, number> = { cool: 5, good: 3, ok: 1, risky: 0 };

export function angleBetween(a: Vec, b: Vec): number {
  const la = Math.hypot(a.x, a.y);
  const lb = Math.hypot(b.x, b.y);
  if (la === 0 || lb === 0) return 180;
  const cos = (a.x * b.x + a.y * b.y) / (la * lb);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

export function goalLineX(from: Vec, dir: Vec): number | null {
  if (dir.y <= 0) return null;
  return from.x + (dir.x * (GOAL.y - from.y)) / dir.y;
}

export function actorOf(beat: Beat): string {
  return beat.mover ?? beat.holder;
}

/** 最初から ボールを 持つ 選手が 向く、コーンで かこんだ 枠の 内側。足元の ボールの ほうを 向かせると 向きが 決まらない */
export function startFacing({ beats, start, kickFrom, cones }: Stage): Vec | null {
  if (kickFrom || !cones?.length) return null;
  const { positions, holder } = beats[start];
  const sum = (axis: 'x' | 'y') => cones.reduce((total, cone) => total + cone[axis], 0);
  return { x: sum('x') / cones.length - positions[holder].x, y: sum('y') / cones.length - positions[holder].y };
}

export function isDefending(stage: Stage, beat: Beat): boolean {
  return stage.players.some((p) => p.id === beat.holder && p.team === 'away');
}

export function passTarget(option: ActionOption, positions: Record<string, Vec>): Vec {
  return option.space ?? positions[option.to!];
}

/** 選択肢を 選ぶのに なぞる べき 向き */
function aimDir(option: ActionOption, beat: Beat, dir: Vec): Vec | null {
  const holder = beat.positions[beat.holder];
  if (option.kind === 'support' && option.spot) {
    const mover = beat.positions[actorOf(beat)];
    return { x: option.spot.x - mover.x, y: option.spot.y - mover.y };
  }
  if (option.kind === 'shoot') {
    const x = goalLineX(holder, dir);
    if (x !== null && Math.abs(x) < GOAL.halfWidth) return dir;
    // ゴールを外れた向きでも シュートとして蹴らせ、外れたことを結果で見せるため、近い方のポストからの角度ずれで判定する
    return { x: Math.sign(x ?? dir.x) * GOAL.halfWidth - holder.x, y: GOAL.y - holder.y };
  }
  if (option.kind === 'pass' && option.to) {
    const target = passTarget(option, beat.positions);
    return { x: target.x - holder.x, y: target.y - holder.y };
  }
  return option.dir ?? null;
}

function aimError(option: ActionOption, beat: Beat, dir: Vec): number {
  const target = aimDir(option, beat, dir);
  return target ? angleBetween(dir, target) : 180;
}

function closest(options: ActionOption[], beat: Beat, dir: Vec, maxError = MAX_AIM_ERROR_DEG): ActionOption | null {
  let best: ActionOption | null = null;
  let bestError = maxError;
  for (const option of options) {
    const error = aimError(option, beat, dir);
    if (error <= bestError) {
      best = option;
      bestError = error;
    }
  }
  return best;
}

export const picksFoot = (beat: Beat): boolean => beat.options.some((o) => o.foot);

export interface FootMark {
  at: Vec;
  foot: 'left' | 'right';
  /** 印から 見て、文字を 置く 画面の 向き */
  label: Vec;
}

// 上下に ならぶ 印の 文字を 真下に 置くと、受ける 選手や 寄せる 相手の 体に 重なるため、横へ 出す
export function footMarks(beat: Beat): FootMark[] {
  const { x, y } = beat.positions[beat.holder];
  return beat.options.flatMap(({ foot, dir }) => {
    if (!foot || !dir) return [];
    const k = FOOT_MARK_M / Math.hypot(dir.x, dir.y);
    return [{ at: { x: x + dir.x * k, y: y + dir.y * k }, foot, label: Math.abs(dir.x) > Math.abs(dir.y) ? { x: 0, y: 1 } : { x: Math.sign(dir.x) || 1, y: 0 } }];
  });
}

export const FOOT_NAME = { left: '左足', right: '右足' };

// 止めずに離したドリブルや 止めてから離したパスも受け付けるため、操作で決めた候補で外れたら もう一方も試す
export function matchOption(beat: Beat, flick: Flick): ActionOption | null {
  const supports = beat.options.filter((o) => o.kind === 'support');
  if (supports.length > 0) return closest(supports, beat, flick.dir);
  const touches = beat.options.filter((o) => o.kind === 'touch');
  if (touches.length > 0) return closest(touches, beat, flick.dir, picksFoot(beat) || beat.opensTo ? FOOT_AIM_ERROR_DEG : MAX_AIM_ERROR_DEG);
  const carries = beat.options.filter((o) => o.kind === 'dribble');
  const kicks = beat.options.filter((o) => o.kind === 'pass' || o.kind === 'shoot');
  const [first, second] = flick.dribble ? [carries, kicks] : [kicks, carries];
  return closest(first, beat, flick.dir) ?? closest(second, beat, flick.dir);
}

/** 指を 止めている 長さ（0〜1）。1 で ドリブルに 変わる。止めても ドリブルに ならない 向きでは null */
export function holdProgress(beat: Beat, dir: Vec, stillMs: number): number | null {
  const flick = { dir, power: 1 };
  if (matchOption(beat, { ...flick, dribble: true })?.kind !== 'dribble') return null;
  if (matchOption(beat, { ...flick, dribble: false })?.kind === 'dribble') return 1;
  return Math.min(1, Math.max(0, stillMs / HOLD_MS));
}

// 止めた あとの 指の ふるえや ねらいの 微調整で パスへ 戻ると、どちらに なるか 読めないため、ドリブルできる 向きの あいだは 続ける。
// ドリブルしか ない 向きを 通っただけで 続けると、止めていないのに パスを 出せなくなるため、実際に 止めた ときだけ 始める
export function holdsDribble(beat: Beat, dir: Vec, stillMs: number, holding: boolean): boolean {
  return holdProgress(beat, dir, stillMs) !== null && (holding || stillMs >= HOLD_MS);
}

// 走る 選手を 動かす 場面で ずれた ねらいを 失敗に すると、動かして いない ボールの 選手が 変な 方へ パスを 出してしまうため、やり直させる
// 足や 止める 向きを 選ぶ 場面は まだ ボールに ふれて いないため、ずれた ねらいで ボールを 蹴り出さず、同じく やり直させる
export function missesRun(beat: Beat, flick: Flick): boolean {
  return (beat.mover !== undefined || picksFoot(beat) || (beat.opensTo !== undefined && beat.options.some((o) => o.kind === 'touch'))) && matchOption(beat, flick) === null;
}

const AIM_NAME: Record<ActionOption['kind'], string> = { support: '動く 先', pass: '味方', shoot: 'ゴール', dribble: '運べる ほう', touch: '止められる ほう' };

/** どの 選択肢にも 当たらなかった ときに、いちばん 近い ものから どちらへ ずれたか */
export function missReason(beat: Beat, dir: Vec): string {
  const [nearest] = [...beat.options].sort((a, b) => aimError(a, beat, dir) - aimError(b, beat, dir));
  const name = nearest.kind === 'pass' && nearest.space ? 'スペース' : AIM_NAME[nearest.kind];
  const target = aimDir(nearest, beat, dir);
  if (!target || angleBetween(dir, target) >= 90) return `${name}と ちがう ほうへ なぞった`;
  const size = Math.hypot(dir.x, dir.y);
  const targetSize = Math.hypot(target.x, target.y);
  const x = dir.x / size - target.x / targetSize;
  const y = dir.y / size - target.y / targetSize;
  const side = Math.abs(x) > Math.abs(y) ? (x > 0 ? '右' : '左') : y > 0 ? '上' : '下';
  return `なぞった 向きが ${name}より ${side}に ずれた`;
}

export function aimReach(lengthPx: number, screenPx: number): number {
  return AIM_MIN_M + (lengthPx / screenPx) * AIM_M_PER_SCREEN;
}

export function flickPower(lengthPx: number, screenPx: number): number {
  return aimReach(lengthPx, screenPx) / METERS_PER_POWER;
}

export type PassQuality = 'ok' | 'weak' | 'strong';

export function passQuality(distance: number, power: number): PassQuality {
  const range = power * METERS_PER_POWER;
  if (range < distance * PASS_RANGE_RATIO.min) return 'weak';
  // 短いパスを 倍率だけで判定すると、ふつうの強さで はじいても 強すぎに なるため、距離に 余裕の幅を 足した方とも比べる
  if (range > Math.max(distance * PASS_RANGE_RATIO.max, distance + PASS_OVERSHOOT_ALLOWANCE_M)) return 'strong';
  return 'ok';
}

export function shotBlocker(from: Vec, dir: Vec, defenders: Vec[]): Vec | null {
  const x = goalLineX(from, dir);
  if (x === null) return null;
  const goal = { x, y: GOAL.y };
  return defenders.find((d) => distanceToSegment(d, from, goal) <= SHOT_BLOCK_M) ?? null;
}

export function cornerShot(from: Vec, keeper: Vec | null, defenders: Vec[] = []): Vec {
  const away = keeper && keeper.x > 0 ? -1 : 1;
  const corners = [away, -away].map((side) => ({ x: side * (GOAL.halfWidth - 0.9) - from.x, y: GOAL.y - from.y }));
  return corners.find((dir) => !shotBlocker(from, dir, defenders)) ?? corners[0];
}

export type ShotOutcome = 'goal' | 'saved' | 'wide' | 'weak' | 'blocked';

export function shotOutcome(from: Vec, dir: Vec, power: number, keeper: Vec, defenders: Vec[] = []): ShotOutcome {
  const x = goalLineX(from, dir);
  if (x === null || Math.abs(x) > GOAL.halfWidth - 0.25) return 'wide';
  if (shotBlocker(from, dir, defenders)) return 'blocked';
  if (power < SHOT_MIN_POWER) return 'weak';
  const reach = (power > 3 ? 1.1 : 1.6) + Math.max(0, GOAL.y - from.y - 12) / 20;
  return Math.abs(x - keeper.x) < reach ? 'saved' : 'goal';
}

export function hasHidden(beat: Beat): boolean {
  return (beat.hidden?.left?.length ?? 0) + (beat.hidden?.right?.length ?? 0) > 0;
}

const UNSCANNED: Partial<Record<Grade, Grade>> = { cool: 'good', good: 'ok' };

export function gradeWithScan(grade: Grade, beat: Beat, scanned: boolean): Grade {
  return hasHidden(beat) && !scanned ? (UNSCANNED[grade] ?? grade) : grade;
}

export function scoreOf(records: DecisionRecord[]): number {
  return records.reduce((sum, r) => sum + GRADE_POINTS[r.grade], 0);
}

export function starsFor(records: DecisionRecord[], success: boolean): number {
  if (!success || records.length === 0) return 0;
  const ratio = scoreOf(records) / (records.length * GRADE_POINTS.good);
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.6) return 2;
  return 1;
}

export const GUIDE_AFTER_FAILS = 2;
export const GUIDE_EXTRA_TIME = 3;

export interface Guide {
  kind: ActionOption['kind'];
  dir: Vec;
  length: number;
  lookSides: ('left' | 'right')[];
}

export function guideFor(beat: Beat, keeper: Vec | null, defenders: Vec[] = []): Guide | null {
  const option = (['cool', 'good', 'ok'] as const).map((g) => beat.options.find((o) => o.grade === g)).find(Boolean);
  if (!option) return null;
  const holder = beat.positions[beat.holder];
  const lookSides = (['left', 'right'] as const).filter((side) => (beat.hidden?.[side]?.length ?? 0) > 0);
  if (option.kind === 'support' && option.spot) {
    const mover = beat.positions[actorOf(beat)];
    const dir = { x: option.spot.x - mover.x, y: option.spot.y - mover.y };
    return { kind: option.kind, dir, length: Math.max(1.5, Math.hypot(dir.x, dir.y) - 1), lookSides };
  }
  if (option.kind === 'pass' && option.to) {
    const target = passTarget(option, beat.positions);
    const dir = { x: target.x - holder.x, y: target.y - holder.y };
    return { kind: option.kind, dir, length: Math.min(30, Math.hypot(dir.x, dir.y) - 1.5), lookSides };
  }
  if (option.kind === 'shoot') {
    const dir = cornerShot(holder, keeper, defenders);
    return { kind: option.kind, dir, length: Math.min(30, Math.hypot(dir.x, dir.y) - 1), lookSides };
  }
  return { kind: option.kind, dir: option.dir ?? { x: 0, y: 1 }, length: 6, lookSides };
}
