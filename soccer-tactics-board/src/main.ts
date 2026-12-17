import './style.css';

import { Animation } from './animation';
import type { Board3D } from './board3d/board3d';
import { AnimationManager } from './animationManager';
import { Canvas } from './canvas';
import { DragDrop } from './dragdrop';
import { GameEffects } from './effects';
import { GifRecorder } from './gifRecorder';
import { PRESET_CATEGORY_LABELS, PRESET_CATEGORY_ORDER, PresetManager } from './presets';
import { LessonProgressStore, MAX_QUIZ_MISSES, QuizProgress, type LessonRecord } from './quiz';
import { BGM_LEVEL, Bgm, type BgmLevel } from './bgm';
import { GameSounds } from './sounds';
import { State } from './state';
import { Storage } from './storage';
import { isGameObject, type GameObject, type LessonQuestion, type ObjectColor, type PresetEntry } from './types';

type NotificationType = 'info' | 'success' | 'error';

/** 答え合わせのあと、動きの再生を始めるまでの間 (「正解！」を読む時間) */
// 編集用の要素は消さずに隠すのは、各処理が要素の存在を前提にしているため
const QUIZ_ONLY = import.meta.env.VITE_QUIZ_ONLY !== 'false';
const QUIZ_MOTION_START_DELAY_MS = 700;

/** 次の問題へ自動で送るまでの間 (「次のクイズへ」を読む時間) */
const QUIZ_AUTO_NEXT_DELAY_MS = 2000;

const QUIZ_TEXT = {
  progress: (index: number, total: number) => `クイズ ${index} / ${total}`,
  promptTap: 'コートをタップして場所を選ぼう',
  promptConfirmTap: 'タップすれば何度でも場所を変えられるよ。決まったら「これで答える」',
  promptDraw: '指やマウスでなぞって、動きを線で書こう',
  promptConfirmLine: 'なぞれば何度でも線を引き直せるよ。決まったら「これで答える」',
  correct: '正解！',
  wrongTap: 'おしい。もう一度場所を選んでみよう',
  wrongLine: 'おしい。もう一度線を引いてみよう',
  lineGuide: 'うすい矢印がお手本だよ。なぞってみよう',
  skipped: '3回チャレンジしたね。次のクイズへ！',
  hint: (hint: string) => `ヒント：${hint}`,
  submit: 'これで答える',
  next: '次のクイズ',
  result: '結果を見る',
  quit: 'やめる',
  retry: 'リトライ',
  close: '閉じる',
  allCorrect: '全問正解！金のバッジがついたよ',
  partial: (correct: number, total: number) => `クリア！ 正解は ${correct} / ${total} 問`,
  clearedNote: 'レッスン一覧にチェックがついたよ。全問正解すると金のバッジになる',
  hintTap: 'タップする',
  hintDraw: '指でなぞる',
  clearedBadge: 'クリアしたレッスン',
  perfectBadge: '全問正解したレッスン',
  quizCount: (count: number) => `クイズ ${count}問`,
  countdown: ['3', '2', '1', 'スタート!'],
  points: (points: number) => `+${points}`,
  combo: (combo: number) => `${combo} COMBO!`,
  miss: 'ミス!',
  score: (score: number) => `${score.toLocaleString()} pt`,
  timeUp: 'タイムボーナスなし',
  stageClear: 'ステージクリア！',
  newRecord: 'NEW RECORD!',
  best: (score: number) => `ベスト ${score.toLocaleString()} pt`,
  statCorrect: (correct: number, total: number) => `正解 ${correct}/${total}`,
  statCombo: (combo: number) => `最大コンボ ${combo}`,
  starHint: (stars: number) =>
    stars === 3 ? 'パーフェクト！' : stars === 2 ? 'あと少しで星3つ！早く当てるとボーナスが増えるよ' : '連続で正解するとコンボで点数アップ！',
  view3d: '3D',
  view2d: '2D',
} as const;

const VIEW_MODE_KEY = 'soccer-tactics-view-mode';
const MUTED_KEY = 'soccer-tactics-muted';

const QUIZ_HURRY_MS = 5_000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name: string): HTMLElement {
  return el('i', `fa-solid ${name}`);
}

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} not found`);
  return el as T;
}

function ctxOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context is not available');
  return ctx;
}

class App {
  state: State;
  canvas: Canvas;
  dragDrop: DragDrop;
  animation: Animation;
  storage: Storage;
  animationManager: AnimationManager;
  presetManager: PresetManager;
  gifRecorder: GifRecorder;
  rotationControlEnabled = false;
  ballImage: HTMLImageElement;

  lessonProgress = new LessonProgressStore();
  sounds: GameSounds;
  bgm: Bgm;
  effects: GameEffects;
  board3d: Board3D | null = null;
  is3D = false;
  quizCountingDown = false;
  private quizTimerFrame = 0;
  private lastTickSecond = -1;
  private quizCountdownToken = 0;
  private resultEffectTimers: Array<ReturnType<typeof setTimeout>> = [];
  private lastResult: { record: LessonRecord; isNewRecord: boolean; best: number } | null = null;
  /** はずしすぎた問題を、少し間を置いてから次へ送るためのタイマー */
  quizAutoNextTimer: ReturnType<typeof setTimeout> | null = null;
  /** 答えの動きを再生中に次へ進んだとき、古い再生を止めるための世代番号 */
  quizMotionToken = 0;
  /** ステップスライダーの debounce。クイズに入るときは取り消す */
  stepSliderTimer: ReturnType<typeof setTimeout> | null = null;

  rotationControl!: HTMLElement;
  rotationSlider!: HTMLInputElement;
  rotationAngleValue!: HTMLElement;
  rotationPreviewCanvas!: HTMLCanvasElement;
  rotationPreviewCtx!: CanvasRenderingContext2D;
  closeRotationControlBtn!: HTMLElement;
  playerNameInput!: HTMLInputElement;

  constructor() {
    try {
      this.state = new State();
      this.canvas = new Canvas(byId<HTMLCanvasElement>('field'), this.state);
      this.dragDrop = new DragDrop(this.canvas, this.state);
      this.canvas.setDragDrop(this.dragDrop);
      this.animation = new Animation(this.state, this.canvas);
      this.storage = new Storage(this.state);
      this.animationManager = new AnimationManager(this.state);
      this.presetManager = new PresetManager();
      this.gifRecorder = new GifRecorder(this.state, this.canvas, this.animation);

      this.ballImage = new Image();
      this.ballImage.src = `${import.meta.env.BASE_URL}favicon.ico`;
      this.ballImage.onload = () => {
        this.drawButtonIcons();
        this.canvas.setBallImage(this.ballImage);
        this.canvas.draw();
      };

      this.sounds = new GameSounds(`${import.meta.env.BASE_URL}sounds/quiz-correct.wav`);
      this.bgm = new Bgm(() => this.sounds.audioContext());
      this.setMuted(localStorage.getItem(MUTED_KEY) === '1');
      this.effects = new GameEffects(byId('fieldContainer'));

      document.body.classList.toggle('quiz-only', QUIZ_ONLY);
      this.setupEventListeners();
      this.setupMenuListeners();
      this.setupQuizListeners();
      this.setupViewListeners();
      this.setupRotationControl();
      this.setupDoubleClickHandler();
      this.state.addListener(() => this.onStateChange());
      this.storage.loadFromLocalStorage();
      this.updateStepControls();
      this.updateDeleteButtonVisibility();
      this.renderSavedAnimations();
      void this.initializePresets();
      if (localStorage.getItem(VIEW_MODE_KEY) === '3d') void this.setViewMode(true);
    } catch (error) {
      console.error('App初期化エラー:', error);
      const message = error instanceof Error ? error.message : String(error);
      alert(`初期化エラー: ${message}\nLocalStorageをクリアしてページを再読み込みしてください。`);
      throw error;
    }
  }

  drawButtonIcons(): void {
    const redPlayerCtx = ctxOf(document.querySelector<HTMLCanvasElement>('#addRedPlayer .btn-canvas')!);
    this.drawPlayerIcon(redPlayerCtx, 28, 28, '#e74c3c', 12);

    const bluePlayerCtx = ctxOf(document.querySelector<HTMLCanvasElement>('#addBluePlayer .btn-canvas')!);
    this.drawPlayerIcon(bluePlayerCtx, 28, 28, '#3498db', 12);

    const ballCtx = ctxOf(document.querySelector<HTMLCanvasElement>('#addBall .btn-canvas')!);
    this.drawBallIcon(ballCtx, 28, 28, 13);

    const markerCtx = ctxOf(document.querySelector<HTMLCanvasElement>('#addMarker .btn-canvas')!);
    this.drawMarkerIcon(markerCtx, 28, 28, 13);
  }

  drawPlayerIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, radius: number): void {
    ctx.fillStyle = color;
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 1.5;
    const triangleSize = 6;
    const offset = radius + 2;
    ctx.beginPath();
    ctx.moveTo(0, -offset - triangleSize);
    ctx.lineTo(-triangleSize * 0.6, -offset);
    ctx.lineTo(triangleSize * 0.6, -offset);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawBallIcon(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
    if (this.ballImage && this.ballImage.complete) {
      const size = radius * 2;
      ctx.drawImage(this.ballImage, x - radius, y - radius, size, size);
    } else {
      ctx.fillStyle = 'white';
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  drawMarkerIcon(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
    ctx.fillStyle = '#9b59b6';
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  async initializePresets(): Promise<void> {
    try {
      await this.presetManager.loadPresets();
      this.renderPresets();
      if (QUIZ_ONLY) this.openMenu();
    } catch (error) {
      console.error('プリセット初期化エラー:', error);
      const presetList = document.querySelector('.preset-list');
      if (presetList) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'empty-message';
        emptyMsg.textContent = 'プリセットの読み込みに失敗しました';
        presetList.replaceChildren(emptyMsg);
      }
    }
  }

  renderPresets(): void {
    const presetList = document.querySelector('.preset-list');
    const presets = this.presetManager.getPresets().filter((p) => !QUIZ_ONLY || PresetManager.quizCount(p) > 0);

    if (!presetList) return;

    if (presets.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'empty-message';
      emptyMsg.textContent = 'presets not found';
      presetList.replaceChildren(emptyMsg);
      return;
    }

    const cleared = this.lessonProgress.clearedIds();
    const perfect = this.lessonProgress.perfectIds();
    const records = this.lessonProgress.records();

    presetList.replaceChildren();
    // レッスン → トレーニング → ヒント の順に、カテゴリごとのラベルを付けて並べる
    for (const category of PRESET_CATEGORY_ORDER) {
      const inCategory = presets.filter((p) => p.category === category);
      if (inCategory.length === 0) continue;

      const chip = el('div', 'preset-category-chip', PRESET_CATEGORY_LABELS[category]);
      chip.dataset.category = category;
      presetList.appendChild(chip);

      inCategory.forEach((preset) => {
        presetList.appendChild(
          this.buildPresetItem(preset, cleared.has(preset.id), perfect.has(preset.id), records.get(preset.id)),
        );
      });
    }

    this.setupPresetListeners();
  }

  /** レッスン 1 件分のカード。クリア / 全問正解 / 問題数のバッジを右はしにまとめる */
  private buildPresetItem(
    preset: PresetEntry,
    isCleared: boolean,
    isPerfect: boolean,
    record: LessonRecord | undefined,
  ): HTMLElement {
    const item = el('div', 'preset-item');
    item.dataset.preset = preset.id;
    item.dataset.category = preset.category;

    const info = el('div', 'preset-info');
    info.appendChild(el('div', 'preset-title', preset.title));
    if (preset.description) {
      info.appendChild(el('div', 'preset-description', preset.description));
    }
    item.appendChild(info);

    const badges = el('div', 'preset-badges');
    // 最後までやったらチェック、全問正解ならそれが金のバッジに変わる
    if (isCleared || isPerfect) {
      const badge = icon(isPerfect ? 'fa-star' : 'fa-circle-check');
      badge.classList.add('lesson-badge', isPerfect ? 'perfect' : 'cleared');
      badge.title = isPerfect ? QUIZ_TEXT.perfectBadge : QUIZ_TEXT.clearedBadge;
      badges.appendChild(badge);
    }
    if (record) badges.appendChild(this.buildRecordBadge(record));
    const quizCount = PresetManager.quizCount(preset);
    if (quizCount > 0) {
      const count = el('span', 'quiz-count-badge');
      count.appendChild(icon('fa-circle-question'));
      count.appendChild(el('span', undefined, QUIZ_TEXT.quizCount(quizCount)));
      badges.appendChild(count);
    }
    if (badges.childElementCount > 0) item.appendChild(badges);

    return item;
  }

  private buildRecordBadge(record: LessonRecord): HTMLElement {
    const badge = el('span', 'record-badge');
    const stars = el('span', 'record-stars');
    for (let i = 0; i < 3; i++) {
      const star = icon('fa-star');
      if (i < record.stars) star.classList.add('on');
      stars.appendChild(star);
    }
    badge.appendChild(stars);
    badge.appendChild(el('span', 'record-score', QUIZ_TEXT.score(record.score)));
    return badge;
  }

  setupPresetListeners(): void {
    document.querySelectorAll<HTMLElement>('.preset-item').forEach((item) => {
      item.addEventListener('click', () => {
        const presetId = item.dataset.preset;
        if (presetId) this.loadPreset(presetId);
        if (QUIZ_ONLY) this.startQuiz();
        this.closeMenu();
      });
    });
  }

  openMenu(): void {
    byId('menuOverlay').classList.add('active');
    byId('sideMenu').classList.add('active');
  }

  closeMenu(): void {
    if (QUIZ_ONLY && !this.state.quiz) return;
    byId('menuOverlay').classList.remove('active');
    byId('sideMenu').classList.remove('active');
  }

  setupEventListeners(): void {
    byId('addRedPlayer').addEventListener('click', () => {
      this.state.addObject('player', 'red', 170, 451);
    });

    byId('addBluePlayer').addEventListener('click', () => {
      this.state.addObject('player', 'blue', 170, 111);
    });

    byId('addBall').addEventListener('click', () => {
      this.state.addObject('ball', 'orange', 170, 281);
    });

    byId('addMarker').addEventListener('click', () => {
      this.state.addObject('marker', 'purple', 170, 281);
    });

    byId('addComment').addEventListener('click', () => {
      const text = prompt('Enter comment text:');
      if (text !== null && text.trim() !== '') {
        this.state.addComment(text, 20, 40);
        this.canvas.draw();
      }
    });

    byId('deleteSelected').addEventListener('click', () => {
      if (this.state.selectedObjects && this.state.selectedObjects.length > 0) {
        this.state.selectedObjects.forEach((obj) => {
          this.state.removeObject(obj.id);
        });
      }
    });

    byId('saveStep').addEventListener('click', () => {
      this.state.saveStep();
      this.updateStepControls();
    });

    byId('updateStep').addEventListener('click', () => {
      if (this.state.isTweening) {
        this.showNotification('Cannot update while animation is playing', 'error');
        return;
      }

      if (this.state.steps.length > 0) {
        this.state.updateStep(this.state.currentStepIndex);
        this.state.loadStep(this.state.currentStepIndex);
        this.updateStepControls();
        this.canvas.draw();
        this.showNotification(`Updated step ${this.state.currentStepIndex + 1}`, 'success');
      } else {
        this.showNotification('No steps to update', 'error');
      }
    });

    byId('deleteStep').addEventListener('click', () => {
      if (this.state.steps.length > 0) {
        const stepNum = this.state.currentStepIndex + 1;
        this.state.deleteStep(this.state.currentStepIndex);
        this.updateStepControls();
        this.showNotification(`Deleted step ${stepNum}`, 'success');
      } else {
        this.showNotification('No steps to delete', 'error');
      }
    });

    byId('playPause').addEventListener('click', () => {
      // 再生し直したら、再生終了で予約したクイズ開始は取り消す
      this.cancelQuizTimers();
      const isPlaying = this.animation.toggle();
      byId('playPause').textContent = isPlaying ? '⏸' : '▶';
    });

    const sliderDelay = 500; // 500ms (milliseconds)
    byId<HTMLInputElement>('stepSlider').addEventListener('input', (e) => {
      this.cancelQuizTimers();
      const value = (e.target as HTMLInputElement).value;
      this.stepSliderTimer = setTimeout(() => {
        this.stepSliderTimer = null;
        if (this.state.quiz) return;
        this.animation.goToStep(parseInt(value));
        byId('playPause').textContent = '▶';
      }, sliderDelay);
    });

    byId('exportJson').addEventListener('click', () => {
      const title = prompt('Enter title:', 'Soccer Tactics Board');
      if (title === null) return;

      try {
        this.storage.exportToJson(title.trim() || 'Soccer Tactics Board');
        this.showNotification('Downloaded JSON file', 'success');
      } catch (error) {
        console.error('Export error:', error);
        this.showNotification(`Export failed: ${this.messageOf(error)}`, 'error');
      }
    });

    byId<HTMLInputElement>('importJson').addEventListener('change', async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      if (file) {
        try {
          this.cancelQuizTimers();
          await this.storage.importFromJson(file);
          // 取り込んだファイルはプリセットではないので、レッスンモードは解除する
          this.state.setActivePreset(null);
          this.updateStepControls();
          this.showNotification('Loaded JSON file', 'success');
        } catch (error) {
          console.error('Import error:', error);
          this.showNotification(`Import failed: ${this.messageOf(error)}`, 'error');
        }
        input.value = '';
      }
    });

    byId('exportGif').addEventListener('click', async () => {
      if (this.gifRecorder.isRecording()) {
        this.showNotification('Generating GIF...', 'info');
        return;
      }

      if (this.animation.isPlaying()) {
        this.animation.stop();
        byId('playPause').textContent = '▶';
      }

      const overlay = byId('exportOverlay');
      const allButtons = document.querySelectorAll<HTMLElement>('button, .btn-file-label');
      try {
        overlay.classList.add('active');
        allButtons.forEach((btn) => {
          (btn as HTMLButtonElement).disabled = true;
          btn.style.pointerEvents = 'none';
        });

        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        await this.gifRecorder.record();

        this.showNotification('Downloaded GIF', 'success');
      } catch (error) {
        console.error('GIF export error:', error);
        this.showNotification(this.messageOf(error), 'error');
      } finally {
        overlay.classList.remove('active');
        allButtons.forEach((btn) => {
          (btn as HTMLButtonElement).disabled = false;
          btn.style.pointerEvents = '';
        });
      }
    });

    byId('clearAll').addEventListener('click', () => {
      if (confirm('Are you sure you want to clear all data? This action cannot be undone.')) {
        localStorage.removeItem('soccer-tactics-board');
        this.cancelQuizTimers();
        this.animation.stop();
        byId('playPause').textContent = '▶';
        this.state.reset();
        this.showNotification('Cleared all data', 'success');
      }
    });
  }

  setupMenuListeners(): void {
    const menuButton = byId('menuButton');
    const menuOverlay = byId('menuOverlay');
    const closeSideMenu = byId('closeSideMenu');

    menuButton.addEventListener('click', () => this.openMenu());
    closeSideMenu.addEventListener('click', () => this.closeMenu());
    menuOverlay.addEventListener('click', () => this.closeMenu());

    byId('saveAnimation').addEventListener('click', () => {
      const name = prompt('Enter animation name:');
      if (name === null) return;

      try {
        const result = this.animationManager.saveAnimation(name);

        if (result.exists) {
          if (confirm(`"${name}" already exists. Overwrite?`)) {
            this.animationManager.updateAnimation(result.id, name);
            this.showNotification(`Overwrote "${name}"`, 'success');
            this.renderSavedAnimations();
          }
        } else {
          this.showNotification(`Saved "${name}"`, 'success');
          this.renderSavedAnimations();
        }
      } catch (error) {
        this.showNotification(this.messageOf(error), 'error');
      }
    });
  }

  loadPreset(presetId: string): void {
    const presetData = this.presetManager.getPreset(presetId);
    if (!presetData) {
      this.showNotification('No presets found', 'error');
      return;
    }

    this.cancelQuizTimers();
    this.animation.stop();
    byId('playPause').textContent = '▶';

    this.state.reset();
    this.state.loadData(presetData.data);
    this.state.nextPlayerId = { red: 10, blue: 10 };
    this.state.setActivePreset({ id: presetData.id, title: presetData.title, category: presetData.category });

    this.updateStepControls();
    this.renderSavedAnimations();
    this.showNotification(`Loaded ${presetData.title}`, 'success');
  }

  renderSavedAnimations(): void {
    const listContainer = byId('savedAnimationsList');
    const animations = this.animationManager.getSavedAnimations();

    listContainer.replaceChildren();

    if (animations.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'empty-message';
      listContainer.appendChild(emptyMsg);
      return;
    }

    animations.forEach((anim, index) => {
      const item = document.createElement('div');
      item.className = 'saved-animation-item';
      if (anim.id === this.state.currentLoadedAnimationId) {
        item.classList.add('active');
      }
      item.draggable = true;
      item.dataset.id = anim.id;
      item.dataset.index = String(index);

      const dragHandle = document.createElement('span');
      dragHandle.className = 'drag-handle';
      dragHandle.textContent = '☰';

      const info = document.createElement('div');
      info.className = 'saved-animation-info';

      const name = document.createElement('div');
      name.className = 'saved-animation-name';
      name.textContent = anim.name;

      info.appendChild(name);

      const actions = document.createElement('div');
      actions.className = 'saved-animation-actions';

      const loadBtn = document.createElement('button');
      loadBtn.className = 'btn btn-sm btn-ghost load-animation-btn';
      loadBtn.innerHTML = '<i class="fa-solid fa-file-import"></i>';

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn btn-sm btn-delete-selected delete-animation-btn';
      deleteBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';

      actions.appendChild(loadBtn);
      actions.appendChild(deleteBtn);

      item.appendChild(dragHandle);
      item.appendChild(info);
      item.appendChild(actions);

      listContainer.appendChild(item);
    });

    this.setupDragAndDrop();
    this.setupAnimationActions();
  }

  setupDragAndDrop(): void {
    const items = document.querySelectorAll<HTMLElement>('.saved-animation-item');
    let draggedItem: HTMLElement | null = null;
    let draggedIndex: number | null = null;

    items.forEach((item) => {
      item.addEventListener('dragstart', () => {
        draggedItem = item;
        draggedIndex = parseInt(item.dataset.index ?? '0');
        item.classList.add('dragging');
      });

      item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
        draggedItem = null;
        draggedIndex = null;
      });

      item.addEventListener('dragover', (e) => {
        e.preventDefault();
        const parent = item.parentElement;
        if (!parent || !draggedItem) return;
        const afterElement = getDragAfterElement(parent, e.clientY);
        if (afterElement == null) {
          parent.appendChild(draggedItem);
        } else {
          parent.insertBefore(draggedItem, afterElement);
        }
      });

      item.addEventListener('drop', (e) => {
        e.preventDefault();
        const dropIndex = parseInt(item.dataset.index ?? '0');
        if (draggedIndex !== null && draggedIndex !== dropIndex) {
          this.animationManager.reorderAnimations(draggedIndex, dropIndex);
          this.renderSavedAnimations();
        }
      });
    });

    function getDragAfterElement(container: HTMLElement, y: number): HTMLElement | null {
      const draggableElements = [
        ...container.querySelectorAll<HTMLElement>('.saved-animation-item:not(.dragging)'),
      ];
      return draggableElements.reduce<{ offset: number; element: HTMLElement | null }>(
        (closest, child) => {
          const box = child.getBoundingClientRect();
          const offset = y - box.top - box.height / 2;
          if (offset < 0 && offset > closest.offset) {
            return { offset, element: child };
          }
          return closest;
        },
        { offset: Number.NEGATIVE_INFINITY, element: null },
      ).element;
    }
  }

  setupAnimationActions(): void {
    document.querySelectorAll<HTMLElement>('.load-animation-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const item = (e.target as HTMLElement).closest<HTMLElement>('.saved-animation-item');
        const animId = item?.dataset.id;
        if (!animId) return;
        try {
          this.cancelQuizTimers();
          this.animation.stop();
          byId('playPause').textContent = '▶';
          const animation = this.animationManager.loadAnimation(animId);
          this.updateStepControls();
          this.renderSavedAnimations();
          this.showNotification(`Loaded "${animation.name}"`, 'success');
          byId('menuOverlay').classList.remove('active');
          byId('sideMenu').classList.remove('active');
        } catch (error) {
          this.showNotification(this.messageOf(error), 'error');
        }
      });
    });

    document.querySelectorAll<HTMLElement>('.delete-animation-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const item = (e.target as HTMLElement).closest<HTMLElement>('.saved-animation-item');
        const animId = item?.dataset.id;
        if (!item || !animId) return;
        const animName = item.querySelector('.saved-animation-name')?.textContent ?? '';

        if (confirm(`Delete "${animName}"?`)) {
          try {
            this.animationManager.deleteAnimation(animId);
            this.renderSavedAnimations();
            this.showNotification('Deleted', 'success');
          } catch (error) {
            this.showNotification(this.messageOf(error), 'error');
          }
        }
      });
    });
  }

  onStateChange(): void {
    this.canvas.draw();
    this.updateStepControls();
    this.updateDeleteButtonVisibility();
    this.updateLessonUi();

    const selectedPlayer = this.getSelectedPlayer();
    if (selectedPlayer && this.rotationControlEnabled) {
      this.showRotationControl(selectedPlayer);
    } else {
      this.hideRotationControl();
      this.rotationControlEnabled = false;
    }

    if (this.animation.isPlaying() && !this.state.isTweening) {
      if (this.state.currentStepIndex >= this.state.steps.length - 1) {
        this.animation.stop();
        byId('playPause').textContent = '▶';
        // レッスンを最後まで見終わったら、少し間を置いてそのまま問題に入る
        if (this.state.hasQuiz && !this.state.quiz) {
          this.scheduleQuizStart();
        }
      }
    }
  }

  private scheduleQuizStart(): void {
    this.cancelQuizTimers();
    this.quizAutoNextTimer = setTimeout(() => {
      this.quizAutoNextTimer = null;
      if (this.state.hasQuiz && !this.state.quiz) this.startQuiz();
    }, this.animation.pauseDuration);
  }

  updateDeleteButtonVisibility(): void {
    const deleteBtn = byId('deleteSelected');
    const hasSelection = this.state.selectedObjects && this.state.selectedObjects.length > 0;
    deleteBtn.style.display = hasSelection ? 'block' : 'none';
  }

  updateStepControls(): void {
    const stepCount = this.state.steps.length;
    const currentIndex = this.state.currentStepIndex;

    const slider = byId<HTMLInputElement>('stepSlider');
    slider.max = String(Math.max(0, stepCount - 1));
    slider.value = String(stepCount > 0 ? currentIndex : 0);

    const stepInfo = byId('stepInfo');
    stepInfo.textContent = `${stepCount > 0 ? currentIndex + 1 : 0}/${stepCount}`;

    byId<HTMLButtonElement>('playPause').disabled = stepCount === 0;
  }

  showNotification(message: string, type: NotificationType = 'info'): void {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => notification.classList.add('show'), 10);

    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => notification.remove(), 300);
    }, 2000);
  }

  setupRotationControl(): void {
    this.rotationControl = byId('rotationControl');
    this.rotationSlider = byId<HTMLInputElement>('rotationSlider');
    this.rotationAngleValue = byId('rotationAngleValue');
    this.rotationPreviewCanvas = byId<HTMLCanvasElement>('rotationPreviewCanvas');
    this.rotationPreviewCtx = ctxOf(this.rotationPreviewCanvas);
    this.closeRotationControlBtn = byId('closeRotationControl');
    this.playerNameInput = byId<HTMLInputElement>('playerNameInput');

    this.rotationSlider.addEventListener('input', (e) => {
      const angle = parseInt((e.target as HTMLInputElement).value);
      this.updateRotation(angle);
    });

    this.playerNameInput.addEventListener('input', (e) => {
      const name = (e.target as HTMLInputElement).value;
      this.updatePlayerName(name);
    });

    this.closeRotationControlBtn.addEventListener('click', () => {
      this.hideRotationControl();
      this.rotationControlEnabled = false;
    });
  }

  setupDoubleClickHandler(): void {
    if (QUIZ_ONLY) return;
    this.dragDrop.setDoubleClickCallback((player) => this.openPlayerSettings(player));
  }

  private openPlayerSettings(player: GameObject): void {
    this.state.selectObject(player.id);
    this.rotationControlEnabled = true;
    this.showRotationControl(player);
  }

  setupViewListeners(): void {
    byId('soundToggle').addEventListener('click', () => this.setMuted(!this.sounds.muted));
    byId('viewToggle').addEventListener('click', () => void this.setViewMode(!this.is3D));
    byId('cameraReset').addEventListener('click', () => this.board3d?.resetCamera());
  }

  setMuted(muted: boolean): void {
    this.sounds.muted = muted;
    this.bgm.setMuted(muted);
    localStorage.setItem(MUTED_KEY, muted ? '1' : '0');
    const button = byId('soundToggle');
    button.replaceChildren(icon(muted ? 'fa-volume-xmark' : 'fa-volume-high'));
    button.classList.toggle('muted', muted);
  }

  /** three.js は大きいので、はじめて 3D にしたときだけ読み込む */
  async setViewMode(is3D: boolean): Promise<void> {
    const toggle = byId<HTMLButtonElement>('viewToggle');
    if (is3D && !this.board3d) {
      toggle.disabled = true;
      toggle.classList.add('loading');
      try {
        const { Board3D } = await import('./board3d/board3d');
        this.board3d = await Board3D.create({
          host: byId('fieldContainer'),
          board: this.canvas,
          state: this.state,
          dragDrop: this.dragDrop,
          baseUrl: import.meta.env.BASE_URL,
          onDoubleClickPlayer: (player) => this.openPlayerSettings(player),
        });
      } catch (error) {
        console.error('3D 表示の初期化エラー:', error);
        this.showNotification(`3D 表示を開けませんでした: ${this.messageOf(error)}`, 'error');
        // WebGL が使えない環境で、起動するたびに失敗の通知が出ないようにする
        localStorage.setItem(VIEW_MODE_KEY, '2d');
        return;
      } finally {
        toggle.disabled = false;
        toggle.classList.remove('loading');
      }
    }

    this.is3D = is3D;
    localStorage.setItem(VIEW_MODE_KEY, is3D ? '3d' : '2d');
    document.querySelector('.container')?.classList.toggle('view-3d', is3D);
    toggle.textContent = is3D ? QUIZ_TEXT.view2d : QUIZ_TEXT.view3d;
    // 3D 中も吹き出しは画面に固定したテロップとして見せたいので、2D の盤面を吹き出し専用のレイヤーにする
    this.canvas.layers = is3D
      ? { field: false, annotations: false, trails: false, pieces: false, overlay: false, comments: true }
      : {};
    if (is3D) this.board3d?.show();
    else this.board3d?.hide();
    this.canvas.draw();
  }

  updateRotation(angle: number): void {
    const selectedPlayer = this.getSelectedPlayer();
    if (selectedPlayer) {
      this.state.setObjectDirection(selectedPlayer.id, angle);
      this.rotationAngleValue.textContent = String(angle);
      this.drawRotationPreview(selectedPlayer.color, angle);
    }
  }

  updatePlayerName(name: string): void {
    const selectedPlayer = this.getSelectedPlayer();
    if (selectedPlayer) {
      this.state.updatePlayerName(selectedPlayer.id, name);
    }
  }

  getSelectedPlayer(): GameObject | null {
    if (this.state.selectedObjects.length === 1) {
      const obj = this.state.selectedObjects[0];
      if (isGameObject(obj) && obj.type === 'player') {
        return obj;
      }
    }
    return null;
  }

  showRotationControl(player: GameObject): void {
    const angle = player.direction ?? 0;
    this.rotationSlider.value = String(angle);
    this.rotationAngleValue.textContent = String(angle);
    this.playerNameInput.value = player.name ?? '';
    this.drawRotationPreview(player.color, angle);
    this.rotationControl.classList.add('visible');
  }

  hideRotationControl(): void {
    this.rotationControl.classList.remove('visible');
  }

  drawRotationPreview(color: ObjectColor, angle: number): void {
    const canvas = this.rotationPreviewCanvas;
    const ctx = this.rotationPreviewCtx;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const colorCode = color === 'red' ? '#e74c3c' : '#3498db';
    const radius = 18;

    ctx.fillStyle = colorCode;
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate((angle * Math.PI) / 180);

    ctx.fillStyle = colorCode;
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;

    const triangleSize = 10;
    const offset = radius + 4;

    ctx.beginPath();
    ctx.moveTo(0, -offset - triangleSize);
    ctx.lineTo(-triangleSize * 0.6, -offset);
    ctx.lineTo(triangleSize * 0.6, -offset);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private messageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  // ---------------------------------------------------------------------
  // レッスンのクイズ
  // ---------------------------------------------------------------------

  setupQuizListeners(): void {
    byId('startQuiz').addEventListener('click', () => this.startQuiz());
  }

  /** レッスンモード / クイズ出題中に応じて、盤面まわりの UI を切り替える */
  updateLessonUi(): void {
    const container = document.querySelector('.container');
    container?.classList.toggle('lesson-mode', this.state.isLessonMode);
    container?.classList.toggle('quiz-active', this.state.isQuizActive);

    byId('lessonTitle').textContent = this.state.activePresetTitle ?? '';
    byId<HTMLButtonElement>('startQuiz').hidden = !(this.state.hasQuiz && !this.state.isQuizActive);

    this.renderQuizPanel();
    this.updateQuizHint();
    if (!this.state.quiz && this.bgm.isPlaying) this.bgm.stop();
  }

  /** レッスンを見終わったあと (または「クイズ」ボタン) に出題を始める */
  startQuiz(): void {
    if (this.state.activeQuiz.length === 0) return;
    this.cancelQuizTimers();
    this.animation.stop();
    byId('playPause').textContent = '▶';
    this.hideRotationControl();
    this.rotationControlEnabled = false;
    this.state.deselectObject();

    const quiz = new QuizProgress(this.state.activeQuiz);
    this.lastResult = null;
    this.state.setQuiz(quiz);
    this.showQuestionStep(quiz.current);
    void this.runCountdown(quiz);
  }

  private bgmLevelFor(combo: number): BgmLevel {
    if (combo >= 4) return BGM_LEVEL.fever;
    if (combo >= 2) return BGM_LEVEL.combo;
    return BGM_LEVEL.play;
  }

  private async runCountdown(quiz: QuizProgress): Promise<void> {
    const token = ++this.quizCountdownToken;
    this.quizCountingDown = true;
    this.bgm.start(BGM_LEVEL.countdown);
    this.state.notifyListeners();
    await this.effects.countdown([...QUIZ_TEXT.countdown], (i) => {
      if (token === this.quizCountdownToken) this.sounds.playCountdown(i === QUIZ_TEXT.countdown.length - 1);
    });
    // やめてすぐ始め直したとき、古いカウントダウンが新しいほうのフラグを外さないようにする
    if (token !== this.quizCountdownToken) return;
    this.quizCountingDown = false;
    if (this.state.quiz !== quiz) return;
    quiz.restartClock();
    this.bgm.setLevel(BGM_LEVEL.play);
    this.state.notifyListeners();
    this.startQuizTimer();
  }

  /** 残り時間の帯は毎フレーム動かすので、パネルの作り直しとは別に更新する */
  private startQuizTimer(): void {
    cancelAnimationFrame(this.quizTimerFrame);
    const update = (): void => {
      const quiz = this.state.quiz;
      if (!quiz || quiz.finished) return;
      this.quizTimerFrame = requestAnimationFrame(update);
      const bar = document.querySelector<HTMLElement>('.quiz-timer-fill');
      const label = document.querySelector<HTMLElement>('.quiz-timer-label');
      if (!bar || !label) return;
      const running = quiz.awaitingAnswer && !this.quizCountingDown;
      if (!running) {
        this.bgm.setHurry(false);
        return;
      }
      const remaining = quiz.remainingMs;
      bar.style.transform = `scaleX(${remaining / quiz.timeLimitMs})`;
      const hurry = remaining > 0 && remaining <= QUIZ_HURRY_MS;
      bar.parentElement?.classList.toggle('hurry', hurry);
      this.bgm.setHurry(hurry);
      bar.parentElement?.classList.toggle('over', remaining === 0);
      label.textContent = remaining === 0 ? QUIZ_TEXT.timeUp : `${Math.ceil(remaining / 1000)}`;
      const second = Math.ceil(remaining / 1000);
      if (hurry && second !== this.lastTickSecond) this.sounds.playTick();
      this.lastTickSecond = second;
    };
    this.quizTimerFrame = requestAnimationFrame(update);
  }

  private showQuestionStep(question: LessonQuestion | undefined): void {
    if (question?.stepId === undefined) return;
    const index = this.state.indexOfStepId(question.stepId);
    if (index >= 0) this.state.loadStep(index);
  }

  /** 「これで答える」を押したときの答え合わせ */
  submitQuizAnswer(): void {
    const quiz = this.state.quiz;
    const question = quiz?.current;
    if (!quiz || !question || !quiz.canSubmit) return;

    if (this.quizCountingDown) return;
    const isCorrect = quiz.submit();
    this.state.notifyListeners();

    this.bgm.duck();
    this.bgm.setLevel(this.bgmLevelFor(quiz.combo));
    if (isCorrect) {
      this.sounds.playCorrect();
      this.effects.confetti(quiz.combo >= 3 ? 140 : 80);
      this.effects.popText(QUIZ_TEXT.points(quiz.lastPoints ?? 0), 'score');
      if (quiz.combo >= 2) {
        this.sounds.playCombo(quiz.combo);
        setTimeout(() => this.effects.popText(QUIZ_TEXT.combo(quiz.combo), 'combo'), 250);
      }
      this.board3d?.celebrate('jump', 1.2);
      void this.playQuizAnswerMotion(quiz, question);
      return;
    }

    this.sounds.playWrong();
    this.effects.popText(QUIZ_TEXT.miss, 'miss');
    this.effects.shake(byId('quizPanel'));
    this.effects.shake(byId('fieldContainer'));
    if (quiz.skipped) {
      // 答えは教えないかわりに、はずしすぎたら止まらないよう次の問題へ送る
      this.scheduleNextQuestion();
    }
  }

  /** はずしすぎた問題を、メッセージを読めるだけ待ってから次へ送る */
  private scheduleNextQuestion(): void {
    this.cancelQuizTimers();
    this.quizAutoNextTimer = setTimeout(() => {
      this.quizAutoNextTimer = null;
      this.goToNextQuestion();
    }, QUIZ_AUTO_NEXT_DELAY_MS);
  }

  /**
   * 答え合わせのあと、答えの動きを盤面で動かしてみせる。
   * 「どこ」だけでなく「どう動くか」が目で見えるようにするための再生。
   */
  private async playQuizAnswerMotion(quiz: QuizProgress, question: LessonQuestion): Promise<void> {
    const listed = (question.playSteps ?? []).map((id) => this.state.indexOfStepId(id)).filter((i) => i >= 0);
    // 指定がなければ、出題しているステップの次のステップまで動かす
    const nextIndex = this.state.currentStepIndex + 1;
    const indices = listed.length > 0 ? listed : nextIndex < this.state.steps.length ? [nextIndex] : [];
    if (indices.length === 0) return;

    const token = ++this.quizMotionToken;
    const stillCurrent = (): boolean => token === this.quizMotionToken && this.state.quiz === quiz;

    await delay(QUIZ_MOTION_START_DELAY_MS);
    for (const index of indices) {
      if (!stillCurrent()) return;
      await this.animation.tweenTo(index);
      if (!stillCurrent()) return;
      await delay(this.animation.pauseDuration);
    }
  }

  goToNextQuestion(): void {
    this.cancelQuizTimers();
    const quiz = this.state.quiz;
    if (!quiz) return;
    this.animation.stop();
    quiz.next();
    if (quiz.finished) {
      this.finishQuiz(quiz);
    } else {
      this.showQuestionStep(quiz.current);
    }
    this.state.notifyListeners();
  }

  /**
   * 最後まで解き終えたらクリアとして記録する (途中でとばしていてもよい)。
   * 全問を自力で正解したときだけ、さらに金のバッジを付ける。
   */
  private finishQuiz(quiz: QuizProgress): void {
    cancelAnimationFrame(this.quizTimerFrame);
    this.bgm.stop(0.3);
    const record: LessonRecord = { score: quiz.score, stars: quiz.stars };
    const lessonId = this.state.activePresetId;
    let isNewRecord = false;
    if (lessonId) {
      this.lessonProgress.markCleared(lessonId);
      if (quiz.isPerfect) this.lessonProgress.markPerfect(lessonId);
      isNewRecord = this.lessonProgress.recordScore(lessonId, record);
      this.renderPresets();
    }
    const best = (lessonId && this.lessonProgress.records().get(lessonId)?.score) || record.score;
    this.lastResult = { record, isNewRecord, best };

    this.sounds.playFanfare();
    for (let i = 0; i < record.stars; i++) {
      this.resultEffectTimers.push(setTimeout(() => this.sounds.playStar(i), 700 + i * 350));
    }
    if (record.stars >= 2) {
      this.resultEffectTimers.push(setTimeout(() => this.effects.confetti(record.stars === 3 ? 180 : 100), 700));
    }
    this.board3d?.celebrate(record.stars === 3 ? 'jump' : 'clap', 5);
  }

  /** クイズを閉じてレッスンの最初のステップへ戻る */
  closeQuiz(): void {
    this.cancelQuizTimers();
    cancelAnimationFrame(this.quizTimerFrame);
    this.bgm.stop();
    if (!this.state.quiz) return;
    this.animation.stop();
    this.state.setQuiz(null);
    if (this.state.steps.length > 0) this.state.loadStep(0);
    if (QUIZ_ONLY) this.openMenu();
  }

  /** 自動で次へ送る / クイズを始めるタイマー、スライダーの遅延移動、答えの動きの再生を止める */
  private cancelQuizTimers(): void {
    if (this.quizAutoNextTimer !== null) {
      clearTimeout(this.quizAutoNextTimer);
      this.quizAutoNextTimer = null;
    }
    if (this.stepSliderTimer !== null) {
      clearTimeout(this.stepSliderTimer);
      this.stepSliderTimer = null;
    }
    this.quizMotionToken++;
    this.quizCountdownToken++;
    this.quizCountingDown = false;
    this.resultEffectTimers.forEach(clearTimeout);
    this.resultEffectTimers = [];
  }

  /** まだ答えを書いていない間だけ、答え方の見本を盤面の隅に出す */
  private updateQuizHint(): void {
    const hint = byId('quizHint');
    const quiz = this.state.quiz;
    const show =
      quiz !== null && !this.quizCountingDown && quiz.awaitingAnswer && quiz.tapped === null && quiz.stroke.length === 0;
    hint.classList.toggle('visible', show);
    if (!show || !quiz) return;
    const isLine = quiz.isLineQuestion;
    hint.classList.toggle('stroke', isLine);
    hint.classList.toggle('tap', !isLine);
    byId('quizHintLabel').textContent = isLine ? QUIZ_TEXT.hintDraw : QUIZ_TEXT.hintTap;
  }

  private quizPanelKey = '';

  /**
   * クイズパネルを描き直す。トゥイーン中は毎フレーム状態通知が来るので、
   * 表示に関わる値が変わったときだけ DOM を作り直す。
   */
  private renderQuizPanel(): void {
    const panel = byId('quizPanel');
    const quiz = this.state.quiz;
    if (!quiz) {
      if (this.quizPanelKey !== '') {
        panel.replaceChildren();
        this.quizPanelKey = '';
      }
      return;
    }

    const key = [
      quiz.index,
      quiz.judge ?? '-',
      quiz.skipped,
      quiz.finished,
      quiz.canSubmit,
      quiz.missCount,
      quiz.correctCount,
      quiz.score,
      this.quizCountingDown,
    ].join('|');
    if (key === this.quizPanelKey) return;
    this.quizPanelKey = key;

    panel.replaceChildren(quiz.finished ? this.buildQuizResult(quiz) : this.buildQuizQuestion(quiz));
  }

  private buildQuizQuestion(quiz: QuizProgress): HTMLElement {
    const question = quiz.current;
    const root = el('div', 'quiz-question-view');
    if (!question) return root;

    root.appendChild(this.buildQuizHud(quiz));
    root.appendChild(el('div', 'quiz-question', question.question));
    if (quiz.awaitingAnswer) root.appendChild(this.buildQuizTimer(quiz));

    const isLine = quiz.isLineQuestion;
    const hint = question.hint?.trim() ?? '';
    const explanation = question.explanation?.trim() ?? '';

    if (quiz.judge === 'correct') {
      root.appendChild(this.buildQuizBanner('correct', 'fa-circle-check', QUIZ_TEXT.correct));
      if (explanation) root.appendChild(el('div', 'quiz-message', explanation));
    } else if (quiz.skipped) {
      // 3回はずしたら答えは教えずに次へ送る。少し待ってから自動で進む
      root.appendChild(this.buildQuizBanner('skipped', 'fa-arrow-right', QUIZ_TEXT.skipped));
      if (hint) root.appendChild(el('div', 'quiz-message', QUIZ_TEXT.hint(hint)));
    } else if (quiz.judge === 'wrong') {
      root.appendChild(
        this.buildQuizBanner('wrong', 'fa-face-frown', isLine ? QUIZ_TEXT.wrongLine : QUIZ_TEXT.wrongTap),
      );
      if (hint) root.appendChild(el('div', 'quiz-message', QUIZ_TEXT.hint(hint)));
      if (quiz.showLineGuide) root.appendChild(el('div', 'quiz-message', QUIZ_TEXT.lineGuide));
    } else {
      const prompt = isLine
        ? quiz.stroke.length < 2
          ? QUIZ_TEXT.promptDraw
          : QUIZ_TEXT.promptConfirmLine
        : quiz.tapped === null
          ? QUIZ_TEXT.promptTap
          : QUIZ_TEXT.promptConfirmTap;
      root.appendChild(el('div', 'quiz-message', prompt));
      // 一度はずしたあとは、選び直している間もヒントを出しておく
      if (quiz.missCount > 0 && hint) root.appendChild(el('div', 'quiz-message', QUIZ_TEXT.hint(hint)));
      if (quiz.showLineGuide) root.appendChild(el('div', 'quiz-message', QUIZ_TEXT.lineGuide));
    }

    const actions = el('div', 'quiz-actions');
    const quit = el('button', 'quiz-text-btn', QUIZ_TEXT.quit);
    quit.addEventListener('click', () => this.closeQuiz());
    actions.appendChild(quit);

    const right = el('div', 'quiz-actions-right');
    if (quiz.showAnswerArea) {
      const next = el('button', 'quiz-pop-btn', quiz.isLastQuestion ? QUIZ_TEXT.result : QUIZ_TEXT.next);
      next.addEventListener('click', () => this.goToNextQuestion());
      right.appendChild(next);
    } else if (!quiz.skipped) {
      // とばす問題は自動で進むので、押すボタンは出さない
      const submit = el('button', 'quiz-pop-btn', QUIZ_TEXT.submit);
      submit.disabled = !quiz.canSubmit;
      submit.addEventListener('click', () => this.submitQuizAnswer());
      right.appendChild(submit);
    }
    actions.appendChild(right);
    root.appendChild(actions);
    return root;
  }

  private buildQuizHud(quiz: QuizProgress): HTMLElement {
    const hud = el('div', 'quiz-hud');
    hud.appendChild(el('span', 'quiz-progress', QUIZ_TEXT.progress(quiz.index + 1, quiz.questions.length)));

    const hearts = el('span', 'quiz-hearts');
    for (let i = 0; i < MAX_QUIZ_MISSES; i++) {
      const heart = icon('fa-heart');
      if (i >= quiz.lives) heart.classList.add('lost');
      hearts.appendChild(heart);
    }
    hud.appendChild(hearts);

    if (quiz.combo >= 2) {
      const combo = el('span', 'quiz-combo');
      combo.appendChild(icon('fa-fire'));
      combo.appendChild(el('span', undefined, QUIZ_TEXT.combo(quiz.combo)));
      hud.appendChild(combo);
    }
    hud.appendChild(el('span', 'quiz-score', QUIZ_TEXT.score(quiz.score)));
    return hud;
  }

  private buildQuizTimer(quiz: QuizProgress): HTMLElement {
    const timer = el('div', 'quiz-timer');
    const track = el('div', 'quiz-timer-track');
    const fill = el('div', 'quiz-timer-fill');
    const running = !this.quizCountingDown;
    fill.style.transform = `scaleX(${running ? quiz.remainingMs / quiz.timeLimitMs : 1})`;
    track.appendChild(fill);
    timer.appendChild(icon('fa-stopwatch'));
    timer.appendChild(track);
    timer.appendChild(el('span', 'quiz-timer-label', running ? String(Math.ceil(quiz.remainingMs / 1000)) : ''));
    return timer;
  }

  private buildQuizResult(quiz: QuizProgress): HTMLElement {
    const result = this.lastResult;
    const root = el('div', 'quiz-result-view');
    root.appendChild(el('div', 'quiz-result-title', QUIZ_TEXT.stageClear));

    const stars = el('div', 'quiz-result-stars');
    for (let i = 0; i < 3; i++) {
      const star = icon('fa-star');
      if (i < quiz.stars) {
        star.classList.add('on');
        star.style.animationDelay = `${0.7 + i * 0.35}s`;
      }
      stars.appendChild(star);
    }
    root.appendChild(stars);

    const score = el('div', 'quiz-result-score', QUIZ_TEXT.score(0));
    root.appendChild(score);
    this.countUp(score, quiz.score);
    if (result?.isNewRecord) {
      root.appendChild(el('div', 'quiz-new-record', QUIZ_TEXT.newRecord));
    } else if (result) {
      root.appendChild(el('div', 'quiz-best', QUIZ_TEXT.best(result.best)));
    }

    const stats = el('div', 'quiz-result-stats');
    stats.appendChild(el('span', undefined, QUIZ_TEXT.statCorrect(quiz.correctCount, quiz.questions.length)));
    stats.appendChild(el('span', undefined, QUIZ_TEXT.statCombo(quiz.maxCombo)));
    root.appendChild(stats);

    root.appendChild(
      el('div', 'quiz-message', quiz.isPerfect ? QUIZ_TEXT.allCorrect : QUIZ_TEXT.partial(quiz.correctCount, quiz.questions.length)),
    );
    root.appendChild(el('div', 'quiz-message', QUIZ_TEXT.starHint(quiz.stars)));
    // 満点でなくても最後まで解けばクリア。次は金のバッジを狙える、と伝える
    if (!quiz.isPerfect) root.appendChild(el('div', 'quiz-message', QUIZ_TEXT.clearedNote));

    const actions = el('div', 'quiz-actions');
    const right = el('div', 'quiz-actions-right');
    const retry = el('button', 'quiz-text-btn retry', QUIZ_TEXT.retry);
    retry.addEventListener('click', () => this.startQuiz());
    const close = el('button', 'quiz-pop-btn', QUIZ_TEXT.close);
    close.addEventListener('click', () => this.closeQuiz());
    right.appendChild(retry);
    right.appendChild(close);
    actions.appendChild(right);
    root.appendChild(actions);
    return root;
  }

  private countUp(target: HTMLElement, score: number, durationMs = 900): void {
    const start = performance.now();
    const step = (now: number): void => {
      if (!target.isConnected && now - start > 100) return;
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      target.textContent = QUIZ_TEXT.score(Math.round(score * eased));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** ○×の結果を、色つきの帯で大きく見せる */
  private buildQuizBanner(kind: 'correct' | 'wrong' | 'skipped', iconName: string, text: string): HTMLElement {
    const banner = el('div', `quiz-banner ${kind}`);
    banner.appendChild(icon(iconName));
    banner.appendChild(el('span', undefined, text));
    return banner;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new App();
});
