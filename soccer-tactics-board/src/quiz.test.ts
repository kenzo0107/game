import { beforeEach, describe, expect, it } from 'vitest';
import {
  LessonProgressStore,
  QUIZ_TIME_LIMIT_MS,
  QuizProgress,
  comboBonusOf,
  maxScoreOf,
  pointsFor,
  starsFor,
} from './quiz';
import type { LessonQuestion } from './types';

const tapQuestion = (id: string): LessonQuestion => ({
  id,
  question: 'どこ？',
  answer: { x: 100, y: 100, radius: 20 },
});

const lineQuestion: LessonQuestion = {
  id: 'line',
  question: 'どう動く？',
  answerLine: { from: { x: 0, y: 0, radius: 20 }, to: { x: 100, y: 0, radius: 20 } },
};

function fakeClock(start = 0): { now: () => number; advance: (ms: number) => void } {
  let t = start;
  return { now: () => t, advance: (ms) => (t += ms) };
}

function answer(quiz: QuizProgress, correct: boolean): boolean {
  quiz.selectTap(correct ? 100 : 300, correct ? 100 : 300);
  return quiz.submit();
}

describe('pointsFor', () => {
  it('1回目ですぐ当てると、基本点とタイムボーナスが満額入る', () => {
    expect(pointsFor(0, 1, 0, 30_000)).toBe(150);
  });

  it('制限時間を過ぎても基本点は残る', () => {
    expect(pointsFor(0, 1, 60_000, 30_000)).toBe(100);
  });

  it('はずした回数が多いほど基本点とタイムボーナスが減る', () => {
    expect(pointsFor(1, 1, 0, 30_000)).toBe(90);
    expect(pointsFor(2, 1, 0, 30_000)).toBe(45);
    expect(pointsFor(5, 1, 0, 30_000)).toBe(45);
  });

  it('コンボボーナスはやり直し回数で減らさず、上限で止まる', () => {
    expect(comboBonusOf(1)).toBe(0);
    expect(comboBonusOf(3)).toBe(40);
    expect(comboBonusOf(20)).toBe(100);
    expect(pointsFor(2, 3, 30_000, 30_000)).toBe(30 + 40);
  });
});

describe('starsFor', () => {
  it('満点に対する割合で星の数が決まり、最後までやれば最低 1 つ', () => {
    const max = maxScoreOf(4);
    expect(starsFor(max, max)).toBe(3);
    expect(starsFor(Math.ceil(max * 0.75), max)).toBe(3);
    expect(starsFor(Math.ceil(max * 0.45), max)).toBe(2);
    expect(starsFor(0, max)).toBe(1);
  });
});

describe('QuizProgress のスコアとコンボ', () => {
  it('連続正解でコンボが伸び、はずすと 0 に戻る', () => {
    const clock = fakeClock();
    const quiz = new QuizProgress([tapQuestion('a'), tapQuestion('b'), tapQuestion('c')], clock.now);

    expect(answer(quiz, true)).toBe(true);
    expect(quiz.combo).toBe(1);
    quiz.next();
    answer(quiz, true);
    expect(quiz.combo).toBe(2);
    quiz.next();
    answer(quiz, false);
    expect(quiz.combo).toBe(0);
    expect(quiz.maxCombo).toBe(2);
    expect(quiz.lastPoints).toBeNull();
  });

  it('全問を1回目・即答で当てると満点になる', () => {
    const quiz = new QuizProgress([tapQuestion('a'), tapQuestion('b')], fakeClock().now);
    answer(quiz, true);
    quiz.next();
    answer(quiz, true);
    expect(quiz.score).toBe(quiz.maxScore);
    expect(quiz.stars).toBe(3);
  });

  it('考えた時間のぶんタイムボーナスが減る', () => {
    const clock = fakeClock();
    const quiz = new QuizProgress([tapQuestion('a')], clock.now);
    clock.advance(QUIZ_TIME_LIMIT_MS.tap / 2);
    answer(quiz, true);
    expect(quiz.lastPoints).toBe(125);
  });

  it('次の問題に進むと時計がリセットされ、線の問題は制限時間が長い', () => {
    const clock = fakeClock();
    const quiz = new QuizProgress([tapQuestion('a'), lineQuestion], clock.now);
    clock.advance(10_000);
    expect(quiz.remainingMs).toBe(QUIZ_TIME_LIMIT_MS.tap - 10_000);
    answer(quiz, true);
    quiz.next();
    expect(quiz.remainingMs).toBe(QUIZ_TIME_LIMIT_MS.line);
  });

  it('はずすたびにハートが減り、なくなると次の問題へ送る', () => {
    const quiz = new QuizProgress([tapQuestion('a'), tapQuestion('b')], fakeClock().now);
    expect(quiz.lives).toBe(3);
    answer(quiz, false);
    answer(quiz, false);
    expect(quiz.lives).toBe(1);
    expect(quiz.skipped).toBe(false);
    answer(quiz, false);
    expect(quiz.lives).toBe(0);
    expect(quiz.skipped).toBe(true);
    expect(quiz.score).toBe(0);
  });
});

describe('QuizProgress のなぞる問題のガイド', () => {
  const missLine = (quiz: QuizProgress): void => {
    quiz.startLine(0, 200);
    quiz.extendLine(100, 200);
    quiz.submit();
  };

  it('なぞる問題は 2 回はずすまでガイドを出さず、2 回目からは書き直している間も出す', () => {
    const quiz = new QuizProgress([lineQuestion]);
    expect(quiz.showLineGuide).toBe(false);
    missLine(quiz);
    expect(quiz.showLineGuide).toBe(false);
    missLine(quiz);
    expect(quiz.showLineGuide).toBe(true);
    quiz.startLine(0, 0);
    expect(quiz.showLineGuide).toBe(true);
  });

  it('正解したらガイドの代わりに答えを見せる', () => {
    const quiz = new QuizProgress([lineQuestion]);
    missLine(quiz);
    missLine(quiz);
    quiz.startLine(0, 0);
    quiz.extendLine(100, 0);
    expect(quiz.submit()).toBe(true);
    expect(quiz.showLineGuide).toBe(false);
    expect(quiz.showAnswerArea).toBe(true);
  });

  it('タップの問題には何回はずしてもガイドを出さない', () => {
    const quiz = new QuizProgress([tapQuestion('a')]);
    answer(quiz, false);
    answer(quiz, false);
    expect(quiz.showLineGuide).toBe(false);
  });
});

describe('LessonProgressStore のハイスコア', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    globalThis.localStorage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
      key: () => null,
      get length() {
        return data.size;
      },
    };
  });

  it('前より高い点のときだけ記録を更新する', () => {
    const store = new LessonProgressStore();
    expect(store.recordScore('lesson', { score: 300, stars: 2 })).toBe(true);
    expect(store.recordScore('lesson', { score: 200, stars: 1 })).toBe(false);
    expect(store.records().get('lesson')).toEqual({ score: 300, stars: 2 });
    expect(store.recordScore('lesson', { score: 500, stars: 3 })).toBe(true);
    expect(store.records().get('lesson')).toEqual({ score: 500, stars: 3 });
  });

  it('壊れた記録は読み飛ばす', () => {
    localStorage.setItem('soccer-tactics-lesson-records', JSON.stringify({ ok: { score: 1, stars: 1 }, bad: { score: 'x' } }));
    expect([...new LessonProgressStore().records().keys()]).toEqual(['ok']);
  });
});
