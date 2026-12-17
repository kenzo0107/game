const HEY_VOLUME = 0.55;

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
    const end = t + 0.3;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(HEY_VOLUME, t + 0.05);
    out.gain.setValueAtTime(HEY_VOLUME, end - 0.03);
    out.gain.exponentialRampToValueAtTime(0.0001, end);
    out.connect(ctx.destination);

    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(240 * pitch, t);
    voice.frequency.linearRampToValueAtTime(300 * pitch, t + 0.08);
    voice.frequency.linearRampToValueAtTime(230 * pitch, end);
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, t);
    voiceGain.gain.exponentialRampToValueAtTime(1, t + 0.06);

    const breath = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    breath.buffer = buffer;
    const breathGain = ctx.createGain();
    breathGain.gain.setValueAtTime(0.5, t);
    breathGain.gain.exponentialRampToValueAtTime(0.04, t + 0.08);

    const formants: [number, number, number, number][] = [
      [650, 400, 8, 1],
      [1900, 2300, 12, 0.6],
      [2600, 2900, 14, 0.3],
    ];
    for (const [from, to, q, level] of formants) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = q;
      band.frequency.setValueAtTime(from, t + 0.1);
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
