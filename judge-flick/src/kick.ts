import type { Vec } from './types';

/** 近くへ つなぐ コンパクトな キック、遠くへ 大きく 振り抜く キック、体ごと 前へ 踏みこむ シュート */
export type KickStyle = 'short' | 'long' | 'shot';

export type KickFoot = 'right' | 'left';

/** これ以上 遠い パスは 大きく 振り抜く */
export const LONG_KICK_M = 20;

export const passStyleFor = (distance: number): KickStyle => (distance >= LONG_KICK_M ? 'long' : 'short');

/** impact は 足が ボールに 当たる 時刻。ボールは ここまで 動かない */
export const KICKS: Record<KickStyle, { impact: number }> = {
  short: { impact: 0.2 },
  long: { impact: 0.28 },
  shot: { impact: 0.28 },
};

/** 当たってから、その場に 残る 選手が 振り抜いた 足を 下ろし始めるまで */
export const FOLLOW_THROUGH_S = 0.42;
/** 走り出す 選手は 振り抜きの 途中で 切り上げる。最後まで 待つと、蹴った 姿の まま 地面を 滑る */
export const RUN_FOLLOW_THROUGH_S = 0.2;
/** 振り抜いた 姿から 立ち姿へ 戻る 時間 */
export const RECOVER_S = 0.38;

export const kickEnded = (style: KickStyle, time: number, running: boolean): boolean =>
  time >= KICKS[style].impact + (running ? RUN_FOLLOW_THROUGH_S : FOLLOW_THROUGH_S);

/** 蹴る 向きと 体の 向きの ずれが これより 小さいと、ボールは 両足の 間に あり、どちらの 足も 近いとは いえない */
const CENTERED_RAD = Math.PI / 18;

/** 選手は 体の 正面に ボールを 置いているので、蹴る 向きへ 回ると ボールは 元の 正面の 側に 残る。その側の 足で 蹴る */
export const nearFoot = (facing: Vec, dir: Vec): KickFoot => {
  const side = facing.x * dir.y - facing.y * dir.x;
  return side < -Math.sin(CENTERED_RAD) * Math.hypot(facing.x, facing.y) * Math.hypot(dir.x, dir.y) ? 'left' : 'right';
};

export const kickDirection = (from: Vec, to: Vec): Vec | null => {
  const dir = { x: to.x - from.x, y: to.y - from.y };
  return Math.hypot(dir.x, dir.y) > 1e-3 ? dir : null;
};
