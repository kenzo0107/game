import type { ActionOption, Beat, DecisionRecord, Flick, Grade, Vec } from './types';

export const GOAL = { y: 52.5, halfWidth: 3.66 };
export const MAX_AIM_ERROR_DEG = 30;
export const METERS_PER_POWER = 9;
export const PASS_RANGE_RATIO = { min: 0.5, max: 3 };
export const PASS_OVERSHOOT_ALLOWANCE_M = 22;
export const AIM_MIN_M = 4;
export const AIM_M_PER_SCREEN = 40;
export const SHOT_MIN_POWER = 1.3;
export const GRADE_POINTS: Record<Grade, number> = { good: 3, ok: 1, risky: 0 };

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

function aimError(option: ActionOption, beat: Beat, dir: Vec): number {
  const holder = beat.positions[beat.holder];
  if (option.kind === 'shoot') {
    const x = goalLineX(holder, dir);
    if (x !== null && Math.abs(x) < GOAL.halfWidth) return 0;
    // ゴールを外れた向きでも シュートとして蹴らせ、外れたことを結果で見せるため、近い方のポストからの角度ずれで判定する
    const post = { x: Math.sign(x ?? dir.x) * GOAL.halfWidth - holder.x, y: GOAL.y - holder.y };
    return angleBetween(dir, post);
  }
  if (option.kind === 'pass' && option.to) {
    const target = beat.positions[option.to];
    return angleBetween(dir, { x: target.x - holder.x, y: target.y - holder.y });
  }
  return option.dir ? angleBetween(dir, option.dir) : 180;
}

function closest(options: ActionOption[], beat: Beat, dir: Vec): ActionOption | null {
  let best: ActionOption | null = null;
  let bestError = MAX_AIM_ERROR_DEG;
  for (const option of options) {
    const error = aimError(option, beat, dir);
    if (error <= bestError) {
      best = option;
      bestError = error;
    }
  }
  return best;
}

// 止めずに離したドリブルや 止めてから離したパスも受け付けるため、操作で決めた候補で外れたら もう一方も試す
export function matchOption(beat: Beat, flick: Flick): ActionOption | null {
  const touches = beat.options.filter((o) => o.kind === 'touch');
  if (touches.length > 0) return closest(touches, beat, flick.dir);
  const carries = beat.options.filter((o) => o.kind === 'dribble');
  const kicks = beat.options.filter((o) => o.kind === 'pass' || o.kind === 'shoot');
  const [first, second] = flick.dribble ? [carries, kicks] : [kicks, carries];
  return closest(first, beat, flick.dir) ?? closest(second, beat, flick.dir);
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

export type ShotOutcome = 'goal' | 'saved' | 'wide' | 'weak';

export function shotOutcome(from: Vec, dir: Vec, power: number, keeper: Vec): ShotOutcome {
  const x = goalLineX(from, dir);
  if (x === null || Math.abs(x) > GOAL.halfWidth - 0.25) return 'wide';
  if (power < SHOT_MIN_POWER) return 'weak';
  const reach = (power > 3 ? 1.1 : 1.6) + Math.max(0, GOAL.y - from.y - 12) / 20;
  return Math.abs(x - keeper.x) < reach ? 'saved' : 'goal';
}

export function hasHidden(beat: Beat): boolean {
  return (beat.hidden?.left?.length ?? 0) + (beat.hidden?.right?.length ?? 0) > 0;
}

export function gradeWithScan(grade: Grade, beat: Beat, scanned: boolean): Grade {
  return grade === 'good' && hasHidden(beat) && !scanned ? 'ok' : grade;
}

export function decisionPoints(grade: Grade, option: ActionOption | null): { points: number; multiplier: number } {
  const multiplier = grade === 'risky' ? 1 : (option?.multiplier ?? 1);
  return { points: GRADE_POINTS[grade] * multiplier, multiplier };
}

export function scoreOf(records: DecisionRecord[]): number {
  return records.reduce((sum, r) => sum + r.points, 0);
}

export function pointsOf(records: DecisionRecord[]): number {
  return records.reduce((sum, r) => sum + GRADE_POINTS[r.grade], 0);
}

export function starsFor(records: DecisionRecord[], success: boolean): number {
  if (!success || records.length === 0) return 0;
  const ratio = pointsOf(records) / (records.length * GRADE_POINTS.good);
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

export function guideFor(beat: Beat, keeper: Vec | null): Guide | null {
  const option = beat.options.find((o) => o.grade === 'good');
  if (!option) return null;
  const holder = beat.positions[beat.holder];
  const lookSides = (['left', 'right'] as const).filter((side) => (beat.hidden?.[side]?.length ?? 0) > 0);
  if (option.kind === 'pass' && option.to) {
    const target = beat.positions[option.to];
    const dir = { x: target.x - holder.x, y: target.y - holder.y };
    return { kind: option.kind, dir, length: Math.min(30, Math.hypot(dir.x, dir.y) - 1.5), lookSides };
  }
  if (option.kind === 'shoot') {
    const cornerX = (keeper && keeper.x > 0 ? -1 : 1) * (GOAL.halfWidth - 0.9);
    const dir = { x: cornerX - holder.x, y: GOAL.y - holder.y };
    return { kind: option.kind, dir, length: Math.min(30, Math.hypot(dir.x, dir.y) - 1), lookSides };
  }
  return { kind: option.kind, dir: option.dir ?? { x: 0, y: 1 }, length: 6, lookSides };
}
