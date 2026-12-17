export class Sfx {
  private context: AudioContext | null = null;
  muted = false;

  private ctx(): AudioContext | null {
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

  kick(power: number): void {
    this.tone(150, 0, 0.12, 'sine', 0.35, 50);
    this.noise(0.06, Math.min(0.4, 0.1 + power * 0.06), 1800);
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

  tick(): void {
    this.tone(1200, 0, 0.05, 'square', 0.04);
  }

  cheer(): void {
    this.noise(2.2, 0.25, 1100, 0.4);
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.1 + i * 0.12, 0.4, 'square', 0.06));
  }
}
