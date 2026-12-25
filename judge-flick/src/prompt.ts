import { footMarks, picksFoot, type Guide } from './judge';
import { shotOnly } from './stages';
import type { Beat, Vec } from './types';

/** 動かす 選手の そばに 出す、つぎに する こと（act）と 指の 動かし方（how） */
export interface Prompt {
  act: string;
  how: string;
}

const GUIDED: Record<Guide['kind'], string> = { pass: 'なぞって はなす', shoot: 'なぞって はなす', dribble: 'なぞって 止める', touch: 'フリック', support: 'なぞって はなす' };

// どの 選択が 良いかは 自分で 考えて ほしいので、選べる ことだけを 書き、答えに なる 行き先は 書かない
/** 足の 印から 文字の 中心までの きょり */
const FOOT_LABEL_PX = { x: 44, y: 20 };

export function promptFor(beat: Beat, guide: Guide | null): Prompt | null {
  if (guide) return { act: '緑の 矢印の ほうへ！', how: GUIDED[guide.kind] };
  if (beat.mover) {
    // 行き先が 1つなら 選ぶ ことが なく、画面の 印だけで 伝わるため、ことばは 出さない
    if (beat.options.filter((o) => o.spot).length === 1) return null;
    return { act: 'どっちに いく？', how: 'いきたい ほうへ なぞる' };
  }
  const authored = beat.options.filter((o) => !o.implicit);
  const kinds = new Set((authored.length > 0 ? authored : beat.options).map((o) => o.kind));
  if (picksFoot(beat)) return { act: 'どっちの 足で 止める？', how: '足の ほうへ フリック' };
  if (kinds.has('touch')) return { act: 'どっちへ 止める？', how: '止めたい ほうへ フリック' };
  if (beat.header) return { act: '飛びこめ！', how: 'ゴールへ なぞる' };
  if (shotOnly(beat)) return { act: 'シュート！', how: 'ゴールへ なぞる' };
  if (beat.throwIn) return { act: 'だれに 投げる？', how: '味方へ なぞって はなす' };
  const names = ([['pass', 'パス？'], ['dribble', 'ドリブル？'], ['shoot', 'シュート？']] as const).filter(([kind]) => kinds.has(kind)).map(([, name]) => name);
  if (names.length > 1) return { act: names.join(' '), how: kinds.has('dribble') ? 'ドリブルは なぞって 止める' : 'ねらう ほうへ なぞる' };
  if (kinds.has('dribble')) return { act: 'どこへ 運ぶ？', how: 'なぞって 止めて 待つ' };
  if (authored.length > 0 && authored.every((o) => o.space)) return { act: 'スペースが あいている！', how: '出したい ほうへ なぞって はなす' };
  return { act: 'だれに パス？', how: '味方へ なぞって はなす' };
}

export function scanPrompt(sides: ('left' | 'right')[], guided: boolean, practice: boolean): Prompt {
  if (guided && sides.length > 0) return { act: `${sides.map((s) => (s === 'left' ? '◀ 左' : '右 ▶')).join('と ')}を 見よう！`, how: '見る ほうへ スワイプ' };
  return { act: 'この 選手の 左右を 見よう！', how: practice ? '左右に スワイプ（待ってるよ）' : 'ボールが 来る 前に スワイプ' };
}

export function glancePrompt(unseen: ('left' | 'right')[], waits: boolean): Prompt {
  const act = unseen.length > 1 ? '◀ 左と 右 ▶を たしかめて！' : unseen[0] === 'left' ? '◀ 左も たしかめて！' : '右 ▶も たしかめて！';
  return { act, how: waits ? '左右に フリック（待ってるよ）' : '着く 前に 左右に フリック' };
}

export function duelPrompt(now: boolean): Prompt {
  return now ? { act: '今だ！ タップ！', how: '' } : { act: 'ひきつけて…', how: '相手が 足を 出したら タップ' };
}

export type Side = 'below' | 'left' | 'right' | 'above';

export interface Obstacle {
  at: Vec;
  radius: number;
  weight: number;
}

export interface BubbleScene {
  feet: Vec;
  head: Vec;
  /** 足元の 輪の 半径（px） */
  ring: number;
  /** 足元の 下に 名札が 出ている ときの、名札の 高さ（px） */
  tag: number;
  size: { w: number; h: number };
  area: { left: number; top: number; right: number; bottom: number };
  /** かくしては いけない もの */
  avoid: Obstacle[];
}

const GAP = 12;
const EDGE = 8;
const CLEAR = 10;
/** 今の 側が これ以上 悪く ならない かぎり 動かさない。カメラが 動く たびに 行ったり 来たり すると 読めない */
const SWITCH_COST = 0.5;
const SHIFT_COST = 0.1;
const TARGET_COST = 6;
const ACTOR_COST = 100;
/** ずらしても 選手の そばに 見える よう、文字の 端を 選手に かける 幅 */
const OVERLAP = 16;
/** 動かす 選手の 輪に 対する、行き先の 輪の 大きさ */
const SPOT_RATIO = 0.6;
const PLAYER_TOP_M = 2.5;

export interface BubblePlace {
  side: Side;
  /** 選手の 真上・真下・真横から ずらした 向き */
  shift: -1 | 0 | 1;
  x: number;
  y: number;
}

export function placeBubble(s: BubbleScene, current: Pick<BubblePlace, 'side' | 'shift'> | null): BubblePlace {
  const { w, h } = s.size;
  // 体の 高さに 合わせると、奥の となりの 選手を 指して 見える
  const middle = s.feet.y - h / 2;
  const spots: Record<Side, Vec> = {
    below: { x: s.feet.x - w / 2, y: s.feet.y + s.ring + s.tag + GAP },
    right: { x: s.feet.x + s.ring + GAP, y: middle },
    left: { x: s.feet.x - s.ring - GAP - w, y: middle },
    above: { x: s.feet.x - w / 2, y: s.head.y - GAP - h },
  };
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
  let best: BubblePlace | null = null;
  let bestCost = Infinity;
  for (const side of ['below', 'right', 'left', 'above'] as const) {
    const upright = side === 'below' || side === 'above';
    for (const shift of [0, 1, -1] as const) {
      const x = clamp(spots[side].x + (upright ? shift * (w / 2 - OVERLAP) : 0), s.area.left + EDGE, s.area.right - EDGE - w);
      const y = clamp(spots[side].y + (upright ? 0 : shift * (h / 2 - OVERLAP / 2)), s.area.top + EDGE, s.area.bottom - EDGE - h);
      const covers = (p: Vec, r: number) => Math.hypot(p.x - clamp(p.x, x, x + w), p.y - clamp(p.y, y, y + h)) < r;
      const coversActor = [0, 0.5, 1].some((k) => covers({ x: s.feet.x, y: s.feet.y + (s.head.y - s.feet.y) * k }, CLEAR));
      const moved = current !== null && (side !== current.side || shift !== current.shift);
      const cost = s.avoid.reduce((sum, a) => sum + (covers(a.at, a.radius) ? a.weight : 0), 0) + (coversActor ? ACTOR_COST : 0) + (shift === 0 ? 0 : SHIFT_COST) + (moved ? SWITCH_COST : 0);
      if (cost < bestCost) {
        best = { side, shift, x, y };
        bestCost = cost;
      }
    }
  }
  return best!;
}

const BALL_RADIUS_M = 0.6;
const BALL_COST = 5;

/** 転がって くる ボールを かくすと、いつ 着くのか 見えない */
export function ballAvoid(ball: Vec, project: (p: Vec) => Vec): Obstacle {
  const at = project(ball);
  return { at, radius: Math.max(CLEAR, Math.abs(project({ x: ball.x + BALL_RADIUS_M, y: ball.y }).x - at.x)), weight: BALL_COST };
}

const ARROW_COST = 8;

/** なぞっている 矢印を かくすと ねらいが 見えないので、矢印に そって さける 点を 並べる */
export function arrowAvoid(from: Vec, dir: Vec, length: number, project: (p: Vec) => Vec): Obstacle[] {
  const l = Math.hypot(dir.x, dir.y) || 1;
  const count = Math.max(1, Math.ceil(length));
  return Array.from({ length: count }, (_, i) => {
    const d = (length * (i + 1)) / count;
    return { at: project({ x: from.x + (dir.x / l) * d, y: from.y + (dir.y / l) * d }), radius: CLEAR, weight: ARROW_COST };
  });
}

const FINGER_RADIUS = 36;
const FINGER_STEP = 30;
const FINGER_COST = 60;
const FINGER_TRAIL_COST = 4;

/** 指の 下に 出すと 読めないので、今の 指を いちばん 強く、なぞった 跡も 軽く さける */
export function fingerAvoid(from: Vec, to: Vec): Obstacle[] {
  const count = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / FINGER_STEP));
  return Array.from({ length: count + 1 }, (_, i) => ({
    at: { x: from.x + ((to.x - from.x) * i) / count, y: from.y + ((to.y - from.y) * i) / count },
    radius: FINGER_RADIUS,
    weight: i === count ? FINGER_COST : FINGER_TRAIL_COST,
  }));
}

/** 選ぶ 先が 見えないと 選べないので、ほかの 選手より 重く さける */
export function bubbleAvoid(beat: Beat, positions: Record<string, Vec>, actor: string, ring: number, project: (p: Vec, height?: number) => Vec): Obstacle[] {
  const targets = new Set(beat.mover ? [] : beat.options.flatMap((o) => (o.to && !o.implicit ? [o.to] : [])));
  const players = Object.keys(positions).filter((id) => id !== actor).flatMap((id) =>
    [0, PLAYER_TOP_M].map((height) => ({ at: project(positions[id], height), radius: CLEAR, weight: targets.has(id) ? TARGET_COST : 1 })),
  );
  const spots = beat.options.flatMap((o) => (o.spot ? [{ at: project(o.spot), radius: ring * SPOT_RATIO, weight: TARGET_COST }] : []));
  const spaces = beat.options.flatMap((o) => (o.space ? [{ at: project(o.space), radius: ring * SPOT_RATIO, weight: TARGET_COST }] : []));
  const feet = footMarks(beat).flatMap(({ at, label }) => {
    const dot = project(at);
    const text = { x: dot.x + label.x * FOOT_LABEL_PX.x, y: dot.y + label.y * FOOT_LABEL_PX.y };
    return [dot, text].map((p) => ({ at: p, radius: FOOT_LABEL_PX.x / 2, weight: TARGET_COST }));
  });
  return [...players, ...spots, ...spaces, ...feet];
}
