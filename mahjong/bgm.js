const STEPS_PER_BAR = 8;
const SWING = 0.64;
const CALM_BPM = 102;
const TENSE_BPM = 118;
const LOOKAHEAD_SEC = 0.15;
const SCHEDULE_INTERVAL_MS = 25;
const FADE_SEC = 0.6;

const CHORDS = {
    Am9: { root: 45, third: 3, voicing: [60, 64, 67, 71] },
    Dm9: { root: 38, third: 3, voicing: [53, 57, 60, 64] },
    Fmaj7: { root: 41, third: 4, voicing: [57, 60, 64, 71] },
    E7s9: { root: 40, third: 4, voicing: [56, 62, 67] },
    E7b9: { root: 40, third: 4, voicing: [56, 62, 65] },
    Bm7b5: { root: 47, third: 3, voicing: [57, 62, 65] },
    Fsm7b5: { root: 42, third: 3, voicing: [57, 60, 64] },
};
const PROGRESSION = ['Am9', 'Am9', 'Dm9', 'Dm9', 'Fmaj7', 'E7s9', 'Am9', 'E7b9', 'Fmaj7', 'Fmaj7', 'Bm7b5', 'E7b9', 'Am9', 'Fsm7b5', 'Fmaj7', 'E7s9'];

const MELODY = [
    [[0, 76, 3], [3, 74, 1], [4, 72, 2], [6, 71, 2]],
    [[0, 69, 6]],
    [[1, 72, 1], [2, 74, 2], [4, 77, 2], [6, 76, 2]],
    [[0, 74, 6]],
    [[0, 71, 2], [2, 72, 1], [3, 76, 3], [6, 79, 2]],
    [[0, 80, 4], [4, 79, 2], [6, 76, 2]],
    [[0, 72, 2], [2, 71, 1], [3, 69, 5]],
    [[2, 68, 2], [4, 71, 2], [6, 74, 2]],
    [[0, 72, 3], [3, 76, 1], [4, 81, 4]],
    [[0, 79, 2], [2, 76, 2], [4, 72, 4]],
    [[0, 74, 3], [3, 77, 1], [4, 81, 2], [6, 80, 2]],
    [[0, 79, 4], [4, 77, 2], [6, 76, 2]],
    [[0, 76, 2], [2, 72, 2], [4, 69, 4]],
    [[0, 72, 3], [3, 69, 1], [4, 72, 2], [6, 74, 2]],
    [[0, 76, 6]],
    [[0, 71, 2], [2, 74, 2], [4, 80, 4]],
];
const COMP_RHYTHMS = [[0, 3], [3, 6], [0, 5], [2, 7]];
const RIDE_STEPS = new Set([0, 2, 3, 4, 6, 7]);
const TOTAL_STEPS = PROGRESSION.length * STEPS_PER_BAR;

const midiToFreq = (note) => 440 * 2 ** ((note - 69) / 12);

function walkingLine(bar) {
    const { root, third } = CHORDS[PROGRESSION[bar]];
    const next = CHORDS[PROGRESSION[(bar + 1) % PROGRESSION.length]].root;
    const approach = next > root ? next - 1 : next + 1;
    return [root, root + third, root + 7, approach];
}

function impulse(ctx, seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
    return buffer;
}

export function createBgm(ctx) {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const dry = ctx.createGain();
    dry.gain.value = 0.55;
    dry.connect(master);
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx, 2.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    reverb.connect(wet).connect(master);

    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1), ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    let timer = null;
    let step = 0;
    let nextTime = 0;
    let tense = false;

    function voice(node, send) {
        node.connect(dry);
        if (send) node.connect(reverb);
    }

    function rhodes(note, start, length, volume) {
        const freq = midiToFreq(note);
        const carrier = ctx.createOscillator();
        const modulator = ctx.createOscillator();
        const depth = ctx.createGain();
        const gain = ctx.createGain();
        carrier.frequency.value = freq;
        modulator.frequency.value = freq * 7;
        depth.gain.setValueAtTime(freq * 1.8, start);
        depth.gain.exponentialRampToValueAtTime(freq * 0.05, start + 0.25);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(volume * 0.35, start + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        modulator.connect(depth).connect(carrier.frequency);
        carrier.connect(gain);
        voice(gain, true);
        for (const osc of [carrier, modulator]) {
            osc.start(start);
            osc.stop(start + length);
        }
    }

    function vibes(note, start, length, volume) {
        const freq = midiToFreq(note);
        const gain = ctx.createGain();
        const tremolo = ctx.createGain();
        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        lfo.frequency.value = 5.5;
        lfoDepth.gain.value = 0.25;
        tremolo.gain.value = 0.75;
        lfo.connect(lfoDepth).connect(tremolo.gain);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length + 0.6);
        const oscs = [
            [freq, 1],
            [freq * 4, 0.18],
        ].map(([f, level]) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.frequency.value = f;
            g.gain.value = level;
            osc.connect(g).connect(gain);
            return osc;
        });
        gain.connect(tremolo);
        voice(tremolo, true);
        for (const osc of [...oscs, lfo]) {
            osc.start(start);
            osc.stop(start + length + 0.6);
        }
    }

    function bass(note, start, length, volume) {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = midiToFreq(note);
        filter.type = 'lowpass';
        filter.frequency.value = 700;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(volume * 0.4, start + length * 0.6);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        osc.connect(filter).connect(gain);
        voice(gain, false);
        osc.start(start);
        osc.stop(start + length);
    }

    function hiss(start, length, type, freq, volume, send = false) {
        const src = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        src.buffer = noise;
        filter.type = type;
        filter.frequency.value = freq;
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        src.connect(filter).connect(gain);
        voice(gain, send);
        src.start(start, Math.random() * 0.5);
        src.stop(start + length);
    }

    function kick(start, volume) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.setValueAtTime(90, start);
        osc.frequency.exponentialRampToValueAtTime(38, start + 0.18);
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
        osc.connect(gain);
        voice(gain, false);
        osc.start(start);
        osc.stop(start + 0.22);
    }

    function pad(notes, start, length, volume) {
        for (const note of notes) {
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.value = midiToFreq(note);
            osc.detune.value = (Math.random() - 0.5) * 14;
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(400, start);
            filter.frequency.linearRampToValueAtTime(1800, start + length);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(volume, start + length * 0.85);
            gain.gain.linearRampToValueAtTime(0.0001, start + length);
            osc.connect(filter).connect(gain);
            voice(gain, true);
            osc.start(start);
            osc.stop(start + length);
        }
    }

    const beatSec = () => 60 / (tense ? TENSE_BPM : CALM_BPM);
    const stepLength = (i) => beatSec() * (i % 2 === 0 ? SWING : 1 - SWING);

    function playStep(i, t) {
        const bar = Math.floor(i / STEPS_PER_BAR);
        const beat = i % STEPS_PER_BAR;
        const chord = CHORDS[PROGRESSION[bar]];
        const beatLen = beatSec();

        if (beat % 2 === 0) bass(walkingLine(bar)[beat / 2], t, beatLen * 0.95, 0.22);
        if (COMP_RHYTHMS[bar % COMP_RHYTHMS.length].includes(beat)) {
            for (const note of chord.voicing) rhodes(note, t, beatLen * (tense ? 0.6 : 1.4), 0.03);
        }
        for (const [at, note, len] of MELODY[bar]) {
            if (at === beat) vibes(note, t, beatLen * len * 0.5, tense ? 0.05 : 0.065);
        }

        if (RIDE_STEPS.has(beat)) hiss(t, 0.22, 'highpass', 7000, beat % 2 === 1 ? 0.025 : 0.04, true);
        if (beat === 2 || beat === 6) hiss(t, 0.05, 'bandpass', 3500, 0.05);
        if (beat === 0 || beat === 4) kick(t, tense ? 0.35 : 0.14);

        if (tense) {
            hiss(t, 0.04, 'highpass', 9000, 0.05);
            hiss(t + stepLength(i) / 2, 0.04, 'highpass', 9000, 0.03);
            if (beat === 3) kick(t, 0.22);
            if (beat % 2 === 1) bass(chord.root + 12, t, stepLength(i) * 0.8, 0.14);
            if (beat === 0 && bar % 2 === 0) pad([chord.root + 24, chord.root + 24 + chord.third, chord.root + 31], t, beatLen * 8, 0.025);
            if (beat === 0 && bar % 4 === 3) hiss(t, beatLen * 4, 'bandpass', 1200, 0.04, true);
        }
    }

    // setTimeout の発火時刻は揺れるため、1音ずつ鳴らすとテンポがよれる。少し先までを AudioContext の時刻で予約する
    function schedule() {
        while (nextTime < ctx.currentTime + LOOKAHEAD_SEC) {
            playStep(step, nextTime);
            nextTime += stepLength(step);
            step = (step + 1) % TOTAL_STEPS;
        }
    }

    function fadeTo(level) {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(level, now + FADE_SEC);
    }

    return {
        start() {
            if (timer) return;
            step = 0;
            nextTime = ctx.currentTime + 0.05;
            fadeTo(1.2);
            schedule();
            timer = setInterval(schedule, SCHEDULE_INTERVAL_MS);
        },
        stop() {
            if (!timer) return;
            clearInterval(timer);
            timer = null;
            fadeTo(0);
        },
        setTension(on) {
            tense = on;
        },
    };
}
