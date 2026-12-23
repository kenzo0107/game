import { curvePoint, lerpVec, smooth } from './motion';
import type { Vec } from './types';

/** 相手が 足を 出せば 届く きょり。ここまで ひきつけた しゅん間に ぬく */
export const STRIKE_GAP_M = 2.2;
/** ねらう しゅん間へ 近づく あいだの、動きの 速さ */
export const DUEL_SLOW = 0.35;
/** 円が 縮みはじめてから ぴったりに なるまでの 秒数 */
export const DUEL_LEAD_S = 1.1;
/** ぴったりから 前後に ずれても 成功に する 秒数 */
export const TAP_WINDOW_S = 0.25;

const SAMPLES = 200;

export interface Path {
  from: Vec;
  via?: Vec;
  to: Vec;
}

const along = ({ from, via, to }: Path, t: number): Vec => (via ? curvePoint(from, via, to, smooth(t)) : lerpVec(from, to, smooth(t)));

/** 運ぶ 選手が 相手の 足の 届く きょりに 入る、動きの 進みぐあい（0〜1） */
export function strikeAt(runner: Path, rival: Path): number {
  for (let i = 0; i <= SAMPLES; i++) {
    const a = along(runner, i / SAMPLES);
    const b = along(rival, i / SAMPLES);
    if (Math.hypot(a.x - b.x, a.y - b.y) <= STRIKE_GAP_M) return i / SAMPLES;
  }
  throw new Error('1対1 の 相手に 近づかない 動きに なっている');
}

/** motionLeft は、ねらう しゅん間までに 残っている 動きの 秒数 */
export function duelRate(motionLeft: number): number {
  return motionLeft <= DUEL_LEAD_S * DUEL_SLOW ? DUEL_SLOW : 1;
}

/** ねらう しゅん間からの ずれを、画面を 見ている 人の 秒数で 返す。早いと マイナス */
export function tapOffset(motionLeft: number): number {
  return -motionLeft / DUEL_SLOW;
}

export function judgeTap(offsetS: number): 'early' | 'just' | 'late' {
  if (offsetS < -TAP_WINDOW_S) return 'early';
  return offsetS > TAP_WINDOW_S ? 'late' : 'just';
}
