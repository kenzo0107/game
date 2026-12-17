import type { QuizProgress } from './quiz';
import type {
  BoardBackground,
  BoardData,
  CommentItem,
  GameObject,
  LessonQuestion,
  ObjectColor,
  ObjectType,
  PresetCategory,
  Selectable,
  Step,
  Team,
} from './types';

export class State {
  objects: GameObject[] = [];
  steps: Step[] = [];
  currentStepIndex = 0;
  selectedObject: Selectable | null = null;
  selectedObjects: Selectable[] = [];
  nextPlayerId: Record<Team, number> = { red: 1, blue: 1 };
  listeners: Array<() => void> = [];
  isTweening = false;
  comments: CommentItem[] = [];
  currentLoadedAnimationId: string | null = null;
  background: BoardBackground = 'pitch';

  /** 読み込み中のプリセット。レッスンモードの判定と、クイズ結果の記録先に使う */
  activePresetId: string | null = null;
  activePresetTitle: string | null = null;
  activePresetCategory: PresetCategory | null = null;
  /** 読み込み中のレッスンに用意された問題 */
  activeQuiz: LessonQuestion[] = [];
  /** 出題中のクイズ。null なら出題していない */
  quiz: QuizProgress | null = null;

  get isLessonMode(): boolean {
    return this.activePresetCategory === 'lesson';
  }

  /** 問題が用意されたレッスンを開いているか */
  get hasQuiz(): boolean {
    return this.isLessonMode && this.activeQuiz.length > 0;
  }

  get isQuizActive(): boolean {
    return this.quiz !== null;
  }

  setActivePreset(preset: { id: string; title: string; category: PresetCategory } | null): void {
    this.activePresetId = preset?.id ?? null;
    this.activePresetTitle = preset?.title ?? null;
    this.activePresetCategory = preset?.category ?? null;
    this.notifyListeners();
  }

  setQuiz(quiz: QuizProgress | null): void {
    this.quiz = quiz;
    this.notifyListeners();
  }

  /** ステップの位置から、stepId が一致するステップの index を返す */
  indexOfStepId(stepId: number): number {
    return this.steps.findIndex((s) => s.stepId === stepId);
  }

  addObject(type: ObjectType, color: ObjectColor, x: number, y: number): GameObject {
    let obj: GameObject;

    if (type === 'player') {
      const team = color as Team;
      const number = this.nextPlayerId[team];
      this.nextPlayerId[team]++;
      obj = {
        id: `player-${color}-${number}`,
        type,
        color,
        x,
        y,
        radius: 16,
        number,
        direction: 0,
        name: '',
      };
    } else if (type === 'ball') {
      obj = { id: `ball-${Date.now()}`, type, color, x, y, radius: 10 };
    } else {
      obj = { id: `marker-${Date.now()}`, type, color, x, y, radius: 8 };
    }

    this.objects.push(obj);
    this.notifyListeners();
    return obj;
  }

  removeObject(id: string): void {
    this.objects = this.objects.filter((obj) => obj.id !== id);
    this.comments = this.comments.filter((comment) => comment.id !== id);
    if (this.selectedObject?.id === id) {
      this.selectedObject = null;
    }
    this.selectedObjects = this.selectedObjects.filter((obj) => obj.id !== id);
    this.notifyListeners();
  }

  updateObjectPosition(id: string, x: number, y: number): void {
    const obj = this.objects.find((o) => o.id === id);
    if (obj) {
      obj.x = x;
      obj.y = y;
      this.notifyListeners();
    }
  }

  rotateObject(id: string, angle: number): void {
    const obj = this.objects.find((o) => o.id === id);
    if (obj && obj.type === 'player') {
      obj.direction = ((obj.direction ?? 0) + angle) % 360;
      if (obj.direction < 0) obj.direction += 360;
      this.notifyListeners();
    }
  }

  setObjectDirection(id: string, direction: number): void {
    const obj = this.objects.find((o) => o.id === id);
    if (obj && obj.type === 'player') {
      obj.direction = ((direction % 360) + 360) % 360;
      this.notifyListeners();
    }
  }

  updatePlayerName(id: string, name: string): void {
    const obj = this.objects.find((o) => o.id === id);
    if (obj && obj.type === 'player') {
      obj.name = name;
      this.notifyListeners();
    }
  }

  addComment(text: string, x = 20, y = 40): CommentItem {
    const id = `comment-${Date.now()}`;
    const comment: CommentItem = { id, text, position: { x, y } };
    this.comments.push(comment);
    this.notifyListeners();
    return comment;
  }

  updateComment(id: string, text: string): void {
    const comment = this.comments.find((c) => c.id === id);
    if (comment) {
      comment.text = text;
      this.notifyListeners();
    }
  }

  updateCommentPosition(id: string, x: number, y: number): void {
    const comment = this.comments.find((c) => c.id === id);
    if (comment) {
      comment.position = { x, y };
      this.notifyListeners();
    }
  }

  selectObject(id: string): void {
    const found =
      this.objects.find((obj) => obj.id === id) ??
      this.comments.find((comment) => comment.id === id) ??
      null;
    this.selectedObject = found;
    this.selectedObjects = found ? [found] : [];
    this.notifyListeners();
  }

  selectMultipleObjects(ids: string[]): void {
    this.selectedObjects = [
      ...this.objects.filter((obj) => ids.includes(obj.id)),
      ...this.comments.filter((comment) => ids.includes(comment.id)),
    ];
    this.selectedObject = this.selectedObjects.length > 0 ? this.selectedObjects[0] : null;
    this.notifyListeners();
  }

  deselectObject(): void {
    this.selectedObject = null;
    this.selectedObjects = [];
    this.notifyListeners();
  }

  updateMultipleObjectPositions(deltas: Array<{ id: string; dx: number; dy: number }>): void {
    deltas.forEach(({ id, dx, dy }) => {
      const obj = this.objects.find((o) => o.id === id);
      if (obj) {
        obj.x += dx;
        obj.y += dy;
      }
    });
    this.notifyListeners();
  }

  saveStep(): void {
    const step: Step = {
      stepId: this.steps.length,
      timestamp: Date.now(),
      objects: structuredClone(this.objects),
      comments: structuredClone(this.comments),
    };
    this.steps.push(step);
    this.currentStepIndex = this.steps.length - 1;
    this.notifyListeners();
  }

  updateStep(index: number): boolean {
    if (index >= 0 && index < this.steps.length) {
      this.steps[index] = {
        stepId: this.steps[index].stepId,
        timestamp: Date.now(),
        objects: structuredClone(this.objects),
        comments: structuredClone(this.comments),
      };
      this.notifyListeners();
      return true;
    }
    return false;
  }

  deleteStep(index: number): boolean {
    if (index >= 0 && index < this.steps.length) {
      this.steps.splice(index, 1);

      if (this.steps.length === 0) {
        this.currentStepIndex = 0;
        this.objects = [];
      } else if (index <= this.currentStepIndex) {
        this.currentStepIndex = Math.max(0, this.currentStepIndex - 1);
      }

      if (this.steps.length > 0) {
        this.objects = structuredClone(this.steps[this.currentStepIndex].objects);
      }

      this.notifyListeners();
      return true;
    }
    return false;
  }

  loadStep(index: number): void {
    if (index >= 0 && index < this.steps.length) {
      if (this.steps.length > 0 && this.currentStepIndex >= 0 && this.currentStepIndex < this.steps.length) {
        this.steps[this.currentStepIndex] = {
          stepId: this.steps[this.currentStepIndex].stepId,
          timestamp: this.steps[this.currentStepIndex].timestamp,
          objects: structuredClone(this.objects),
          comments: structuredClone(this.comments),
        };
      }

      this.currentStepIndex = index;
      this.objects = structuredClone(this.steps[index].objects);
      this.comments = structuredClone(this.steps[index].comments ?? []);
      this.deselectObject();
      this.notifyListeners();
    }
  }

  clearSteps(): void {
    this.steps = [];
    this.currentStepIndex = 0;
    this.notifyListeners();
  }

  reset(): void {
    this.objects = [];
    this.steps = [];
    this.currentStepIndex = 0;
    this.selectedObject = null;
    this.selectedObjects = [];
    this.nextPlayerId = { red: 1, blue: 1 };
    this.isTweening = false;
    this.comments = [];
    this.currentLoadedAnimationId = null;
    this.background = 'pitch';
    this.activePresetId = null;
    this.activePresetTitle = null;
    this.activePresetCategory = null;
    this.activeQuiz = [];
    this.quiz = null;
    this.notifyListeners();
  }

  setCurrentLoadedAnimationId(id: string | null): void {
    this.currentLoadedAnimationId = id;
    this.notifyListeners();
  }

  getData(title = 'サッカー作戦盤'): BoardData {
    return {
      version: '1.0.0',
      title,
      description: '',
      fieldDimensions: { width: 400, height: 600 },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      background: this.background,
      steps: this.steps,
      ...(this.activeQuiz.length > 0 ? { quiz: this.activeQuiz } : {}),
    };
  }

  /**
   * ステップ・背景・クイズを盤面に反映する。
   * プリセット情報 (activePreset*) は触らないので、呼び出し側で setActivePreset する。
   */
  loadData(data: BoardData): void {
    if (!data || !data.steps) {
      throw new Error('Invalid data format');
    }
    this.steps = structuredClone(data.steps);
    this.currentStepIndex = 0;
    this.objects = [];
    this.comments = [];
    if (this.steps.length > 0) {
      this.objects = structuredClone(this.steps[0].objects);
      this.comments = structuredClone(this.steps[0].comments ?? []);
    }
    this.background = data.background === 'grass' ? 'grass' : 'pitch';
    this.activeQuiz = structuredClone(data.quiz ?? []);
    this.quiz = null;
    this.selectedObject = null;
    this.selectedObjects = [];
    this._updateNextPlayerIdFromSteps();
    this.notifyListeners();
  }

  private _updateNextPlayerIdFromSteps(): void {
    const maxNumbers: Record<Team, number> = { red: 0, blue: 0 };
    for (const step of this.steps) {
      for (const obj of step.objects) {
        if (obj.type === 'player' && obj.color in maxNumbers) {
          const team = obj.color as Team;
          maxNumbers[team] = Math.max(maxNumbers[team], obj.number ?? 0);
        }
      }
    }
    this.nextPlayerId = {
      red: maxNumbers.red + 1,
      blue: maxNumbers.blue + 1,
    };
  }

  addListener(callback: () => void): void {
    this.listeners.push(callback);
  }

  notifyListeners(): void {
    this.listeners.forEach((callback) => callback());
  }
}
