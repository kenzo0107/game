import type { Animation } from './animation';
import type { Canvas } from './canvas';
import { GifEncoder } from './gifEncoder';
import type { State } from './state';

/**
 * アニメーションを GIF として録画・保存する機能
 * Canvas のアニメーション再生をフレーム単位でキャプチャし、GIF に変換する
 */
export class GifRecorder {
  state: State;
  canvas: Canvas;
  animation: Animation;
  recording = false;
  gifWidth = 640;
  gifHeight = 1020;
  fps = 30;
  onProgress: ((progress: number) => void) | null = null;

  constructor(state: State, canvas: Canvas, animation: Animation) {
    this.state = state;
    this.canvas = canvas;
    this.animation = animation;
  }

  isRecording(): boolean {
    return this.recording;
  }

  /**
   * アニメーションを GIF として録画・保存する
   */
  async record(): Promise<void> {
    if (this.state.steps.length < 2) {
      throw new Error('Generating GIFs requires two or more steps');
    }

    if (this.recording) {
      throw new Error('Already recording');
    }

    this.recording = true;

    try {
      const frames = await this.captureFrames();
      const gifData = this.encodeGif(frames);
      this.download(gifData);
    } finally {
      this.recording = false;
    }
  }

  /**
   * 全ステップ間のトゥイーンをフレームキャプチャする
   */
  async captureFrames(): Promise<ImageData[]> {
    const frames: ImageData[] = [];
    const steps = this.state.steps;
    const tweenDuration = this.animation.tweenDuration;
    const pauseDuration = this.animation.pauseDuration;
    const frameInterval = 1000 / this.fps;

    // オフスクリーンキャンバスを作成
    const offscreen = document.createElement('canvas');
    offscreen.width = this.gifWidth;
    offscreen.height = this.gifHeight;
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!offCtx) throw new Error('2D context is not available');
    const scale = this.gifWidth / this.canvas.canvas.width;

    // 最初のステップの静止フレームを追加（一定時間停止）
    const firstStepObjects = structuredClone(steps[0].objects);
    const firstStepComments = structuredClone(steps[0].comments ?? []);
    const pauseFrames = Math.ceil(pauseDuration / frameInterval);

    // 元の状態を保存
    const savedObjects = structuredClone(this.state.objects);
    const savedComments = structuredClone(this.state.comments);
    const savedIndex = this.state.currentStepIndex;
    const savedIsTweening = this.state.isTweening;

    this.state.objects = firstStepObjects;
    this.state.comments = firstStepComments;
    this.state.currentStepIndex = 0;
    this.state.isTweening = false;

    this.canvas.drawAllLayers();
    for (let p = 0; p < pauseFrames; p++) {
      this.captureCanvasFrame(offscreen, offCtx, scale, frames);
    }

    const totalStepTransitions = steps.length - 1;

    // 各ステップ間のトゥイーンをキャプチャ
    for (let stepIdx = 0; stepIdx < totalStepTransitions; stepIdx++) {
      const fromObjects = structuredClone(steps[stepIdx].objects);
      const toObjects = structuredClone(steps[stepIdx + 1].objects);
      const toComments = structuredClone(steps[stepIdx + 1].comments ?? []);

      const totalFrames = Math.ceil(tweenDuration / frameInterval);

      this.state.isTweening = true;
      this.state.currentStepIndex = stepIdx + 1;

      for (let frame = 0; frame <= totalFrames; frame++) {
        const progress = Math.min(frame / totalFrames, 1);
        const easedProgress = this.animation.easeInOutQuad(progress);

        this.state.objects = this.animation.interpolateObjects(fromObjects, toObjects, easedProgress);

        // 最後のフレームでコメントを表示
        if (progress >= 1) {
          this.state.comments = toComments;
          this.state.isTweening = false;
        }

        this.canvas.drawAllLayers();
        this.captureCanvasFrame(offscreen, offCtx, scale, frames);
      }

      // ステップ間の一時停止フレーム
      if (stepIdx < totalStepTransitions - 1) {
        this.state.isTweening = false;
        this.canvas.drawAllLayers();
        for (let p = 0; p < pauseFrames; p++) {
          this.captureCanvasFrame(offscreen, offCtx, scale, frames);
        }
      }

      if (this.onProgress) {
        this.onProgress((stepIdx + 1) / totalStepTransitions);
      }
    }

    // 最後のステップの静止フレーム（長めに停止）
    this.state.isTweening = false;
    this.canvas.drawAllLayers();
    const endPauseFrames = Math.ceil(800 / frameInterval);
    for (let p = 0; p < endPauseFrames; p++) {
      this.captureCanvasFrame(offscreen, offCtx, scale, frames);
    }

    // 状態を復元
    this.state.objects = savedObjects;
    this.state.comments = savedComments;
    this.state.currentStepIndex = savedIndex;
    this.state.isTweening = savedIsTweening;
    this.state.notifyListeners();

    return frames;
  }

  captureCanvasFrame(
    offscreen: HTMLCanvasElement,
    offCtx: CanvasRenderingContext2D,
    _scale: number,
    frames: ImageData[],
  ): void {
    offCtx.clearRect(0, 0, offscreen.width, offscreen.height);
    offCtx.drawImage(
      this.canvas.canvas,
      0,
      0,
      this.canvas.canvas.width,
      this.canvas.canvas.height,
      0,
      0,
      offscreen.width,
      offscreen.height,
    );
    const imageData = offCtx.getImageData(0, 0, offscreen.width, offscreen.height);
    frames.push(imageData);
  }

  /**
   * キャプチャしたフレームを GIF にエンコード
   */
  encodeGif(frames: ImageData[]): Uint8Array<ArrayBuffer> {
    const encoder = new GifEncoder(this.gifWidth, this.gifHeight);
    encoder.setDelay(Math.round(1000 / this.fps));

    for (const frame of frames) {
      encoder.addFrame(frame);
    }

    return encoder.encode();
  }

  /**
   * GIF データをファイルとしてダウンロード
   */
  download(gifData: Uint8Array<ArrayBuffer>): void {
    const blob = new Blob([gifData], { type: 'image/gif' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tactics-${Date.now()}.gif`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
