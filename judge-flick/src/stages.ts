import { angleBetween, GOAL, GRADE_POINTS, SHOT_BLOCK_M, cornerShot, isDefending, shotOutcome } from './judge';
import { PASS_CLEARANCE_M, canCut, closestApproach, distanceToSegment } from './motion';
import {
  crossStage,
  decoyLineStage,
  fixWidthStage,
  keeperResetStage,
  kickFeintStage,
  overlapStage,
  repeatFinishStage,
  supportTypeStage,
  voComboStage,
  desmarqueStage,
  diagonalPassStage,
  dribblerStage,
  dynamicRondoStage,
  newLineStage,
  outsideBlockStage,
  passAndGoStage,
  repeatStage,
  roleChangeStage,
  shortComboStage,
  threeZoneStage,
} from './bookStages';
import { farFootStage } from './farFootStage';
import { type Spots, at, roster } from './stageKit';
import { attackStages } from './stagesAttack';
import { buildStages } from './stagesBuild';
import { defendStages } from './stagesDefend';
import { finishStages } from './stagesFinish';
import { rondoStages } from './stagesRondo';
import type { ActionOption, Beat, Grade, Stage, Vec } from './types';

export const RONDO_PASSES = 6;
const LANE_BLOCK_RADIUS = 1.4;
const PRESS_SIDE_OFFSETS = [1.6, 2.0, 2.4];
const RONDO_SPOTS: Vec[] = [
  { x: 0, y: -8 },
  { x: 8, y: 0 },
  { x: 0, y: 8 },
  { x: -8, y: 0 },
];
export const SUPPORT_HEIGHT_M = 4;
const SUPPORT_TIME_LIMIT = 4.5;

export { distanceToSegment };

/** パスの コースや 受け手に この きょりまで 近い 相手は、その パスが 通るかを 決めるので 画面に 入れる */
const LESSON_NEAR_M = 8;

// シュートの 場面にも 味方への パスが 足されるが、それを 写すために 引くと 決めるだけの 1対1 が 遠く 小さく なるため、
// シュートが ほかの どの 選択肢よりも 良い ときは パスを 選択肢として 扱わない
export function shotOnly(beat: Beat): boolean {
  const best = (options: ActionOption[]) => Math.max(-1, ...options.map((o) => GRADE_POINTS[o.grade]));
  const shot = best(beat.options.filter((o) => o.kind === 'shoot' && o.grade !== 'risky'));
  return shot >= 0 && shot > best(beat.options.filter((o) => o.kind !== 'shoot'));
}

export function shotPoints(stage: Stage, beat: Beat): Vec[] {
  const keeper = stage.players.find((p) => p.keeper && p.team === 'away');
  return [...(keeper ? [beat.positions[keeper.id]] : []), { x: 0, y: GOAL.y }];
}

export function choiceTargets(beat: Beat): Vec[] {
  if (shotOnly(beat)) return [];
  const spots = beat.options.flatMap((o) => (o.kind === 'support' && o.spot ? [o.spot] : []));
  if (spots.length > 0) return spots;
  const passes = beat.options.filter((o) => o.kind === 'pass' && o.to);
  const authored = passes.filter((o) => !o.implicit);
  return (authored.length > 0 ? authored : passes.filter((o) => o.grade !== 'risky')).flatMap((o) => (o.space ? [beat.positions[o.to!], o.space] : [beat.positions[o.to!]]));
}

export function openingPoints(beat: Beat): Vec[] {
  const o = beat.opening;
  if (!o) return [];
  return [o.at, { x: o.at.x, y: o.at.y + o.radius }, { x: o.at.x + o.radius, y: o.at.y }, { x: o.at.x - o.radius, y: o.at.y }];
}

export const shownPoints = (beat: Beat): Vec[] => (beat.shows ?? []).map((id) => beat.positions[id]);

export function lessonPoints(stage: Stage, beat: Beat, visible: (id: string) => boolean): Vec[] {
  const holder = beat.positions[beat.holder];
  const actor = beat.positions[beat.mover ?? beat.holder];
  const targets = choiceTargets(beat);
  const lanes = targets.map((t) => [beat.mover ? actor : holder, t] as const);
  const near = (p: Vec) =>
    Math.hypot(p.x - actor.x, p.y - actor.y) <= LESSON_NEAR_M ||
    Math.hypot(p.x - holder.x, p.y - holder.y) <= LESSON_NEAR_M ||
    lanes.some(([a, b]) => distanceToSegment(p, a, b) <= LESSON_NEAR_M);
  if (stage.cones) return [...stage.players.filter((p) => visible(p.id)).map((p) => beat.positions[p.id]), ...targets];
  const opponents = stage.players.filter((p) => p.team === 'away' && visible(p.id) && near(beat.positions[p.id])).map((p) => beat.positions[p.id]);
  if (shotOnly(beat)) return [holder, ...opponents, ...shotPoints(stage, beat)];
  const goal = beat.options.some((o) => o.kind === 'shoot' && !o.implicit) ? [{ x: 0, y: GOAL.y }] : [];
  return [holder, ...targets, ...opponents, ...goal, ...openingPoints(beat), ...shownPoints(beat)];
}

export function fieldDefenders(stage: Stage, beat: Beat): Vec[] {
  return stage.players.filter((p) => p.team === 'away' && !p.keeper).map((p) => beat.positions[p.id]);
}

function sideOfLine(p: Vec, a: Vec, b: Vec): number {
  return Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
}

type Height = 'low' | 'high';
type Situation = 'free' | 'press' | 'cover';

const SITUATIONS_HOLDER_BOTTOM_MOVER_RIGHT: Record<Situation, { d1: Vec; d2: Vec }> = {
  free: { d1: { x: -3.5, y: -2.5 }, d2: { x: 1, y: -2.5 } },
  press: { d1: { x: -1.2, y: -6 }, d2: { x: 3.2, y: -1.2 } },
  cover: { d1: { x: -0.5, y: -5 }, d2: { x: 5, y: 1.5 } },
};
const SITUATION_ORDER: Situation[] = ['free', 'press', 'cover'];

const SUPPORT_RULES: Record<Situation, Record<Height, { grade: Grade; lostBy?: 'd2'; note: string }>> = {
  free: {
    high: { grade: 'cool', note: 'ボールを持つ 味方は フリーで、相手 2人は 横に ならんでいた。だから 高さを 上げて 相手の 奥で 受けた！ パス 1本で 2人とも こえる' },
    low: { grade: 'good', note: 'つながったけど、ボールを持つ 味方は フリーだった。相手が 横に ならんでいる ときは、奥まで 上がって 2人を こえよう' },
  },
  press: {
    low: { grade: 'cool', note: 'ボールを持つ 味方が つめられていた。だから 高さを 下げて、すぐ 出せる 逃げ道に なった！ 受けたら 相手の 列を こえるように 運ぼう' },
    high: { grade: 'risky', lostBy: 'd2', note: '味方は つめられていて、遠くへ 出す ひまが なかった。つめられている ときは 下がって 近くで 助けよう' },
  },
  cover: {
    low: { grade: 'cool', note: '相手 2人が たてに ならび、うしろの 人が 奥で 待っていた。だから 2人の 間の 高さで 受けた！ 前の 相手は もう こえている' },
    high: { grade: 'risky', lostBy: 'd2', note: 'うしろで 待っていた 相手に 読まれた。相手が たてに ならぶ ときは、2人の 間の 高さで 受けよう' },
  },
};

function orient(p: Vec, holderIndex: number, mirror: boolean): Vec {
  let v = mirror ? { x: -p.x, y: p.y } : p;
  for (let i = 0; i < holderIndex; i++) v = { x: -v.y, y: v.x };
  return v;
}

function supportSetup(n: number, holderIndex: number) {
  const round = (n - 1) / 2;
  const situation = SITUATION_ORDER[(round + holderIndex) % SITUATION_ORDER.length];
  const mirror = (round + holderIndex) % 2 === 1;
  const moverIndex = (holderIndex + (mirror ? 3 : 1)) % 4;
  const o = (p: Vec) => orient(p, holderIndex, mirror);
  const spot = (height: Height) => o({ x: 8, y: height === 'low' ? -SUPPORT_HEIGHT_M : SUPPORT_HEIGHT_M });
  return { situation, moverIndex, spot, defenders: { d1: o(SITUATIONS_HOLDER_BOTTOM_MOVER_RIGHT[situation].d1), d2: o(SITUATIONS_HOLDER_BOTTOM_MOVER_RIGHT[situation].d2) } };
}

function attackers(moved?: { index: number; at: Vec }): Record<string, Vec> {
  return Object.fromEntries(RONDO_SPOTS.map((spot, i) => [`r${i}`, moved?.index === i ? moved.at : spot]));
}

const passBeatId = (n: number, holderIndex: number, from?: { holderIndex: number; height: Height }) =>
  from ? `r${n}-${holderIndex}-${from.holderIndex}${from.height}` : `r${n}-${holderIndex}`;

function rondoLanes(holder: Vec, holderIndex: number, defenders: { d1: Vec; d2: Vec }) {
  return [1, 2, 3].map((step) => {
    const index = (holderIndex + step) % 4;
    const target = RONDO_SPOTS[index];
    const blocker = (['d1', 'd2'] as const).find((d) => distanceToSegment(defenders[d], holder, target) < LANE_BLOCK_RADIUS);
    const split = sideOfLine(defenders.d1, holder, target) * sideOfLine(defenders.d2, holder, target) < 0;
    return { index, target, blocker, split };
  });
}

const COVER_SPOTS: Vec[] = [-4, -2, 0, 2, 4].flatMap((x) => [-4, -2, 0, 2, 4].map((y) => ({ x, y }))).filter((p) => Math.hypot(p.x, p.y) <= 4.5);

function rondoDefenderCandidates(holder: Vec): { d1: Vec; d2: Vec }[] {
  const len = Math.hypot(holder.x, holder.y);
  const inward = { x: -holder.x / len, y: -holder.y / len };
  const perp = { x: -inward.y, y: inward.x };
  return [1, -1].flatMap((s) =>
    PRESS_SIDE_OFFSETS.flatMap((offset) => {
      const d1 = { x: holder.x + inward.x * 2.6 + perp.x * s * offset, y: holder.y + inward.y * 2.6 + perp.y * s * offset };
      return COVER_SPOTS.filter((d2) => Math.hypot(d2.x - d1.x, d2.y - d1.y) > 3).map((d2) => ({ d1, d2 }));
    }),
  );
}

// 間を通す パス（COOL）と、ふつうに つながる パスの 両方が ある 形を 選ぶ。通り道が 1本しか ないと 選ぶ 楽しさが なくなり、3本とも あくと 相手が いる 意味が なくなる
function rondoLayoutScore(holder: Vec, holderIndex: number, defenders: { d1: Vec; d2: Vec }): number {
  const open = rondoLanes(holder, holderIndex, defenders).filter((lane) => !lane.blocker);
  return (open.some((lane) => lane.split) ? 10 : 0) + (open.length === 2 ? 5 : open.length === 3 ? 2 : 0);
}

type DefenderPair = Record<'d1' | 'd2', Vec>;
const defenderPair = ({ positions: { d1, d2 } }: Beat): DefenderPair => ({ d1, d2 });

/** 2人の うち 長く 走る ほうの きょり。パスを 横切って しまう ときは Infinity */
function longestRun(ballFrom: Vec, ballTo: Vec, a: DefenderPair, b: DefenderPair): number {
  const ids = ['d1', 'd2'] as const;
  if (ids.some((d) => closestApproach(ballFrom, ballTo, a[d], b[d]) <= PASS_CLEARANCE_M)) return Infinity;
  return Math.max(...ids.map((d) => Math.hypot(a[d].x - b[d].x, a[d].y - b[d].y)));
}

const nearestRun = (ballFrom: Vec, ballTo: Vec, a: DefenderPair, b: DefenderPair) =>
  Math.min(longestRun(ballFrom, ballTo, a, b), longestRun(ballFrom, ballTo, a, { d1: b.d2, d2: b.d1 }));

// 高さを変えて 受けた 位置は 辺の まん中から ずれるため、決まった 型の 守備位置だと 前後の パスの 通り道を 相手が 横切ることがある。横切らない 形だけから 選ぶ
function rondoPassDefenders(n: number, holder: Vec, holderIndex: number, before?: { from: Vec; defenders: DefenderPair }): DefenderPair {
  let best: { defenders: DefenderPair; score: number; run: number } | null = null;
  for (const defenders of rondoDefenderCandidates(holder)) {
    const open = rondoLanes(holder, holderIndex, defenders).filter((lane) => !lane.blocker);
    if (open.length === 0) continue;
    const run = Math.max(
      before ? nearestRun(before.from, holder, before.defenders, defenders) : 0,
      ...open.map((lane) => nearestRun(holder, lane.target, defenders, supportSetup(n + 1, lane.index).defenders)),
    );
    if (run === Infinity) continue;
    const score = rondoLayoutScore(holder, holderIndex, defenders);
    if (!best || score > best.score || (score === best.score && run < best.run)) best = { defenders, score, run };
  }
  if (!best) throw new Error(`ロンド：${n}本目 r${holderIndex} に 置ける 相手の 位置が ない`);
  return best.defenders;
}

function rondoBeat(n: number, holderIndex: number, from?: { holderIndex: number; height: Height }): Beat {
  const before = from && supportSetup(n - 1, from.holderIndex);
  const holder = before ? before.spot(from.height) : RONDO_SPOTS[holderIndex];
  const defenders = rondoPassDefenders(n, holder, holderIndex, before && { from: RONDO_SPOTS[from.holderIndex], defenders: before.defenders });
  const lanes = rondoLanes(holder, holderIndex, defenders);
  const hasSplit = lanes.some((lane) => !lane.blocker && lane.split);
  const options = lanes.map(({ index, blocker, split }): ActionOption => {
    const to = `r${index}`;
    if (blocker) {
      return { kind: 'pass', to, grade: 'risky', result: { type: 'lost', by: blocker }, note: 'パスコースに 相手が立っていた。コースが あいている味方を探そう' };
    }
    const grade: Grade = split ? 'cool' : 'good';
    const note = split
      ? '2人の 間を通した！ 相手は 2人とも 置いていかれて、向きを変えて 追いかけ直し。だから いちばん 価値のあるパス'
      : hasSplit
        ? 'つながったけど、相手の 間を通すパスも あった。間を通せば 2人とも 置いていけるよ'
        : 'プレッシャーの来ない ほうへ逃がした。ナイス判断';
    return { kind: 'pass', to, grade, result: { type: 'next', beat: `s${n + 1}-${index}` }, note };
  });
  return {
    id: passBeatId(n, holderIndex, from),
    caption: n === 0 ? 'ロンド。あいている ほうへ フリック！' : `パス ${n} / ${RONDO_PASSES}`,
    holder: `r${holderIndex}`,
    positions: { ...attackers(from && { index: holderIndex, at: holder }), ...defenders },
    timeLimit: 3.5,
    options,
  };
}

function supportBeat(n: number, holderIndex: number): Beat {
  const { situation, moverIndex, spot, defenders } = supportSetup(n, holderIndex);
  const mover = `r${moverIndex}`;
  const options = (['low', 'high'] as const).map((height): ActionOption => {
    const rule = SUPPORT_RULES[situation][height];
    const result: ActionOption['result'] = rule.lostBy
      ? { type: 'lost', by: rule.lostBy }
      : n + 1 >= RONDO_PASSES
        ? { type: 'clear' }
        : { type: 'next', beat: passBeatId(n + 1, moverIndex, { holderIndex, height }) };
    return { kind: 'support', to: mover, spot: spot(height), grade: rule.grade, result, note: rule.note };
  });
  return {
    id: `s${n}-${holderIndex}`,
    caption: `パス ${n} / ${RONDO_PASSES}　手前？ 奥？`,
    holder: `r${holderIndex}`,
    mover,
    positions: { ...attackers(), ...defenders },
    timeLimit: SUPPORT_TIME_LIMIT,
    options,
  };
}

function swapDefenders(beat: Beat): Beat {
  const other = (id: string) => (id === 'd1' ? 'd2' : 'd1');
  return {
    ...beat,
    id: `${beat.id}-swap`,
    positions: { ...beat.positions, d1: beat.positions.d2, d2: beat.positions.d1 },
    options: beat.options.map((o) => (o.result.type === 'lost' ? { ...o, result: { ...o.result, by: other(o.result.by) } } : o)),
  };
}

// 寄せる 役を いつも d1 に すると、逆サイドへ 振られても 同じ 人が 追い続ける。同じ 場面へ 来る 道が いくつも あり、どちらが 近いかは 道ごとに 違うので、場面を 2通り 用意して つなぎ分ける
function withNearestDefenders(beats: Record<string, Beat>, start: string): Record<string, Beat> {
  const linked: Record<string, Beat> = {};
  const visit = (beat: Beat): string => {
    if (linked[beat.id]) return beat.id;
    linked[beat.id] = beat;
    const before = defenderPair(beat);
    const options = beat.options.map((o): ActionOption => {
      if (o.result.type !== 'next') return o;
      const same = beats[o.result.beat];
      const swapped = swapDefenders(same);
      const ballFrom = beat.positions[beat.holder];
      const ballTo = same.positions[same.holder];
      const run = (b: Beat) => longestRun(ballFrom, ballTo, before, defenderPair(b));
      const next = run(swapped) < run(same) ? swapped : same;
      if (run(next) === Infinity) throw new Error(`ロンド：${beat.id} → ${same.id} で 相手が パスを 横切る`);
      return { ...o, result: { type: 'next', beat: visit(next) } };
    });
    linked[beat.id] = { ...beat, options };
    return beat.id;
  };
  visit(beats[start]);
  return linked;
}

const RONDO_MARKERS: Vec[] = [0, 1, 2, 3].flatMap((h) => [orient({ x: 8, y: -SUPPORT_HEIGHT_M }, h, false), orient({ x: 8, y: SUPPORT_HEIGHT_M }, h, false)]);

function rondoStage(): Stage {
  const beats: Record<string, Beat> = {};
  const add = (beat: Beat) => (beats[beat.id] = beat);
  add(rondoBeat(0, 0));
  for (let n = 1; n < RONDO_PASSES; n += 2) {
    for (let h = 0; h < 4; h++) {
      add(supportBeat(n, h));
      if (n + 1 >= RONDO_PASSES) continue;
      const { situation, moverIndex } = supportSetup(n, h);
      for (const height of ['low', 'high'] as const) {
        if (!SUPPORT_RULES[situation][height].lostBy) add(rondoBeat(n + 1, moverIndex, { holderIndex: h, height }));
      }
    }
  }
  return {
    id: 'rondo',
    title: 'ロンド',
    clearHeadline: 'ロンド クリア！',
    theme: 'パスと 受ける 高さを 決める',
    tip: 'パスを 出したら、次は 受ける ばん。ボールを持つ 味方が フリーで 相手 2人が 横に ならんでいたら、奥の マーカーまで 上がって 2人を こえて 受けよう。味方が つめられていたら 手前へ 下がって 逃げ道に。相手が たてに ならんだら、2人の 間の 高さで 受けよう。パスは 2人の 間を 通すと COOL！',
    mission: { goal: 'パスを 6本 つなげ！', key: '味方を 見て、受ける 高さを 変えよう' },
    book: [
      { pages: '164-165', title: '「サポートの高さ調整」ロンド', text: '各辺に 手前と 奥の マーカー。ボールを持つ 味方に よゆうが あって 相手が 横に ならんでいたら 奥へ（本の 練習では 2点）、つめられていたら 手前へ。相手が たてに ならんだら 2人の 間の 高さへ。' },
      { pages: '158-159', title: 'ロンドで 意識する 4つの サポート', text: '味方は 4つの 場所で パスを 待つ。いちばん 大事なのは、相手を こえた 先の 味方（こえる サポート）。だから 間を通す パスが COOL。' },
      { pages: '162-163', title: 'ロンドで よく起こる 3つの ミス', text: 'パスを とられる 理由は 3つ。① 受ける 場所が 悪い ② 自分が フリーだと 気づかない ③ 体の 向きが 悪い。' },
    ],
    players: roster(['r0', 'r1', 'r2', 'r3'], ['d1', 'd2']),
    start: 'r0-0',
    cones: [
      { x: -9, y: -9 },
      { x: 9, y: -9 },
      { x: 9, y: 9 },
      { x: -9, y: 9 },
    ],
    markers: RONDO_MARKERS,
    beats: withNearestDefenders(beats, 'r0-0'),
  };
}

const RONDO6_SPOTS: Vec[] = [
  { x: -8, y: -6 },
  { x: 0, y: -6 },
  { x: 8, y: -6 },
  { x: 8, y: 6 },
  { x: 0, y: 6 },
  { x: -8, y: 6 },
];
const RONDO6_START = 1;
const TEAMMATE_IN_LANE_M = 1.4;
const RONDO6_PRESS_OFFSETS = [0, 0.8, 1.6, 2, 2.4];
const RONDO6_MAX_RUN_M = 9;
const COVER_GRID_STEP = 1;
const COVER_CLEARANCE_M = 2;
/** 蹴るのを 見てから 走りだすまでの おくれ。0 に すると 相手 2人で ほとんどの コースに 届いて しまい、6本 つなげる 置き方が なくなる */
export const CUT_REACTION_S = 0.1;

type Defenders = [Vec, Vec];

interface Rondo6Lane {
  index: number;
  blocker?: Vec;
  split: boolean;
  neighbor: boolean;
}

interface Rondo6Shape {
  defenders: Defenders;
  lanes: Rondo6Lane[];
}

function rondo6Lanes(holderIndex: number, defenders: Defenders): Rondo6Lane[] {
  const holder = RONDO6_SPOTS[holderIndex];
  return RONDO6_SPOTS.flatMap((target, index) => {
    if (index === holderIndex) return [];
    if (RONDO6_SPOTS.some((p, i) => i !== index && i !== holderIndex && distanceToSegment(p, holder, target) < TEAMMATE_IN_LANE_M)) return [];
    const [blocker] = defenders
      .filter((d) => canCut(d, holder, target, CUT_REACTION_S))
      .sort((a, b) => distanceToSegment(a, holder, target) - distanceToSegment(b, holder, target));
    const split = sideOfLine(defenders[0], holder, target) * sideOfLine(defenders[1], holder, target) < 0;
    const gap = Math.abs(index - holderIndex);
    return [{ index, blocker, split, neighbor: gap === 1 || gap === RONDO6_SPOTS.length - 1 }];
  });
}

/** 寄せる相手と 中を 守る相手の 置き方を、ボールを持つ位置ごとに すべて 並べる */
function rondo6Shapes(holderIndex: number): Rondo6Shape[] {
  const holder = RONDO6_SPOTS[holderIndex];
  const len = Math.hypot(holder.x, holder.y);
  const toCenter = { x: -holder.x / len, y: -holder.y / len };
  const perp = { x: -toCenter.y, y: toCenter.x };
  const shapes: Rondo6Shape[] = [];
  for (const side of [1, -1]) {
    for (const offset of RONDO6_PRESS_OFFSETS) {
      const press = { x: holder.x + toCenter.x * 2.4 + perp.x * side * offset, y: holder.y + toCenter.y * 2.4 + perp.y * side * offset };
      for (let x = -7; x <= 7; x += COVER_GRID_STEP) {
        for (let y = -5; y <= 5; y += COVER_GRID_STEP) {
          const cover = { x, y };
          if ([press, ...RONDO6_SPOTS].some((p) => Math.hypot(p.x - x, p.y - y) < COVER_CLEARANCE_M)) continue;
          const lanes = rondo6Lanes(holderIndex, [press, cover]);
          const open = lanes.filter((l) => !l.blocker);
          if (open.length < 2 || !open.some((l) => !l.neighbor || l.split)) continue;
          shapes.push({ defenders: [press, cover], lanes });
        }
      }
    }
  }
  return shapes;
}

/** 2人の うち 近い ほうが それぞれの 位置へ 走る 割り当て。パスを 横切るか、遠すぎて 間に合わない ときは null */
function rondo6Run(ballFrom: Vec, ballTo: Vec, from: Defenders, [a, b]: Defenders): Defenders | null {
  const distance = (p: Vec, q: Vec) => Math.hypot(p.x - q.x, p.y - q.y);
  const reachable = ([[a, b], [b, a]] as Defenders[])
    .map((to) => ({ to, run: Math.max(distance(from[0], to[0]), distance(from[1], to[1])) }))
    .filter(({ run }) => run <= RONDO6_MAX_RUN_M)
    .sort((p, q) => p.run - q.run);
  return reachable.find(({ to }) => from.every((d, i) => closestApproach(ballFrom, ballTo, d, to[i]) > PASS_CLEARANCE_M))?.to ?? null;
}

// 場面を「何本目に だれが 持つか」だけで 共有すると、どこから パスが来ても 同じ 相手の位置に なり、
// 相手が ボールの 通り道を 横切る パスが 必ず 出てしまうため、パスの 流れごとに 場面を 分けて 前の 位置から 無理なく 動ける 置き方を 選ぶ
function rondo6Tree(): Record<string, Beat> {
  const shapes = RONDO6_SPOTS.map((_, i) => rondo6Shapes(i));
  const beats: Record<string, Beat> = {};
  // もらった 味方へ すぐ 返せると、同じ 2人の 往復だけで クリアできて、とばす 味方を 探さなくて よくなる
  const follow = (fromIndex: number, from: Defenders, toIndex: number, to: Rondo6Shape): Defenders | null =>
    to.lanes.some((l) => l.index === fromIndex && l.blocker) ? rondo6Run(RONDO6_SPOTS[fromIndex], RONDO6_SPOTS[toIndex], from, to.defenders) : null;
  const memo = new Map<Rondo6Shape, boolean[]>();
  // 1手先だけ 見て 選ぶと、その先で 置ける 位置が なくなる ことが あるため、最後の パスまで つながる 形だけを 使う
  const canFinish = (n: number, holderIndex: number, shape: Rondo6Shape): boolean => {
    if (n + 1 >= RONDO_PASSES) return true;
    const known = memo.get(shape) ?? [];
    memo.set(shape, known);
    return (known[n] ??= shape.lanes.every(
      (l) => l.blocker || shapes[l.index].some((next) => follow(holderIndex, shape.defenders, l.index, next) && canFinish(n + 1, l.index, next)),
    ));
  };
  const pickShape = (n: number, holderIndex: number, seed: number, from?: { index: number; defenders: Defenders }): Rondo6Shape => {
    const list = shapes[holderIndex];
    const wantSplit = n % 3 === 1;
    const order = list.map((_, k) => list[(seed * 7919 + k * 104729) % list.length]);
    const hasSplit = (shape: Rondo6Shape) => shape.lanes.some((l) => !l.blocker && l.split);
    for (const shape of [...order.filter((s) => hasSplit(s) === wantSplit), ...order.filter((s) => hasSplit(s) !== wantSplit)]) {
      const defenders = from ? follow(from.index, from.defenders, holderIndex, shape) : shape.defenders;
      if (defenders && canFinish(n, holderIndex, shape)) return { ...shape, defenders };
    }
    throw new Error(`ロンド 6対2：${n}本目 ${holderIndex} に 置ける 相手の 位置が ない`);
  };
  const build = (id: string, n: number, holderIndex: number, shape: Rondo6Shape, seed: number, fromIndex?: number): void => {
    const hasSkip = shape.lanes.some((l) => !l.blocker && !l.neighbor);
    const options = shape.lanes.map(({ index, blocker, split, neighbor }, k): ActionOption => {
      const to = `r${index}`;
      if (blocker) {
        const note =
          index === fromIndex
            ? 'もらった 味方へ すぐ 返す パスは 読まれていた。ちがう 味方を 探そう'
            : distanceToSegment(blocker, RONDO6_SPOTS[holderIndex], RONDO6_SPOTS[index]) < LANE_BLOCK_RADIUS
              ? 'コースに 相手が いた。あいている 味方を 探そう'
              : 'コースの 近くの 相手が 走って 届いた。長い パスほど、相手から はなれた コースを 選ぼう';
        return { kind: 'pass', to, grade: 'risky', result: { type: 'lost', by: blocker === shape.defenders[0] ? 'd1' : 'd2' }, note };
      }
      let result: ActionOption['result'] = { type: 'clear' };
      if (n + 1 < RONDO_PASSES) {
        const childId = `${id}.${index}`;
        const childSeed = seed * 31 + k + 1;
        build(childId, n + 1, index, pickShape(n + 1, index, childSeed, { index: holderIndex, defenders: shape.defenders }), childSeed, holderIndex);
        result = { type: 'next', beat: childId };
      }
      if (split) return { kind: 'pass', to, grade: 'cool', result, note: '2人の 間を 通した！ 相手は 2人とも 向きを 変えて 追い直し' };
      if (!neighbor) return { kind: 'pass', to, grade: 'good', result, note: 'となりを 1人 とばして 遠くへ。相手は 大きく 動かないと 追いつけない' };
      return hasSkip
        ? { kind: 'pass', to, grade: 'ok', result, note: 'となりへの パスは 相手も 1歩で 寄せられる。1人 とばす パスも あった' }
        : { kind: 'pass', to, grade: 'good', result, note: 'となりしか あいていなかった。あわてず つないだ' };
    });
    const [d1, d2] = shape.defenders;
    const positions: Record<string, Vec> = { d1, d2 };
    RONDO6_SPOTS.forEach((spot, i) => (positions[`r${i}`] = spot));
    beats[id] = {
      id,
      caption: n === 0 ? '6対2。1人 とばして ねらおう' : `パス ${n} / ${RONDO_PASSES}`,
      holder: `r${holderIndex}`,
      positions,
      timeLimit: 4,
      options,
    };
  };
  build('q', 0, RONDO6_START, pickShape(0, RONDO6_START, 1), 1);
  return beats;
}

function rondo6Stage(): Stage {
  const beats = rondo6Tree();
  return {
    id: 'rondo6',
    title: 'ロンド 6対2',
    theme: '1人 とばして 斜めに 通す',
    tip: 'となりへの パスは 安全だけど、相手も すぐ 寄せられる。1人 とばした 遠くの 味方へ 通せば NICE、2人の 間を 通せば COOL！ もらった 味方へ すぐ 返す パスは 読まれるよ。',
    mission: { goal: 'パスを 6本 つなげ！', key: 'となりより、1人 とばした 味方へ' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '168-169', title: '「ポジション移動式」ロンド', text: '本の 練習でも、となりを とばして 斜めに 通すと 2点。遠くへ 通すほど 相手は 大きく 動かされる。' },
      { pages: '166-167', title: '「ペア式」ロンド', text: '相手 2人の すき間（ギャップ）を 通すと 2点。間を 通す パスは いつでも 価値が 高い。' },
      { pages: '172-173', title: '「小グリッド」ロンド', text: '寄せてくる 相手の うしろ（影）に 立つ 味方は 見えにくい。体の 向きと 首ふりで 見つけよう。' },
    ],
    players: roster(['r0', 'r1', 'r2', 'r3', 'r4', 'r5'], ['d1', 'd2']),
    start: 'q',
    cones: [
      { x: -10, y: -8 },
      { x: 10, y: -8 },
      { x: 10, y: 8 },
      { x: -10, y: 8 },
    ],
    beats,
  };
}

const LINE_HOME = ['r0', 'r1', 'r2', 'r3'];
const LINE_AWAY = ['d1', 'd2'];

function lineBreakStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'lb-1',
      caption: '1人 来た！ どこで 受ける？',
      holder: 'r0',
      mover: 'r1',
      positions: at({ r0: [0, -8], r1: [8, -7], r2: [5, 8], r3: [-8, -7], d1: [-1, -4.5], d2: [1, 2] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'r1', spot: { x: 8, y: -1.5 }, grade: 'cool', result: { type: 'next', beat: 'lb-2' }, note: '1人目の 相手より 奥まで ラインを 上げて 受けた！ パス 1本で 1人目を こえたので、もう 守りに 戻れない' },
        { kind: 'support', to: 'r1', spot: { x: 6, y: -8.5 }, grade: 'ok', result: { type: 'next', beat: 'lb-1b' }, note: 'つながったけど、1人目の 相手と 同じ 高さで 受けた。相手は 横に ずれるだけで また つめてくる' },
      ],
    },
    {
      id: 'lb-1b',
      caption: '横から つめてきた',
      holder: 'r1',
      positions: at({ r0: [0, -8], r1: [6, -8.5], r2: [5, 8], r3: [-8, -7], d1: [4, -5.5], d2: [2.5, 1] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'r0', grade: 'ok', result: { type: 'next', beat: 'lb-1' }, note: '戻して やり直し。次は 1人目の 相手より 奥まで 上がろう' },
      ],
    },
    {
      id: 'lb-2',
      caption: '1人目を こえた！ つぎは どこで 受ける？',
      holder: 'r1',
      mover: 'r2',
      positions: at({ r0: [0, -8], r1: [8, -1.5], r2: [5, 8], r3: [-8, -7], d1: [2, -5], d2: [4.5, -1] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'r2', spot: { x: -1.5, y: 8 }, grade: 'cool', result: { type: 'next', beat: 'lb-3' }, note: '寄ってきた 相手より 奥まで ラインを 上げた！ 相手は 2人とも ボールの うしろに 置いていかれた' },
        { kind: 'support', to: 'r2', spot: { x: 7.5, y: 6.5 }, grade: 'ok', result: { type: 'next', beat: 'lb-2b' }, note: 'つながったけど、寄ってきた 相手の 手前で 受けた。相手を こえていないので すぐ つめられる' },
      ],
    },
    {
      id: 'lb-2b',
      caption: '手前で 受けた。寄せてくる！',
      holder: 'r2',
      positions: at({ r0: [0, -8], r1: [8, -1.5], r2: [7.5, 6.5], r3: [-8, -7], d1: [2, -4], d2: [5.5, 3.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'r1', grade: 'ok', result: { type: 'next', beat: 'lb-2' }, note: '戻して やり直し。次は 寄ってくる 相手より 奥まで 上がろう' },
      ],
    },
    {
      id: 'lb-3',
      caption: '2人 こえた！ 反対へ つなごう',
      holder: 'r2',
      positions: at({ r0: [0, -8], r1: [8, -1.5], r2: [-1.5, 8], r3: [-8, -7], d1: [1.5, -3], d2: [3, -1] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'r3', grade: 'good', result: { type: 'clear' }, note: 'ラインを 上げた 2本の パスで、相手 2人を こえて 反対まで 運んだ！' },
      ],
    },
  ];
  return {
    id: 'line-break',
    title: 'ラインを 上げる',
    theme: '1人目の 相手より 奥で 受ける',
    tip: 'ボールを 持つ 味方に よゆうが あるとき、となりの 味方は 1人目の 相手と 同じ 高さで 待たずに、その 相手より 奥まで ラインを 上げよう。そこへ パスが 通れば、1人目の 相手は パス 1本で こえられて 守りに 戻れない。',
    mission: { goal: '相手 2人を こえて 反対へ！', key: 'ボールを 持たない 味方が ラインを 上げる' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '158-159', title: 'ロンドで 意識する 4つの サポート', text: 'いちばん 大事なのは、相手を こえた 先の 味方（こえる サポート）。ボールを 持たない 味方が 先に 上がって おくから、こえる パスが 出せる。' },
      { pages: '164-165', title: '「サポートの高さ調整」ロンド', text: 'ボールを 持つ 味方に よゆうが あれば 奥の マーカーへ。1人目の 相手を こえた 高さで 受けると 2点。' },
    ],
    players: roster(LINE_HOME, LINE_AWAY),
    start: 'lb-1',
    cones: [
      { x: -9, y: -9 },
      { x: 9, y: -9 },
      { x: 9, y: 9 },
      { x: -9, y: 9 },
    ],
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const SHADOW_HOME = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5'];
const SHADOW_AWAY = ['d1', 'd2', 'd3'];
const SMALL_GRID = 2.5;

const RUN_HOME = ['f1', 'f2', 'fc', 'a1', 'a2'];
const RUN_AWAY = ['d1', 'd2'];
const RUN_GRID = { halfWidth: 8.5, halfLength: 13, line: 4 };
const RUN_TARGET = 'f2';

// 本の ロンドの きまりと 同じく、裏の ゾーンを 走りこんで 受けずに 向こうの フリーマンへ 届くと、走る 判断を しなくても クリアできてしまう。
// 逆に ゾーンの 中から 届いた パスは、自動で 足した パスでも クリアに しないと、ゴール役が ボールを 持ち直すだけに なる
function withRunZoneRule(stage: Stage): Stage {
  const field = stage.players.filter((p) => p.team === 'away').map((p) => p.id);
  const ruled = Object.values(stage.beats).map((b): Beat => {
    const from = b.positions[b.holder];
    const inZone = from.y >= RUN_GRID.line;
    const options = b.options.map((o): ActionOption => {
      if (o.to !== RUN_TARGET || o.kind !== 'pass' || o.result.type === 'lost' || o.result.type === 'clear') return o;
      if (inZone) return { ...o, grade: 'good', result: { type: 'clear' }, note: '裏の ゾーンから 向こうの フリーマンへ とどけた！' };
      const to = b.positions[RUN_TARGET];
      const cutter = field.filter((id) => canCut(b.positions[id], from, to));
      if (cutter.length > 0) {
        const by = nearest(cutter, b.positions, (q) => distanceToSegment(q, from, to)).id;
        return { ...o, grade: 'risky', result: { type: 'lost', by }, note: '裏の ゾーンの 外から 向こうへの 長い パスは、とちゅうで 相手に カットされる。走りこんだ 味方を 使おう' };
      }
      const by = nearest(field, b.positions, (q) => Math.hypot(q.x - to.x, q.y - to.y)).id;
      return { ...o, grade: 'risky', result: { type: 'lost', by, how: 'rule' }, note: '裏の ゾーンの 外から 向こうへ 出すのは きまり違反。走りこんだ 味方を 使おう' };
    });
    return { ...b, options };
  });
  const byId = Object.fromEntries(ruled.map((b) => [b.id, b]));
  const reachable = new Set<string>();
  const visit = (id: string): void => {
    if (reachable.has(id)) return;
    reachable.add(id);
    for (const o of byId[id].options) if (o.result.type === 'next') visit(o.result.beat);
  };
  visit(stage.start);
  return { ...stage, beats: Object.fromEntries(ruled.filter((b) => reachable.has(b.id)).map((b) => [b.id, b])) };
}

function runStage(): Stage {
  const base: Spots = { f1: [0, -13.5], f2: [0, 13.5] };
  const beats: Beat[] = [
    {
      id: 'rn-1',
      caption: 'つめられた！ どこで 助ける？',
      holder: 'f1',
      mover: 'a1',
      positions: at({ ...base, fc: [0, 1], a1: [-8, -2], a2: [8, -2], d1: [-3, -3], d2: [1.4, -11.2] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'a1', spot: { x: -6, y: -10 }, grade: 'cool', result: { type: 'next', beat: 'rn-2' }, note: 'つめられた 味方の 近くへ 寄って、逃げ道に なった！ プレスと 反対がわで もらおう' },
        { kind: 'support', to: 'a1', spot: { x: -6, y: 7 }, grade: 'risky', result: { type: 'lost', by: 'd1' }, note: 'つめられて いて、遠い 裏へ 出す ひまが なかった。まん中の 相手にも 読まれた' },
      ],
    },
    {
      id: 'rn-2',
      caption: 'ついてきた。あいたのは？',
      holder: 'a1',
      positions: at({ ...base, fc: [0, 1], a1: [-6, -10], a2: [8, -2], d1: [-3, -3], d2: [-4.2, -8.6] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'f1', grade: 'cool', result: { type: 'next', beat: 'rn-3' }, note: '相手が つられて 来たので、戻した 味方が フリー！ 壁パスで プレスを はずした' },
      ],
    },
    {
      id: 'rn-3',
      caption: 'まん中が ふさがっている。動いて あけよう',
      holder: 'f1',
      mover: 'a2',
      positions: at({ ...base, fc: [0, 1], a1: [-7.5, -5], a2: [8, -2], d1: [-4, -2], d2: [0.8, -5] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'a2', spot: { x: 6, y: 7 }, grade: 'cool', result: { type: 'next', beat: 'rn-4' }, note: '裏へ 走って 相手を 下がらせた！ 自分が 受けなくても、まん中の 味方の 前が あいた' },
        { kind: 'support', to: 'a2', spot: { x: 6, y: -10 }, grade: 'good', result: { type: 'next', beat: 'rn-3b' }, note: 'パスは もらえたけど、まん中の 前の 相手は 動かなかった。裏へ 走れば 相手を どかせたよ' },
      ],
    },
    {
      id: 'rn-3b',
      caption: 'サイドで 受けた。まん中は まだ ふさがっている',
      holder: 'a2',
      positions: at({ ...base, fc: [0, 1], a1: [-7.5, -5], a2: [6, -10], d1: [-4, -2], d2: [3.5, -7.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'f1', grade: 'ok', result: { type: 'next', beat: 'rn-3' }, note: '戻して やり直し。次は 走りで 相手を 動かそう' },
      ],
    },
    {
      id: 'rn-4',
      caption: 'ついていった！ どこが あいた？',
      holder: 'f1',
      positions: at({ ...base, fc: [-1, -3], a1: [-7.5, -5], a2: [6, 7], d1: [-4, -2], d2: [4, 2] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'fc', grade: 'cool', result: { type: 'next', beat: 'rn-5' }, note: '相手が 下がって あいた ところへ、下りてきた 味方に 通した！' },
        { kind: 'pass', to: 'a2', grade: 'risky', result: { type: 'lost', by: 'd2' }, note: '走った 味方には 相手が ついていた。あいたのは まん中だよ' },
      ],
    },
    {
      id: 'rn-5',
      caption: '前を 向いた！ どこで 受ける？',
      holder: 'fc',
      mover: 'a1',
      positions: at({ ...base, fc: [-1, -3], a1: [-8, -1], a2: [6, 7], d1: [-4.2, 0], d2: [3, 0] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'a1', spot: { x: -6, y: 8 }, grade: 'cool', result: { type: 'next', beat: 'rn-6' }, note: '相手 2人は ボールばかり 見て 横に ならんでいた。その うしろへ 走りこんで 受けた！' },
        { kind: 'support', to: 'a1', spot: { x: -6.5, y: -5 }, grade: 'good', result: { type: 'next', beat: 'rn-5b' }, note: 'つながったけど、相手の 前で 受けた。ボールを 見ている 相手の うしろへ 走れば こえられた' },
      ],
    },
    {
      id: 'rn-5b',
      caption: '手前で 受けた。寄せてくる！',
      holder: 'a1',
      positions: at({ ...base, fc: [-1, -3], a1: [-6.5, -5], a2: [6, 7], d1: [-5.2, -2.5], d2: [2, -1] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'fc', grade: 'ok', result: { type: 'next', beat: 'rn-5' }, note: '戻して やり直し。次は 相手の うしろを ねらおう' },
      ],
    },
    {
      id: 'rn-6',
      caption: '裏で 受けた！ 向こうの フリーマンへ！',
      holder: 'a1',
      positions: at({ ...base, fc: [-1, -3], a1: [-6, 8], a2: [6, 7], d1: [-5.5, 3], d2: [2, 3] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'f2', grade: 'cool', result: { type: 'clear' }, note: '相手 2人を こえて、向こうの フリーマンへ とどけた！' },
      ],
    },
  ];
  const { halfWidth: w, halfLength: l, line } = RUN_GRID;
  return {
    id: 'run',
    title: '裏へ 抜ける',
    theme: '受ける 前の 動きで 相手を 動かす',
    tip: 'ボールを 持たない ときの 動きが カギ。味方が つめられたら 近くへ 寄って 助ける。相手が ボールばかり 見ていたら、その うしろへ 走りこむ。受けられなくても、裏へ 走れば 相手が 下がって 味方の 前が あくよ。',
    mission: { goal: '向こうの フリーマンへ とどけろ！', key: '寄る？ 裏へ 走る？ 味方と 相手を 見て 決める' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '184-185', title: '「3人目の動き＆デスマルケ誘発」ロンド', text: '近くで 助けるか、裏へ 抜けるかは ボールの 味方の ようすで 決める。裏へ 抜ける 走り（ルプトゥーラ）や、相手を 下げさせて 味方の 場所を 作る 走りも 使おう。' },
      { pages: '162-163', title: 'ミス ①「高さの 調整」', text: 'つめられた 味方の 近くへ 寄らないと、パスコースが なくなる。' },
    ],
    players: roster(RUN_HOME, RUN_AWAY),
    start: 'rn-1',
    cones: [
      { x: -w, y: -l },
      { x: w, y: -l },
      { x: w, y: l },
      { x: -w, y: l },
      { x: -w, y: line },
      { x: w, y: line },
    ],
    markers: Array.from({ length: 7 }, (_, i) => ({ x: -w + (2 * w * (i + 1)) / 8, y: line })),
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

function shadowStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'sg-1',
      caption: 'まん中も 左も ふさがっている。まずは 右へ',
      holder: 'r0',
      positions: at({ r0: [-3, -10], r1: [10, -4], r2: [10, 6], r3: [2, 10], r4: [-10, 6], r5: [-10, -4], d1: [0, 1], d2: [2, -4], d3: [-6.2, -6.2] }),
      options: [
        { kind: 'pass', to: 'r1', grade: 'good', result: { type: 'next', beat: 'sg-2' }, note: '右の 味方へ。まん中の 相手を 引き出す 準備' },
        { kind: 'pass', to: 'r3', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: 'まん中の 四角に いる 相手に カットされた' },
      ],
    },
    {
      id: 'sg-2',
      caption: '相手が 飛び出してきた！',
      holder: 'r1',
      positions: at({ r0: [-3, -10], r1: [10, -4], r2: [10, 6], r3: [2, 8], r4: [-10, 6], r5: [-10, -4], d1: [7, -3.5], d2: [2, -5], d3: [-4, 3] }),
      opensTo: { x: -0.85, y: 0.55 },
      timeLimit: 4,
      options: [
        { kind: 'touch', dir: { x: 0.2, y: 1 }, grade: 'good', result: { type: 'next', beat: 'sg-3' }, note: '遠い 足で 前へ 止めた！ 飛び出した 相手を かわして、縦が あいた' },
        { kind: 'touch', dir: { x: -0.1, y: -1 }, grade: 'ok', result: { type: 'next', beat: 'sg-3b' }, note: '遠い 足で うしろへ 止めた。とられないけれど、縦は 相手に しめられた' },
        { kind: 'touch', dir: { x: -1, y: 0.1 }, grade: 'risky', result: { type: 'lost', by: 'd1', how: 'pressed' }, note: '寄せてきた 相手の ほうへ 止めて、とられた' },
      ],
    },
    {
      id: 'sg-3',
      caption: '前へ 止めた！ 縦が あいた',
      holder: 'r1',
      positions: at({ r0: [-3, -10], r1: [10.4, -2.5], r2: [10, 6], r3: [2, 8], r4: [-10, 6], r5: [-10, -4], d1: [7.6, -3.2], d2: [2, -5], d3: [-4, 3] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'r2', grade: 'good', result: { type: 'next', beat: 'sg-4' }, note: '縦へ つないで、飛び出した 相手を 置き去りに した' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'd1' }, note: '寄せてきた 相手に つかまった。すぐ はなそう' },
      ],
    },
    {
      id: 'sg-3b',
      caption: '縦は しめられた。戻して やり直そう',
      holder: 'r1',
      positions: at({ r0: [-3, -10], r1: [9.8, -5.8], r2: [10, 6], r3: [2, 8], r4: [-10, 6], r5: [-10, -4], d1: [8.8, -3], d2: [2, -5], d3: [-4, 3] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'r0', grade: 'ok', result: { type: 'next', beat: 'sg-1' }, note: '戻して やり直し。つぎは 前へ 止めてみよう' },
        { kind: 'pass', to: 'r2', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: '縦の コースには 相手が いた' },
      ],
    },
    {
      id: 'sg-4',
      caption: '飛び出した 相手が 追ってくる',
      holder: 'r2',
      positions: at({ r0: [-3, -10], r1: [10, -4], r2: [10, 6], r3: [2, 8], r4: [-10, 6], r5: [-10, -4], d1: [8, 1.5], d2: [3, -5], d3: [-4, 4] }),
      opensTo: { x: -0.65, y: -0.76 },
      timeLimit: 4,
      options: [
        { kind: 'touch', dir: { x: -1, y: 0.25 }, grade: 'good', result: { type: 'next', beat: 'sg-5' }, note: '遠い 足で 中へ 止めた！ 相手が 出ていった まん中が 見える' },
        { kind: 'touch', dir: { x: 0.1, y: -1 }, grade: 'ok', result: { type: 'next', beat: 'sg-5b' }, note: '遠い 足で 手前へ 止めた。とられないけれど、まん中への コースは しめられた' },
      ],
    },
    {
      id: 'sg-5',
      caption: '出ていった うしろ（影）へ 走りこんだ！',
      holder: 'r2',
      positions: at({ r0: [-3, -10], r1: [10, -4], r2: [8.4, 6.4], r3: [1, 1], r4: [-10, 6], r5: [-10, -4], d1: [7.2, 2.4], d2: [3, -5], d3: [-4, 4] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'r3', grade: 'cool', result: { type: 'next', beat: 'sg-6' }, note: '飛び出した 相手の 影で 受けた！ 相手が いなくなった 場所を ねらう サポート' },
        { kind: 'pass', to: 'r1', grade: 'ok', result: { type: 'next', beat: 'sg-2' }, note: '戻して やり直し。でも まん中が あいていた' },
      ],
    },
    {
      id: 'sg-5b',
      caption: 'まん中は しめられた。戻して やり直そう',
      holder: 'r2',
      positions: at({ r0: [-3, -10], r1: [10, -4], r2: [10.2, 4.4], r3: [1, 1], r4: [-10, 6], r5: [-10, -4], d1: [7.8, 2.8], d2: [3, -5], d3: [-4, 4] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'r1', grade: 'ok', result: { type: 'next', beat: 'sg-2' }, note: '戻して やり直し。つぎは 中へ 止めてみよう' },
        { kind: 'pass', to: 'r3', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: 'まん中への コースには 相手が いた' },
      ],
    },
    {
      id: 'sg-6',
      caption: 'うしろから 相手が つめてくる！',
      holder: 'r3',
      positions: at({ r0: [-3, -10], r1: [10, -4], r2: [8.4, 6.4], r3: [1, 1], r4: [-10, 6], r5: [-10, -4], d1: [6, 2], d2: [4.5, -4.2], d3: [-1.1, 1.7] }),
      opensTo: { x: 0.9, y: 0.2 },
      hidden: { left: ['r4', 'r5', 'd3'] },
      timeLimit: 4,
      options: [
        { kind: 'touch', dir: { x: -0.2, y: -1 }, grade: 'good', result: { type: 'next', beat: 'sg-7' }, note: '相手から 遠い 足で、相手と 反対へ 止めた！' },
        { kind: 'touch', dir: { x: -0.5, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'd3', how: 'pressed' }, note: 'うしろの 相手が いる ほうへ 止めて、とられた。受ける 前に 左を 見よう' },
      ],
    },
    {
      id: 'sg-7',
      caption: '前を 向けた！ さっき 見た 反対側は？',
      holder: 'r3',
      positions: at({ r0: [-3, -10], r1: [10, -4], r2: [10, 6], r3: [0.6, -1], r4: [-10, 6], r5: [-10, -4], d1: [6, 2], d2: [4.5, -4.2], d3: [-1.1, 1.7] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'r5', grade: 'good', result: { type: 'clear' }, note: '相手と 反対へ 止めたから、すぐ フリーの 味方へ。相手は 3人とも 逆を つかれた' },
        { kind: 'pass', to: 'r4', grade: 'risky', result: { type: 'lost', by: 'd3' }, note: '寄せてきた 相手の 足に 当たった' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'd1' }, note: 'まん中で 持ちすぎると 3人に かこまれる' },
      ],
    },
  ];
  return {
    id: 'shadow',
    title: '影を 突く',
    theme: '相手が 出た うしろで 受ける',
    tip: 'まん中の 相手が ボールへ 飛び出すと、その うしろ（影）が あく。そこへ タイミングよく 入って 受けよう。まん中に 長く いると かこまれるから、ボールが 来る 前に 反対側へ スワイプして 見ておけば、受けて すぐ 反対へ 出せるよ！',
    mission: { goal: '影で 受けて 反対へ！', key: '相手が 出ていった うしろを ねらい、受ける 前に 反対側を 見る' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '172-173', title: '「小グリッド設置」ロンド', text: 'プレスに 出た DF の うしろ（影）の 小さな 四角で 受けると 2点。外から まん中へ 入る タイミングが 大事。' },
      { pages: '52-53', title: 'シャドーアタック', text: '相手の 背中側から 走りこむと、相手は ボールと 自分を 同時に 見られない。' },
      { pages: '76-77', title: '四角形の スペースに「着く」', text: '早く 入りすぎると つかまる。パスが 出る しゅん間に 着こう。' },
    ],
    players: roster(SHADOW_HOME, SHADOW_AWAY),
    start: 'sg-1',
    cones: [
      { x: -12, y: -12 },
      { x: 12, y: -12 },
      { x: 12, y: 12 },
      { x: -12, y: 12 },
      { x: -SMALL_GRID, y: -SMALL_GRID },
      { x: SMALL_GRID, y: -SMALL_GRID },
      { x: SMALL_GRID, y: SMALL_GRID },
      { x: -SMALL_GRID, y: SMALL_GRID },
    ],
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const SPLIT_HOME = ['h4', 'h6', 'h10', 'h2', 'h9', 'h7'];
const SPLIT_AWAY = ['a8', 'a6', 'a4', 'a5', 'a3', 'gk'];

function splitStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'sp-1',
      caption: '中盤 2人の うしろが フリー。どこへ 出す？',
      holder: 'h6',
      positions: at({ h4: [-8, -16], h6: [0, -8], h10: [1, 9], h2: [17, -3], h9: [-11, 21], h7: [12, 20], a8: [-4.5, 1], a6: [4.5, 1], a4: [-10, 22.5], a5: [4, 19], a3: [11, 21.5], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'sp-2' }, note: '中盤 2人の 間を通した！ パス 1本で、相手 2人を まとめて 追いこしたよ' },
        { kind: 'pass', to: 'h2', grade: 'ok', result: { type: 'next', beat: 'sp-1b' }, note: 'つながった。でも 相手の 中盤 2人は まだ ボールの前。間を通せば 一気に 進めた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '遠くの FW を ねらったら、とちゅうの 相手に カットされた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '持って 進むと、中盤の 2人に はさまれた' },
      ],
    },
    {
      id: 'sp-1b',
      caption: 'サイドへ 出したら、間が せまくなった',
      holder: 'h2',
      positions: at({ h4: [-6, -14], h6: [3, -6], h10: [6, 8], h2: [22, 0], h9: [-8, 20.5], h7: [18, 18], a8: [5, 3], a6: [15, 2], a4: [-6, 21], a5: [5, 18], a3: [18.5, 15], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h6', grade: 'good', result: { type: 'next', beat: 'sp-1' }, note: 'あわてず 戻して やり直し。間が あいているうちに 通そう' },
        { kind: 'pass', to: 'h10', grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '相手が 寄ってきて、間が しまっていた' },
        { kind: 'pass', to: 'h7', grade: 'risky', result: { type: 'lost', by: 'a3' }, note: 'たての コースには 相手が 待っていた' },
      ],
    },
    {
      id: 'sp-2',
      caption: '中盤を こえた！ FW が 2人とも 裏を ねらう',
      holder: 'h10',
      positions: at({ h4: [-6, -10], h6: [0, -2], h10: [1, 11], h2: [20, 6], h9: [-7, 24], h7: [5.5, 24], a8: [-3, 6], a6: [4, 7], a4: [-12, 25], a5: [2, 23], a3: [12, 24], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h7', space: { x: 7, y: 36 }, grade: 'cool', result: { type: 'next', beat: 'sp-3' }, note: '出てきた DF の 間へ スルーパス！ 今度は DF も 追いこした' },
        { kind: 'pass', to: 'h9', space: { x: -4, y: 36 }, grade: 'cool', result: { type: 'next', beat: 'sp-3b' }, note: '左の FW の 走りに 合わせて、DF の 間へ スルーパス！' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'sp-1' }, note: '安全に 戻した。でも せっかく 前を向けていた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '出てきた DF に つかまった' },
      ],
    },
    {
      id: 'sp-3',
      caption: '1対1！ 決めよう',
      holder: 'h7',
      positions: at({ h4: [-5, -4], h6: [0, 4], h10: [2, 16], h2: [20, 14], h9: [-8, 32], h7: [7, 36], a8: [-2, 12], a6: [5, 12], a4: [-6, 31], a5: [2, 28], a3: [12, 30], gk: [1.5, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '間を通す パス 2本で、相手 4人を 追いこして ゴール前へ' }],
    },
    {
      id: 'sp-3b',
      caption: '抜け出した！ 決めよう',
      holder: 'h9',
      positions: at({ h4: [-5, -4], h6: [0, 4], h10: [2, 16], h2: [20, 14], h9: [-4, 36], h7: [8, 33], a8: [-2, 12], a6: [5, 12], a4: [-9, 31], a5: [0, 30], a3: [10, 30], gk: [-1.5, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '間を通す パス 2本で、相手 4人を 追いこして ゴール前へ' }],
    },
  ];
  return {
    id: 'split',
    title: '間を通すパス',
    theme: '相手の あいだの 味方へ 縦パス',
    tip: '相手 2人の 間を 通すと、その 2人は 向きを変えて 戻らないと いけない。横パスでは 相手は 前に 残ったまま。間が あいているうちに 通そう！',
    mission: { goal: '間を通して ゴールを 決めろ！', key: '横パスより、相手の 間への 縦パス' },
    book: [
      { pages: '24-25', title: '「固定」と「分断」', text: '相手と 相手の きょりを 広げると、間に すきまが できる。その すきまを 通すのが 間を通す パス。' },
      { pages: '38-39', title: '前進サポートと 超えるサポート', text: '相手の 列と 列の「間」で 受けると、パス 1本で 相手の 列を こえられる。' },
      { pages: '104-105', title: 'FW の オフサイド活用術', text: 'FW は オフサイドに ならない 位置から、相手の うしろへ 走る。ルールを 知れば 味方に なる。' },
    ],
    players: roster(SPLIT_HOME, SPLIT_AWAY, 'gk'),
    start: 'sp-1',
    kickFrom: 'h4',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const SCAN_HOME = ['h4', 'h2', 'h8', 'h9', 'h7', 'h11'];
const SCAN_AWAY = ['a10', 'a6', 'a4', 'a5', 'a2', 'gk'];

function scanStage(): Stage {
  const beats: Beat[] = [
    {
      id: 's2-1',
      caption: 'パスが 来る。まわりを 見よう',
      holder: 'h8',
      positions: at({ h4: [-6, -22], h2: [18, -12], h8: [1, -6], h9: [1, 22], h7: [24, 6], h11: [-22, 10], a10: [-3, -2], a6: [-2, 10], a4: [-4, 28], a5: [8, 27], a2: [20, 12], gk: [0, 51] }),
      hidden: { left: ['a10'] },
      options: [
        { kind: 'dribble', dir: { x: 0.7, y: 1 }, grade: 'good', result: { type: 'next', beat: 's2-2' }, note: '左から来る相手を 見ていたから、あいている右へ 前を向けた！' },
        { kind: 'dribble', dir: { x: -0.7, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a10' }, note: '左の背中側に 相手がいた。受ける前に見ていれば 気づけた' },
        { kind: 'pass', to: 'h2', grade: 'ok', result: { type: 'next', beat: 's2-2b' }, note: '安全なパス。でも 前を向ける スペースがあった' },
      ],
    },
    {
      id: 's2-2',
      caption: '前を 向けた！ サイドは フリー？',
      holder: 'h8',
      positions: at({ h4: [-5, -14], h2: [18, -4], h8: [6, 1], h9: [2, 24], h7: [24, 12], h11: [-20, 16], a10: [-1, -1], a6: [5, 8], a4: [-3, 28], a5: [9, 27], a2: [17, 14], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h7', grade: 'good', result: { type: 'next', beat: 's2-3' }, note: '相手が 中に しぼったので、外の味方が フリーだった' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '真ん中は 相手が多くて、パスコースが ふさがっていた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '前の相手に つかまった。あいている味方を使おう' },
      ],
    },
    {
      id: 's2-2b',
      caption: 'SB へ つないだ。前へ 進もう',
      holder: 'h2',
      positions: at({ h4: [-6, -18], h2: [18, -10], h8: [6, -4], h9: [2, 22], h7: [24, 10], h11: [-20, 14], a10: [12, -8], a6: [4, 6], a4: [-3, 28], a5: [9, 27], a2: [16, 14], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h7', grade: 'good', result: { type: 'next', beat: 's2-3' }, note: 'たてのパスで 前進できた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '遠くて 真ん中を通るパスは 引っかかりやすい' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a10' }, note: '寄せてきた相手に つかまった。持ちすぎに 注意' },
      ],
    },
    {
      id: 's2-3',
      caption: 'つぎは 右の ウイングが 受ける。中を 見よう',
      holder: 'h7',
      positions: at({ h4: [-4, -8], h2: [19, 2], h8: [9, 8], h9: [4, 26], h7: [24, 14], h11: [-16, 28], a10: [4, 2], a6: [3, 12], a4: [-3, 32], a5: [15, 19], a2: [23.5, 19.5], gk: [0, 51] }),
      hidden: { left: ['a5'] },
      opening: { at: { x: 9, y: 34 }, radius: 3.5 },
      options: [
        { kind: 'pass', to: 'h9', space: { x: 9, y: 34 }, grade: 'cool', result: { type: 'next', beat: 's2-4' }, note: 'DF の 間から スペースへ スルーパス！ 中の 相手が 出てきたのを 見ていたから 通せた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '足元への コースには 相手がいた。走りこむ スペースへ 出そう' },
        { kind: 'dribble', dir: { x: -1, y: 0.5 }, grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '中から寄せてきた相手に つかまった' },
        { kind: 'dribble', dir: { x: 0.3, y: 1 }, grade: 'ok', result: { type: 'next', beat: 's2-3b' }, note: 'たて突破。でも 中を使えば もっと簡単だった' },
      ],
    },
    {
      id: 's2-3b',
      caption: '深くまで 運んだ。ゴール前は？',
      holder: 'h7',
      positions: at({ h4: [-4, 0], h2: [20, 14], h8: [12, 38], h9: [4, 44], h7: [25, 36], h11: [-10, 40], a10: [6, 16], a6: [8, 30], a4: [3, 45.5], a5: [19, 32], a2: [23, 26], gk: [3, 51] }),
      curves: { h7: { x: 30, y: 22 } },
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 's2-4c' }, note: 'マイナスの折り返しは、守る側が いちばん苦しいパス' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'マークされている味方へのパスは カットされやすい' },
        { kind: 'shoot', grade: 'risky', result: { type: 'shot' }, note: '角度がないシュートは 入りにくい。もっと良い味方がいた' },
      ],
    },
    {
      id: 's2-4',
      caption: 'ゴール前！ キーパーの いない ほうへ！',
      holder: 'h9',
      positions: at({ h4: [-4, 0], h2: [20, 6], h8: [10, 22], h9: [9, 34], h7: [22, 20], h11: [-10, 36], a10: [6, 10], a6: [5, 22], a4: [1, 38], a5: [15, 26], a2: [21, 22], gk: [1.8, 50.5] }),
      options: [
        { kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'フリーで シュートまで いけた！' },
        { kind: 'pass', to: 'h11', grade: 'ok', result: { type: 'next', beat: 's2-4b' }, note: 'つながったけど、自分で打てる場面だった' },
      ],
    },
    {
      id: 's2-4b',
      caption: 'ファーで フリー！ 決めよう',
      holder: 'h11',
      positions: at({ h4: [-4, 2], h2: [20, 8], h8: [10, 26], h9: [8, 36], h7: [22, 22], h11: [-8, 40], a10: [6, 12], a6: [5, 24], a4: [2, 40], a5: [14, 30], a2: [22, 16], gk: [-1.5, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '逆サイドの味方を使って 決めにいけた' }],
    },
    {
      id: 's2-4c',
      caption: '折り返しだ！ すみを ねらおう',
      holder: 'h8',
      positions: at({ h4: [-4, 2], h2: [20, 16], h8: [12, 38], h9: [1.5, 45], h7: [25, 38], h11: [-10, 41], a10: [7, 20], a6: [9, 33], a4: [6, 46.5], a5: [19, 34], a2: [23, 30], gk: [2.5, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '折り返しから フリーで シュート' }],
    },
  ];
  return {
    id: 'scan',
    title: '受ける前に見る',
    theme: '首を振って まわりを知る',
    tip: 'ボールが来る前に 左右にスワイプすると まわりが見えるよ。見えていない相手は、見ないと わからない！',
    mission: { goal: '首を振って フリーの 味方を 見つけろ！', key: 'ボールが来る前に 左右へ スワイプ' },
    book: [
      { pages: '36-37', title: 'サッカーの 4つの P', text: 'サッカーは まず「見る」から。よく 見るから、いい 場所に 立てる。' },
      { pages: '162-163', title: 'ミス ②「フリーマンの 自覚」', text: 'フリーの 味方が いても、気づかないと 使えない。首を 振って 見つけよう。' },
      { pages: '82-83', title: '対スライド術', text: '相手が ボールばかり 見ていると、うしろが あく。そこを ねらおう。' },
    ],
    players: roster(SCAN_HOME, SCAN_AWAY, 'gk'),
    start: 's2-1',
    kickFrom: 'h4',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const BODY_HOME = ['h4', 'h6', 'h8', 'h9', 'h11'];
const BODY_AWAY = ['a8', 'a6', 'a4', 'a5', 'a3', 'gk'];

function bodyStage(): Stage {
  const beats: Beat[] = [
    {
      id: 's3-1',
      caption: 'どっちへ トラップする？',
      holder: 'h8',
      positions: at({ h4: [-14, -18], h6: [-2, -4], h8: [-10, 4], h9: [-1, 24], h11: [-27, 16], a8: [-17, 8], a6: [2, 12], a4: [-4, 30], a5: [6, 29], a3: [-22, 22], gk: [0, 51] }),
      timeLimit: 3,
      options: [
        { kind: 'touch', dir: { x: 0.4, y: 1 }, grade: 'good', result: { type: 'next', beat: 's3-2' }, note: '体を開いて 前向きにトラップ。前の選択肢が いっぱい見える' },
        { kind: 'touch', dir: { x: 0, y: -1 }, grade: 'ok', result: { type: 'next', beat: 's3-2b' }, note: 'ゴールに 背を向けたトラップ。安全だけど 前が見えない' },
        { kind: 'touch', dir: { x: -1, y: 0.3 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '相手のいる方へ トラップしてしまった' },
      ],
    },
    {
      id: 's3-2',
      caption: '前を 向けた！ FW が 間へ 走る',
      holder: 'h8',
      positions: at({ h4: [-12, -12], h6: [-2, 0], h8: [-8, 9], h9: [-1, 26], h11: [-26, 20], a8: [-14, 8], a6: [-11, 15], a4: [-5, 31], a5: [6, 30], a3: [-22, 24], gk: [0, 51] }),
      opening: { at: { x: 0, y: 36 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h9', space: { x: 0, y: 36 }, grade: 'cool', result: { type: 'next', beat: 's3-3' }, note: 'センターバックの 間へ スルーパス！前を向いていたから 出せた' },
        { kind: 'pass', to: 'h11', grade: 'ok', result: { type: 'next', beat: 's3-3b' }, note: 'サイドへ展開。もっと ゴールに近づけるパスも あった' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '前に運ぶと、寄せてきた相手に つかまった' },
      ],
    },
    {
      id: 's3-2b',
      caption: 'うしろ向きで 受けた。前を 向いているのは？',
      holder: 'h8',
      positions: at({ h4: [-13, -14], h6: [-3, -1], h8: [-10, 2], h9: [-1, 24], h11: [-26, 16], a8: [-11, 5], a6: [-2, 10], a4: [-4, 30], a5: [6, 29], a3: [-22, 22], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h6', grade: 'good', result: { type: 'next', beat: 's3-2c' }, note: '前を向いている味方に 落とした。これも正解' },
        { kind: 'dribble', dir: { x: 0.3, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '背中に相手がいるのに 振り向くと 取られる' },
      ],
    },
    {
      id: 's3-2c',
      caption: 'スルーパスの チャンス',
      holder: 'h6',
      positions: at({ h4: [-12, -10], h6: [-3, 1], h8: [-9, 6], h9: [-1, 27], h11: [-26, 20], a8: [-11, 5], a6: [3, 10], a4: [-5, 31], a5: [6, 30], a3: [-22, 24], gk: [0, 51] }),
      opening: { at: { x: 0, y: 36 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h9', space: { x: 0, y: 36 }, grade: 'cool', result: { type: 'next', beat: 's3-3' }, note: '落として 前を向いた味方から 前進。三人目の動き！' },
        { kind: 'pass', to: 'h11', grade: 'ok', result: { type: 'next', beat: 's3-3b' }, note: 'サイドへ展開。中のFWも 狙えた' },
      ],
    },
    {
      id: 's3-3',
      caption: '1対1！ 決めよう',
      holder: 'h9',
      positions: at({ h4: [-10, 0], h6: [-2, 12], h8: [-6, 22], h9: [0, 36], h11: [-22, 30], a8: [-12, 14], a6: [-6, 18], a4: [-4, 33], a5: [5, 32], a3: [-20, 26], gk: [0, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '前を向いたところから 一気に ゴール前へ' }],
    },
    {
      id: 's3-3b',
      caption: '左サイドから。中へ 合わせよう',
      holder: 'h11',
      positions: at({ h4: [-10, 4], h6: [-4, 24], h8: [-8, 38], h9: [2, 42], h11: [-27, 26], a8: [-12, 16], a6: [-7, 26], a4: [0, 43.5], a5: [7, 40], a3: [-20, 27], gk: [-2, 50.5] }),
      options: [
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 's3-3c' }, note: 'マークの外れた 中の味方へ' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'マークされている味方へのパスは カットされやすい' },
        { kind: 'shoot', grade: 'risky', result: { type: 'shot' }, note: '遠くて 角度もない。中に良い味方がいた' },
      ],
    },
    {
      id: 's3-3c',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h4: [-10, 6], h6: [-4, 26], h8: [-7, 39], h9: [3, 44], h11: [-23, 32], a8: [-12, 18], a6: [-7, 30], a4: [1, 45], a5: [7, 42], a3: [-19, 30], gk: [-2, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'サイドから中へ つないで フィニッシュ' }],
    },
  ];
  return {
    id: 'body',
    title: '体の向き',
    theme: '前を向ける 受け方',
    tip: 'ボールを受けた最初のタッチで、体の向きが決まるよ。前を向けば パスの選択肢が ぐっと増える！',
    mission: { goal: '前を向いて ゴールへ！', key: '最初の タッチで 前向きに' },
    book: [
      { pages: '156-157', title: 'ロンドの キーファクター', text: 'かかとパスは なし。体の 向きを 作って、遠い ほうの 足で 止めよう。間に合わない ときは 落として やり直し。' },
      { pages: '158-159', title: 'ロンドで 意識する 4つの サポート', text: 'ボールを 持つ 人は、どこへでも パスできる 向きで いよう。' },
      { pages: '44-45', title: 'パスコースを 隠す', text: '体と 顔の 向きで、相手を だますことも できる。' },
    ],
    players: roster(BODY_HOME, BODY_AWAY, 'gk'),
    start: 's3-1',
    kickFrom: 'h4',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const OVERLOAD_HOME = ['h8', 'h7', 'h6'];
const OVERLOAD_AWAY = ['a4', 'a5', 'gk'];

function overloadStage(): Stage {
  const beats: Beat[] = [
    {
      id: 's4-1',
      caption: '2対1！ どう くずす？',
      holder: 'h8',
      positions: at({ h8: [-4, 18], h7: [12, 20], h6: [-6, 6], a4: [1, 28], a5: [-12, 27], gk: [0, 51] }),
      options: [
        { kind: 'dribble', dir: { x: 0.2, y: 1 }, grade: 'good', result: { type: 'next', beat: 's4-2' }, note: 'ドリブルで 相手に向かって 引きつけた。これで 味方が フリーになる' },
        { kind: 'pass', to: 'h7', grade: 'ok', result: { type: 'next', beat: 's4-2b' }, note: 'パスが 早すぎた。相手が 味方の方へ 移れてしまう' },
        { kind: 'dribble', dir: { x: -1, y: 0.3 }, grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '横に逃げると 2対1 が なくなって、カバーの相手に つかまった' },
      ],
    },
    {
      id: 's4-2',
      caption: '寄せてきた！ 今だ！',
      holder: 'h8',
      positions: at({ h8: [-2, 25], h7: [11, 30], h6: [-5, 14], a4: [-1, 28.5], a5: [-12, 34], gk: [0, 51] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 's4-3' }, note: '相手を 引きつけてから パス。2対1 の お手本！' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '相手が 来たのに 持ちすぎた。引きつけたら すぐ はなそう' },
        { kind: 'shoot', grade: 'risky', result: { type: 'shot' }, note: 'ゴールまで 遠すぎる。フリーの 味方がいた' },
      ],
    },
    {
      id: 's4-2b',
      caption: 'パス先へ 寄せてきた。走ったのは？',
      holder: 'h7',
      positions: at({ h8: [-3, 22], h7: [12, 21], h6: [-5, 12], a4: [11, 24.5], a5: [-12, 32], gk: [0, 51] }),
      timeLimit: 4,
      opening: { at: { x: -3, y: 34 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h8', space: { x: -3, y: 34 }, grade: 'cool', result: { type: 'next', beat: 's4-3b' }, note: 'パスして 走る ワンツーで、もう一度 2対1 を作れた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '寄せてきた相手に つかまった。あいた仲間を 使おう' },
      ],
    },
    {
      id: 's4-3',
      caption: 'フリー！ 決めよう',
      holder: 'h7',
      positions: at({ h8: [-1, 30], h7: [9, 37], h6: [-4, 20], a4: [0, 32], a5: [-8, 40], gk: [2.5, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '2対1 を 崩して フリーで シュート' }],
    },
    {
      id: 's4-3b',
      caption: '抜け出した！ 決めよう',
      holder: 'h8',
      positions: at({ h8: [-3, 34], h7: [10, 28], h6: [-4, 20], a4: [7, 27], a5: [-10, 38], gk: [-1, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'ワンツーで 相手の背中を とった' }],
    },
  ];
  return {
    id: 'overload',
    title: '数的優位',
    theme: '2対1 で 相手を 引きつける',
    tip: '味方が 1人多いときは、ボールを持って 相手に向かっていこう。相手が 寄ってきたら、そのとき パス！ 早すぎても おそすぎても ダメだよ。',
    mission: { goal: '2対1 で 相手を 抜け！', key: '引きつけてから パス' },
    book: [
      { pages: '20-21', title: '5つの 優位性', text: '相手より 人数が 多いことを「数的優位」と いうよ。' },
      { pages: '54-55', title: '相手を 固定する 運ぶドリブル', text: 'ドリブルで 相手に 向かうと、相手は 寄ってきて 動けなくなる（固定）。その しゅん間に パス！' },
      { pages: '120-121', title: '壁パスの 活用', text: 'パスして すぐ 走る「ワンツー」。2人で 1人を こえられる。' },
    ],
    players: roster(OVERLOAD_HOME, OVERLOAD_AWAY, 'gk'),
    start: 's4-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const THIRD_HOME = ['h4', 'h6', 'h8', 'h9', 'h11'];
const THIRD_AWAY = ['a9', 'a10', 'a6', 'a4', 'a5', 'gk'];

function thirdManStage(): Stage {
  const beats: Beat[] = [
    {
      id: 's5-1',
      caption: 'CB から。中盤は マークされている',
      holder: 'h4',
      positions: at({ h4: [-6, -20], h6: [4, -14], h8: [-10, -6], h9: [-3, 2], h11: [-24, 6], a9: [-3, -15], a10: [-9, -3], a6: [2, 6], a4: [-4, 18], a5: [6, 18], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h9', grade: 'good', result: { type: 'next', beat: 's5-2' }, note: '下りてきた FW に 当てる。三人目が 前を向く 準備' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a10' }, note: 'マークされた 味方に 直接 出すと ねらわれる' },
        { kind: 'dribble', dir: { x: 0.2, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '前から 来た相手に つかまった' },
      ],
    },
    {
      id: 's5-2',
      caption: 'FW の 背中に DF！ 走ってくる 三人目は？',
      holder: 'h9',
      oneTouch: true,
      positions: at({ h4: [-5, -16], h6: [3, -10], h8: [-10, -2], h9: [-3, 1], h11: [-24, 10], a9: [-4, -12], a10: [-8, -6], a6: [-2, 4], a4: [-4, 18], a5: [6, 18], gk: [0, 51] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 's5-3' }, note: 'ワンタッチで 落とした。走ってきた 三人目が 前を向ける' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '背中に 相手がいるのに 振り向くと 取られる' },
        { kind: 'pass', to: 'h4', grade: 'ok', result: { type: 'next', beat: 's5-1' }, note: '安全に 戻した。でも 前を向いた 仲間が いた' },
      ],
    },
    {
      id: 's5-3',
      caption: '前を 向いた！ FW が 裏へ 走る',
      holder: 'h8',
      positions: at({ h4: [-4, -10], h6: [2, -4], h8: [-9, 4], h9: [1, 12], h11: [-24, 16], a9: [-4, -8], a10: [-8, -2], a6: [-12, 12], a4: [-6, 21], a5: [6, 20], gk: [0, 51] }),
      opening: { at: { x: 1, y: 34 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h9', space: { x: 1, y: 34 }, grade: 'cool', result: { type: 'next', beat: 's5-4' }, note: 'A→B→C で 前を向いて、FW の 走りに スルーパス！' },
        { kind: 'pass', to: 'h11', grade: 'ok', result: { type: 'next', beat: 's5-4b' }, note: 'サイドへ 展開。中の FW も ねらえた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '前に 運ぶと 目の前の相手に つかまった' },
      ],
    },
    {
      id: 's5-4',
      caption: '1対1！ 決めよう',
      holder: 'h9',
      positions: at({ h4: [-4, 0], h6: [2, 8], h8: [-6, 18], h9: [1, 34], h11: [-22, 26], a9: [-3, 1.8], a10: [-8, 8], a6: [-8, 17], a4: [-3, 30], a5: [6, 30], gk: [0, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '三人目の動きで 一気に ゴール前へ' }],
    },
    {
      id: 's5-4b',
      caption: 'サイドから。中で フリーは？',
      holder: 'h11',
      positions: at({ h4: [-4, 0], h6: [0, 14], h8: [-8, 36], h9: [2, 42], h11: [-24, 22], a9: [-3, 1.8], a10: [-8, 10], a6: [-7, 24], a4: [1, 43.5], a5: [7, 40], gk: [-2, 50.5] }),
      options: [
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 's5-5' }, note: 'マークの 外れた 味方へ' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'マークされている 味方への パスは カットされやすい' },
        { kind: 'shoot', grade: 'risky', result: { type: 'shot' }, note: '遠くて 角度もない。中に 良い味方が いた' },
      ],
    },
    {
      id: 's5-5',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h4: [-4, 2], h6: [0, 18], h8: [-7, 38], h9: [3, 44], h11: [-23, 26], a9: [-3, 3.8], a10: [-8, 14], a6: [-7, 28], a4: [1, 45], a5: [7, 42], gk: [-2, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'サイドから 中へ つないで フィニッシュ' }],
    },
  ];
  return {
    id: 'third-man',
    title: '三人目の動き',
    theme: 'A→B→C で 前を向く',
    tip: '前を向けない 味方に 直接 出さず、いったん 別の味方に 当ててから 三人目へ。ワンタッチで すばやく つなごう！',
    mission: { goal: '三人目で 前を向け！', key: '当てて、落として、スルーパス' },
    book: [
      { pages: '26-27', title: '2つの「GIVER」', text: 'ボールに さわらなくても、味方に 時間と 場所を プレゼントできる。それを もらうのが「三人目」。' },
      { pages: '70-71', title: '5つの「小四角形」', text: '中の 味方に 当てて、あいた 場所へ。三人目の 動きで 前に 進む。' },
      { pages: '174-175', title: '「3人目の動き誘発」ロンド', text: '本の 練習でも、三人目へ つなぐと 点が もらえるよ。' },
    ],
    players: roster(THIRD_HOME, THIRD_AWAY, 'gk'),
    start: 's5-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const BUILD_HOME = ['h1', 'h4', 'h5', 'h6', 'h9'];
const BUILD_AWAY = ['a9', 'a11', 'a6', 'a4', 'a5', 'gk'];

function buildUpStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bu-1',
      caption: 'もう 目の前に FW が 来た！',
      holder: 'h4',
      positions: at({ h1: [0, -49], h4: [-12, -38], h5: [12, -38], h6: [1, -22], h9: [-2, 4], a9: [-10.4, -35.6], a11: [2, -36.5], a6: [0, -18.5], a4: [-3, 7], a5: [6, 7], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h1', grade: 'good', result: { type: 'next', beat: 'bu-2' }, note: 'キーパーへ 戻した。キーパーも 11人目の 味方。相手 FW を 引き出せる' },
        { kind: 'pass', to: 'h5', grade: 'risky', result: { type: 'lost', by: 'a11' }, note: 'もう 1人の FW が CB の 間で 待っていた' },
        { kind: 'pass', to: 'h6', grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '前から 来た FW に コースを 消されていた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '遠くへ 大きく 蹴ると、相手の DF に はね返された' },
        { kind: 'dribble', dir: { x: -1, y: 0.1 }, grade: 'good', result: { type: 'next', beat: 'bu-1s' }, note: 'サイドへ 逃げるように 運んだ。ボールを 守りながら、相手 FW を 外へ 引っぱれる' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '目の前の FW に つかまった' },
      ],
    },
    {
      id: 'bu-1s',
      caption: 'FW が ついてきた！ 前は せまい',
      holder: 'h4',
      positions: at({ h1: [-5, -48], h4: [-21, -37], h5: [10, -40], h6: [-1, -23], h9: [-2, 4], a9: [-18.2, -35.3], a11: [-4, -38.5], a6: [-1, -19], a4: [-3, 7], a5: [6, 7], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h1', grade: 'good', result: { type: 'next', beat: 'bu-2s' }, note: '外へ 引っぱってから キーパーへ。中央の FW が 寄せてくる' },
        { kind: 'pass', to: 'h5', grade: 'risky', result: { type: 'lost', by: 'a11' }, note: 'もう 1人の FW が CB の 間で 待っていた' },
        { kind: 'pass', to: 'h6', grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '中から 追ってきた FW に コースを 消されていた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a9' }, note: 'タッチラインぎわで 逃げ場が なくなり、つかまった' },
      ],
    },
    {
      id: 'bu-2s',
      caption: '中央の FW が 寄せてきた！ あいているのは？',
      holder: 'h1',
      positions: at({ h1: [-4, -48], h4: [-18, -39], h5: [12, -40], h6: [2, -24], h9: [-2, 4], a9: [-15.5, -39.5], a11: [-4.5, -43.5], a6: [1, -19], a4: [-3, 7], a5: [6, 7], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h5', grade: 'cool', result: { type: 'next', beat: 'bu-3' }, note: 'サイドへ 運んで 相手を 引きつけたから、反対の CB が フリー！ キーパーを 使った 組み立ての お手本' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '追ってきた FW が、まだ CB の そばに 残っていた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '遠くへ 大きく 蹴ると、相手の DF に はね返された' },
      ],
    },
    {
      id: 'bu-2',
      caption: '中央の FW が 寄せてきた！ あいているのは？',
      holder: 'h1',
      positions: at({ h1: [0, -49], h4: [-13, -40], h5: [14, -40], h6: [3, -24], h9: [-2, 4], a9: [-10, -39.5], a11: [-0.5, -44.5], a6: [1, -19], a4: [-3, 7], a5: [6, 7], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h5', grade: 'cool', result: { type: 'next', beat: 'bu-3' }, note: '1人は CB、もう 1人は キーパーに 引きつけたから、反対の CB が フリー！ キーパーを 使った 組み立ての お手本' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '最初の FW が、まだ CB の そばに 残っていた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '遠くへ 大きく 蹴ると、相手の DF に はね返された' },
      ],
    },
    {
      id: 'bu-3',
      caption: '前が あいている',
      holder: 'h5',
      positions: at({ h1: [2, -47], h4: [-14, -38], h5: [14, -40], h6: [3, -24], h9: [-2, 4], a9: [-8, -37], a11: [2, -42], a6: [2, -20], a4: [-3, 7], a5: [6, 7], gk: [0, 51] }),
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'good', result: { type: 'next', beat: 'bu-4' }, note: 'あいている スペースへ 運んだ。相手の 中盤が 出てくるのを 待てる' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'bu-4b' }, note: 'つながった。でも 中盤の 味方の うしろには まだ 相手が いた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a11' }, note: '戻すと、また FW に ねらわれる' },
      ],
    },
    {
      id: 'bu-4',
      caption: '中盤が 出てきた！ その まわりが あいた',
      holder: 'h5',
      positions: at({ h1: [2, -44], h4: [-12, -32], h5: [14, -28], h6: [2, -18], h9: [-2, 6], a9: [-7, -33], a11: [2, -37], a6: [10, -22], a4: [-3, 8], a5: [6, 8], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h6', grade: 'cool', result: { type: 'clear' }, note: '運んで 相手を 引き出してから 縦パス！ 相手の FW も 中盤も こえた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '出てきた 相手に つかまった。引きつけたら はなそう' },
      ],
    },
    {
      id: 'bu-4b',
      caption: 'うしろから 来た！ 前を 向けないなら？',
      holder: 'h6',
      positions: at({ h1: [2, -45], h4: [-12, -34], h5: [14, -34], h6: [3, -23], h9: [-2, 4], a9: [-7, -35], a11: [2, -39], a6: [2.5, -20.5], a4: [-3, 7], a5: [6, 7], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h5', grade: 'good', result: { type: 'next', beat: 'bu-4' }, note: '前を 向いている CB に 落とした。やり直しも 立派な 判断' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '背中の 相手に 取られた' },
      ],
    },
  ];
  return {
    id: 'build-up',
    title: 'GKと 組み立て',
    theme: 'キーパーも 使って 前へ',
    tip: '前から 相手が 来たら、キーパーへ 戻すのも、サイドへ 運んで 逃げるのも いい判断。相手が キーパーへ 寄ってくれば、反対側の 味方が フリーになる。最後は 相手を こえる 縦パスで 前へ！',
    mission: { goal: '相手の FW と 中盤を こえろ！', key: 'キーパーで 相手を 引き出して、反対へ' },
    clearHeadline: '前進 成功！',
    book: [
      { pages: '60-61', title: 'GK への バックパス', text: '後ろへの パスは 逃げじゃない。相手を キーパーまで 引き出せば、ほかの 味方が フリーになる。' },
      { pages: '54-55', title: '相手を 固定する 運ぶドリブル', text: 'あいている ところへ 運ぶと、相手は 出てくるか 迷う。出てきたら、その うしろが あく。' },
      { pages: '194-195', title: '「MFサポートの調整」ロンド', text: '中盤の 2人は 同じ 高さに 並ばない。高さを ずらすと、パスの 通り道が できる。' },
    ],
    players: roster(BUILD_HOME, BUILD_AWAY, 'h1', 'gk'),
    start: 'bu-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const PAUSA_HOME = ['h8', 'h9', 'h7', 'h11'];
const PAUSA_AWAY = ['a6', 'a4', 'a5', 'gk'];

function pausaStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'pa-1',
      caption: 'カウンター！ でも 前は マークされている',
      holder: 'h8',
      positions: at({ h8: [0, 10], h9: [-1, 24], h7: [16, 3], h11: [-16, 4], a6: [-6, 4], a4: [-2, 26.5], a5: [6, 25], gk: [0, 51] }),
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'good', result: { type: 'next', beat: 'pa-2' }, note: 'あわてず 運んで、味方が 上がってくる 時間を 作った。これが パウサ' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '急ぎすぎ！ FW には 相手が ぴったり ついていた' },
        { kind: 'shoot', grade: 'risky', result: { type: 'shot' }, note: 'ゴールまで 40m 以上。味方を 待てば もっと いい形に なった' },
      ],
    },
    {
      id: 'pa-2',
      caption: '両サイドが 着いた！ 3対2 だ',
      holder: 'h8',
      positions: at({ h8: [0, 20], h9: [-2, 33], h7: [13, 26], h11: [-13, 26], a6: [-5, 13], a4: [-3, 35], a5: [1, 24.5], gk: [0, 51] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 'pa-3' }, note: '味方が 着いてから パス。DF が 1人 寄ってきたので、外の 味方が フリー！' },
        { kind: 'pass', to: 'h11', grade: 'good', result: { type: 'next', beat: 'pa-3b' }, note: '逆の サイドも フリーだった。どちらでも 3対2 を 生かせた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'FW の 役目は DF を 連れていくこと。そこへの パスは ねらわれる' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '持ちすぎた！ 味方が 着いたら すぐ 出そう' },
      ],
    },
    {
      id: 'pa-3',
      caption: 'フリー！ 決めよう',
      holder: 'h7',
      positions: at({ h8: [1, 28], h9: [-3, 40], h7: [11, 36], h11: [-11, 36], a6: [-4, 22], a4: [-2, 40], a5: [5, 30], gk: [2.5, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '待って、着いて、3対2。あわてない 速攻で ゴール' }],
    },
    {
      id: 'pa-3b',
      caption: 'フリー！ 決めよう',
      holder: 'h11',
      positions: at({ h8: [1, 28], h9: [-1, 40], h7: [11, 36], h11: [-11, 36], a6: [-4, 22], a4: [0, 40], a5: [-3, 30], gk: [-2.5, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '待って、着いて、3対2。あわてない 速攻で ゴール' }],
    },
  ];
  return {
    id: 'pausa',
    title: 'パウサ',
    theme: 'ためて、味方を 待つ',
    tip: 'ボールを 奪ったら すぐ 前へ… でも 味方が まだ 来ていない ときは、運びながら 待とう（パウサ）。味方が 着いて 人数が そろったら、そこで パス！',
    mission: { goal: '速攻を 3対2 で 決めろ！', key: '急がず 運んで、味方が 着いたら パス' },
    book: [
      { pages: '178-179', title: '「パウサ」を 与える', text: 'ボールを 持ったまま 少し 待つ。それだけで 味方が 上がる 時間が 生まれる。' },
      { pages: '88-89', title: '最終ラインを 固定する FW', text: 'FW が DF を 連れて 走ると、その 手前に スペースが できる。' },
      { pages: '136-137', title: 'エリアに「いる」より「着く」', text: '早く 着きすぎると マークされる。パスが 出る しゅん間に 着くのが いちばん。' },
    ],
    players: roster(PAUSA_HOME, PAUSA_AWAY, 'gk'),
    start: 'pa-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const SWITCH_HOME = ['h6', 'h8', 'h9', 'h11', 'h7', 'h2'];
const SWITCH_AWAY = ['a8', 'a6', 'a2', 'a4', 'a5', 'a3', 'gk'];

function switchStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'sw-1',
      caption: 'みんな 左へ 寄ってきた',
      holder: 'h8',
      positions: at({ h6: [-3, 0], h8: [-11, 6], h9: [-4, 22], h11: [-19, 17], h7: [19, 16], h2: [17, 4], a8: [-8, 11], a6: [-4, 4], a2: [-18, 20], a4: [-6, 24.5], a5: [2, 26], a3: [11, 25], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 'sw-2' }, note: '相手が 寄った 反対へ サイドチェンジ！ 右の 味方は 前に 相手が いない' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'sw-1b' }, note: 'いったん 中へ 戻した。反対側へ 運ぶ 準備' },
        { kind: 'pass', to: 'h11', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '相手が 集まっている 方の 味方には マークが ついていた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'まん中の FW は 相手に かこまれていた' },
      ],
    },
    {
      id: 'sw-1b',
      caption: 'まだ 左に 寄っている',
      holder: 'h6',
      positions: at({ h6: [-3, 0], h8: [-15, 8], h9: [-3, 22], h11: [-24, 18], h7: [24, 16], h2: [20, 4], a8: [-8, 8], a6: [-8, -3], a2: [-21, 20], a4: [-5, 24.5], a5: [3, 26], a3: [13, 25], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h7', grade: 'good', result: { type: 'next', beat: 'sw-2' }, note: '中を 経由して 反対へ。相手の すきを 使えた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'まん中の FW は 相手に かこまれていた' },
      ],
    },
    {
      id: 'sw-2',
      caption: 'DF が 出てきた。外から SB が 追い越す',
      holder: 'h7',
      positions: at({ h6: [0, 4], h8: [-8, 12], h9: [0, 26], h11: [-20, 24], h7: [24, 18], h2: [26.5, 23], a8: [-4, 12], a6: [-2, 6], a2: [-18, 24], a4: [-2, 27], a5: [6, 27.5], a3: [20.5, 22], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'next', beat: 'sw-3' }, note: '追い越した SB へ！ 出てきた DF 1人に 2人で 勝った（オーバーラップ）' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '1対1 に こだわって 取られた。追い越す 味方が いた' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'sw-1b' }, note: '安全に 戻した。でも 2対1 の チャンスだった' },
      ],
    },
    {
      id: 'sw-3',
      caption: '深くまで 来た！ ゴール前は？',
      holder: 'h2',
      positions: at({ h6: [2, 18], h8: [11, 34], h9: [3, 44.5], h11: [-10, 40], h7: [18, 30], h2: [25, 42], a8: [2, 26], a6: [-2, 30], a2: [-12, 38], a4: [2, 46], a5: [8, 45], a3: [21, 34], gk: [2.5, 50] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'sw-4' }, note: 'うしろへ 戻す マイナスの クロス！ DF は ゴールへ 戻りながら 守るので、ここが いちばん あく' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'ゴール前の FW には DF が 2人 いた' },
        { kind: 'shoot', grade: 'risky', result: { type: 'shot' }, note: '角度が ない。うしろの 味方が フリーだった' },
      ],
    },
    {
      id: 'sw-4',
      caption: 'マイナスだ！ 決めよう',
      holder: 'h8',
      positions: at({ h6: [2, 22], h8: [11, 36], h9: [0, 45], h11: [-8, 42], h7: [18, 34], h2: [25, 44], a8: [4, 28], a6: [-1, 32], a2: [-11, 40], a4: [4, 47.5], a5: [7, 46], a3: [21, 38], gk: [2.5, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'サイドチェンジ → 追い越し → マイナス。相手を 左右に ゆさぶって ゴール' }],
    },
  ];
  return {
    id: 'switch',
    title: 'サイドチェンジ',
    theme: '寄った 反対を ねらう',
    tip: '相手は ボールの ほうへ 寄ってくる。だから 反対の サイドは あく。大きく 振って、追い越す 味方と 2対1。最後は ゴール前へ 戻す マイナスの クロスだ！',
    mission: { goal: '逆サイドから 崩して ゴール！', key: '相手が 寄ったら、反対へ' },
    book: [
      { pages: '82-83', title: '相手の スライドに 勝つ', text: 'DF は ボールの ほうへ 横に ずれて 守る。ずれ終わる 前に 反対へ 運べば、相手は 間に合わない。' },
      { pages: '92-93', title: '3対2 の 崩し方', text: 'ボールを 持つ 味方を 外から 追い越す（オーバーラップ）と、1人の DF に 2人で 勝てる。' },
      { pages: '116-117', title: 'マイナスの クロス', text: 'ゴールラインから うしろへ 戻す クロスは、ゴールへ 戻る DF が いちばん 守りにくい。' },
      { pages: '202-203', title: '「クロスフィニッシュ」ロンド ②', text: '本の 練習でも、パスを つないでから 反対へ 振って、クロスで 決める。' },
    ],
    players: roster(SWITCH_HOME, SWITCH_AWAY, 'gk'),
    start: 'sw-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const BEHIND_HOME = ['h6', 'h8', 'h9', 'h11', 'h7'];
const BEHIND_AWAY = ['a8', 'a6', 'a2', 'a4', 'a5', 'a3', 'gk'];

function behindStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bh-1',
      caption: 'FW が CB を 連れてきた。CB と SB の 間が あいた！',
      holder: 'h8',
      positions: at({ h6: [4, 2], h8: [-6, 10], h9: [-2, 20], h11: [-15, 24], h7: [18, 22], a8: [-11, 13], a6: [3, 13], a2: [-20, 25], a4: [-1, 22.5], a5: [6, 26], a3: [17, 25], gk: [0, 51] }),
      opening: { at: { x: -11, y: 38 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h11', space: { x: -11, y: 38 }, grade: 'cool', result: { type: 'next', beat: 'bh-2' }, note: 'CB と SB の 間へ スルーパス！ SB の 背中は 見えない 場所（死角）' },
        { kind: 'pass', to: 'h9', grade: 'good', result: { type: 'next', beat: 'bh-1b' }, note: '下りてきた FW の 足元へ。ここから もう 1本で 裏を ねらえる' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '運ぶと 寄ってきた 相手に つかまった' },
      ],
    },
    {
      id: 'bh-1b',
      caption: '背中に CB。左が 裏へ 走る',
      holder: 'h9',
      oneTouch: true,
      positions: at({ h6: [4, 4], h8: [-5, 12], h9: [-2, 19], h11: [-14, 25], h7: [18, 23], a8: [-10, 14], a6: [4, 15], a2: [-20, 25.5], a4: [-0.5, 21.5], a5: [6, 26], a3: [17, 25.5], gk: [0, 51] }),
      timeLimit: 3,
      opening: { at: { x: -11, y: 38 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h11', space: { x: -11, y: 38 }, grade: 'cool', result: { type: 'next', beat: 'bh-2' }, note: 'ワンタッチで 裏へ！ CB は FW に ついてきたので、うしろは だれも いない' },
        { kind: 'pass', to: 'h8', grade: 'ok', result: { type: 'next', beat: 'bh-1' }, note: '落として やり直し。でも 裏が あいていた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '背中の CB に 取られた' },
      ],
    },
    {
      id: 'bh-2',
      caption: 'キーパーが 出てくる。うしろから 走ってくる',
      holder: 'h11',
      positions: at({ h6: [2, 16], h8: [-4, 24], h9: [2, 38], h11: [-11, 38], h7: [12, 36], a8: [-8, 24], a6: [6, 26], a2: [-15, 33], a4: [-6, 41], a5: [3.5, 40], a3: [14, 38], gk: [-3, 48] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h8', space: { x: -2, y: 34 }, grade: 'cool', result: { type: 'next', beat: 'bh-3' }, note: 'うしろから 走ってきた 味方の 前へ マイナス！ ゴールの 正面で フリー' },
        { kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '自分で 打った。角度が せまいので、うしろの 味方も ねらえた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5' }, note: 'ゴール前の FW には DF が ついていた' },
      ],
    },
    {
      id: 'bh-3',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h6: [2, 20], h8: [-2, 34], h9: [3, 40], h11: [-12, 40], h7: [12, 38], a8: [-7, 26], a6: [5, 28], a2: [-14, 36], a4: [-5, 42], a5: [3, 42], a3: [13, 40], gk: [-2.5, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '下りる FW と 裏へ 走る 味方、2つの 動きで DF を こわした' }],
    },
  ];
  return {
    id: 'behind',
    title: '裏へ 抜け出す',
    theme: 'DF の 背中を ねらう',
    tip: 'FW が 下りてくると、ついてきた DF の うしろが あく。そこへ 別の 味方が 走りこむ。DF は ボールと 自分の 背中を 同時に 見られない。そこが ねらい目！',
    mission: { goal: 'DF の 背中を とって ゴール！', key: '下りる FW と、裏へ 走る 味方' },
    book: [
      { pages: '94-95', title: '2人で 同時に 動く（ダブル・ルプトゥーラ）', text: '1人が 下りて、もう 1人が 裏へ。DF は 両方には ついていけない。' },
      { pages: '98-99', title: '裏への 走りと 連動', text: '受けた FW が ワンタッチで 落としたり 裏へ 出したりして、走る 味方を 使う。' },
      { pages: '114-115', title: 'SB の 背中は 死角', text: 'SB は ボールを 見ている。その 背中、CB との 間へ 走れば 気づかれにくい。' },
      { pages: '134-135', title: 'ゴール前で 点を 取る 動き', text: '走りこむ 場所は いろいろ。DF の 前、背中、うしろへ 戻る マイナスの 位置。' },
    ],
    players: roster(BEHIND_HOME, BEHIND_AWAY, 'gk'),
    start: 'bh-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const HEIGHT_HOME = ['h4', 'h3', 'h6', 'h8', 'h9', 'h11'];
const HEIGHT_AWAY = ['a11', 'a9', 'a8', 'a6', 'a2', 'a4', 'a5', 'gk'];

function heightStage(): Stage {
  const rest: Spots = { h6: [2, -12], h8: [-8, 0], h9: [2, 14], a9: [3, -8], a8: [-4, 4], a6: [8, 6], a4: [-3, 18], a5: [6, 18], gk: [0, 51] };
  const beats: Beat[] = [
    {
      id: 'ht-1',
      caption: 'どの 高さで 受ける？',
      holder: 'h4',
      mover: 'h3',
      positions: at({ ...rest, h4: [-8, -22], h3: [-27, -17], h11: [-22, 10], a11: [-15, -21.5], a2: [-20, 14] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h3', spot: { x: -26, y: -9 }, grade: 'cool', result: { type: 'next', beat: 'ht-2' }, note: '相手の 背中の 高さへ！ 相手は ボールに 出るか、SB に ついていくか 迷う' },
        { kind: 'support', to: 'h3', spot: { x: -24, y: -23 }, grade: 'risky', result: { type: 'lost', by: 'a11' }, note: '相手より 手前で 受けると、前の 相手 1人で 2人とも 見られてしまう。パスを ねらわれた' },
      ],
    },
    {
      id: 'ht-2',
      caption: '迷って 残った。SB は その 背中',
      holder: 'h4',
      positions: at({ ...rest, h4: [-8, -22], h3: [-26, -9], h11: [-22, 12], a11: [-15, -20], a2: [-20, 15] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'next', beat: 'ht-3' }, note: '相手が 残ったので、背中の SB へ。パス 1本で 相手を こえた' },
      ],
    },
    {
      id: 'ht-3',
      caption: '前が あいた',
      holder: 'h3',
      positions: at({ ...rest, h4: [-10, -20], h3: [-26, -7], h11: [-20, 16], a11: [-18, -10], a2: [-21, 15] }),
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'good', result: { type: 'next', beat: 'ht-4' }, note: 'あいている 前へ 運んだ。相手の SB を 引き出そう' },
      ],
    },
    {
      id: 'ht-4',
      caption: 'SB が 出てきた！ その 背中へ 走る',
      holder: 'h3',
      positions: at({ ...rest, h4: [-10, -12], h6: [2, -2], h8: [-8, 8], h9: [2, 20], h3: [-25, 8], h11: [-13, 24], a11: [-20, 0], a9: [0, 2], a8: [-6, 12], a6: [6, 12], a2: [-25.5, 12], a4: [-5, 27], a5: [5, 27] }),
      timeLimit: 3.5,
      opening: { at: { x: -6, y: 40 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h11', space: { x: -6, y: 40 }, grade: 'cool', result: { type: 'next', beat: 'ht-5' }, note: '出てきた SB の 背中、CB との 間へ！' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '出てきた SB に つかまった。その 背中が あいていた' },
      ],
    },
    {
      id: 'ht-5',
      caption: '抜け出した！ 決めよう',
      holder: 'h11',
      positions: at({ ...rest, h4: [-10, -4], h6: [2, 8], h8: [-8, 18], h9: [3, 32], h3: [-23, 16], h11: [-6, 40], a11: [-20, 6], a9: [0, 8], a8: [-6, 20], a6: [6, 20], a2: [-20, 22], a4: [-4, 35], a5: [6, 36], gk: [-1.5, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '背中の 高さで 受けた ところから、相手を こえ続けて ゴール' }],
    },
  ];
  return {
    id: 'height',
    title: 'SB の 高さ',
    theme: '相手の 背中で 受ける',
    tip: '前の 相手が 1人なら、SB は 相手の 背中の 高さへ。相手は ボールに 出るか、SB に ついていくか 迷う。残れば 背中へ パス、ついてくれば 前が あく！',
    mission: { goal: '背中の 高さから 前へ 進め！', key: '相手より 手前で 受けない' },
    book: [
      { pages: '66-67', title: 'ビルドアップの キーマン SB の 3つの 高さ', text: '手前で 受けると、相手 1人で 2人を 守れてしまう。背中の 高さなら、相手は 残るか ついていくか 決めないと いけない。前へ 進みたい ときは 背中を えらぼう。' },
    ],
    players: roster(HEIGHT_HOME, HEIGHT_AWAY, 'gk'),
    start: 'ht-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const BOX_HOME = ['h11', 'h3', 'h9', 'h8'];
const BOX_AWAY = ['a2', 'a6', 'a4', 'a5', 'gk'];

function boxStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bx-1',
      caption: '左で 2対1！ FW は どこへ？',
      holder: 'h11',
      mover: 'h9',
      positions: at({ h11: [-24, 30], h3: [-20, 22], h9: [-8, 36], h8: [-2, 22], a2: [-21, 32.5], a6: [-6, 28], a4: [-6, 40], a5: [5, 43], gk: [0, 50] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h9', spot: { x: 5, y: 44 }, grade: 'cool', result: { type: 'next', beat: 'bx-2' }, note: 'ボールから はなれて エリアの 中へ。サイドの 2対1 は そのまま、クロスを 待てる' },
        { kind: 'support', to: 'h9', spot: { x: -16, y: 34 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: 'FW が 寄ると ウイングの 通り道を ふさぎ、相手も 集まって 2対1 が なくなった' },
      ],
    },
    {
      id: 'bx-2',
      caption: 'SB が 外を 追い越す',
      holder: 'h11',
      positions: at({ h11: [-24, 30], h3: [-28, 34], h9: [5, 44], h8: [-3, 28], a2: [-21, 33], a6: [-7, 30], a4: [-3, 45], a5: [6, 46], gk: [0, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'next', beat: 'bx-3' }, note: '追い越した 味方へ。相手の SB 1人に 2人で 勝った' },
        { kind: 'dribble', dir: { x: 0.8, y: 0.6 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '中へ 切りこむと、目の前の SB に つかまった' },
      ],
    },
    {
      id: 'bx-3',
      caption: '深くまで 来た。エリアの 中は？',
      holder: 'h3',
      positions: at({ h11: [-20, 38], h3: [-26, 47], h9: [6, 46], h8: [-4, 34], a2: [-22, 42], a6: [-8, 30], a4: [-2, 42], a5: [3, 43], gk: [-2, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'bx-4' }, note: 'エリアで 待っていた FW へ。相手は ボールを 見ていて 気づかない' },
      ],
    },
    {
      id: 'bx-4',
      caption: '角度が ない。キーパーも 前に いる',
      holder: 'h9',
      positions: at({ h11: [-18, 40], h3: [-25, 48], h9: [9, 48], h8: [-1, 39], a2: [-20, 43], a6: [-9, 32], a4: [-3, 43], a5: [3, 45], gk: [4, 50.5] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'bx-5' }, note: '角度が ないので、むりに 打たずに 中へ 折り返した！' },
        { kind: 'shoot', grade: 'risky', result: { type: 'shot' }, note: '角度の ない 体勢で 打つと、キーパーに とられて 逆に 攻められる' },
      ],
    },
    {
      id: 'bx-5',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h11: [-17, 41], h3: [-24, 48], h9: [9, 48], h8: [-1, 39], a2: [-19, 43], a6: [-9, 33], a4: [-4, 44], a5: [4, 46], gk: [4, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'FW が エリアで 待ったから、サイドの 2対1 も 折り返しも 生きた' }],
    },
  ];
  return {
    id: 'box',
    title: 'エリアで 待つ',
    theme: 'ボールに 寄らない FW',
    tip: 'サイドで 2対1 が できている ときに FW が 寄ると、相手も ついてきて 2対1 が なくなる。FW は エリアに 入って クロスを 待とう。角度が ないときは、むりに 打たずに 中へ！',
    mission: { goal: 'エリアで 待って ゴール！', key: 'ボールに 寄らない' },
    book: [
      { pages: '138-139', title: 'サイドの 状況を 固定し エリア内に 専念する', text: 'FW が ボールの ほうへ 寄ると、ウイングの 通り道を ふさぎ、相手も 連れてきて 2対1 が 消える。エリアへ はなれて、クロスに そなえよう。' },
      { pages: '128-129', title: '逆足活用', text: 'ファーへの クロスが 流れて 角度が ないときは、むりに 打たない。キーパーに とられると カウンターに なる。中へ 折り返そう。' },
    ],
    players: roster(BOX_HOME, BOX_AWAY, 'gk'),
    start: 'bx-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const WIDE_HOME = ['h6', 'h8', 'h11', 'h9'];
const WIDE_AWAY = ['a8', 'a6', 'a2', 'a4', 'a5', 'gk'];

function wideStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'cw-1',
      caption: '守りは 整っている。外へ どう 届ける？',
      holder: 'h6',
      positions: at({ h6: [0, 8], h8: [-10, 16], h11: [-27, 22], h9: [0, 31], a8: [-3, 18], a6: [6, 16], a2: [-20, 27], a4: [-4, 31], a5: [4, 31], gk: [0, 51] }),
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'cw-2' }, note: 'まず 中の 味方へ。相手の SB が 中を 気にして、外が あく' },
        { kind: 'pass', to: 'h11', grade: 'ok', result: { type: 'next', beat: 'cw-1b' }, note: '外へ 直接 とどいたけど、守りが 整っていて すぐ SB に 寄せられた' },
      ],
    },
    {
      id: 'cw-1b',
      caption: '寄せられた。中は あいている',
      holder: 'h11',
      positions: at({ h6: [0, 10], h8: [-10, 17], h11: [-27, 23], h9: [0, 31], a8: [-4, 19], a6: [5, 17], a2: [-24, 26], a4: [-4, 31], a5: [4, 31], gk: [0, 51] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 'cw-2' }, note: '中へ 戻して やり直し。こんどは 中を 通して 外を あけよう' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '寄せてきた SB に つかまった' },
      ],
    },
    {
      id: 'cw-2',
      caption: 'CB と SB の 間が 少し あいている',
      holder: 'h8',
      positions: at({ h6: [0, 10], h8: [-10, 17], h11: [-27, 23], h9: [0, 31], a8: [-5, 21], a6: [5, 17], a2: [-20, 27], a4: [-4, 31], a5: [4, 31], gk: [0, 51] }),
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: -0.35, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'cw-3' }, note: 'CB と SB の 間へ 運んだ。SB が 中へ 引きつけられた' },
        { kind: 'pass', to: 'h11', grade: 'ok', result: { type: 'next', beat: 'cw-1b' }, note: '出すのが 早かった。SB は まだ 外を 見ている' },
        { kind: 'dribble', dir: { x: 1, y: 0.2 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: 'まん中へ 運ぶと、相手の 多い ところで つかまった' },
      ],
    },
    {
      id: 'cw-3',
      caption: 'SB が 中へ 出てきた！ 外が 走る',
      holder: 'h8',
      positions: at({ h6: [0, 14], h8: [-13, 25], h11: [-25, 33], h9: [0, 32], a8: [-8, 22], a6: [4, 20], a2: [-12, 30], a4: [-7, 34], a5: [5, 34], gk: [0, 51] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'next', beat: 'cw-4' }, note: 'SB が 中に 来た しゅん間に 外へ！ 外の 味方は フリー' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '出てきた SB に つかまった。その 外が あいていた' },
      ],
    },
    {
      id: 'cw-4',
      caption: '深くまで 来た。うしろから 走ってくる',
      holder: 'h11',
      positions: at({ h6: [0, 20], h8: [-9, 36], h11: [-24, 44], h9: [0, 42], a8: [-10, 28], a6: [3, 26], a2: [-16, 35], a4: [1, 43.5], a5: [7, 44], gk: [-2, 50.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'cw-5' }, note: 'うしろへ 戻す マイナスの パス！ ゴールへ 戻る DF は 守りにくい' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'ゴール前の FW には CB が ついていた' },
      ],
    },
    {
      id: 'cw-5',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h6: [0, 22], h8: [-8, 38], h11: [-23, 46], h9: [1, 43], a8: [-10, 31], a6: [3, 28], a2: [-15, 36], a4: [1, 44.5], a5: [7, 45], gk: [-2, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '中を 通して、運んで、外へ。相手を 中と 外に ゆさぶって ゴール' }],
    },
  ];
  return {
    id: 'wide',
    title: '中を 通して 外へ',
    theme: 'SB を 中に 引きつける',
    tip: '相手の 守りが 整っている ときは、外へ 直接 出しても すぐ 寄せられる。まず 中を 通して、CB と SB の 間へ 運ぼう。SB が 中に 来たら、外の 味方が フリーに なる！',
    mission: { goal: '外を フリーにして ゴール！', key: '外を 使うために、まず 中' },
    book: [
      { pages: '86-87', title: '「幅」を 活用するための「中」の 活用', text: '外へ 直接 出すより、となりの 中の 味方を 通すと、相手の DF が 中に 引きつけられ、外に 時間と スペースが 生まれる。' },
      { pages: '108-109', title: '運ぶ ドリブル（固定）＋ 外の 味方に 利益を 与える', text: 'CB と SB の 間へ 運ぶと、SB は 中に 引きつけられる。その しゅん間に 外の 味方へ 出す。' },
    ],
    players: roster(WIDE_HOME, WIDE_AWAY, 'gk'),
    start: 'cw-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const SQUARE_HOME = ['h4', 'h8', 'h11', 'h9'];
const SQUARE_AWAY = ['a9', 'a10', 'a8', 'a6', 'a2', 'a4', 'a5', 'gk'];

function squareStage(): Stage {
  const back: Spots = { a2: [-18, 26], a4: [-8, 33], a5: [4, 33], gk: [0, 51] };
  const beats: Beat[] = [
    {
      id: 'sq-1',
      caption: '4人の 四角形の 中。どこで 受ける？',
      holder: 'h4',
      mover: 'h8',
      positions: at({ ...back, h4: [-14, -16], h8: [-2, 14], h11: [-24, 14], h9: [-3, 30], a9: [-10, -6], a10: [6, -6], a8: [-10, 8], a6: [6, 8] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: -2, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'sq-2' }, note: '4人の まん中へ！ どの 相手からも はなれていて、受けてから 時間が ある' },
        { kind: 'support', to: 'h8', spot: { x: 5, y: 7.3 }, grade: 'risky', result: { type: 'lost', by: 'a6', how: 'pressed' }, note: '奥の 相手の そばで、ボールからも 遠い。とどく 前に 寄せられた' },
      ],
    },
    {
      id: 'sq-2',
      caption: 'まん中で 受けた！ 寄ってくる。外の 前は？',
      holder: 'h8',
      positions: at({ ...back, h4: [-14, -14], h8: [-2, 1], h11: [-24, 8], h9: [-3, 28], a9: [-9, -4], a10: [4, -4], a8: [-7, 6], a6: [2, 6] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'next', beat: 'sq-3' }, note: '4人を 引きつけて、外の 前へ。相手の 列を 2つ こえた' },
        { kind: 'pass', to: 'h4', grade: 'ok', result: { type: 'next', beat: 'sq-1' }, note: 'うしろへ 戻した。前を 向ける 味方が いた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '寄ってきた 相手の 間に 入って つかまった' },
      ],
    },
    {
      id: 'sq-3',
      caption: 'SB が 出てきた。FW が 走り出す',
      holder: 'h11',
      positions: at({ ...back, h4: [-12, -6], h8: [-4, 8], h11: [-24, 12], h9: [-3, 28], a9: [-9, 2], a10: [4, 2], a8: [-9, 10], a6: [2, 12], a2: [-24, 17] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'sq-4' }, note: '出てきた SB の 内側を 通して FW へ！' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '出てきた SB に つかまった' },
      ],
    },
    {
      id: 'sq-4',
      caption: '前を 向いた！ 決めよう',
      holder: 'h9',
      positions: at({ ...back, h4: [-12, 0], h8: [-4, 16], h11: [-22, 18], h9: [-1, 37], a9: [-9, 6], a10: [4, 6], a8: [-9, 16], a6: [2, 18], a2: [-23, 20], a4: [-7, 35], a5: [6, 34], gk: [-1, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '四角形の まん中で 受けた ところから、ゴールまで つながった' }],
    },
  ];
  return {
    id: 'square',
    title: 'ライン間の 四角形',
    theme: '4人の まん中で 受ける',
    tip: '相手の FW 2人と MF 2人で できた 四角形。奥の 相手の そばで 受けると、ボールが とどく 前に 寄せられる。4人から 同じくらい はなれた まん中で 受けよう！',
    mission: { goal: '四角形の まん中から 前へ！', key: 'どの 相手からも はなれる' },
    book: [
      { pages: '72-73', title: '各小四角形における サポートの ポイント①', text: 'まん中（⑤）は 4人から はなれていて、受けやすい。奥（②）は 相手に 近く ボールからも 遠いので、とどくまでに 寄せられる。' },
      { pages: '74-75', title: '各小四角形における サポートの ポイント②', text: 'ボールに 近い 奥（④）は 落としを カットされやすい。受ける 場所で、次の パスの 通りやすさが 変わる。' },
    ],
    players: roster(SQUARE_HOME, SQUARE_AWAY, 'gk'),
    start: 'sq-1',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const ZONE_HOME = ['r0', 'r1', 'r2'];
const ZONE_AWAY = ['d1'];

function zoneStage(): Stage {
  const corners: Spots = { r1: [6, -6], r2: [-6, 6] };
  const beats: Beat[] = [
    {
      id: 'z-1',
      caption: '3対1 の ロンド。あいている ほうへ！',
      holder: 'r0',
      positions: at({ ...corners, r0: [-6, -6], d1: [-5, 0] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'r1', grade: 'good', result: { type: 'next', beat: 'z-2' }, note: '相手が いない ほうへ 出した' },
        { kind: 'pass', to: 'r2', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: 'パスコースに 相手が 立っていた' },
      ],
    },
    {
      id: 'z-2',
      caption: 'パスの 先が つめられた！ どうする？',
      holder: 'r1',
      mover: 'r0',
      positions: at({ ...corners, r0: [-6, -6], d1: [4.8, -3.5] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'r0', spot: { x: -1, y: -6 }, grade: 'cool', result: { type: 'next', beat: 'z-3' }, note: '走らずに 止まって、近くで 助けた！ つめられた 味方の 逃げ道に なった' },
        { kind: 'support', to: 'r0', spot: { x: 6, y: 6 }, grade: 'risky', result: { type: 'lost', by: 'd1' }, note: 'パスして 走ったけど、つめた 相手が その コースを 切っていた。いつも 走れば いいわけじゃない' },
      ],
    },
    {
      id: 'z-3',
      caption: 'もどってきた。追いかけてくる',
      holder: 'r0',
      positions: at({ ...corners, r0: [-1, -6], d1: [3, -4.5] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'r2', grade: 'cool', result: { type: 'next', beat: 'z-4' }, note: '相手を 引きつけて、反対の 味方へ。3人で つめた 相手を はずした' },
        { kind: 'pass', to: 'r1', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: '相手の いる ほうへ 戻してしまった' },
      ],
    },
    {
      id: 'z-4',
      caption: 'また つめられた！ どうする？',
      holder: 'r2',
      mover: 'r0',
      positions: at({ ...corners, r0: [-1, -6], d1: [-3.5, 4.8] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'r0', spot: { x: -6, y: 0 }, grade: 'cool', result: { type: 'next', beat: 'z-5' }, note: '近くで 止まって 助けた！ 相手が 切っていない 角度を 作れた' },
        { kind: 'support', to: 'r0', spot: { x: 6, y: 6 }, grade: 'risky', result: { type: 'lost', by: 'd1' }, note: '遠くの 角へ 走ったけど、つめた 相手が その コースに いた' },
      ],
    },
    {
      id: 'z-5',
      caption: 'あと 1本で クリア',
      holder: 'r0',
      positions: at({ ...corners, r0: [-6, 0], d1: [-4, 4.2] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'r1', grade: 'cool', result: { type: 'clear' }, note: '相手から 遠い 味方へ。止まって 助けたから、パスが 続いた' },
        { kind: 'pass', to: 'r2', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: '相手の すぐ そばの 味方へ 戻してしまった' },
      ],
    },
  ];
  return {
    id: 'zone',
    title: '止まって 助ける',
    theme: 'パスして 走らない ときも ある',
    tip: 'パスしたら いつも 走る、では ない。受けた 味方に 相手が つめていたら、走らずに 止まって、近くで 助けよう。相手が 切っている コースを 見て 決めるんだ！',
    mission: { goal: '3対1 で 5本 つなげ！', key: 'つめられたら、止まって 近くで' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '176-177', title: '「2ゾーン」ロンド', text: 'となりに パスした あと、味方が プレスを 受けていたら、動かずに 止まって 助ける。「パス＆ゴーを いつも しないと いけない」という 考えは 捨てよう。' },
    ],
    players: roster(ZONE_HOME, ZONE_AWAY),
    start: 'z-1',
    cones: [
      { x: -7, y: -7 },
      { x: 7, y: -7 },
      { x: -7, y: 7 },
      { x: 7, y: 7 },
    ],
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const EARLY_HOME = ['h6', 'h2', 'h9', 'h8'];
const EARLY_AWAY = ['a3', 'a2', 'a4', 'a5', 'gk'];

function earlyStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ec-1',
      caption: '奪った！ 最終ラインは 高いまま',
      holder: 'h2',
      positions: at({ h6: [6, 4], h2: [24, 12], h9: [3, 22], h8: [-6, 21], a3: [19, 14], a2: [-12, 25], a4: [-3, 26], a5: [7, 26], gk: [0, 49] }),
      timeLimit: 3,
      options: [
        { kind: 'touch', dir: { x: 0.6, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'ec-2' }, note: '外へ 開いて トラップ。相手から はなれて、クロスの コースが できた' },
        { kind: 'touch', dir: { x: 0, y: 1 }, grade: 'good', result: { type: 'next', beat: 'ec-2' }, note: '前へ トラップ。もう 少し 外へ 開くと、クロスを ブロックされにくい' },
        { kind: 'touch', dir: { x: -1, y: 0.3 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '相手の いる 中へ トラップしてしまった' },
      ],
    },
    {
      id: 'ec-2',
      caption: '最終ラインの 背中へ 走っている',
      holder: 'h2',
      positions: at({ h6: [6, 8], h2: [26, 17], h9: [3, 24], h8: [-6, 23], a3: [21, 15], a2: [-12, 26], a4: [-3, 27], a5: [7, 27], gk: [0, 49] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'ec-3' }, note: 'ラインが 高い うちに、背中へ 早めの クロス！ 戻りながらの DF は 守れない' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'ok', result: { type: 'next', beat: 'ec-2b' }, note: '深くまで 運んだ。でも その 間に 相手の ラインが 戻ってしまった' },
      ],
    },
    {
      id: 'ec-2b',
      caption: 'ゴール前は 整った。エリアの 外は？',
      holder: 'h2',
      positions: at({ h6: [6, 20], h2: [25, 32], h9: [1, 42], h8: [-6, 36], a3: [21, 26], a2: [-10, 42], a4: [-2, 44], a5: [5, 45], gk: [0, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 'ec-4' }, note: '整った ゴール前を さけて、エリアの 外の 味方へ' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '相手が 戻って 整った ゴール前は かたい' },
      ],
    },
    {
      id: 'ec-3',
      caption: 'DF の 背中だ！ 決めよう',
      holder: 'h9',
      positions: at({ h6: [6, 16], h2: [26, 20], h9: [2, 40], h8: [-6, 34], a3: [20, 20], a2: [-11, 33], a4: [-2, 37], a5: [9, 41], gk: [0, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '相手の ラインが 高い うちの 早めの クロスで、背中を とった' }],
    },
    {
      id: 'ec-4',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h6: [6, 22], h2: [25, 33], h9: [1, 43], h8: [-5, 37], a3: [21, 28], a2: [-10, 42], a4: [-2, 45], a5: [5, 46], gk: [0, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'かたい ゴール前を さけて、あいた ところから' }],
    },
  ];
  return {
    id: 'early',
    title: '早めの クロス',
    theme: 'ラインが 高い うちに 背中へ',
    tip: '相手の 最終ラインが 上がって いる ときは、深くまで 運ばずに 早めに クロス。戻りながら 守るのは むずかしい。近くに 相手が いたら、トラップで 外へ 開いて コースを 作ろう！',
    mission: { goal: '早めの クロスで ゴール！', key: 'ラインが 戻る 前に' },
    book: [
      { pages: '126-127', title: '後方ゾーンからの クロスタイプ', text: '相手の 最終ラインが エリアの 外まで 出ている ときや、くずれている ときは、早めに クロス。相手が 近ければ、最初の トラップを 少し 外へ 開いて ブロックされないように。' },
    ],
    players: roster(EARLY_HOME, EARLY_AWAY, 'gk'),
    start: 'ec-1',
    kickFrom: 'h6',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const PRESSED_HOME = ['h6', 'h2', 'h7', 'h9'];
const PRESSED_AWAY = ['a3', 'a6', 'a4', 'a5', 'gk'];

function pressedStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ps-1',
      caption: 'SB が 寄せてくる！',
      holder: 'h2',
      oneTouch: true,
      positions: at({ h6: [8, 4], h2: [24, 16], h7: [15, 25], h9: [0, 26], a3: [25, 20], a6: [10, 14], a4: [-4, 28], a5: [6, 28], gk: [0, 51] }),
      timeLimit: 2.5,
      opening: { at: { x: 11, y: 38 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h7', space: { x: 11, y: 38 }, grade: 'cool', result: { type: 'next', beat: 'ps-2' }, note: 'ダイレクトで、出てきた SB の 背中へ！ 相手が 戻る 前に 通した' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '持っていると、寄せてきた SB に つかまった' },
      ],
    },
    {
      id: 'ps-2',
      caption: '背中を とった！ 決めよう',
      holder: 'h7',
      positions: at({ h6: [8, 10], h2: [24, 20], h7: [11, 38], h9: [-1, 36], a3: [24, 24], a6: [8, 22], a4: [-3, 37], a5: [5, 34], gk: [2, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'プレスに 出た 相手の うしろを ついて ゴール' }],
    },
  ];
  return {
    id: 'pressed',
    title: '出た SB の 背中',
    theme: 'プレスに 出た 相手の うしろ',
    tip: '相手の SB が 高い 位置から 寄せてきたら、その 背中、CB との 間が あく。止めずに ダイレクトで 出せば、相手は 戻る 時間が ない！',
    mission: { goal: '出てきた SB の 背中を とれ！', key: '止めずに ダイレクト' },
    book: [
      { pages: '84-85', title: '逆足選手を 活用した 相手 CB と SB 間の 攻略', text: 'SB が 高い 位置から プレスに 出てきたら、その 背中（CB と SB の 間）を 使う。ダイレクトの パスなら、相手が 戻って うめる 時間が ない。' },
    ],
    players: roster(PRESSED_HOME, PRESSED_AWAY, 'gk'),
    start: 'ps-1',
    kickFrom: 'h6',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const MARKED_M = 2.5;
const DECOY_HOME = ['h4', 'h6', 'h7', 'h8', 'h9', 'h10'];
const DECOY_AWAY = ['a3', 'a4', 'a5', 'a6', 'a8', 'gk'];

function decoyStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'dw-1',
      caption: 'ウイングが SB を 連れてきた。その うしろが あいた！',
      holder: 'h6',
      positions: at({ h4: [-6, 0], h6: [4, 12], h7: [24, 20], h8: [12, 24], h9: [2, 36], h10: [-4, 26], a3: [22, 22.5], a4: [1, 38.5], a5: [10, 37], a6: [0, 17], a8: [-6, 22], gk: [0, 51] }),
      from: at({ h7: [24, 33], a3: [22, 35] }),
      tags: { h7: { name: 'ウイング', role: 'サイドで せめる' }, a3: { name: 'SB', role: 'サイドを 守る' } },
      opening: { at: { x: 19, y: 35 }, radius: 4 },
      options: [
        { kind: 'pass', to: 'h8', space: { x: 19, y: 35 }, grade: 'cool', result: { type: 'next', beat: 'dw-2' }, note: 'ウイングが SB を 連れてきて できた すきまへ。走りこむ 味方に 通した' },
        { kind: 'pass', to: 'h7', grade: 'risky', result: { type: 'lost', by: 'a3', how: 'pressed' }, note: 'ウイングには SB が ついてきている。受けても すぐ 寄せられた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: 'まん中は 相手が 多い。持って 進むと つかまった' },
      ],
    },
    {
      id: 'dw-2',
      caption: '受けた！ まん中へ 走ってくる',
      holder: 'h8',
      positions: at({ h4: [-6, 4], h6: [6, 16], h7: [25, 22], h8: [19, 35], h9: [1, 40], h10: [5, 33], a3: [23, 25], a4: [0, 42], a5: [14, 40], a6: [3, 22], a8: [-4, 25], gk: [2, 50] }),
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'dw-3' }, note: 'うしろへ 戻す マイナスの パス。ゴールへ 戻る DF は 守りにくい' },
        { kind: 'shoot', grade: 'ok', result: { type: 'shot' }, note: 'ゴールへの 角度が せまい。まん中の 味方の ほうが 決めやすかった' },
        { kind: 'dribble', dir: { x: -0.5, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '出てきた CB に つかまった' },
      ],
    },
    {
      id: 'dw-3',
      caption: 'フリー！ 決めよう',
      holder: 'h10',
      positions: at({ h4: [-6, 6], h6: [6, 18], h7: [25, 24], h8: [20, 37], h9: [-3, 42], h10: [6, 34], a3: [23, 27], a4: [-2, 41.5], a5: [14, 41], a6: [4, 24], a8: [-3, 27], gk: [3, 50.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'ウイングが 相手を 動かして、みんなで つくった ゴール' }],
    },
  ];
  return {
    id: 'decoy',
    title: '相手を 連れていく ウイング',
    theme: 'わざと 下りて すきまを 作る',
    tip: 'ウイングが 下りてくると、相手の SB は ついていくか 迷う。ついてきたら、その うしろが あく。そこへ 走る 味方に 出そう！',
    mission: { goal: 'SB の うしろを 使って ゴール！', key: 'あいた すきまへ 走る 味方' },
    book: [
      { pages: '90-91', title: 'フィニッシュへと 向かう ために 重要な「動員役 WG」の 存在', text: 'ウイングが 下りて 相手の SB を 連れていくと、SB の うしろに すきまが できる。相手は 中を 守るか 外を 守るか 迷う。' },
    ],
    players: roster(DECOY_HOME, DECOY_AWAY, 'gk'),
    start: 'dw-1',
    kickFrom: 'h4',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const INNER_HOME = ['h6', 'h7', 'h8', 'h9', 'h10'];
const INNER_AWAY = ['a3', 'a4', 'a5', 'a6', 'a8', 'gk'];

function innerLapStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'il-1',
      caption: 'サイドチェンジ。SB が 出てきた！',
      holder: 'h7',
      positions: at({ h6: [4, 18], h7: [28, 30], h8: [19, 29], h9: [5, 40], h10: [1, 32], a3: [24.5, 31], a4: [2, 42], a5: [12, 41], a6: [14, 30], a8: [-4, 26], gk: [2, 51] }),
      timeLimit: 4,
      opening: { at: { x: 21, y: 43 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h8', space: { x: 21, y: 43 }, grade: 'cool', result: { type: 'next', beat: 'il-2' }, note: '出てきた SB の うしろへ、内側から 走りこんだ 味方に 通した（インナーラップ）' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '前は SB が ふさいでいる。持つと つかまった' },
      ],
    },
    {
      id: 'il-2',
      caption: '深くで 受けた！ うしろから 来る',
      holder: 'h8',
      positions: at({ h6: [5, 22], h7: [27, 33], h8: [21, 43], h9: [4, 43], h10: [8, 37], a3: [25, 32], a4: [1, 44.5], a5: [12, 44], a6: [12, 33], a8: [-2, 32], gk: [3, 50] }),
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'il-3' }, note: 'うしろへ 戻す マイナスの パス。DF は ゴールを 向いたままで 守れない' },
        { kind: 'shoot', grade: 'ok', result: { type: 'shot' }, note: 'ゴールへの 角度が せまい。うしろの 味方の ほうが 決めやすかった' },
        { kind: 'dribble', dir: { x: -1, y: 0.5 }, grade: 'risky', result: { type: 'lost', by: 'a5' }, note: 'ゴール前は 相手が かたい。CB に つかまった' },
      ],
    },
    {
      id: 'il-3',
      caption: 'フリー！ 決めよう',
      holder: 'h10',
      positions: at({ h6: [5, 24], h7: [27, 34], h8: [22, 44], h9: [6.5, 44], h10: [9, 37.5], a3: [25, 34], a4: [1, 44.5], a5: [11, 43], a6: [11, 35], a8: [-2, 34], gk: [3, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'インナーラップから マイナス。相手を 動かして ゴール' }],
    },
  ];
  return {
    id: 'innerlap',
    title: '内側から 追い越す',
    theme: 'インナーラップ',
    tip: 'サイドの 味方に 相手の SB が 寄せてきたら、その うしろが あく。内側から 追い越して 走る 味方へ 出そう！',
    mission: { goal: 'SB の うしろへ 走る 味方を 使え！', key: '寄せてきた 相手の うしろ' },
    book: [
      { pages: '118-119', title: 'インナーラップの 活用と ふたつの タイミング', text: 'サイドチェンジで 相手の SB が 寄せに 出てくると、その うしろに すきまが できる。2列目の 選手が 内側から 追い越して（インナーラップ）そこを 使う。' },
    ],
    players: roster(INNER_HOME, INNER_AWAY, 'gk'),
    start: 'il-1',
    kickFrom: 'h6',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const CURVE_HOME = ['h6', 'h7', 'h8', 'h9'];
const CURVE_AWAY = ['a4', 'a5', 'a6', 'a8', 'gk'];

function curveStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'cv-1',
      caption: 'このままだと オフサイド！ どう 動く？',
      holder: 'h6',
      mover: 'h9',
      positions: at({ h6: [2, 20], h7: [24, 34], h8: [14, 28], h9: [6, 43], a4: [0, 41], a5: [10, 41], a6: [-5, 27], a8: [10, 24], gk: [2, 51] }),
      timeLimit: 5,
      options: [
        { kind: 'support', to: 'h9', spot: { x: 2, y: 37 }, grade: 'cool', result: { type: 'next', beat: 'cv-2' }, note: 'いったん 戻って、まるく 弧を 描いた。DF より うしろに 戻れて、勢いも つく' },
        { kind: 'support', to: 'h9', spot: { x: 6, y: 46 }, grade: 'risky', result: { type: 'lost', by: 'a4', how: 'offside' }, note: 'DF より 前で 待つと オフサイド。いったん 戻ろう' },
      ],
    },
    {
      id: 'cv-2',
      caption: '弧を 描いて 戻った！ 今なら 裏へ',
      holder: 'h6',
      curves: { h9: { x: 1, y: 44 } },
      positions: at({ h6: [2, 20], h7: [24, 34], h8: [14, 28], h9: [2, 37], a4: [0, 41], a5: [10, 41], a6: [-5, 27], a8: [10, 24], gk: [2, 51] }),
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'cv-3' }, note: '弧を 描いて 勢いが ついた FW へ。DF を 置き去りに した' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '前には 相手が 待っている。持つと つかまった' },
      ],
    },
    {
      id: 'cv-3',
      caption: '置き去りに した！ 決めよう',
      holder: 'h9',
      curves: { h9: { x: 3, y: 32 } },
      positions: at({ h6: [3, 24], h7: [23, 38], h8: [14, 32], h9: [9, 47], a4: [2, 44], a5: [13, 44], a6: [-4, 30], a8: [9, 28], gk: [3, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '弧を 描く 走りで オフサイドに ならず、勢いで 抜け出した' }],
    },
  ];
  return {
    id: 'curve',
    title: '弧を 描いて 抜け出す',
    theme: 'まるく 走って オフサイドを さける',
    tip: 'DF より 前に いると オフサイド。まっすぐ 待たずに、いったん 戻って まるく 弧を 描こう。DF より うしろに 戻れて、走り出す 勢いも つく！',
    mission: { goal: 'オフサイドに ならずに 抜け出せ！', key: 'いったん 戻って 弧を 描く' },
    book: [
      { pages: '96-97', title: '円形ムーヴメントの 動き', text: 'まるく 弧を 描くように 動くと、オフサイドを さけられ、DF と ぶつからずに 大きく 加速して 抜け出せる。' },
    ],
    players: roster(CURVE_HOME, CURVE_AWAY, 'gk'),
    start: 'cv-1',
    kickFrom: 'h8',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const DIAGONAL_HOME = ['h1', 'h2', 'h3', 'h4'];
const DIAGONAL_AWAY = ['d1', 'd2', 'd3'];

function diagonalStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'dg-1',
      caption: 'うしろに もう 1人 いる。どこで 受ける？',
      holder: 'h1',
      mover: 'h2',
      positions: at({ h1: [-8, -8], h2: [-2.5, 8], h3: [8, -8], h4: [8, 8], d1: [-5.4, -8.2], d2: [-5.2, 0], d3: [5, 2] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h2', spot: { x: 3, y: 8 }, grade: 'cool', result: { type: 'next', beat: 'dg-2' }, note: '相手の 真うしろから ななめに ずれて 顔を 出した！ パスの 通り道が あいた' },
        { kind: 'support', to: 'h2', spot: { x: -2.5, y: 8.5 }, grade: 'risky', result: { type: 'lost', by: 'd2' }, note: '相手の 真うしろに かくれたまま だった。ボールと 自分の あいだに 相手が いると 通らない' },
      ],
    },
    {
      id: 'dg-2',
      caption: '寄せてくる。となり？ 1人 とばす？',
      holder: 'h2',
      positions: at({ h1: [-8, -8], h2: [3, 8], h3: [8, -8], h4: [8, 8], d1: [-3, -5], d2: [-1.5, 4.5], d3: [6, 6] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'clear' }, note: '1人 とばして ななめの 遠くへ！ 寄せてきた 相手を まとめて こえた' },
        { kind: 'pass', to: 'h4', grade: 'ok', result: { type: 'next', beat: 'dg-2b' }, note: 'となりへ つないだ。でも 近くの 相手も すぐ 寄せられる' },
      ],
    },
    {
      id: 'dg-2b',
      caption: 'すぐ 寄せてきた',
      holder: 'h4',
      positions: at({ h1: [-8, -8], h2: [3, 8], h3: [8, -8], h4: [8, 8], d1: [-3, -5], d2: [1, 5], d3: [7.5, 5.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h2', grade: 'ok', result: { type: 'next', beat: 'dg-2' }, note: '戻して やり直し。次は 1人 とばした 遠くを ねらおう' },
      ],
    },
  ];
  return {
    id: 'diagonal',
    title: 'ななめに 顔を 出す',
    theme: '相手の 真うしろに かくれない',
    tip: 'ボールと 自分の あいだに 相手が いたら、その 相手の 真うしろで 待たずに、ななめに ずれて 顔を 出そう。受けたら、となりより 1人 とばした 遠くの 味方を ねらうと、寄せてきた 相手を まとめて こえられる。',
    mission: { goal: '相手 3人を こえて 遠くへ！', key: '相手の 真うしろから ななめに ずれる' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '186-187', title: '「斜め2ゾーン」ロンド', text: '相手の プレスを こえるのは、ななめの サポート。相手が 読んでいる 方向とは 逆に 顔を 出し、1人 とばした パスを 先に ねらう。' },
    ],
    players: roster(DIAGONAL_HOME, DIAGONAL_AWAY),
    start: 'dg-1',
    cones: [
      { x: -10, y: -10 },
      { x: 10, y: -10 },
      { x: 10, y: 10 },
      { x: -10, y: 10 },
    ],
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const DIAMOND_HOME = ['h1', 'h2', 'f', 't1', 't2'];
const DIAMOND_AWAY = ['d1', 'd2'];

function diamondStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'dm-1',
      caption: 'となりは ふさがれた。まん中の F は？',
      holder: 'h1',
      positions: at({ h1: [4, -8], h2: [-5, -6], f: [2, 0], t1: [-4, 7], t2: [4, 7], d1: [0, -6.5], d2: [0, 5] }),
      tags: { f: { name: 'F', role: 'フリーマン：いつも ボールを 持つ 側' } },
      options: [
        { kind: 'pass', to: 'f', grade: 'good', result: { type: 'next', beat: 'dm-2' }, note: 'まん中の フリーマンへ 縦パス。相手の 目が ボールに 集まった' },
      ],
    },
    {
      id: 'dm-2',
      caption: '縦パスが 入った！ どの 高さで 受ける？',
      holder: 'f',
      mover: 'h2',
      positions: at({ h1: [4, -8], h2: [-5, -6], f: [2, 0], t1: [-4, 7], t2: [4, 7], d1: [-1, -4.5], d2: [1.5, 2.5] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h2', spot: { x: -5, y: -2 }, grade: 'cool', result: { type: 'next', beat: 'dm-3' }, note: '高さを 上げて、3人が ちがう 高さに ならんだ！ 落としの パスを 前を 向いて 受けられる' },
        { kind: 'support', to: 'h2', spot: { x: -5, y: -7 }, grade: 'risky', result: { type: 'lost', by: 'd1' }, note: '低いまま 待つと、ボールの 味方と 同じ 高さ。相手 1人で 通り道を ふさがれた' },
      ],
    },
    {
      id: 'dm-3',
      caption: '3人目で 前を 向いた！ 向こうの ゾーンへ',
      holder: 'h2',
      positions: at({ h1: [4, -8], h2: [-5, -2], f: [2, 0], t1: [-4, 7], t2: [4, 7], d1: [-2, -3.5], d2: [1.5, 2] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 't1', grade: 'cool', result: { type: 'clear' }, note: '縦パス → 落とし → 前へ。3人目の 動きで 相手 2人を こえて、向こうの ゾーンへ！' },
      ],
    },
  ];
  return {
    id: 'diamond',
    title: '3つの 高さ',
    theme: 'フリーマンを 使って 三人目',
    tip: 'まん中の フリーマン（F）へ 縦パスが 入る しゅん間に、まわりの 味方は 高さを 上げよう。ボールの 味方・自分・フリーマンが 3つの ちがう 高さに ならぶと、落としの パスを 前を 向いて 受けられる。',
    mission: { goal: '向こうの ゾーンへ 運べ！', key: '縦パスが 入ったら、高さを 上げる' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '188-189', title: '「菱形」ロンド', text: 'フリーマンへ 縦パスが 入る タイミングで 高さを 上げ、3人が ちがう 高さに 立つ。フリーマン 経由で 向こうの ゾーンへ 運ぶと 2点。' },
    ],
    players: roster(DIAMOND_HOME, DIAMOND_AWAY),
    start: 'dm-1',
    cones: [
      { x: 0, y: -11 },
      { x: 11, y: 0 },
      { x: 0, y: 11 },
      { x: -11, y: 0 },
    ],
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const HEXAGON_HOME = ['c1', 'c2', 'm1', 'm2', 's1', 's2', 'w1', 'w2'];
const HEXAGON_AWAY = ['p1', 'p2', 'p3', 'p4'];

function hexagonStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'hx-1',
      caption: 'CB どうしで 回して、動かそう',
      holder: 'c1',
      positions: at({ c1: [-6, -10], c2: [3, -10], m1: [0, -3], m2: [-5, 4.5], s1: [-11.5, -1], s2: [11.5, -3], w1: [-7.5, 11], w2: [6, 11], p1: [-4, -6], p2: [4, -4], p3: [3, 4], p4: [-1, 7] }),
      tags: { c1: { name: 'CB', role: 'うしろの まん中' }, c2: { name: 'CB', role: 'うしろの まん中' }, m1: { name: 'MF', role: 'まん中で つなぐ' }, s2: { name: 'SB', role: 'サイド' }, w2: { name: 'FW', role: 'いちばん 前' } },
      options: [
        { kind: 'pass', to: 'c2', grade: 'good', result: { type: 'next', beat: 'hx-2' }, note: 'となりの CB へ。相手が ボールを 追って 出てきた' },
      ],
    },
    {
      id: 'hx-2',
      caption: 'SB への コースを 消された！ どこへ？',
      holder: 'c2',
      positions: at({ c1: [-6, -10], c2: [3, -10], m1: [0, -3], m2: [-5, 4.5], s1: [-11.5, -1], s2: [11.5, -3], w1: [-7.5, 11], w2: [6, 11], p1: [-4, -5], p2: [6, -7.5], p3: [3.5, 3.5], p4: [-1, 7] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'm1', grade: 'cool', result: { type: 'next', beat: 'hx-3' }, note: '外を 消されたので、中の MF へ。寄せてきた 相手の 内側を 通した！' },
        { kind: 'pass', to: 's2', grade: 'risky', result: { type: 'lost', by: 'p2' }, note: '寄せてきた 相手は、SB への コースを 消しながら 出てきていた' },
      ],
    },
    {
      id: 'hx-3',
      caption: 'MF が 受けた！ 外が あいた',
      holder: 'm1',
      positions: at({ c1: [-6, -10], c2: [3, -10], m1: [0, -3], m2: [-5, 4.5], s1: [-11.5, -1], s2: [11.5, -1], w1: [-7.5, 11], w2: [6, 11], p1: [-2.5, -4], p2: [3.5, -6], p3: [4, 4], p4: [-1, 7] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 's2', grade: 'good', result: { type: 'next', beat: 'hx-4' }, note: '中を 通してから 外へ。さっき 消されていた SB が フリーに なった' },
      ],
    },
    {
      id: 'hx-4',
      caption: 'SB が 前を 向いた！ FW へ',
      holder: 's2',
      positions: at({ c1: [-6, -10], c2: [3, -10], m1: [0, -3], m2: [-5, 4.5], s1: [-11.5, -1], s2: [11.5, 1], w1: [-7.5, 11], w2: [6, 11], p1: [-2, -4], p2: [5, -4], p3: [7, 3.5], p4: [1, 7] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'w2', grade: 'cool', result: { type: 'clear' }, note: 'CB → CB → MF → SB → FW。外を 消されても 中を 通して、外から 前へ 進んだ！' },
      ],
    },
  ];
  return {
    id: 'hexagon',
    title: '外を 消されたら 中へ',
    theme: 'MF を 通して 外から 前へ',
    tip: '相手が 外から 寄せて SB への コースを 消してきたら、むりに 外へ 出さずに 中の MF へ。寄せてきた 相手が 中へ 入ると、今度は 外が あく。中を 通してから 外へ 出そう。',
    mission: { goal: 'いちばん 前の FW へ とどけろ！', key: '外が ふさがれたら、中を 通す' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '196-197', title: '「六角形」ロンド', text: '相手が 外（SB）を 消すように 寄せてきたら、CB どうしの きょりを 縮め、MF との 関係を 使って 外から 前へ 進む。' },
    ],
    players: roster(HEXAGON_HOME, HEXAGON_AWAY),
    start: 'hx-1',
    cones: [
      { x: -7, y: -12 },
      { x: 7, y: -12 },
      { x: 13, y: 0 },
      { x: 7, y: 12 },
      { x: -7, y: 12 },
      { x: -13, y: 0 },
    ],
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

const SHOT_TEST_POWER = 2.5;

function canScore(from: Vec, keeper: Vec, defenders: Vec[]): boolean {
  return shotOutcome(from, cornerShot(from, keeper, defenders), SHOT_TEST_POWER, keeper, defenders) === 'goal';
}
const LONG_PASS_M = 20;
const LONG_PASS_PRESSURE_M = 9;
const RESET_CAPTION = '持ち直した。もう一度 前へ';
const RESET_SHOT_CAPTION = 'つないだ！ ゴールを ねらえる';

export function isOffside(stage: Stage, beat: Beat, id: string): boolean {
  const p = beat.positions[id];
  const holder = beat.positions[beat.holder];
  const opponents = stage.players.filter((pl) => pl.team === 'away').map((pl) => beat.positions[pl.id].y).sort((a, b) => b - a);
  return stage.players.some((pl) => pl.keeper && pl.team === 'away') && p.y > 0 && p.y > holder.y && p.y > opponents[1];
}

function nearest(ids: string[], positions: Record<string, Vec>, metric: (q: Vec) => number): { id: string; d: number } {
  return ids.map((id) => ({ id, d: metric(positions[id]) })).sort((a, b) => a.d - b.d)[0];
}

// 用意した 選択肢に ない 味方へ 出すと「ねらいが ずれた」に なり、見えている 味方に パスが 届かない 矛盾が 出るため、
// 位置関係から 結果を 決めた 選択肢を 足す。フリーの 味方へは 同じ 配置のまま 持ち直す 場面を 作り、元の 場面へ 戻れるようにする
function implicitPass(stage: Stage, beat: Beat, receiver: string, resetBeat: (receiver: string) => string): ActionOption {
  const from = beat.positions[beat.holder];
  const to = beat.positions[receiver];
  const away = stage.players.filter((p) => p.team === 'away').map((p) => p.id);
  const field = stage.players.filter((p) => p.team === 'away' && !p.keeper).map((p) => p.id);
  const blocker = nearest(away, beat.positions, (q) => distanceToSegment(q, from, to));
  if (blocker.d <= PASS_CLEARANCE_M) {
    return { kind: 'pass', to: receiver, grade: 'risky', result: { type: 'lost', by: blocker.id }, note: 'パスコースに 相手が いた。通る コースを 探そう', implicit: true };
  }
  const marker = nearest(field, beat.positions, (q) => Math.hypot(q.x - to.x, q.y - to.y));
  if (marker.d < MARKED_M) {
    return { kind: 'pass', to: receiver, grade: 'risky', result: { type: 'lost', by: marker.id, how: 'pressed' }, note: 'その 味方には 相手が ぴったり ついていた', implicit: true };
  }
  if (Math.hypot(to.x - from.x, to.y - from.y) >= LONG_PASS_M && marker.d < LONG_PASS_PRESSURE_M) {
    return { kind: 'pass', to: receiver, grade: 'risky', result: { type: 'lost', by: marker.id, how: 'pressed' }, note: '遠くへの パスは 届くまでに 時間が かかり、近くの 相手に 寄せられた', implicit: true };
  }
  if (isOffside(stage, beat, receiver)) {
    return { kind: 'pass', to: receiver, grade: 'risky', result: { type: 'lost', by: marker.id, how: 'offside' }, note: 'オフサイド！ 相手の DF より 前で 待っていた 味方には 出せない', implicit: true };
  }
  const back = to.y < from.y - 2;
  const couldShoot = beat.options.some((o) => o.kind === 'shoot' && o.grade !== 'risky');
  const note = couldShoot
    ? 'つながった。でも 自分で シュートを 打てる 場面だった'
    : back
      ? 'うしろへ つないで やり直し。安全だけど 前には 進めていない'
      : 'つながった。でも もっと ゴールに 近づける 選択が あった';
  return { kind: 'pass', to: receiver, grade: 'ok', result: { type: 'next', beat: resetBeat(receiver) }, note, implicit: true };
}

const FEET_SPLIT_DEG = 20;
const FEET_NOTE = '足元に 出すと 走りが 止まる。走りこむ スペースへ 出そう';

function aimGap(beat: Beat, option: ActionOption): number {
  const from = beat.positions[beat.holder];
  const aim = (p: Vec) => ({ x: p.x - from.x, y: p.y - from.y });
  return angleBetween(aim(beat.positions[option.to!]), aim(option.space!));
}

const DEAD_END_NOTE = '受けた あとに 出す ところが なく、相手に 寄せられた';

function pruneDeadEnds(stage: Stage, beats: Record<string, Beat>): void {
  const field = stage.players.filter((p) => p.team === 'away' && !p.keeper).map((p) => p.id);
  for (;;) {
    const dead = Object.values(beats).filter((b) => b.id.includes('~') && b.options.every((o) => o.grade === 'risky'));
    if (dead.length === 0) return;
    const deadIds = new Set(dead.map((b) => b.id));
    for (const id of deadIds) delete beats[id];
    for (const b of Object.values(beats)) {
      b.options = b.options.map((o) => {
        if (o.result.type !== 'next' || !deadIds.has(o.result.beat)) return o;
        const to = b.positions[o.to!];
        const marker = nearest(field, b.positions, (q) => Math.hypot(q.x - to.x, q.y - to.y));
        return { ...o, grade: 'risky', result: { type: 'lost', by: marker.id, how: 'pressed' }, note: DEAD_END_NOTE };
      });
    }
  }
}

const LANE_CLEARANCE_M = SHOT_BLOCK_M + 0.4;
const LANE_STEP_M = 0.25;
const LANE_MAX_STEPS = 24;
const PLAYER_GAP_M = 1.2;
const PITCH_SAFE_X = 33;

function canShootFrom(stage: Stage, beat: Beat): boolean {
  const keeper = stage.players.find((p) => p.keeper && p.team === 'away');
  return keeper !== undefined && canScore(beat.positions[beat.holder], beat.positions[keeper.id], fieldDefenders(stage, beat));
}

// コースから 最短で はなれる 向きに 動かすと 前後にも ずれ、オフサイドの 位置に 入りうるため、横にだけ 動かす
function clearShotLane(stage: Stage, beat: Beat): Beat {
  if (!canShootFrom(stage, beat)) return beat;
  const from = beat.positions[beat.holder];
  const keeper = stage.players.find((p) => p.keeper && p.team === 'away')!;
  const aim = cornerShot(from, beat.positions[keeper.id], fieldDefenders(stage, beat));
  const goal = { x: from.x + aim.x, y: from.y + aim.y };
  const positions = { ...beat.positions };
  for (const { id, team } of stage.players) {
    if (team !== 'home' || id === beat.holder || distanceToSegment(positions[id], from, goal) > SHOT_BLOCK_M) continue;
    const others = Object.keys(positions).filter((other) => other !== id).map((other) => positions[other]);
    const spot = Array.from({ length: LANE_MAX_STEPS }, (_, i) => (i + 1) * LANE_STEP_M)
      .flatMap((d) => [d, -d])
      .map((dx) => ({ x: positions[id].x + dx, y: positions[id].y }))
      .find((p) => Math.abs(p.x) <= PITCH_SAFE_X && distanceToSegment(p, from, goal) >= LANE_CLEARANCE_M && others.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= PLAYER_GAP_M));
    if (!spot) throw new Error(`${stage.id}/${beat.id}：${id} を シュートコースの 外へ 動かせない`);
    positions[id] = spot;
  }
  return { ...beat, positions };
}

function withImplicitPasses(stage: Stage): Stage {
  const beats: Record<string, Beat> = { ...stage.beats };
  const home = stage.players.filter((p) => p.team === 'home').map((p) => p.id);
  const defends = Object.values(stage.beats).some((b) => isDefending(stage, b));
  const nextOption = (origin: Beat, receiver?: string) => origin.options.find((o) => o.kind === 'pass' && o.result.type === 'next' && (!receiver || o.to === receiver));
  const resetId = (origin: Beat, receiver: string) => {
    if (receiver === origin.holder) return origin.id;
    const next = defends ? nextOption(origin, receiver)?.result : undefined;
    return next?.type === 'next' ? next.beat : `${origin.id}~${receiver}`;
  };
  const fill = (beat: Beat, origin: Beat): Beat => {
    // 走りこむ 先と 足元の 向きが 近いと、わずかな ずれで 足元への パスに なって しまうため、はっきり ねらい分けられる ときだけ 足元を 別に する
    const coversFeet = (o: ActionOption) => !o.space || aimGap(beat, o) < FEET_SPLIT_DEG;
    const listed = new Set(beat.options.filter(coversFeet).map((o) => o.to));
    const extra = home
      .filter((id) => id !== beat.holder && !listed.has(id))
      .map((id) => {
        const feet = implicitPass(stage, beat, id, (receiver) => resetId(origin, receiver));
        return feet.result.type === 'next' && beat.options.some((o) => o.space && o.to === id) ? { ...feet, note: FEET_NOTE } : feet;
      });
    // 守る ステージで 途中の シュートを ゴールに すると、このあとの 守る 場面を 飛ばして クリアできて しまう。
    // シュートを 出さないと、ゴール前で 打っても「ねらいが ずれた」に なるため、キーパーが はじいて 次の 場面へ 続ける
    const rebound = defends ? nextOption(origin)?.result : undefined;
    const canShoot = beat.id !== origin.id && canShootFrom(stage, beat);
    const shotNote = rebound ? 'いい シュート！ キーパーが はじいた ボールを 味方が ひろった' : '味方に つないで、フリーで シュート';
    const shot: ActionOption[] = canShoot ? [{ kind: 'shoot', grade: 'good', result: rebound ?? { type: 'shot' }, note: shotNote, implicit: true }] : [];
    return { ...beat, caption: canShoot ? RESET_SHOT_CAPTION : beat.caption, options: [...beat.options, ...extra, ...shot] };
  };
  for (const origin of Object.values(stage.beats)) {
    if (!origin.options.some((o) => o.kind === 'pass' || o.kind === 'shoot')) continue;
    const queue = [(beats[origin.id] = fill(origin, origin))];
    while (queue.length > 0) {
      for (const option of queue.pop()!.options) {
        if (!option.implicit || option.result.type !== 'next' || beats[option.result.beat]) continue;
        const reset: Beat = { id: option.result.beat, caption: RESET_CAPTION, holder: option.to!, positions: origin.positions, options: [] };
        queue.push((beats[reset.id] = fill(clearShotLane(stage, reset), origin)));
      }
    }
  }
  pruneDeadEnds(stage, beats);
  return { ...stage, beats };
}

export interface Area {
  id: string;
  name: string;
  note: string;
  stages: Stage[];
}

const bookOrder = (stages: Stage[]) => [...stages].sort((a, b) => parseInt(a.book[0].pages) - parseInt(b.book[0].pages));

export const AREAS: Area[] = [
  {
    id: 'basic',
    name: 'きほん',
    note: 'まずは ここから',
    stages: [
      rondoStage(),
      rondo6Stage(),
      withImplicitPasses(lineBreakStage()),
      withRunZoneRule(withImplicitPasses(runStage())),
      withImplicitPasses(shadowStage()),
      withImplicitPasses(splitStage()),
      withImplicitPasses(scanStage()),
      withImplicitPasses(bodyStage()),
      withImplicitPasses(farFootStage()),
      withImplicitPasses(overloadStage()),
      withImplicitPasses(thirdManStage()),
      withImplicitPasses(buildUpStage()),
      withImplicitPasses(pausaStage()),
      withImplicitPasses(switchStage()),
      withImplicitPasses(behindStage()),
    ],
  },
  {
    id: 'build',
    name: 'ビルドアップ',
    note: 'うしろから つないで 前へ',
    stages: bookOrder(
      [
        heightStage(), squareStage(), repeatStage(), passAndGoStage(), newLineStage(), shortComboStage(), desmarqueStage(),
        supportTypeStage(), voComboStage(), decoyLineStage(), fixWidthStage(), repeatFinishStage(), keeperResetStage(), ...buildStages,
      ].map(withImplicitPasses),
    ),
  },
  {
    id: 'attack',
    name: 'くずし',
    note: '相手の 守りを 動かして あける',
    stages: bookOrder(
      [
        wideStage(), pressedStage(), decoyStage(), curveStage(), outsideBlockStage(), dribblerStage(), crossStage(), overlapStage(),
        kickFeintStage(), ...attackStages,
      ].map(withImplicitPasses),
    ),
  },
  {
    id: 'finish',
    name: 'フィニッシュ',
    note: 'ゴール前で 点を とる',
    stages: bookOrder([boxStage(), earlyStage(), innerLapStage(), roleChangeStage(), ...finishStages].map(withImplicitPasses)),
  },
  {
    id: 'rondo',
    name: 'ロンド',
    note: 'せまい 場所で パスを 回す',
    stages: bookOrder(
      [zoneStage(), diagonalStage(), diamondStage(), hexagonStage(), threeZoneStage(), diagonalPassStage(), dynamicRondoStage(), ...rondoStages].map(
        withImplicitPasses,
      ),
    ),
  },
  {
    id: 'defend',
    name: 'まもる',
    note: 'とられる 前の そなえと、とられた しゅん間',
    stages: bookOrder(defendStages.map(withImplicitPasses)),
  },
];

export const STAGES: Stage[] = AREAS.flatMap((area) => area.stages);

export const areaOf = (stage: Stage): Area => AREAS.find((area) => area.stages.includes(stage))!;
