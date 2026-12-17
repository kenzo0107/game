const VOLUME = 0.45;
const FADE_S = 0.4;
const SILENCE_LEVEL = 0.002;

export interface BgmTrack {
  intro?: string;
  loop: string;
}

/** MP3 は先頭と末尾に無音の詰め物が入り、そのまま繰り返すと継ぎ目で一瞬途切れるため、無音部分を切り落としてから鳴らす */
function trimSilence(ctx: BaseAudioContext, buffer: AudioBuffer): AudioBuffer {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const loud = (i: number) => channels.some((data) => Math.abs(data[i]) > SILENCE_LEVEL);
  let start = 0;
  while (start < buffer.length && !loud(start)) start++;
  let end = buffer.length;
  while (end > start && !loud(end - 1)) end--;
  const trimmed = ctx.createBuffer(buffer.numberOfChannels, Math.max(1, end - start), buffer.sampleRate);
  channels.forEach((data, i) => trimmed.copyToChannel(data.subarray(start, end), i));
  return trimmed;
}

export class Bgm {
  private master: GainNode | null = null;
  private ctx: AudioContext | null = null;
  private sources: AudioBufferSourceNode[] = [];
  private buffers: Promise<{ intro: AudioBuffer | null; loop: AudioBuffer } | null> | null = null;
  private wanted = false;
  private playing = false;
  private generation = 0;

  constructor(
    private readonly getContext: () => AudioContext | null,
    private readonly track: BgmTrack,
  ) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.halt();
      else if (this.wanted) void this.start();
    });
  }

  async start(): Promise<void> {
    this.wanted = true;
    if (this.playing || document.hidden) return;
    const ctx = this.getContext();
    if (!ctx) return;
    this.ctx = ctx;
    this.playing = true;
    const generation = ++this.generation;
    const buffers = await this.load(ctx);
    if (generation !== this.generation) return;
    if (!buffers) {
      this.playing = false;
      return;
    }
    this.master ??= ctx.createGain();
    this.master.connect(ctx.destination);
    const t = ctx.currentTime + 0.05;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.master.gain.exponentialRampToValueAtTime(VOLUME, t + FADE_S);
    let loopAt = t;
    if (buffers.intro) {
      this.play(ctx, buffers.intro, t, false);
      loopAt += buffers.intro.duration;
    }
    this.play(ctx, buffers.loop, loopAt, true);
  }

  stop(): void {
    this.wanted = false;
    this.halt();
  }

  private play(ctx: AudioContext, buffer: AudioBuffer, at: number, loop: boolean): void {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(this.master!);
    source.start(at);
    this.sources.push(source);
  }

  private halt(): void {
    if (!this.playing) return;
    this.playing = false;
    this.generation++;
    // ミュート中は getContext が null を返すので、鳴らし始めたときの context で止める
    const ctx = this.ctx;
    const sources = this.sources;
    this.sources = [];
    if (!ctx || !this.master) return;
    const master = this.master;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.0001, ctx.currentTime, FADE_S / 4);
    for (const source of sources) source.stop(ctx.currentTime + FADE_S);
    this.master = null;
    setTimeout(() => master.disconnect(), FADE_S * 1000 + 100);
  }

  private load(ctx: AudioContext): Promise<{ intro: AudioBuffer | null; loop: AudioBuffer } | null> {
    const decode = async (url: string) => trimSilence(ctx, await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()));
    this.buffers ??= Promise.all([this.track.intro ? decode(this.track.intro) : null, decode(this.track.loop)])
      .then(([intro, loop]) => ({ intro, loop }))
      .catch((error: unknown) => {
        console.error('BGM の読み込みエラー:', error);
        return null;
      });
    return this.buffers;
  }
}
