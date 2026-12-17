type Wave = OscillatorType;

interface Tone {
  freq: number;
  at: number;
  duration: number;
  wave?: Wave;
  volume?: number;
  slideTo?: number;
}

/**
 * 音源ファイルを増やすと配信サイズが増えるので、既存の正解音以外は WebAudio で合成する。
 * AudioContext はユーザー操作の前に作ると鳴らせないブラウザがあるため、初回再生時に作る。
 */
export class GameSounds {
  private context: AudioContext | null = null;
  private readonly correct: HTMLAudioElement;
  muted = false;

  constructor(correctSoundUrl: string) {
    this.correct = new Audio(correctSoundUrl);
    this.correct.preload = 'auto';
  }

  private ctx(): AudioContext | null {
    return this.muted ? null : this.audioContext();
  }

  audioContext(): AudioContext | null {
    if (!this.context) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.context = new Ctor();
    }
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }

  private play(tones: Tone[]): void {
    const ctx = this.ctx();
    if (!ctx) return;
    const start = ctx.currentTime + 0.01;
    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = start + tone.at;
      const t1 = t0 + tone.duration;
      osc.type = tone.wave ?? 'triangle';
      osc.frequency.setValueAtTime(tone.freq, t0);
      if (tone.slideTo) osc.frequency.exponentialRampToValueAtTime(tone.slideTo, t1);
      const volume = tone.volume ?? 0.18;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t1 + 0.02);
    }
  }

  playCorrect(): void {
    if (this.muted) return;
    this.correct.currentTime = 0;
    this.correct.play().catch(() => {
      // ブラウザの自動再生制限などで鳴らせないときは、音なしで進める
    });
  }

  playWrong(): void {
    this.play([
      { freq: 220, at: 0, duration: 0.16, wave: 'square', volume: 0.08, slideTo: 180 },
      { freq: 170, at: 0.17, duration: 0.26, wave: 'square', volume: 0.08, slideTo: 120 },
    ]);
  }

  playCombo(combo: number): void {
    const base = 523 * Math.pow(2, Math.min(combo - 2, 7) / 12);
    this.play([
      { freq: base, at: 0.35, duration: 0.09 },
      { freq: base * 1.26, at: 0.43, duration: 0.09 },
      { freq: base * 1.5, at: 0.51, duration: 0.18 },
    ]);
  }

  playCountdown(isGo: boolean): void {
    this.play([{ freq: isGo ? 1046 : 660, at: 0, duration: isGo ? 0.35 : 0.12, wave: 'square', volume: 0.07 }]);
  }

  playTick(): void {
    this.play([{ freq: 1500, at: 0, duration: 0.04, wave: 'square', volume: 0.04 }]);
  }

  playStar(index: number): void {
    const freq = [784, 988, 1175][index] ?? 1175;
    this.play([
      { freq, at: 0, duration: 0.14, volume: 0.15 },
      { freq: freq * 2, at: 0.05, duration: 0.2, wave: 'sine', volume: 0.08 },
    ]);
  }

  playFanfare(): void {
    const notes: Array<[number, number, number]> = [
      [523, 0, 0.12],
      [659, 0.12, 0.12],
      [784, 0.24, 0.12],
      [1046, 0.36, 0.5],
    ];
    this.play(
      notes.flatMap(([freq, at, duration]) => [
        { freq, at, duration, wave: 'square' as const, volume: 0.06 },
        { freq: freq / 2, at, duration, volume: 0.1 },
      ]),
    );
  }
}
