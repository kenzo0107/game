import { GOAL } from './judge';
import type { Vec } from './types';

export const NET_DEPTH_M = 2;
export const BALL_RADIUS = 0.3;
const GRAVITY = 9.8;
const NET_SPRING = 324;
/** 網は のびて 勢いを 吸う。止める ときと 同じ 強さで 押し返すと、ボールが ゴールの 外まで 戻る */
const NET_RETURN = 0.02;
const NET_DAMPING = 22;
/** 網が のびるほど ボールを 強く つかむ。一定に すると、ポスト際を かすめた だけの ボールが 奥まで 届かない */
const NET_GRIP_PER_M = 30;
const BOUNCE = 0.5;
const BOUNCE_MIN_MPS = 0.6;
const BOUNCE_GRIP = 0.7;
const ROLL_DECEL = 2.5;
/** これより 速い ボールを そのまま 受けると、網が のびすぎ、戻りの 勢いで ゴールの 外まで 出てしまう */
const MAX_ENTRY_MPS = 22;
const STEP_S = 1 / 240;

/** ゴールラインを こえた ボール。depth は ラインから 奥への きょり、height は 地面に ある ときを 0 とする */
export interface GoalBall {
  x: number;
  depth: number;
  height: number;
  vx: number;
  vDepth: number;
  vHeight: number;
}

export const shotHeight = (power: number) => Math.min(1.5, 0.5 + power * 0.3);

export function enterGoal(x: number, height: number, dir: Vec, speed: number): GoalBall {
  const entry = Math.min(MAX_ENTRY_MPS, speed);
  return { x, depth: 0, height, vx: dir.x * entry, vDepth: dir.y * entry, vHeight: 0 };
}

export function netPush({ x, depth }: Pick<GoalBall, 'x' | 'depth'>): { x: number; depth: number } {
  return {
    x: Math.sign(x) * Math.max(0, Math.abs(x) + BALL_RADIUS - GOAL.halfWidth),
    depth: Math.max(0, depth + BALL_RADIUS - NET_DEPTH_M),
  };
}

function netAccel(push: number, v: number): number {
  if (push === 0) return 0;
  const returning = push * v < 0;
  const accel = (-NET_SPRING * push - NET_DAMPING * v) * (returning ? NET_RETURN : 1);
  // 網は 押し返すだけで、はなれていく ボールを 引きとめない
  return push > 0 ? Math.min(0, accel) : Math.max(0, accel);
}

function step(b: GoalBall, dt: number): void {
  const push = netPush(b);
  b.vx += netAccel(push.x, b.vx) * dt;
  b.vDepth += netAccel(push.depth, b.vDepth) * dt;
  const stretch = Math.hypot(push.x, push.depth);
  if (stretch > 0) {
    const grip = Math.exp(-NET_GRIP_PER_M * stretch * dt);
    b.vHeight *= grip;
    if (push.x === 0) b.vx *= grip;
    if (push.depth === 0) b.vDepth *= grip;
  }
  b.vHeight -= GRAVITY * dt;
  b.x += b.vx * dt;
  b.depth += b.vDepth * dt;
  b.height += b.vHeight * dt;
  if (b.height > 0) return;
  b.height = 0;
  if (-b.vHeight > BOUNCE_MIN_MPS) {
    b.vHeight *= -BOUNCE;
    b.vx *= BOUNCE_GRIP;
    b.vDepth *= BOUNCE_GRIP;
    return;
  }
  b.vHeight = 0;
  const speed = Math.hypot(b.vx, b.vDepth);
  const keep = speed > 0 ? Math.max(0, speed - ROLL_DECEL * dt) / speed : 0;
  b.vx *= keep;
  b.vDepth *= keep;
}

/** 網の ばねは 固いので、画面の 1コマより 細かく 刻んで 進める */
export function advanceInGoal(ball: GoalBall, dt: number): GoalBall {
  const next = { ...ball };
  const steps = Math.ceil(dt / STEP_S);
  for (let i = 0; i < steps; i++) step(next, dt / steps);
  return next;
}
