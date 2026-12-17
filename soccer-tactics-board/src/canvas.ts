import type { DragDrop } from './dragdrop';
import type { QuizJudge } from './quiz';
import type { State } from './state';
import { isAnnotation, type CommentItem, type GameObject, type Position, type QuizArea, type QuizLine } from './types';

interface GoalArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CommentBounds {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 芝の上でも見えるよう、クイズの線・印は白いふちどりの上に色を重ねる */
const QUIZ_GUIDE_ALPHA = 0.55;

const QUIZ_COLORS: Record<QuizJudge | 'pending', string> = {
  pending: '#3498db',
  correct: '#2ecc71',
  wrong: '#e74c3c',
};

/**
 * FIFA 規格 (105m x 68m ピッチ) に基づく実寸比。
 * BASE_WIDTH(320) が幅68m、FIELD_HEIGHT(460) が長さ105mに対応する。
 * レッスンのゾーン・正解エリアはこの寸法に合わせて作られている (Android 版と同じ)。
 */
const FIELD_Y = 16;
const FIELD_HEIGHT = 460;
const PENALTY_AREA_WIDTH = 190; // 40.32m
const PENALTY_AREA_DEPTH = 72; // 16.5m
const GOAL_AREA_WIDTH = 86; // 18.32m
const GOAL_AREA_DEPTH = 24; // 5.5m
const PENALTY_SPOT_DEPTH = 48; // 11m
const CENTER_CIRCLE_RADIUS = 40; // 9.15m
const PENALTY_ARC_RADIUS = 40; // 9.15m
const GOAL_WIDTH = 34; // 7.32m
const GOAL_DEPTH = 14;

export const FIELD_METRICS = { FIELD_Y, FIELD_HEIGHT, GOAL_WIDTH, GOAL_DEPTH } as const;

export interface BoardLayers {
  field: boolean;
  /** 3D 表示では立体のゴールを置くので、芝に描くゴールは外す */
  fieldGoals: boolean;
  annotations: boolean;
  trails: boolean;
  pieces: boolean;
  comments: boolean;
  /** 範囲選択の枠と、クイズの答え・正解エリア */
  overlay: boolean;
}

const ALL_LAYERS: BoardLayers = {
  field: true,
  fieldGoals: true,
  annotations: true,
  trails: true,
  pieces: true,
  comments: true,
  overlay: true,
};

export class Canvas {
  static readonly BASE_WIDTH = 320;
  static readonly BASE_HEIGHT = 510;

  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  state: State;
  dragDrop: DragDrop | null = null;
  ballImage: HTMLImageElement | null = null;
  scale = 1;
  width = Canvas.BASE_WIDTH;
  height = Canvas.BASE_HEIGHT;
  goalAreas: { top: GoalArea; bottom: GoalArea } | null = null;

  private readonly _onResize: () => void;

  constructor(canvasElement: HTMLCanvasElement, state: State) {
    this.canvas = canvasElement;
    const ctx = canvasElement.getContext('2d');
    if (!ctx) throw new Error('2D context is not available');
    this.ctx = ctx;
    this.state = state;

    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    // クイズパネルの表示などで盤面の領域が変わったときも、ウィンドウリサイズと同じく追従させる
    const container = canvasElement.parentElement;
    if (container && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => this.resize()).observe(container);
    }
  }

  resize(): void {
    const container = this.canvas.parentElement;
    if (!container) return;
    const toolbarWidth = 60;
    const aspectRatio = Canvas.BASE_HEIGHT / Canvas.BASE_WIDTH;
    const style = getComputedStyle(container);
    const availableWidth = container.clientWidth - toolbarWidth;
    const availableHeight =
      container.clientHeight - parseFloat(style.paddingTop || '0') - parseFloat(style.paddingBottom || '0');

    let w = availableWidth;
    let h = w * aspectRatio;

    if (h > availableHeight) {
      h = availableHeight;
      w = h / aspectRatio;
    }

    w = Math.floor(w);
    h = Math.floor(h);

    this.scale = w / Canvas.BASE_WIDTH;

    this.canvas.width = w;
    this.canvas.height = h;
    this.width = Canvas.BASE_WIDTH;
    this.height = Canvas.BASE_HEIGHT;

    this.draw();
  }

  setDragDrop(dragDrop: DragDrop): void {
    this.dragDrop = dragDrop;
  }

  setBallImage(image: HTMLImageElement): void {
    this.ballImage = image;
  }

  /** 3D 表示中は、2D の盤面を吹き出しだけを重ねるレイヤーとして使う */
  layers: Partial<BoardLayers> = ALL_LAYERS;

  draw(): void {
    this.renderTo(this.ctx, this.scale, this.layers);
  }

  /** GIF は 3D 表示中でも 2D の盤面で書き出す */
  drawAllLayers(): void {
    this.renderTo(this.ctx, this.scale, ALL_LAYERS);
  }

  /**
   * 盤面の一部のレイヤーだけを、別の canvas に描く。
   * 3D 表示の芝テクスチャや地面に貼るオーバーレイも、2D と同じ描画処理から作るために使う。
   */
  renderTo(ctx: CanvasRenderingContext2D, scale: number, layers: Partial<BoardLayers>): void {
    const use = { ...ALL_LAYERS, ...layers };
    const own = this.ctx;
    this.ctx = ctx;
    try {
      ctx.save();
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.scale(scale, scale);
      if (use.field) {
        if (this.state.background === 'grass') {
          this.drawGrass();
        } else {
          this.drawField(use.fieldGoals);
        }
      }
      this.drawObjects(use);
      // 出題中は吹き出しを隠す (答えが先に見えてしまうため)
      if (use.comments && !this.state.quiz) this.drawComment();
      if (use.overlay) {
        this.drawSelectionRect();
        this.drawQuizOverlay();
      }
      ctx.restore();
    } finally {
      this.ctx = own;
    }
  }

  clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** マーカー練習用の背景。ラインやゴールを描かず、芝かり模様のしまだけを描く */
  drawGrass(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#1e7a46';
    ctx.fillRect(0, 0, this.width, this.height);
    const stripe = this.height / 10;
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#27ae60' : '#2fbf6b';
      ctx.fillRect(0, i * stripe, this.width, stripe);
    }
    this.goalAreas = null;
  }

  drawField(withGoals = true): void {
    const ctx = this.ctx;

    // ゴールエリアも含めた全体背景
    ctx.fillStyle = '#1e7a46';
    ctx.fillRect(0, 0, this.width, this.height);

    // フィールド部分（緑）
    ctx.fillStyle = '#27ae60';
    ctx.fillRect(0, FIELD_Y, this.width, FIELD_HEIGHT);

    ctx.strokeStyle = 'white';
    ctx.fillStyle = 'white';
    ctx.lineWidth = 1.5;

    ctx.strokeRect(0, FIELD_Y, this.width, FIELD_HEIGHT);

    const centerY = FIELD_Y + FIELD_HEIGHT / 2;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(this.width, centerY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(this.width / 2, centerY, CENTER_CIRCLE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(this.width / 2, centerY, 2, 0, Math.PI * 2);
    ctx.fill();

    const penaltyX = (this.width - PENALTY_AREA_WIDTH) / 2;
    const goalAreaX = (this.width - GOAL_AREA_WIDTH) / 2;
    ctx.strokeRect(penaltyX, FIELD_Y, PENALTY_AREA_WIDTH, PENALTY_AREA_DEPTH);
    ctx.strokeRect(penaltyX, FIELD_Y + FIELD_HEIGHT - PENALTY_AREA_DEPTH, PENALTY_AREA_WIDTH, PENALTY_AREA_DEPTH);
    ctx.strokeRect(goalAreaX, FIELD_Y, GOAL_AREA_WIDTH, GOAL_AREA_DEPTH);
    ctx.strokeRect(goalAreaX, FIELD_Y + FIELD_HEIGHT - GOAL_AREA_DEPTH, GOAL_AREA_WIDTH, GOAL_AREA_DEPTH);

    ctx.beginPath();
    ctx.arc(this.width / 2, FIELD_Y + PENALTY_SPOT_DEPTH, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.width / 2, FIELD_Y + FIELD_HEIGHT - PENALTY_SPOT_DEPTH, 5, 0, Math.PI * 2);
    ctx.fill();

    this.drawPenaltyArc(true);
    this.drawPenaltyArc(false);

    if (withGoals) {
      this.drawGoal(true);
      this.drawGoal(false);
    }
  }

  /**
   * ペナルティアーク (通称「D」)。ペナルティスポットを中心とした半径 9.15m の円のうち、
   * ペナルティエリアの外に出る部分だけを描く。
   */
  private drawPenaltyArc(topGoal: boolean): void {
    const ctx = this.ctx;
    const centerX = this.width / 2;
    const spotY = topGoal ? FIELD_Y + PENALTY_SPOT_DEPTH : FIELD_Y + FIELD_HEIGHT - PENALTY_SPOT_DEPTH;
    const edgeDistance = PENALTY_AREA_DEPTH - PENALTY_SPOT_DEPTH;
    const halfAngle = Math.acos(edgeDistance / PENALTY_ARC_RADIUS);
    // ゴールから離れる方向 (画面の下向き=90度、上向き=270度) を中心にした扇形
    const awayFromGoal = topGoal ? Math.PI / 2 : (Math.PI * 3) / 2;
    ctx.beginPath();
    ctx.arc(centerX, spotY, PENALTY_ARC_RADIUS, awayFromGoal - halfAngle, awayFromGoal + halfAngle);
    ctx.stroke();
  }

  private drawGoal(topGoal: boolean): void {
    const ctx = this.ctx;
    const goalX = (this.width - GOAL_WIDTH) / 2;
    const goalY = topGoal ? 2 : FIELD_Y + FIELD_HEIGHT;
    const lineY = topGoal ? FIELD_Y : FIELD_Y + FIELD_HEIGHT;

    // ゴール背景（ネット奥）
    ctx.fillStyle = 'rgba(200, 200, 200, 0.3)';
    ctx.fillRect(goalX, goalY, GOAL_WIDTH, GOAL_DEPTH);

    // ゴールポスト（白）とゴールライン
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(goalX, goalY, GOAL_WIDTH, GOAL_DEPTH);
    ctx.beginPath();
    ctx.moveTo(goalX, lineY);
    ctx.lineTo(goalX + GOAL_WIDTH, lineY);
    ctx.stroke();

    // ネットのクロスハッチ
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < GOAL_WIDTH; i += 10) {
      ctx.beginPath();
      ctx.moveTo(goalX + i, goalY);
      ctx.lineTo(goalX + i, goalY + GOAL_DEPTH);
      ctx.stroke();
    }
    for (let i = 0; i < GOAL_DEPTH; i += 10) {
      ctx.beginPath();
      ctx.moveTo(goalX, goalY + i);
      ctx.lineTo(goalX + GOAL_WIDTH, goalY + i);
      ctx.stroke();
    }

    const area: GoalArea = { x: goalX, y: goalY, width: GOAL_WIDTH, height: GOAL_DEPTH };
    this.goalAreas = {
      top: topGoal ? area : (this.goalAreas?.top ?? area),
      bottom: topGoal ? (this.goalAreas?.bottom ?? area) : area,
    };
  }

  drawObjects(layers: Pick<BoardLayers, 'annotations' | 'trails' | 'pieces'> = ALL_LAYERS): void {
    const quizActive = this.state.quiz !== null;
    // 出題中はゾーン・軌道線・移動の跡を隠す (答えが先に見えてしまうため)
    const prevStep =
      !quizActive && !this.state.isTweening && this.state.currentStepIndex > 0
        ? this.state.steps[this.state.currentStepIndex - 1]
        : null;

    const order = (obj: GameObject): number => (isAnnotation(obj) ? 0 : obj.type === 'ball' ? 2 : 1);
    const sorted = [...this.state.objects]
      .filter((obj) => !(quizActive && isAnnotation(obj)))
      .sort((a, b) => order(a) - order(b));

    sorted.forEach((obj) => {
      if (isAnnotation(obj)) {
        if (layers.annotations) this.drawObject(obj);
        return;
      }
      if (prevStep && layers.trails) {
        const prevObj = prevStep.objects.find((o) => o.id === obj.id);
        if (prevObj && (prevObj.x !== obj.x || prevObj.y !== obj.y)) {
          this.drawTrail(prevObj.x, prevObj.y, obj.x, obj.y, obj.color);
        }
      }

      if (layers.pieces) this.drawObject(obj);
    });
  }

  drawTrail(x1: number, y1: number, x2: number, y2: number, color: string): void {
    const ctx = this.ctx;
    ctx.strokeStyle = this.getColorCode(color);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.globalAlpha = 0.5;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    this.drawArrowHead(x1, y1, x2, y2, 10);

    ctx.globalAlpha = 1.0;
  }

  /** (x1,y1)→(x2,y2) の向きで、(x2,y2) に矢じりを描く。strokeStyle / lineWidth は呼び出し側で設定する */
  private drawArrowHead(x1: number, y1: number, x2: number, y2: number, length: number): void {
    const ctx = this.ctx;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - length * Math.cos(angle - Math.PI / 6), y2 - length * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - length * Math.cos(angle + Math.PI / 6), y2 - length * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  }

  drawObject(obj: GameObject): void {
    const ctx = this.ctx;
    const isSelected = this.state.selectedObjects.some((o) => o.id === obj.id);

    if (obj.type === 'ball') {
      this.drawBall(obj, isSelected);
    } else if (obj.type === 'player') {
      this.drawPlayer(obj, isSelected);
    } else if (obj.type === 'zone') {
      this.drawZone(obj);
    } else if (obj.type === 'path') {
      this.drawPath(obj);
    } else {
      ctx.fillStyle = this.getColorCode(obj.color);
      ctx.strokeStyle = isSelected ? 'yellow' : 'white';
      ctx.lineWidth = isSelected ? 3 : 2;

      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  /** 解説用のエリア (type=zone)。うすく塗った上に点線のふちと名前ラベルを描く */
  drawZone(obj: GameObject): void {
    const ctx = this.ctx;
    const color = this.getColorCode(obj.color);
    let labelY: number;

    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    if (obj.width !== undefined && obj.height !== undefined) {
      const left = obj.x - obj.width / 2;
      const top = obj.y - obj.height / 2;
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = color;
      ctx.fillRect(left, top, obj.width, obj.height);
      ctx.globalAlpha = 0.75;
      ctx.strokeRect(left, top, obj.width, obj.height);
      labelY = top + 13;
    } else {
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 0.75;
      ctx.stroke();
      labelY = obj.y - obj.radius + 13;
    }
    ctx.restore();

    if (obj.name && obj.name.trim() !== '') {
      ctx.save();
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(20, 60, 35, 0.86)';
      ctx.shadowBlur = 2.5;
      ctx.fillText(obj.name, obj.x, labelY);
      ctx.restore();
    }
  }

  /**
   * 制御点列を通るなめらかな曲線を折れ線に展開する (中点法の2次ベジェをサンプリング)。
   */
  static smoothPathPoints(points: Position[], segmentsPerCurve = 8): Position[] {
    if (points.length < 3) return points;
    const result: Position[] = [points[0]];
    let start = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      const control = points[i];
      const end =
        i === points.length - 2
          ? points[i + 1]
          : { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 };
      for (let s = 1; s <= segmentsPerCurve; s++) {
        const t = s / segmentsPerCurve;
        const mt = 1 - t;
        result.push({
          x: mt * mt * start.x + 2 * mt * t * control.x + t * t * end.x,
          y: mt * mt * start.y + 2 * mt * t * control.y + t * t * end.y,
        });
      }
      start = end;
    }
    return result;
  }

  /** 解説用の軌道線 (type=path)。points をなめらかな曲線でつなぎ、終点に矢印を付ける */
  drawPath(obj: GameObject): void {
    const points = obj.points;
    if (!points || points.length < 2) return;
    const samples = Canvas.smoothPathPoints(points);
    const ctx = this.ctx;

    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = this.getColorCode(obj.color);
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    const to = samples[samples.length - 1];
    const prev = samples[samples.length - 2];
    this.drawArrowHead(prev.x, prev.y, to.x, to.y, 10);
    ctx.restore();
  }

  drawPlayer(obj: GameObject, isSelected: boolean): void {
    const ctx = this.ctx;

    ctx.fillStyle = this.getColorCode(obj.color);
    ctx.strokeStyle = isSelected ? 'yellow' : 'white';
    ctx.lineWidth = isSelected ? 3 : 2;

    ctx.beginPath();
    ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (obj.number) {
      ctx.fillStyle = 'white';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(obj.number.toString(), obj.x, obj.y);
    }

    ctx.save();
    ctx.translate(obj.x, obj.y);
    ctx.rotate(((obj.direction ?? 0) * Math.PI) / 180);

    ctx.fillStyle = this.getColorCode(obj.color);
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 1.5;

    const triangleSize = 8;
    const offset = obj.radius + 3;

    ctx.beginPath();
    ctx.moveTo(0, -offset - triangleSize);
    ctx.lineTo(-triangleSize * 0.6, -offset);
    ctx.lineTo(triangleSize * 0.6, -offset);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // 選手名を表示
    if (obj.name && obj.name.trim() !== '') {
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'white';
      ctx.fillText(obj.name, obj.x, obj.y + obj.radius + 10);
    }
  }

  drawBall(obj: GameObject, isSelected: boolean): void {
    const ctx = this.ctx;

    if (this.ballImage && this.ballImage.complete) {
      const size = obj.radius * 2;
      ctx.drawImage(this.ballImage, obj.x - obj.radius, obj.y - obj.radius, size, size);

      if (isSelected) {
        ctx.strokeStyle = 'yellow';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      // 画像が読み込まれていない場合のフォールバック
      ctx.fillStyle = 'white';
      ctx.strokeStyle = isSelected ? 'yellow' : 'black';
      ctx.lineWidth = isSelected ? 3 : 2;

      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'black';
      const pentagonSize = obj.radius * 0.35;

      ctx.save();
      ctx.translate(obj.x, obj.y);

      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * 120 * Math.PI) / 180);

        ctx.beginPath();
        for (let j = 0; j < 5; j++) {
          const angle = ((j * 72 - 90) * Math.PI) / 180;
          const x = pentagonSize * Math.cos(angle);
          const y = pentagonSize * Math.sin(angle) - obj.radius * 0.3;
          if (j === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }

      ctx.restore();
    }
  }

  getColorCode(color: string): string {
    const colors: Record<string, string> = {
      red: '#e74c3c',
      blue: '#3498db',
      orange: '#f39c12',
      purple: '#9b59b6',
      yellow: '#f1c40f',
      white: '#ffffff',
    };
    return colors[color] ?? color;
  }

  getCanvasCoordinates(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / this.scale,
      y: (clientY - rect.top) / this.scale,
    };
  }

  /** 位置にある駒を返す。解説用の zone / path は選べないので飛ばす */
  getObjectAt(x: number, y: number): GameObject | null {
    for (let i = this.state.objects.length - 1; i >= 0; i--) {
      const obj = this.state.objects[i];
      if (isAnnotation(obj)) continue;
      const distance = Math.sqrt((x - obj.x) ** 2 + (y - obj.y) ** 2);
      if (distance <= obj.radius) {
        return obj;
      }
    }
    return null;
  }

  // ---------------------------------------------------------------------
  // クイズの描画
  // ---------------------------------------------------------------------

  /** クイズの正解と、いま書いている答え (点または線) を描く */
  drawQuizOverlay(): void {
    const quiz = this.state.quiz;
    if (!quiz) return;
    const question = quiz.current;

    if (question && quiz.showAnswerArea) {
      if (question.answerLine) {
        this.drawAnswerLine(question.answerLine);
      } else if (question.answer) {
        this.drawQuizArea(question.answer, QUIZ_COLORS.correct, true);
      }
    } else if (question?.answerLine && quiz.showLineGuide) {
      // 自分の線と見分けられるよう、手本は薄くして下に敷く
      this.ctx.save();
      this.ctx.globalAlpha = QUIZ_GUIDE_ALPHA;
      this.drawAnswerLine(question.answerLine);
      this.ctx.restore();
    }

    const color = QUIZ_COLORS[quiz.judge ?? 'pending'];
    const ctx = this.ctx;

    // 線で答える問題。なぞった形のまま描くので、曲がり方がそのまま答えになる
    if (quiz.stroke.length >= 2) {
      this.drawQuizPolyline(quiz.stroke, color, false);
      const start = quiz.stroke[0];
      this.strokeRing(start.x, start.y, 7, 'white', 5);
      this.strokeRing(start.x, start.y, 7, color, 3);
      return;
    }

    const tapped = quiz.tapped;
    if (!tapped) return;
    if (quiz.judge === null) {
      // 答え合わせ前は「ここを選んでいる」だけの印。タップし直せば移動する
      this.strokeRing(tapped.x, tapped.y, 11, 'white', 6);
      this.strokeRing(tapped.x, tapped.y, 11, color, 3);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(tapped.x, tapped.y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (quiz.judge === 'correct') {
      this.strokeRing(tapped.x, tapped.y, 12, 'white', 6);
      this.strokeRing(tapped.x, tapped.y, 12, color, 3);
    } else {
      const arm = 9;
      ctx.lineCap = 'round';
      for (const [strokeColor, width] of [
        ['white', 6],
        [color, 3],
      ] as const) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(tapped.x - arm, tapped.y - arm);
        ctx.lineTo(tapped.x + arm, tapped.y + arm);
        ctx.moveTo(tapped.x - arm, tapped.y + arm);
        ctx.lineTo(tapped.x + arm, tapped.y - arm);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
  }

  private drawAnswerLine(line: QuizLine): void {
    // 通ってはいけない場所は赤、通る場所は緑。手本のコースは中心をつないで見せる
    (line.avoid ?? []).forEach((area) => this.drawQuizArea(area, QUIZ_COLORS.wrong, true));
    this.drawQuizArea(line.from, QUIZ_COLORS.correct, true);
    // 通る場所は線でかこむだけにして、答えの絵をごちゃごちゃさせない
    (line.via ?? []).forEach((area) => this.drawQuizArea(area, QUIZ_COLORS.correct, false));
    this.drawQuizArea(line.to, QUIZ_COLORS.correct, true);
    this.drawQuizPolyline([line.from, ...(line.via ?? []), line.to], QUIZ_COLORS.correct, true);
  }

  private strokeRing(x: number, y: number, radius: number, color: string, width: number): void {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  /** 正解エリアを塗る。長方形・円・ドーナツ (innerRadius あり) に対応する */
  private drawQuizArea(area: QuizArea, color: string, filled: boolean): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    if (area.width !== undefined && area.height !== undefined) {
      const left = area.x - area.width / 2;
      const top = area.y - area.height / 2;
      if (filled) {
        ctx.globalAlpha = 0.2;
        ctx.fillRect(left, top, area.width, area.height);
        ctx.globalAlpha = 1;
      }
      ctx.strokeRect(left, top, area.width, area.height);
      ctx.restore();
      return;
    }
    const outer = area.radius ?? 0;
    const inner = area.innerRadius ?? 0;
    if (filled) {
      // ドーナツ状のときは内側が正解ではないので、evenodd でくりぬいて塗る
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.arc(area.x, area.y, outer, 0, Math.PI * 2);
      if (inner > 0) ctx.arc(area.x, area.y, inner, 0, Math.PI * 2);
      ctx.fill('evenodd');
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(area.x, area.y, outer, 0, Math.PI * 2);
    ctx.stroke();
    if (inner > 0) {
      ctx.beginPath();
      ctx.arc(area.x, area.y, inner, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** なぞった線 (折れ線) を矢印つきで描く。芝の上でも見えるよう白い線を下に敷く */
  private drawQuizPolyline(points: Position[], color: string, dashed: boolean): void {
    if (points.length < 2) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const trace = (): void => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
    };
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 7;
    trace();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    if (dashed) ctx.setLineDash([6, 4]);
    trace();
    ctx.setLineDash([]);

    // 矢じりは、終わりの少し手前から終点への向きで描く
    const to = points[points.length - 1];
    const from = points[Math.max(0, points.length - 4)];
    if (from.x !== to.x || from.y !== to.y) {
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 7;
      this.drawArrowHead(from.x, from.y, to.x, to.y, 14);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      this.drawArrowHead(from.x, from.y, to.x, to.y, 14);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // 吹き出し
  // ---------------------------------------------------------------------

  drawComment(): void {
    this.state.comments.forEach((comment) => {
      this.drawSingleComment(comment);
    });
  }

  drawSingleComment(comment: CommentItem): void {
    if (!comment.text || comment.text.trim() === '') {
      return;
    }

    const ctx = this.ctx;
    const text = comment.text;
    const padding = 12;
    const maxWidth = this.width - 40;
    const x = comment.position.x;
    const y = comment.position.y;

    const isSelected = this.state.selectedObjects.some((o) => o.id === comment.id);

    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const lines = this.wrapText(text, maxWidth - padding * 2);
    const lineHeight = 20;
    const textHeight = lines.length * lineHeight;
    const boxHeight = textHeight + padding * 2;
    const boxWidth = Math.min(maxWidth, Math.max(...lines.map((line) => ctx.measureText(line).width)) + padding * 2 + 20);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.strokeStyle = isSelected ? '#f39c12' : '#3498db';
    ctx.lineWidth = isSelected ? 3 : 2;

    const radius = 8;
    this.drawRoundedRect(ctx, x, y, boxWidth, boxHeight, radius);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    lines.forEach((line, index) => {
      ctx.fillText(line, x + padding, y + padding + index * lineHeight);
    });

    ctx.shadowBlur = 0;
  }

  getCommentBoxBounds(comment: CommentItem): CommentBounds | null {
    if (!comment || !comment.text || comment.text.trim() === '') {
      return null;
    }

    const ctx = this.ctx;
    const text = comment.text;
    const padding = 12;
    const maxWidth = this.width - 40;
    const x = comment.position.x;
    const y = comment.position.y;

    ctx.font = 'bold 14px sans-serif';
    const lines = this.wrapText(text, maxWidth - padding * 2);
    const lineHeight = 20;
    const textHeight = lines.length * lineHeight;
    const boxHeight = textHeight + padding * 2;
    const boxWidth = Math.min(maxWidth, Math.max(...lines.map((line) => ctx.measureText(line).width)) + padding * 2 + 20);

    return { id: comment.id, x, y, width: boxWidth, height: boxHeight };
  }

  getCommentAt(px: number, py: number): { comment: CommentItem } | null {
    // 出題中は吹き出しを隠しているので、触れないようにする
    if (this.state.quiz) return null;
    for (let i = this.state.comments.length - 1; i >= 0; i--) {
      const comment = this.state.comments[i];
      const bounds = this.getCommentBoxBounds(comment);
      if (bounds && px >= bounds.x && px <= bounds.x + bounds.width && py >= bounds.y && py <= bounds.y + bounds.height) {
        return { comment };
      }
    }
    return null;
  }

  wrapText(text: string, maxWidth: number): string[] {
    const ctx = this.ctx;
    const words = text.split('');
    const lines: string[] = [];
    let currentLine = '';

    for (let i = 0; i < words.length; i++) {
      const testLine = currentLine + words[i];
      const metrics = ctx.measureText(testLine);

      if (metrics.width > maxWidth && currentLine !== '') {
        lines.push(currentLine);
        currentLine = words[i];
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine !== '') {
      lines.push(currentLine);
    }

    return lines;
  }

  drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  drawSelectionRect(): void {
    if (!this.dragDrop) return;

    const rect = this.dragDrop.getSelectionRect();
    if (!rect) return;

    const ctx = this.ctx;
    ctx.strokeStyle = '#3498db';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.fillStyle = 'rgba(52, 152, 219, 0.1)';

    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);

    ctx.setLineDash([]);
  }
}
