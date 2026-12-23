import type { Vec } from './types';

/** 足の 内側で 押し出す サイドキックと、足の甲で 振り抜く インステップキック */
export type KickStyle = 'side' | 'instep';

/** これより 遠くへ 蹴る パスは、足の 内側では 届かない */
export const LONG_KICK_M = 20;

export const kickStyleFor = (distance: number): KickStyle => (distance >= LONG_KICK_M ? 'instep' : 'side');

/**
 * 立ち姿からの ずれ（ラジアン。drop と step だけ m）。
 * swing は 前、lean は 後ろ、toe は つま先を 上げる 向き、turnout・yaw・twist は 左回りが 正、open・tilt は 左へ 倒れる 向きが 正
 */
const JOINTS = [
  'yaw', 'pitch', 'drop', 'step',
  'lean', 'twist', 'tilt', 'nod',
  'swing', 'open', 'turnout', 'knee', 'toe',
  'leftArm', 'leftRaise', 'rightArm', 'rightRaise', 'elbow',
] as const;
export type KickPose = Record<(typeof JOINTS)[number], number>;

interface KickKey {
  at: number;
  pose: Partial<KickPose>;
}

interface KickMotion {
  /** 足が ボールに 当たる 時刻。ボールは ここまで 動かない */
  impact: number;
  /** 軸足を 地面から はなし始める 時刻 */
  release: number;
  keys: KickKey[];
}

export const KICKS: Record<KickStyle, KickMotion> = {
  side: {
    impact: 0.2,
    release: 0.36,
    keys: [
      { at: 0, pose: {} },
      { at: 0.12, pose: { yaw: -0.25, drop: 0.05, step: 0.3, lean: -0.12, twist: 0.1, tilt: 0.06, nod: -0.25, swing: -0.5, open: 0.12, turnout: -0.9, knee: 0.75, toe: 0.2, leftArm: 0.25, leftRaise: -0.6, rightArm: -0.15, rightRaise: 0.35, elbow: 0.3 } },
      { at: 0.2, pose: { yaw: -0.1, drop: 0.06, step: 0.12, lean: -0.14, twist: 0.05, tilt: 0.1, nod: -0.3, swing: -0.08, open: 0.3, turnout: -1.3, knee: 0.6, toe: 0.25, leftArm: 0.05, leftRaise: -0.65, rightArm: -0.3, rightRaise: 0.4, elbow: 0.3 } },
      { at: 0.32, pose: { yaw: 0.15, drop: 0.03, step: 0, lean: -0.1, twist: -0.1, tilt: 0.08, nod: -0.1, swing: 0.8, open: 0.2, turnout: -1.2, knee: 0.15, toe: 0.2, leftArm: -0.3, leftRaise: -0.45, rightArm: 0.1, rightRaise: 0.35, elbow: 0.3 } },
      { at: 0.62, pose: {} },
    ],
  },
  instep: {
    impact: 0.28,
    release: 0.5,
    keys: [
      { at: 0, pose: {} },
      { at: 0.18, pose: { yaw: -0.6, pitch: 0.1, drop: 0.1, step: 0.45, lean: 0.22, twist: -0.35, tilt: 0.2, nod: -0.3, swing: -0.8, open: 0.15, turnout: -0.2, knee: 1.7, toe: -0.4, leftArm: -0.3, leftRaise: -1.5, rightArm: -0.6, rightRaise: 0.5, elbow: 0.35 } },
      { at: 0.28, pose: { yaw: 0.1, pitch: 0.12, drop: 0.08, step: 0.18, lean: -0.05, twist: 0, tilt: 0.28, nod: -0.4, swing: 0.15, open: 0.02, turnout: -0.15, knee: 0.6, toe: -0.6, leftArm: 0.2, leftRaise: -1.3, rightArm: -0.7, rightRaise: 0.7, elbow: 0.35 } },
      { at: 0.42, pose: { yaw: 0.6, pitch: 0.2, drop: 0, step: -0.1, lean: -0.55, twist: 0.35, tilt: 0.15, nod: 0.1, swing: 1.75, open: -0.1, turnout: 0, knee: 0.15, toe: -0.5, leftArm: 1, leftRaise: -0.5, rightArm: -0.9, rightRaise: 0.6, elbow: 0.5 } },
      { at: 0.9, pose: {} },
    ],
  },
};

export const kickDuration = (style: KickStyle): number => KICKS[style].keys.at(-1)!.at;

/** 区間ごとに 緩急を つけると 当たる 瞬間に 足が 止まって見えるため、前後の キーから 速さを 決めて つなぐ */
export function kickPose(style: KickStyle, time: number): KickPose {
  const { keys } = KICKS[style];
  const last = keys.length - 1;
  const t = Math.min(Math.max(time, 0), keys[last].at);
  const i = keys.findIndex((_, n) => n + 1 === last || keys[n + 1].at > t);
  const span = keys[i + 1].at - keys[i].at;
  const k = (t - keys[i].at) / span;
  const value = (n: number, joint: keyof KickPose) => keys[n].pose[joint] ?? 0;
  const slope = (n: number, joint: keyof KickPose) =>
    n === 0 || n === last ? 0 : (value(n + 1, joint) - value(n - 1, joint)) / (keys[n + 1].at - keys[n - 1].at);
  const at = (joint: keyof KickPose) =>
    (1 + 2 * k) * (1 - k) ** 2 * value(i, joint) +
    k * (1 - k) ** 2 * span * slope(i, joint) +
    k * k * (3 - 2 * k) * value(i + 1, joint) +
    k * k * (k - 1) * span * slope(i + 1, joint);
  return Object.fromEntries(JOINTS.map((joint) => [joint, at(joint)])) as KickPose;
}

export const kickDirection = (from: Vec, to: Vec): Vec | null => {
  const dir = { x: to.x - from.x, y: to.y - from.y };
  return Math.hypot(dir.x, dir.y) > 1e-3 ? dir : null;
};
