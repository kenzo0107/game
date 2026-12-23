export interface Vec {
  x: number;
  y: number;
}

export type Team = 'home' | 'away';
export type Grade = 'cool' | 'good' | 'ok' | 'risky';
export type OptionKind = 'pass' | 'dribble' | 'touch' | 'shoot' | 'support';

export interface PlayerDef {
  id: string;
  team: Team;
  keeper?: boolean;
}

export type OptionResult =
  | { type: 'next'; beat: string }
  | { type: 'lost'; by: string; how?: 'pressed' | 'offside' | 'rule' | 'escaped'; /** 味方の ボールを 先に うばって、by へ つなぐ 相手 */ via?: string }
  | { type: 'clear' }
  | { type: 'shot' };

export interface ActionOption {
  kind: OptionKind;
  to?: string;
  dir?: Vec;
  spot?: Vec;
  /** スルーパスで、受け手の 足元ではなく 走りこむ 先として ねらう 場所 */
  space?: Vec;
  grade: Grade;
  result: OptionResult;
  note: string;
  implicit?: boolean;
  /** ドリブルで、タイミングよく タップして ぬく 相手 */
  duel?: string;
  /** support で、走りだすと 同時に spot へ パスが 出て つながる ときの、ほかの 選手が 動く 先 */
  through?: Record<string, Vec>;
  /** support で、走った あと 自動で パスが 出る とき、走りの あいだの ほかの 選手の 行き先と 首を 振る 選手。via が あれば、ふくらんで spot を 通り、止まらずに パスを 受ける 所まで 走る */
  onRun?: { positions: Record<string, Vec>; shoulderChecks?: string[]; via?: Vec };
  /** support で、走った 選手に ついてきて 中を あける 相手。つぎの 場面へ 移る 前に 大きく 写して 知らせる */
  draws?: string;
}

export interface Bump {
  hit: string;
  /** 体が ぶつかる しゅん間の 位置 */
  contact: Record<string, Vec>;
}

export interface BackOff {
  id: string;
  watch: string;
  glances: 'once' | 'twice';
}

export interface Beat {
  id: string;
  caption: string;
  holder: string;
  mover?: string;
  /** holder が タッチラインの 外から、両手で 頭の 上から 投げ入れる 場面 */
  throwIn?: boolean;
  /** ういて 飛んで くる ボールに holder が 飛びこみ、頭で シュートする 場面 */
  header?: boolean;
  /** holder が 来た ボールを 止めずに、そのまま 蹴る 場面 */
  oneTouch?: boolean;
  positions: Record<string, Vec>;
  hidden?: { left?: string[]; right?: string[] };
  timeLimit?: number;
  options: ActionOption[];
  /** この 場面へ 移る あいだ、まっすぐ ではなく この 点に 引かれて 曲がって 走る 選手 */
  curves?: Record<string, Vec>;
  /** この 場面へ 走って 移る あいだ、首を 振って うしろを 確かめる 選手 */
  shoulderChecks?: string[];
  /** ステージの 最初の 場面で、キックオフの 前に いる 位置。ここから 走ってきた 道を 矢印で 残す */
  from?: Record<string, Vec>;
  /** from からの 走りで、半身に なって ボールと watch の 選手を かわるがわる 見ながら 下がる 選手 */
  backsOff?: BackOff[];
  /** from からの 走りの とちゅうで 体を あて、hit の 選手を よろけさせる */
  bump?: Bump;
  /** 選手の そばに 名札を、画面の すみに 小学生にも わかる ことばで 役割を 出す */
  tags?: Record<string, { name: string; role: string }>;
  /** この 場面で あく スペース。走りが 終わると 光り、そこへ パスを 通すと はじける */
  opening?: { at: Vec; radius: number };
}

export interface BookRef {
  pages: string;
  title: string;
  text: string;
}

export interface Stage {
  id: string;
  title: string;
  theme: string;
  tip: string;
  mission: { goal: string; key: string };
  clearHeadline?: string;
  book: BookRef[];
  players: PlayerDef[];
  start: string;
  kickFrom?: string;
  cones?: Vec[];
  markers?: Vec[];
  beats: Record<string, Beat>;
}

export interface Flick {
  dir: Vec;
  power: number;
  dribble: boolean;
}

export interface Run {
  from: Vec;
  via: Vec;
  to: Vec;
}

export interface DecisionRecord {
  beat: string;
  from: Vec;
  to: Vec;
  via?: Vec;
  runs?: Run[];
  grade: Grade;
  note: string;
  scanned: boolean | null;
}
