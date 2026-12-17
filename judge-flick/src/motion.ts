import type { Vec } from './types';

/** パスが 通ったのに、相手が ボールに 触れられる きょりを 横切ると 矛盾して見える きょり */
export const PASS_CLEARANCE_M = 1.6;
/** 蹴った直後は、ボールを持つ選手へ寄せていた相手が すぐそばにいるのが自然なので比べない */
const PRESS_PHASE = 0.15;
const ARRIVAL_PHASE = 0.97;
const SAMPLES = 100;

export const smooth = (t: number) => t * t * (3 - 2 * t);

export const ballProgress = (t: number) => 1 - (1 - t) * (1 - t) * 0.35 - (1 - t) * 0.65;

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
