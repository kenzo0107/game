export type Team = 'red' | 'blue';
export type ObjectColor = 'red' | 'blue' | 'orange' | 'purple' | 'yellow' | 'white';
/**
 * zone / path は解説用（レッスンのプリセット専用）。
 * タップ・ドラッグの対象にならず、クイズ出題中は隠される。
 */
export type ObjectType = 'player' | 'ball' | 'marker' | 'zone' | 'path';

export interface Position {
  x: number;
  y: number;
}

export interface GameObject {
  id: string;
  type: ObjectType;
  color: ObjectColor;
  x: number;
  y: number;
  radius: number;
  /** 選手のみ: 背番号 */
  number?: number;
  /** 選手のみ: 向き(度) */
  direction?: number;
  /** 選手のみ: 表示名。zone ではエリア名ラベル */
  name?: string;
  /** zone のみ: 指定があれば円ではなく (x,y) 中心の長方形として描画する */
  width?: number;
  height?: number;
  /** path のみ: 軌道の制御点列。先頭が始点、末尾が終点で矢印を付ける */
  points?: Position[];
}

export interface CommentItem {
  id: string;
  text: string;
  position: Position;
}

/** 選択可能な対象(オブジェクト or 吹き出し) */
export type Selectable = GameObject | CommentItem;

export interface Step {
  stepId: number;
  timestamp: number;
  objects: GameObject[];
  comments: CommentItem[];
}

/** pitch: コートのライン・ゴールつき(既定) / grass: 芝のみ。マーカーを使う練習(ロンド等)向け */
export type BoardBackground = 'pitch' | 'grass';

/**
 * クイズの正解エリア。(x, y) を中心に、width/height があれば長方形、
 * なければ半径 radius の円で判定する。innerRadius を指定するとドーナツ状になり、
 * 「3つの場所」のような同心円ゾーンをそのまま正解にできる。
 */
export interface QuizArea {
  x: number;
  y: number;
  radius?: number;
  innerRadius?: number;
  width?: number;
  height?: number;
}

/**
 * 線を引いて答える問題の正解。コースの形そのものが答えのとき、
 * via (順番に通る場所) と avoid (通ってはいけない場所) で「どんな曲がり方か」まで判定する。
 */
export interface QuizLine {
  /** 線を引き始める場所 (だれが動くか) */
  from: QuizArea;
  /** 線を引き終える場所 (どこへ動くか) */
  to: QuizArea;
  /** 書いた順に通らないといけない場所 */
  via?: QuizArea[];
  /** 通ってはいけない場所 (DFにぶつかるコースなど) */
  avoid?: QuizArea[];
}

/**
 * レッスンを見終わったあとに出す問題。盤面をタップして答える形式と、
 * 動きを線で書いて答える形式 (answerLine) がある。
 */
export interface LessonQuestion {
  id: string;
  question: string;
  /** タップで答える問題の正解エリア */
  answer?: QuizArea;
  /** 線を引いて答える問題の正解。answer より優先する */
  answerLine?: QuizLine;
  /** はずれたときに見せるヒント */
  hint?: string;
  /** 答え合わせのあとに見せる解説 */
  explanation?: string;
  /** 出題時に表示するステップ (Step.stepId)。省略時はそのままのステップで出す */
  stepId?: number;
  /** 答え合わせのあとに順番に動かしてみせるステップ (Step.stepId)。省略時は次のステップまで動かす */
  playSteps?: number[];
}

export interface BoardData {
  version: string;
  title: string;
  description: string;
  fieldDimensions: { width: number; height: number };
  createdAt: string;
  updatedAt: string;
  background?: BoardBackground;
  steps: Step[];
  /** レッスンの理解を確かめる問題。レッスン以外では使わない */
  quiz?: LessonQuestion[];
}

/** 崩し方パターン集は tips、練習ドリルは training、コンセプト教材は lesson */
export type PresetCategory = 'lesson' | 'training' | 'tips';

export interface PresetEntry {
  id: string;
  title: string;
  description: string;
  category: PresetCategory;
  data: BoardData;
}

export interface SavedAnimation {
  id: string;
  name: string;
  timestamp: number;
  steps: Step[];
  /** 省略時は pitch (背景を保存する前のデータとの互換) */
  background?: BoardBackground;
}

export function isGameObject(target: Selectable): target is GameObject {
  return 'type' in target;
}

/** 解説用オブジェクト (zone / path) か。選択・移動・クイズ出題中の表示対象から外す */
export function isAnnotation(obj: GameObject): boolean {
  return obj.type === 'zone' || obj.type === 'path';
}
