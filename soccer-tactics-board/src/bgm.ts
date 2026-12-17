export const BGM_LEVEL = { countdown: 0, play: 1, combo: 2, fever: 3 } as const;
export type BgmLevel = (typeof BGM_LEVEL)[keyof typeof BGM_LEVEL];

const BPM = 128;
const STEPS_PER_BAR = 16;
const STEP_S = 60 / BPM / 4;
const LOOKAHEAD_S = 0.12;
const SCHEDULE_INTERVAL_MS = 25;
const MASTER_VOLUME = 0.32;

const AM_F_C_G_PROGRESSION: Array<{ root: number; chord: [number, number, number] }> = [
  { root: 45, chord: [57, 60, 64] },
  { root: 41, chord: [53, 57, 60] },
  { root: 48, chord: [55, 60, 64] },
  { root: 43, chord: [55, 59, 62] },
];

const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 0, 1, 0, 1, 2, 4, 5, 4, 2, 1];
const BASS_STEPS: Record<number, number> = { 0: 0, 2: 0, 4: 0, 6: 12, 8: 0, 10: 0, 12: 0, 14: 12, 15: 7 };

function freqOf(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * 音源ファイルは配信サイズとライセンス確認が増えるので、効果音と同じく WebAudio で毎回合成する。
 * 1 拍ずつ鳴らす setInterval だとタイマーのぶれがそのままリズムのずれになるため、
 * AudioContext の時計で少し先まで予約しておく方式にする。
 */
export class Bgm {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private tone: BiquadFilterNode | null = null;
  private padBus: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private timer: ReturnType<typeof setInterval> | null = null;
  private nextStepTime = 0;
  private step = 0;
  private level: BgmLevel = 0;
  private hurry = false;
  private wanted = false;
  private muted = false;

  constructor(private readonly getContext: () => AudioContext | null) {}

  get isPlaying(): boolean {
    return this.timer !== null;
  }

  start(level: BgmLevel = 0): void {
    this.wanted = true;
    this.level = level;
    this.hurry = false;
    if (this.muted || this.timer !== null) return;
    const ctx = this.setup();
    if (!ctx || !this.master) return;
    this.step = 0;
    this.nextStepTime = ctx.currentTime + 0.05;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.master.gain.exponentialRampToValueAtTime(MASTER_VOLUME, ctx.currentTime + 0.6);
    this.timer = setInterval(() => this.schedule(), SCHEDULE_INTERVAL_MS);
    this.schedule();
  }

  stop(fadeS = 0.6): void {
    this.wanted = false;
    this.halt(fadeS);
  }

  setLevel(level: BgmLevel): void {
    this.level = level;
    this.updateTone();
  }

  setHurry(hurry: boolean): void {
    if (this.hurry === hurry) return;
    this.hurry = hurry;
    this.updateTone();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.halt(0.2);
    else if (this.wanted) this.start(this.level);
  }

  /** 効果音を聞き取りやすくするため、一瞬だけ音量を下げる */
  duck(seconds = 0.5): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.timer === null) return;
    const now = ctx.currentTime;
    const gain = this.master.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(MASTER_VOLUME * 0.35, now + 0.04);
    gain.linearRampToValueAtTime(MASTER_VOLUME, now + seconds);
  }

  private halt(fadeS: number): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const gain = this.master.gain;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(Math.max(gain.value, 0.0001), ctx.currentTime);
    gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + fadeS);
  }

  private setup(): AudioContext | null {
    const ctx = this.getContext();
    if (!ctx) return null;
    if (this.ctx === ctx) return ctx;
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 4;
    compressor.connect(ctx.destination);

    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.7;
    this.tone.connect(compressor);

    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.connect(this.tone);

    this.padBus = ctx.createGain();
    this.padBus.connect(this.master);

    const delay = ctx.createDelay(1);
    delay.delayTime.value = STEP_S * 3;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    delay.connect(feedback).connect(delay);
    delay.connect(wet).connect(this.master);
    this.delaySend = ctx.createGain();
    this.delaySend.connect(delay);

    const length = Math.floor(ctx.sampleRate * 0.5);
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

    this.updateTone();
    return ctx;
  }

  private updateTone(): void {
    const ctx = this.ctx;
    if (!ctx || !this.tone) return;
    const cutoff = this.hurry ? 16000 : [1400, 6000, 9000, 16000][this.level];
    this.tone.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.4);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    // タブが裏に回るとタイマーが間引かれるので、戻ったときに遅れた分をまとめて鳴らさず今から再開する
    if (this.nextStepTime < ctx.currentTime - 0.2) this.nextStepTime = ctx.currentTime + 0.05;
    while (this.nextStepTime < ctx.currentTime + LOOKAHEAD_S) {
      this.playStep(this.step, this.nextStepTime);
      this.nextStepTime += STEP_S;
      this.step = (this.step + 1) % (STEPS_PER_BAR * AM_F_C_G_PROGRESSION.length);
    }
  }

  private playStep(step: number, t: number): void {
    const bar = Math.floor(step / STEPS_PER_BAR);
    const s = step % STEPS_PER_BAR;
    const { root, chord } = AM_F_C_G_PROGRESSION[bar];
    const level = this.level;
    const lastBar = bar === AM_F_C_G_PROGRESSION.length - 1;

    if (s === 0) this.pad(chord, t, STEP_S * STEPS_PER_BAR);
    if (s % 4 === 0) this.kickWithSidechain(t);

    if (s % 4 === 2) this.hat(t, 0.22, s === 14 ? 0.16 : 0.045);
    if ((level >= 3 || this.hurry) && s % 2 === 1) this.hat(t, 0.09, 0.03);

    if (level >= 1) {
      if (s === 4 || s === 12) this.snare(t, 0.7);
      if (lastBar && s >= 13) this.snare(t, 0.25 + (s - 13) * 0.15);
      const bass = BASS_STEPS[s];
      if (bass !== undefined) this.bass(root + bass, t);
    }

    if (level >= 2) {
      const index = ARP_PATTERN[s];
      const note = chord[index % 3] + 12 + (index >= 3 ? 12 : 0);
      this.arp(note, t, level >= 3 ? 0.11 : 0.08);
      if (level >= 3 && s % 4 === 0) this.arp(note + 12, t, 0.04);
    }
  }

  private envelope(gain: GainNode, t: number, peak: number, attack: number, release: number): void {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  }

  private kickWithSidechain(t: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    this.envelope(gain, t, 1, 0.003, 0.33);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.4);

    if (this.padBus) {
      this.padBus.gain.setValueAtTime(0.25, t);
      this.padBus.gain.linearRampToValueAtTime(1, t + STEP_S * 3);
    }
  }

  private noiseHit(t: number, filter: BiquadFilterType, freq: number, peak: number, release: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = filter;
    bandpass.frequency.value = freq;
    const gain = ctx.createGain();
    this.envelope(gain, t, peak, 0.002, release);
    src.connect(bandpass).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + release + 0.05);
  }

  private hat(t: number, peak: number, release: number): void {
    this.noiseHit(t, 'highpass', 7500, peak, release);
  }

  private snare(t: number, peak: number): void {
    this.noiseHit(t, 'bandpass', 1900, peak * 0.9, 0.17);
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    this.envelope(gain, t, peak * 0.4, 0.002, 0.1);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  private bass(midi: number, t: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = freqOf(midi);
    filter.type = 'lowpass';
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(260, t);
    filter.frequency.exponentialRampToValueAtTime(1100, t + 0.02);
    filter.frequency.exponentialRampToValueAtTime(260, t + STEP_S * 1.6);
    this.envelope(gain, t, 0.34, 0.005, STEP_S * 1.7);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + STEP_S * 2);
  }

  private pad(chord: number[], t: number, duration: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.padBus) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1500;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.06, t + 0.25);
    gain.gain.setValueAtTime(0.06, t + duration - 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.1);
    filter.connect(gain).connect(this.padBus);
    for (const note of chord) {
      for (const detune of [-9, 9]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freqOf(note);
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + duration + 0.15);
      }
    }
  }

  private arp(midi: number, t: number, peak: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.delaySend) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freqOf(midi);
    filter.type = 'lowpass';
    filter.frequency.value = 3200;
    this.envelope(gain, t, peak, 0.004, STEP_S * 0.9);
    osc.connect(filter).connect(gain);
    gain.connect(this.master);
    gain.connect(this.delaySend);
    osc.start(t);
    osc.stop(t + STEP_S);
  }
}
