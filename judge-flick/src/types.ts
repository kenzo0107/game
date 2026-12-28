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
  | { type: 'lost'; by: string; how?: 'pressed' | 'offside' | 'rule' | 'escaped' | 'out'; /** 味方の ボールを 先に うばって、by へ つなぐ 相手 */ via?: string }
  | { type: 'clear' }
  | { type: 'shot' };

export interface ActionOption {
  kind: OptionKind;
  to?: string;
  dir?: Vec;
  /** touch で、dir の 側に ある、ボールを 止める 足 */
  foot?: 'left' | 'right';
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
  /** support で、走った 選手に ひきつけられる 相手。つぎの 場面へ 移る 前に 大きく 写し、headline で 知らせる */
  draws?: { ids: string[]; headline: string; /** 走る 選手は ボールを 見たまま 下がり、そのあいだ この 言葉を 出す。左右へ フリックして ids を 全員 目の はしに 入れないと、つぎへ 進めない */ sideOn?: string };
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
  /** holder が 来た ボールを 止めずに、そのまま 蹴る 場面。選ぶ あいだも ボールは 足元へ 転がりつづける */
  oneTouch?: boolean;
  positions: Record<string, Vec>;
  hidden?: { left?: string[]; right?: string[] };
  timeLimit?: number;
  /** 選ぶ あいだ、残り 時間に 合わせて 寄せて くる 相手と、時間切れの ときに いる 位置 */
  closes?: Record<string, Vec>;
  /** 選ぶ あいだも ボールを 見ずに 走りつづける 味方と、時間切れの ときに いる 位置 */
  drifts?: Record<string, Vec>;
  /** 前の 場面から 移る あいだも、画面に 入れて おく 選手 */
  tracks?: string[];
  options: ActionOption[];
  /** holder が パスを 待つ あいだから 体を 開いて おく 向き。左右 どちらの 味方も 見える 半身で、相手から 遠い 足で 止める */
  opensTo?: Vec;
  /** opensTo で 止めた ときに 出す 一文。なければ、とられる リスクを へらした ことを 伝える */
  opensNote?: string;
  /** holder が パスの 来る ほうを 向いて 待ち、足が ボールに ふれると 同時に 向き直る 向き */
  turnsTo?: Vec;
  /** holder が 近い ほうの 腕を のばし、手を 胸に 当てて 近づけない 相手。ボールは 遠い ほうの 足の 裏で 止め、蹴るまで ふんで おく。opensTo と 一緒に 使う */
  fendsOff?: string;
  /** この 場面へ 移る あいだ、まっすぐ ではなく この 点に 引かれて 曲がって 走る 選手 */
  curves?: Record<string, Vec>;
  /** この 場面へ support か touch か pass で 移る とき、ほかの 選手が 動き終わるのを 見てから 動き出す 選手 */
  reacts?: string[];
  /** この 場面へ 走って 移る あいだ、首を 振って うしろを 確かめる 選手 */
  shoulderChecks?: string[];
  /** この 場面へ ドリブルで 移る あいだ、ボールを 見たまま、両足で はねる ステップで 動く 選手 */
  backSteps?: string[];
  /** reacts の うち、ボールを 見たまま うしろ向きに 走って はなれる 選手 */
  backRuns?: string[];
  /** この 場面へ ドリブルで 移る あいだ、体を この 向きに 保ち、ボールを 体の 前に 置いたまま、横へ ステップして 運ぶ 向き */
  sideSteps?: Vec;
  /** ステージの 最初の 場面で、キックオフの 前に いる 位置。ここから 走ってきた 道を 矢印で 残す */
  from?: Record<string, Vec>;
  /** 選ぶ 先や 近くに いなくても、画面に 入れて おく 選手 */
  shows?: string[];
  /** 選手の そばに 名札を、画面の すみに 小学生にも わかる ことばで 役割を 出す */
  tags?: Record<string, { name: string; role: string }>;
  /** 選手の そばに 出す 心の声。名札と ちがい、役割の 説明は 出さない */
  thoughts?: Record<string, string>;
  /** holder が 出したいのに、相手に 道を ふさがれて 出せない 味方。そこまでの 道を とぎれた 線で 見せる */
  shut?: string;
  /** この 場面で あく スペース。走りが 終わると 光り、そこへ パスを 通すと はじける */
  opening?: { at: Vec; radius: number };
  /** 動く 先に えらべる、だれも いない マーカー。lit なら 光らせ、lit で なければ 行き先の 輪も 出さず、自分で 見つけて もらう */
  free?: { at: Vec[]; lit: boolean };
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
  /** kickFrom の 選手が 蹴る 前の、相手が 寄せて くる 動きや 味方の 走り。to に 着く とき、最初の パスが 出る */
  press?: { from: Record<string, Vec>; to: Record<string, Vec> };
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
