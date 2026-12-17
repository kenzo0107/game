const BPM = 150;
const STEPS_PER_BAR = 16;
const STEP_S = 60 / BPM / 4;
const LOOKAHEAD_S = 0.12;
const SCHEDULE_INTERVAL_MS = 25;
const MASTER_VOLUME = 0.22;

const POWER_CHORD_ROOTS_E_MINOR = [40, 36, 38, 35, 45, 36, 38, 40];
const CHORUS_FROM_BAR = 4;
const CHORUS_HITS: Record<number, number> = { 0: 3, 3: 3, 6: 2, 8: 3, 11: 3, 14: 2 };
const KICK_STEPS = new Set([0, 6, 8, 10]);
const SNARE_STEPS = new Set([4, 12]);

function freqOf(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function distortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

/**
 * 音源ファイルは配信サイズとライセンス確認が増えるので、効果音と同じく WebAudio で毎回合成する。
 * 1 拍ずつ鳴らす setInterval だとタイマーのぶれがそのままリズムのずれになるため、
 * AudioContext の時計で少し先まで予約しておく方式にする。
 */
export class Bgm {
  private master: GainNode | null = null;
  private guitarBus: AudioNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextStepTime = 0;
  private step = 0;
  private wanted = false;

  constructor(private readonly getContext: () => AudioContext | null) {
    document.addEventListener('visibilitychange', () => {
      // 隠れたタブではタイマーが間引かれ、戻ったときに予約が遅れて まとめて鳴るため、いったん止めて 戻ったら やり直す
      if (document.hidden) this.halt();
      else if (this.wanted) this.start();
    });
  }

  start(): void {
    this.wanted = true;
    if (this.timer !== null || document.hidden) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const master = this.setup(ctx);
    this.step = 0;
    this.nextStepTime = ctx.currentTime + 0.05;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(MASTER_VOLUME, ctx.currentTime + 0.4);
    this.timer = setInterval(() => this.schedule(ctx), SCHEDULE_INTERVAL_MS);
    this.schedule(ctx);
  }

  stop(): void {
    this.wanted = false;
    this.halt();
  }

  private halt(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
    const ctx = this.getContext();
    if (ctx && this.master) {
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    }
  }

  private setup(ctx: AudioContext): GainNode {
    if (this.master) return this.master;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    const drive = ctx.createWaveShaper();
    drive.curve = distortionCurve(40);
    drive.oversample = '4x';
    const cabinet = ctx.createBiquadFilter();
    cabinet.type = 'lowpass';
    cabinet.frequency.value = 3200;
    const level = ctx.createGain();
    level.gain.value = 0.35;
    drive.connect(cabinet).connect(level).connect(this.master);
    this.guitarBus = drive;
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return this.master;
  }

  private schedule(ctx: AudioContext): void {
    while (this.nextStepTime < ctx.currentTime + LOOKAHEAD_S) {
      this.playStep(ctx, this.step, this.nextStepTime);
      this.nextStepTime += STEP_S;
      this.step = (this.step + 1) % (STEPS_PER_BAR * POWER_CHORD_ROOTS_E_MINOR.length);
    }
  }

  private playStep(ctx: AudioContext, step: number, t: number): void {
    const bar = Math.floor(step / STEPS_PER_BAR);
    const s = step % STEPS_PER_BAR;
    const root = POWER_CHORD_ROOTS_E_MINOR[bar];
    const chorus = bar >= CHORUS_FROM_BAR;

    if (KICK_STEPS.has(s)) this.kick(ctx, t);
    if (SNARE_STEPS.has(s)) this.snare(ctx, t);
    if (s % 2 === 0) this.hat(ctx, t, s % 4 === 2 ? 0.09 : 0.05);
    if (s === 0 && (bar === 0 || bar === CHORUS_FROM_BAR)) this.crash(ctx, t);
    if (bar === POWER_CHORD_ROOTS_E_MINOR.length - 1 && s >= 12) this.snare(ctx, t, 0.5);

    if (chorus) {
      const hit = CHORUS_HITS[s];
      if (hit) this.powerChord(ctx, root, t, hit * STEP_S * 0.95);
    } else if (s % 2 === 0) {
      this.powerChord(ctx, root, t, STEP_S * 0.7);
    }
    if (s % 2 === 0) this.bass(ctx, root - 12, t, STEP_S * 1.8);
  }

  private envelope(ctx: AudioContext, t: number, volume: number, length: number): GainNode {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.005);
    gain.gain.setValueAtTime(volume, t + length * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    return gain;
  }

  private powerChord(ctx: AudioContext, root: number, t: number, length: number): void {
    if (!this.guitarBus) return;
    const gain = this.envelope(ctx, t, 0.5, length);
    gain.connect(this.guitarBus);
    for (const [midi, detune] of [[root, -6], [root, 6], [root + 7, 0], [root + 12, 4]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freqOf(midi);
      osc.detune.value = detune;
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + length + 0.02);
    }
  }

  private bass(ctx: AudioContext, midi: number, t: number, length: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freqOf(midi);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const gain = this.envelope(ctx, t, 0.35, length);
    osc.connect(filter).connect(gain).connect(this.master!);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  private kick(ctx: AudioContext, t: number): void {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.9, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(this.master!);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  private noiseHit(ctx: AudioContext, t: number, type: BiquadFilterType, freq: number, volume: number, length: number): void {
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(t);
    src.stop(t + length + 0.02);
  }

  private snare(ctx: AudioContext, t: number, volume = 0.6): void {
    this.noiseHit(ctx, t, 'bandpass', 1800, volume, 0.16);
    const body = ctx.createOscillator();
    body.frequency.setValueAtTime(220, t);
    body.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume * 0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    body.connect(gain).connect(this.master!);
    body.start(t);
    body.stop(t + 0.12);
  }

  private hat(ctx: AudioContext, t: number, volume: number): void {
    this.noiseHit(ctx, t, 'highpass', 8000, volume, 0.04);
  }

  private crash(ctx: AudioContext, t: number): void {
    this.noiseHit(ctx, t, 'highpass', 5000, 0.22, 0.45);
  }
}
