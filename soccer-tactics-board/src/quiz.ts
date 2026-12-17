import type { LessonQuestion, Position, QuizArea } from './types';

/** 1問にチャレンジできる回数。これだけはずしたら次の問題へ送る */
export const MAX_QUIZ_MISSES = 3;

/** 答えは教えない方針だが、なぞる問題は形まで合わせる必要があり難しいので、この回数はずしたら手本のコースを見せる */
export const LINE_GUIDE_AFTER_MISSES = 2;

/** クイズで線を引いたと認める最短の長さ (盤面の座標)。これ未満はタップ扱いにする */
export const MIN_QUIZ_LINE_LENGTH = 20;

/** なぞった線を記録する間隔。細かすぎる点は捨てて、曲がり方だけ残す */
export const QUIZ_STROKE_SAMPLE_LENGTH = 4;

export type QuizJudge = 'correct' | 'wrong';

/** 小学生向けなので、時間切れやはずれで 0 点にはしない (やる気をなくさないように) */
export const QUIZ_SCORING = {
  base: 100,
  retryRates: [1, 0.6, 0.3],
  timeBonusMax: 50,
  comboStep: 20,
  comboBonusMax: 100,
} as const;

export const QUIZ_TIME_LIMIT_MS = { tap: 30_000, line: 45_000 } as const;

export const QUIZ_STAR_THRESHOLDS = { three: 0.75, two: 0.45 } as const;

export type QuizStars = 1 | 2 | 3;

export function timeLimitOf(question: LessonQuestion): number {
  return isLineQuestion(question) ? QUIZ_TIME_LIMIT_MS.line : QUIZ_TIME_LIMIT_MS.tap;
}

export function comboBonusOf(combo: number): number {
  return Math.min(QUIZ_SCORING.comboStep * Math.max(0, combo - 1), QUIZ_SCORING.comboBonusMax);
}

export function timeBonusOf(elapsedMs: number, limitMs: number): number {
  const left = Math.min(1, Math.max(0, 1 - elapsedMs / limitMs));
  return Math.round(QUIZ_SCORING.timeBonusMax * left);
}

/** コンボボーナスは「続けて当てた」ことへのごほうびなので、やり直し回数の割合をかけない */
export function pointsFor(missCount: number, combo: number, elapsedMs: number, limitMs: number): number {
  const rates = QUIZ_SCORING.retryRates;
  const rate = rates[Math.min(missCount, rates.length - 1)];
  return Math.round((QUIZ_SCORING.base + timeBonusOf(elapsedMs, limitMs)) * rate) + comboBonusOf(combo);
}

export function maxScoreOf(questionCount: number): number {
  let total = 0;
  for (let combo = 1; combo <= questionCount; combo++) {
    total += QUIZ_SCORING.base + QUIZ_SCORING.timeBonusMax + comboBonusOf(combo);
  }
  return total;
}

export function starsFor(score: number, maxScore: number): QuizStars {
  if (maxScore <= 0) return 1;
  const ratio = score / maxScore;
  if (ratio >= QUIZ_STAR_THRESHOLDS.three) return 3;
  if (ratio >= QUIZ_STAR_THRESHOLDS.two) return 2;
  return 1;
}

export function areaContains(area: QuizArea, px: number, py: number): boolean {
  if (area.width !== undefined && area.height !== undefined) {
    return (
      px >= area.x - area.width / 2 &&
      px <= area.x + area.width / 2 &&
      py >= area.y - area.height / 2 &&
      py <= area.y + area.height / 2
    );
  }
  const radius = area.radius ?? 0;
  const inner = area.innerRadius ?? 0;
  const d2 = (px - area.x) ** 2 + (py - area.y) ** 2;
  return d2 <= radius * radius && d2 >= inner * inner;
}

/** 判定用に、点と点のあいだを step ずつ埋めた線にする (速くなぞっても抜けが出ないように) */
function densify(stroke: Position[], step = 4): Position[] {
  if (stroke.length < 2) return stroke;
  const filled: Position[] = [stroke[0]];
  for (let i = 1; i < stroke.length; i++) {
    const from = stroke[i - 1];
    const to = stroke[i];
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const count = Math.floor(distance / step);
    for (let n = 1; n <= count; n++) {
      const t = n / (count + 1);
      filled.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
    }
    filled.push(to);
  }
  return filled;
}

export function isLineQuestion(question: LessonQuestion): boolean {
  return question.answerLine !== undefined;
}

/**
 * 答えが合っているか。タップの問題は点1つ、線の問題はなぞった線を渡す。
 * 線は「始点と終点が合っている」だけでなく、via を書いた順に通り、
 * avoid をひとつも通らないことまで見る。
 */
export function acceptsAnswer(question: LessonQuestion, stroke: Position[]): boolean {
  const start = stroke[0];
  if (!start) return false;
  const line = question.answerLine;
  if (!line) {
    return question.answer ? areaContains(question.answer, start.x, start.y) : false;
  }

  const points = densify(stroke);
  const end = points[points.length - 1];
  if (!areaContains(line.from, start.x, start.y)) return false;
  if (!areaContains(line.to, end.x, end.y)) return false;
  if ((line.avoid ?? []).some((area) => points.some((p) => areaContains(area, p.x, p.y)))) return false;

  let searchFrom = 0;
  for (const area of line.via ?? []) {
    let hit = -1;
    for (let i = searchFrom; i < points.length; i++) {
      if (areaContains(area, points[i].x, points[i].y)) {
        hit = i;
        break;
      }
    }
    if (hit < 0) return false;
    searchFrom = hit + 1;
  }
  return true;
}

/**
 * 出題中のクイズの進み具合。
 * judge が null なら答え合わせ前で、タップ・なぞりで何度でも答えを選び直せる。
 */
export class QuizProgress {
  index = 0;
  judge: QuizJudge | null = null;
  /** タップで答える問題で、いま選んでいる位置 */
  tapped: Position | null = null;
  /** 線で答える問題で、いまなぞっている線 (通った順の点) */
  stroke: Position[] = [];
  missCount = 0;
  /** はずしすぎたので、この問題は終わりにして次へ送るか */
  skipped = false;
  /** 自力で正解できた問題数 (答えを見た問題は数えない) */
  correctCount = 0;
  finished = false;
  score = 0;
  combo = 0;
  maxCombo = 0;
  lastPoints: number | null = null;
  questionStartedAt: number;

  constructor(
    readonly questions: LessonQuestion[],
    private readonly now: () => number = () => Date.now(),
  ) {
    this.questionStartedAt = now();
  }

  restartClock(): void {
    this.questionStartedAt = this.now();
  }

  get timeLimitMs(): number {
    const q = this.current;
    return q ? timeLimitOf(q) : QUIZ_TIME_LIMIT_MS.tap;
  }

  /** 0 になっても答えられる。時間切れで打ち切ると、じっくり考える子が置いていかれるため */
  get remainingMs(): number {
    return Math.max(0, this.timeLimitMs - (this.now() - this.questionStartedAt));
  }

  get lives(): number {
    return Math.max(0, MAX_QUIZ_MISSES - this.missCount);
  }

  get maxScore(): number {
    return maxScoreOf(this.questions.length);
  }

  get stars(): QuizStars {
    return starsFor(this.score, this.maxScore);
  }

  get current(): LessonQuestion | undefined {
    return this.questions[this.index];
  }

  get isLastQuestion(): boolean {
    return this.index >= this.questions.length - 1;
  }

  /** 答えを選べる状態か */
  get awaitingAnswer(): boolean {
    return !this.finished && this.judge !== 'correct' && !this.skipped;
  }

  get isLineQuestion(): boolean {
    const q = this.current;
    return q ? isLineQuestion(q) : false;
  }

  /** 「これで答える」を押せるか (答えを書いていて、まだ答え合わせしていない) */
  get canSubmit(): boolean {
    if (!this.awaitingAnswer || this.judge !== null) return false;
    return this.isLineQuestion ? this.stroke.length >= 2 : this.tapped !== null;
  }

  /** 答え合わせに渡す答え。タップなら点1つ、線ならなぞった線 */
  get answerStroke(): Position[] {
    return this.isLineQuestion ? this.stroke : this.tapped ? [this.tapped] : [];
  }

  /** 正解エリアを盤面に見せるか。答えは自力で当てたときだけ見せる */
  get showAnswerArea(): boolean {
    return this.judge === 'correct';
  }

  get showLineGuide(): boolean {
    return this.isLineQuestion && this.awaitingAnswer && this.missCount >= LINE_GUIDE_AFTER_MISSES;
  }

  /** 全問を自力で正解したか (金のバッジを付ける条件) */
  get isPerfect(): boolean {
    return this.correctCount === this.questions.length;
  }

  /** 盤面をタップして答える場所を選ぶ。答え合わせの前なので何度でも選び直せる */
  selectTap(x: number, y: number): boolean {
    if (!this.awaitingAnswer || this.isLineQuestion) return false;
    this.tapped = { x, y };
    this.judge = null;
    return true;
  }

  /** 線で答える問題。指を置いた場所から線を引き始める (前に書いた線は消える) */
  startLine(x: number, y: number): boolean {
    if (!this.awaitingAnswer || !this.isLineQuestion) return false;
    this.stroke = [{ x, y }];
    this.judge = null;
    return true;
  }

  /** 指を動かしたぶんだけ線をのばす。細かすぎる点は間引く */
  extendLine(x: number, y: number): boolean {
    if (!this.awaitingAnswer) return false;
    const last = this.stroke[this.stroke.length - 1];
    if (!last) return false;
    if (Math.hypot(x - last.x, y - last.y) < QUIZ_STROKE_SAMPLE_LENGTH) return false;
    this.stroke.push({ x, y });
    return true;
  }

  /** 指を離したとき。線になっていないただのタップなら書きかけを消す */
  finishLine(): boolean {
    if (!this.awaitingAnswer) return false;
    let length = 0;
    for (let i = 1; i < this.stroke.length; i++) {
      length += Math.hypot(this.stroke[i].x - this.stroke[i - 1].x, this.stroke[i].y - this.stroke[i - 1].y);
    }
    if (length < MIN_QUIZ_LINE_LENGTH) {
      this.stroke = [];
      return true;
    }
    return false;
  }

  /** 「これで答える」を押したときの答え合わせ。正解したか返す */
  submit(): boolean {
    const question = this.current;
    if (!this.canSubmit || !question) return false;
    const isCorrect = acceptsAnswer(question, this.answerStroke);
    this.judge = isCorrect ? 'correct' : 'wrong';
    if (isCorrect) {
      this.correctCount++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.lastPoints = pointsFor(this.missCount, this.combo, this.now() - this.questionStartedAt, this.timeLimitMs);
      this.score += this.lastPoints;
    } else {
      this.combo = 0;
      this.lastPoints = null;
      this.missCount++;
      // 答えは教えないかわりに、はずしすぎたら止まらないよう次の問題へ送る
      this.skipped = this.missCount >= MAX_QUIZ_MISSES;
    }
    return isCorrect;
  }

  /** 次の問題へ。最後の問題なら finished にする */
  next(): void {
    if (this.isLastQuestion) {
      this.finished = true;
      return;
    }
    this.index++;
    this.judge = null;
    this.tapped = null;
    this.stroke = [];
    this.missCount = 0;
    this.skipped = false;
    this.lastPoints = null;
    this.restartClock();
  }
}

const CLEARED_KEY = 'soccer-tactics-cleared-lessons';
const PERFECT_KEY = 'soccer-tactics-perfect-lessons';
const RECORDS_KEY = 'soccer-tactics-lesson-records';

export interface LessonRecord {
  score: number;
  stars: QuizStars;
}

function isLessonRecord(value: unknown): value is LessonRecord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.score === 'number' && (record.stars === 1 || record.stars === 2 || record.stars === 3);
}

/** クイズをクリア / 全問正解したレッスンの ID を LocalStorage に記録する */
export class LessonProgressStore {
  private read(key: string): Set<string> {
    try {
      const raw = localStorage.getItem(key);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
    } catch (error) {
      console.error('レッスン進捗の読み込みエラー:', error);
      return new Set();
    }
  }

  private write(key: string, ids: Set<string>): void {
    try {
      localStorage.setItem(key, JSON.stringify([...ids]));
    } catch (error) {
      console.error('レッスン進捗の保存エラー:', error);
    }
  }

  /** クイズを最後までやったレッスンの ID。答えを見ていてもクリア扱いにする */
  clearedIds(): Set<string> {
    return this.read(CLEARED_KEY);
  }

  /** クイズに全問正解したレッスンの ID。clearedIds の一部 */
  perfectIds(): Set<string> {
    return this.read(PERFECT_KEY);
  }

  markCleared(id: string): void {
    this.write(CLEARED_KEY, this.clearedIds().add(id));
  }

  markPerfect(id: string): void {
    this.write(PERFECT_KEY, this.perfectIds().add(id));
  }

  records(): Map<string, LessonRecord> {
    try {
      const raw = localStorage.getItem(RECORDS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      const entries = typeof parsed === 'object' && parsed !== null ? Object.entries(parsed) : [];
      return new Map(entries.filter((entry): entry is [string, LessonRecord] => isLessonRecord(entry[1])));
    } catch (error) {
      console.error('ハイスコアの読み込みエラー:', error);
      return new Map();
    }
  }

  recordScore(id: string, record: LessonRecord): boolean {
    const records = this.records();
    const best = records.get(id);
    if (best && best.score >= record.score) return false;
    records.set(id, record);
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(Object.fromEntries(records)));
    } catch (error) {
      console.error('ハイスコアの保存エラー:', error);
    }
    return true;
  }
}
