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

/** 飛びこんで 頭で 打つ シュート。reach は 飛ぶ 前の 足元から、頭が ボールに 当たる 所までの きょり */
export const DIVE = { impact: 0.36, land: 0.72, stop: 1, rise: 1.15, end: 1.75, ballHeight: 1.2, reach: 3 };

/** 飛びこむ あいだの 体の かたむき（rad）・浮き・前へ 進んだ きょり（m） */
const DIVE_POSE = [
  { at: 0, pitch: 0, lift: 0, travel: 0 },
  { at: DIVE.impact, pitch: 1.36, lift: 0.85, travel: 0.8 },
  { at: DIVE.land, pitch: 1.6, lift: 0.17, travel: 2 },
  { at: DIVE.stop, pitch: 1.57, lift: 0.17, travel: 2.5 },
  { at: DIVE.rise, pitch: 1.57, lift: 0.17, travel: 2.5 },
  // 足を 軸に 起こすと 体が うしろへ 引き戻されて 見えるため、起きながら 足を 腰の 下まで 進める
  { at: DIVE.end, pitch: 0, lift: 0, travel: 3.8 },
];

export function divePose(time: number): { pitch: number; lift: number; travel: number } {
  const now = Math.min(time, DIVE.end);
  const i = Math.max(1, DIVE_POSE.findIndex((k) => k.at >= now));
  const [a, b] = [DIVE_POSE[i - 1], DIVE_POSE[i]];
  const t = (now - a.at) / (b.at - a.at);
  const mix = (key: 'pitch' | 'lift' | 'travel') => a[key] + (b[key] - a[key]) * t;
  return { pitch: mix('pitch'), lift: mix('lift'), travel: mix('travel') };
}

export type StrikeStyle = KickStyle | 'header';

export const impactOf = (style: StrikeStyle): number => (style === 'header' ? DIVE.impact : KICKS[style].impact);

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
