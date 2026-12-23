import { BARS, CHORDS, HARMONY, LEAD, LENGTH, MARGIN, STEPS, TEMPO } from './score';
import type { Note } from './score';

const RATE = 44100;
const STEP = 60 / TEMPO / 4;
const TAIL = 1.5;
const LOUDNESS = 0.085;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function curve(drive: number) {
    return Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * drive));
}

function pluck(out: Float32Array, freq: number, damp: number, keep: number) {
    const period = RATE / freq;
    const string = new Float32Array(out.length);
    const attack = Math.ceil(period) + 2;
    for (let i = 0; i < out.length; i++) {
        if (i < attack) {
            string[i] = Math.random() * 2 - 1;
        } else {
            const at = i - period;
            const j = Math.floor(at);
            const f = at - j;
            const mid = string[j] * (1 - f) + string[j + 1] * f;
            const side = ((string[j - 1] ?? 0) * (1 - f) + string[j] * f + string[j + 1] * (1 - f) + (j + 2 < i ? string[j + 2] : string[j + 1]) * f) / 2;
            string[i] = (mid * (1 - damp) + side * damp) * keep;
        }
        out[i] += string[i];
    }
}

function noise(ctx: BaseAudioContext) {
    const buffer = ctx.createBuffer(1, RATE * 2, RATE);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
}

function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, q = 0.7, gain = 0) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.gain.value = gain;
    return node;
}

function chain(...nodes: AudioNode[]) {
    nodes.reduce((from, to) => from.connect(to));
    return nodes[0];
}

function amp(ctx: BaseAudioContext, out: AudioNode, drive: number, volume: number, pan: number, low: number, high: number) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = curve(drive);
    shaper.oversample = '4x';
    const gain = ctx.createGain();
    gain.gain.value = volume;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    return chain(filter(ctx, 'highpass', low), shaper, filter(ctx, 'highpass', low), filter(ctx, 'peaking', 1800, 0.8, 5), filter(ctx, 'lowpass', high), filter(ctx, 'lowpass', high), gain, panner, out);
}

function strum(ctx: BaseAudioContext, out: AudioNode, cache: Map<string, AudioBuffer>, midi: number, muted: boolean, at: number, length: number) {
    const key = `${midi}${muted}`;
    let buffer = cache.get(key);
    if (!buffer) {
        buffer = ctx.createBuffer(1, Math.ceil(RATE * (muted ? 0.25 : 1.6)), RATE);
        for (const interval of [0, 7, 12]) pluck(buffer.getChannelData(0), hz(midi + interval + (Math.random() - 0.5) * 0.08), muted ? 0.75 : 0.25, muted ? 0.965 : 0.998);
        cache.set(key, buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    const start = at + Math.random() * 0.004;
    gain.gain.setValueAtTime(muted ? 0.3 : 0.26, start);
    gain.gain.setValueAtTime(muted ? 0.3 : 0.26, start + length * 0.92);
    gain.gain.linearRampToValueAtTime(0, start + length * 0.92 + 0.012);
    chain(source, gain, out);
    source.start(start);
    source.stop(start + length + 0.03);
}

function guitars(ctx: BaseAudioContext, out: AudioNode) {
    for (const pan of [-0.85, 0.85]) {
        const input = amp(ctx, out, 14, 0.22, pan, 80, 5200);
        const cache = new Map<string, AudioBuffer>();
        BARS.forEach((bar, b) => {
            for (let i = 0; i < STEPS; i++) {
                const mark = bar.guitar[i];
                if (mark === '-' || mark === '.') continue;
                let steps = 1;
                while (bar.guitar[i + steps] === '-') steps++;
                strum(ctx, input, cache, CHORDS[mark] ?? bar.root, mark === 'm', (b * STEPS + i) * STEP, steps * STEP);
            }
        });
    }
}

function bass(ctx: BaseAudioContext, out: AudioNode) {
    const input = amp(ctx, out, 3, 0.3, 0, 32, 1400);
    BARS.forEach((bar, b) => {
        let midi = bar.root;
        for (let i = 0; i < STEPS; i++) {
            const mark = bar.guitar[i];
            if (mark === '-' || mark === '.') continue;
            midi = CHORDS[mark] ?? bar.root;
            let steps = 1;
            while (bar.guitar[i + steps] === '-') steps++;
            const at = (b * STEPS + i) * STEP;
            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.value = hz(midi - 12);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.5, at);
            gain.gain.exponentialRampToValueAtTime(0.2, at + steps * STEP * 0.9);
            gain.gain.linearRampToValueAtTime(0, at + steps * STEP * 0.98);
            chain(osc, gain, input);
            osc.start(at);
            osc.stop(at + steps * STEP);
        }
    });
}

function lead(ctx: BaseAudioContext, out: AudioNode, notes: Note[], volume: number, pan: number) {
    const input = amp(ctx, out, 7, volume, pan, 200, 4600);
    const echo = ctx.createDelay(1);
    echo.delayTime.value = STEP * 3;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.25;
    const wet = ctx.createGain();
    wet.gain.value = volume * 0.35;
    const clean = ctx.createGain();
    chain(clean, input);
    chain(clean, filter(ctx, 'lowpass', 2600), echo, wet, out);
    chain(echo, feedback, echo);
    let step = 0;
    let before = 0;
    for (const [midi, steps] of notes) {
        const at = step * STEP;
        const length = steps * STEP;
        step += steps;
        if (midi) {
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0, at);
            gain.gain.linearRampToValueAtTime(0.4, at + 0.006);
            gain.gain.setValueAtTime(0.4, at + length * 0.9);
            gain.gain.linearRampToValueAtTime(0, at + length);
            gain.connect(clean);
            const sway = ctx.createOscillator();
            sway.frequency.value = 5.8;
            const depth = ctx.createGain();
            depth.gain.setValueAtTime(0, at);
            depth.gain.linearRampToValueAtTime(steps >= 4 ? 28 : 0, at + Math.min(length, 0.35));
            chain(sway, depth);
            sway.start(at);
            sway.stop(at + length);
            for (const detune of [-5, 5]) {
                const osc = ctx.createOscillator();
                osc.type = 'sawtooth';
                osc.detune.value = detune;
                osc.frequency.setValueAtTime(hz(before && steps > 1 ? before : midi), at);
                osc.frequency.exponentialRampToValueAtTime(hz(midi), at + 0.04);
                depth.connect(osc.detune);
                chain(osc, gain);
                osc.start(at);
                osc.stop(at + length);
            }
        }
        before = midi;
    }
}

function drums(ctx: BaseAudioContext, out: AudioNode) {
    const hiss = noise(ctx);
    const burst = (at: number, length: number, volume: number, tone: BiquadFilterNode, pan = 0) => {
        const source = ctx.createBufferSource();
        source.buffer = hiss;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, at);
        gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        chain(source, tone, gain, panner, out);
        source.start(at, Math.random() * 0.4);
        source.stop(at + length);
    };
    const thump = (at: number, from: number, to: number, length: number, volume: number, pan = 0) => {
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(from, at);
        osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.35);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + length);
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        chain(osc, gain, panner, out);
        osc.start(at);
        osc.stop(at + length);
    };
    BARS.forEach((bar, b) => {
        if (bar.crash) for (const pan of [-0.5, 0.5]) burst(b * STEPS * STEP, 1.4, 0.3, filter(ctx, 'highpass', 4200), pan);
        for (let i = 0; i < STEPS; i++) {
            const at = (b * STEPS + i) * STEP;
            const accent = i % 4 === 0 ? 1 : 0.72;
            if (bar.kick[i] === 'x') {
                thump(at, 190, 52, 0.17, 0.95 * accent);
                burst(at, 0.018, 0.5 * accent, filter(ctx, 'bandpass', 3600, 0.8));
            }
            if (bar.snare[i] === 'x') {
                thump(at, 290, 185, 0.12, 0.5 * accent);
                burst(at, 0.2, 0.85 * accent, filter(ctx, 'highpass', 1500));
            }
            if (bar.tom[i] === 'x') {
                const low = (i - 8) / 8;
                thump(at, 230 - low * 90, 120 - low * 50, 0.24, 0.85, low * 1.2 - 0.6);
                burst(at, 0.03, 0.3, filter(ctx, 'bandpass', 2500, 0.8), low * 1.2 - 0.6);
            }
            if (bar.hat[i] === 'x') burst(at, i % 4 === 0 ? 0.09 : 0.05, 0.2 * accent, filter(ctx, 'highpass', 7500), 0.3);
        }
    });
}

export async function renderRock() {
    const ctx = new OfflineAudioContext(2, Math.ceil(RATE * (LENGTH + TAIL)), RATE);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -14;
    glue.ratio.value = 4;
    glue.attack.value = 0.008;
    glue.release.value = 0.12;
    glue.connect(ctx.destination);
    guitars(ctx, glue);
    bass(ctx, glue);
    lead(ctx, glue, LEAD, 0.2, 0.12);
    lead(ctx, glue, HARMONY, 0.12, -0.3);
    const kit = ctx.createGain();
    kit.gain.value = 1.9;
    kit.connect(glue);
    drums(ctx, kit);
    const full = await ctx.startRendering();

    // 曲の 長さで 切るだけだと、つなぎ目で シンバルや こだまの 余韻が ぷつっと 切れる
    const loop = ctx.createBuffer(2, Math.round(RATE * LENGTH), RATE);
    let power = 0;
    for (const channel of [0, 1]) {
        const from = full.getChannelData(channel);
        const to = loop.getChannelData(channel);
        to.set(from.subarray(0, to.length));
        for (let i = to.length; i < from.length; i++) to[i - to.length] += from[i];
        for (const v of to) power += v * v;
    }
    const scale = LOUDNESS / Math.sqrt(power / loop.length / 2);
    for (const channel of [0, 1]) {
        const data = loop.getChannelData(channel);
        for (let i = 0; i < data.length; i++) data[i] *= scale;
    }
    return loop;
}

export function toWav(loop: AudioBuffer) {
    const margin = Math.round(MARGIN * RATE);
    const frames = loop.length + margin * 2;
    const view = new DataView(new ArrayBuffer(44 + frames * 4));
    const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF');
    view.setUint32(4, 36 + frames * 4, true);
    text(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, RATE, true);
    view.setUint32(28, RATE * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    text(36, 'data');
    view.setUint32(40, frames * 4, true);
    const channels = [loop.getChannelData(0), loop.getChannelData(1)];
    for (let i = 0; i < frames; i++) {
        const at = (i - margin + loop.length) % loop.length;
        channels.forEach((data, c) => view.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, data[at])) * 32767, true));
    }
    return new Blob([view], { type: 'audio/wav' });
}
