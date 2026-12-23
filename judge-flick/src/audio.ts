const HEY_VOLUME = 0.4;
const HEY_S = 0.17;
const CHEER_VOLUME = 0.6;
const CHEER_S = 3.6;
const CHEER_VOICES = 28;
const SWOOSH_VOLUME = 0.22;
const SWOOSH_S = 0.28;
const SHAKIN_DRAW_VOLUME = 0.5;
const SHAKIN_DRAW_S = 0.2;
const SHAKIN_RING_VOLUME = 0.075;
const SHAKIN_RING_S = 0.85;
/** 低い 部分音や 整数倍の 倍音を 入れると、刃では なく 鐘や りんの「チーン」に 聞こえる */
const SHAKIN_RING_HZ = [3170, 4290, 5530, 6910, 8630];
const SHAKIN_SHIMMER = 1.004;
const SLAM_RING_HZ = [784, 988, 1319];

export class Sfx {
  private context: AudioContext | null = null;
  muted = false;

  ctx(): AudioContext | null {
    if (this.muted) return null;
    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }

  private tone(freq: number, start: number, length: number, type: OscillatorType = 'sine', volume = 0.15, endFreq?: number): void {
    const ctx = this.ctx();
    if (!ctx) return;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + length);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  private noise(length: number, volume: number, filterFreq: number, attack = 0.005): void {
    const ctx = this.ctx();
    if (!ctx) return;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  hey(pitch = 1): void {
    const ctx = this.ctx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const end = t + HEY_S;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(HEY_VOLUME, t + 0.015);
    out.gain.setValueAtTime(HEY_VOLUME, end - 0.02);
    out.gain.exponentialRampToValueAtTime(0.0001, end);
    out.connect(ctx.destination);

    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(290 * pitch, t);
    voice.frequency.linearRampToValueAtTime(350 * pitch, t + 0.04);
    voice.frequency.linearRampToValueAtTime(300 * pitch, end);
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, t);
    voiceGain.gain.exponentialRampToValueAtTime(1, t + 0.02);

    const breath = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * HEY_S), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    breath.buffer = buffer;
    const breathGain = ctx.createGain();
    breathGain.gain.setValueAtTime(0.5, t);
    breathGain.gain.exponentialRampToValueAtTime(0.04, t + 0.035);

    const formants: [number, number, number, number][] = [
      [650, 400, 8, 1],
      [1900, 2300, 12, 0.6],
      [2600, 2900, 14, 0.3],
    ];
    for (const [from, to, q, level] of formants) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = q;
      band.frequency.setValueAtTime(from, t + 0.06);
      band.frequency.exponentialRampToValueAtTime(to, end);
      const gain = ctx.createGain();
      gain.gain.value = level * 1.6;
      voiceGain.connect(band);
      breathGain.connect(band);
      band.connect(gain).connect(out);
    }
    voice.connect(voiceGain);
    breath.connect(breathGain);
    voice.start(t);
    voice.stop(end + 0.02);
    breath.start(t);
    breath.stop(end);
  }

  kick(power: number): void {
    this.tone(150, 0, 0.12, 'sine', 0.35, 50);
    this.noise(0.06, Math.min(0.4, 0.1 + power * 0.06), 1800);
  }

  net(): void {
    this.noise(0.28, 0.22, 3200, 0.02);
  }

  toss(): void {
    this.noise(0.14, 0.16, 900);
  }

  whistle(): void {
    this.tone(2600, 0, 0.18, 'sine', 0.08);
    this.tone(2600, 0.22, 0.45, 'sine', 0.08);
  }

  good(): void {
    [784, 988, 1319].forEach((f, i) => this.tone(f, i * 0.08, 0.22, 'triangle', 0.12));
  }

  ok(): void {
    this.tone(660, 0, 0.18, 'triangle', 0.1);
  }

  bad(): void {
    this.tone(220, 0, 0.35, 'sawtooth', 0.08, 110);
  }

  look(): void {
    this.noise(0.18, 0.05, 900, 0.05);
  }

  shakin(): void {
    const ctx = this.ctx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const struck = t + SHAKIN_DRAW_S;
    this.bladeNoise(ctx, t, struck, SHAKIN_DRAW_S + 0.06, [2000, 9000], SHAKIN_DRAW_VOLUME);
    this.bladeNoise(ctx, struck, struck + 0.004, 0.4, [9000, 6500], SHAKIN_DRAW_VOLUME * 0.45);
    SHAKIN_RING_HZ.forEach((freq, i) => {
      const length = SHAKIN_RING_S * 0.86 ** i;
      const volume = SHAKIN_RING_VOLUME * 0.82 ** i;
      for (const ring of [freq, freq * SHAKIN_SHIMMER]) this.tone(ring, SHAKIN_DRAW_S, length, 'sine', volume, ring * 1.012);
    });
  }

  private bladeNoise(ctx: AudioContext, start: number, peak: number, length: number, [from, to]: [number, number], volume: number): void {
    const end = start + length;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, length, () => Math.random() * 2 - 1);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 2;
    band.frequency.setValueAtTime(from, start);
    band.frequency.exponentialRampToValueAtTime(to, end);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume * 0.08, start);
    gain.gain.exponentialRampToValueAtTime(volume, peak);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(band).connect(gain).connect(ctx.destination);
    src.start(start);
  }

  slam(step: number): void {
    this.tone(170, 0, 0.3, 'sine', 0.55, 45);
    this.noise(0.1, 0.3, 2600);
    this.tone(SLAM_RING_HZ[step] ?? SLAM_RING_HZ[0], 0.02, 0.4, 'triangle', 0.13);
    this.tone((SLAM_RING_HZ[step] ?? SLAM_RING_HZ[0]) * 2.01, 0.02, 0.25, 'sine', 0.05);
  }

  swoosh(): void {
    const ctx = this.ctx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, SWOOSH_S, () => Math.random() * 2 - 1);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(500, t);
    band.frequency.exponentialRampToValueAtTime(3200, t + SWOOSH_S);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(SWOOSH_VOLUME, t + SWOOSH_S * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + SWOOSH_S);
    src.connect(band).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  cool(): void {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, i * 0.06, 0.26, 'triangle', 0.12));
    [2637, 3136, 3951].forEach((f, i) => this.tone(f, 0.26 + i * 0.05, 0.3, 'sine', 0.05));
  }

  opened(): void {
    [1047, 1568].forEach((f, i) => this.tone(f, i * 0.09, 0.35, 'sine', 0.09));
  }

  burst(): void {
    [2093, 2637, 3136, 4186].forEach((f, i) => this.tone(f, i * 0.03, 0.4, 'sine', 0.06));
    this.noise(0.12, 0.08, 5000);
  }

  tick(): void {
    this.tone(1200, 0, 0.05, 'square', 0.04);
  }

  cheer(): void {
    const ctx = this.ctx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(CHEER_VOLUME, t + 0.35);
    out.gain.setValueAtTime(CHEER_VOLUME, t + CHEER_S - 1.2);
    out.gain.exponentialRampToValueAtTime(0.0001, t + CHEER_S);
    out.connect(ctx.destination);
    this.crowdVoices(ctx, t, out);
    this.crowdRoar(ctx, t, out);
    this.applause(ctx, t + 0.15, out);
  }

  private crowdVoices(ctx: AudioContext, t: number, out: AudioNode): void {
    const voices = ctx.createGain();
    voices.gain.value = 0.05;
    for (const [freq, q, level] of [[800, 5, 1], [1200, 6, 0.7], [2500, 8, 0.25]]) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = freq;
      band.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = level * 3;
      voices.connect(band).connect(gain).connect(out);
    }
    for (let i = 0; i < CHEER_VOICES; i++) {
      const start = t + Math.random() * 0.3;
      const end = t + CHEER_S - Math.random() * 0.8;
      const base = i % 3 === 0 ? 240 + Math.random() * 140 : 110 + Math.random() * 90;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base * 0.85, start);
      osc.frequency.exponentialRampToValueAtTime(base * 1.15, start + 0.4);
      osc.frequency.exponentialRampToValueAtTime(base, end);
      const vibrato = ctx.createOscillator();
      vibrato.frequency.value = 4 + Math.random() * 3;
      const depth = ctx.createGain();
      depth.gain.value = base * 0.03;
      vibrato.connect(depth).connect(osc.frequency);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(0.5 + Math.random() * 0.5, start + 0.25);
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(env).connect(voices);
      osc.start(start);
      osc.stop(end + 0.05);
      vibrato.start(start);
      vibrato.stop(end + 0.05);
    }
  }

  private crowdRoar(ctx: AudioContext, t: number, out: AudioNode): void {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, CHEER_S, () => Math.random() * 2 - 1);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    band.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.35;
    src.connect(band).connect(gain).connect(out);
    src.start(t);
  }

  private applause(ctx: AudioContext, t: number, out: AudioNode): void {
    const length = CHEER_S - 0.15;
    const rate = ctx.sampleRate;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, length, (i) => {
      const clapsPerSec = 260 * Math.max(0.15, 1 - i / rate / length);
      return Math.random() < clapsPerSec / rate ? (Math.random() * 2 - 1) * 8 : 0;
    });
    const smear = ctx.createBiquadFilter();
    smear.type = 'bandpass';
    smear.frequency.value = 2200;
    smear.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(smear).connect(gain).connect(out);
    src.start(t);
  }

  private noiseBuffer(ctx: AudioContext, seconds: number, sample: (i: number) => number): AudioBuffer {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = sample(i);
    return buffer;
  }
}
