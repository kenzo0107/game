const STEPS_PER_BAR = 8;
const BARS_PER_SECTION = 16;
const SWING = 0.64;
const STRAIGHT = 0.5;
const CALM_BPM = 106;
const TENSE_BPM = 120;
const LOOKAHEAD_SEC = 0.15;
const SCHEDULE_INTERVAL_MS = 25;
const FADE_SEC = 0.6;

const A_MINOR = [9, 11, 0, 2, 4, 5, 7];
const A_HARMONIC = [9, 11, 0, 2, 4, 5, 8];
const D_HARMONIC = [2, 4, 5, 7, 9, 10, 1];
const CHORDS = {
    Am9: { root: 45, third: 3, voicing: [60, 64, 67, 71], scale: A_MINOR },
    Dm9: { root: 38, third: 3, voicing: [53, 57, 60, 64], scale: A_MINOR },
    Fmaj7: { root: 41, third: 4, voicing: [57, 60, 64, 71], scale: A_MINOR },
    E7s9: { root: 40, third: 4, voicing: [56, 62, 67], scale: A_HARMONIC },
    E7b9: { root: 40, third: 4, voicing: [56, 62, 65], scale: A_HARMONIC },
    Bm7b5: { root: 47, third: 3, voicing: [57, 62, 65], scale: A_MINOR },
    Fsm7b5: { root: 42, third: 3, voicing: [57, 60, 64], scale: A_MINOR },
    G13: { root: 43, third: 4, voicing: [53, 59, 64], scale: A_MINOR },
    Cmaj9: { root: 48, third: 4, voicing: [52, 55, 59, 62], scale: A_MINOR },
    A7b9: { root: 45, third: 4, voicing: [55, 58, 61, 64], scale: D_HARMONIC },
};
const PROGRESSION = ['Am9', 'Am9', 'Dm9', 'Dm9', 'Fmaj7', 'E7s9', 'Am9', 'E7b9', 'Fmaj7', 'Fmaj7', 'Bm7b5', 'E7b9', 'Am9', 'Fsm7b5', 'Fmaj7', 'E7s9'];
const BRIDGE = ['Dm9', 'Dm9', 'G13', 'G13', 'Cmaj9', 'Cmaj9', 'Fmaj7', 'Fmaj7', 'Bm7b5', 'E7b9', 'Am9', 'A7b9', 'Dm9', 'G13', 'Bm7b5', 'E7s9'];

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
const SECTIONS = {
    head: { chords: PROGRESSION, feel: 'swing', lead: 'vibes' },
    solo: { chords: PROGRESSION, feel: 'swing', lead: 'horn', density: 1 },
    bridge: { chords: BRIDGE, feel: 'bossa', lead: 'vibes', density: 0.55 },
    trade: { chords: PROGRESSION, feel: 'swing', lead: 'vibes', density: 0.8 },
};
const FORM = ['head', 'solo', 'bridge', 'trade', 'head', 'bridge'];
const KEYS = [0, 3, -2];

const COMP_RHYTHMS = [[0, 3], [3, 6], [0, 5], [2, 7], [1, 4], [0, 3, 6], [5], [2, 5, 7]];
const BOSSA_COMP = [[0, 3, 6], [1, 4, 6], [0, 3, 5]];
const RIDE_STEPS = new Set([0, 2, 3, 4, 6, 7]);
const TOTAL_STEPS = BARS_PER_SECTION * STEPS_PER_BAR;

const SOLO_RHYTHMS = [
    [[0, 2], [2, 2], [4, 2], [6, 2]],
    [[0, 1], [1, 1], [2, 2], [4, 1], [5, 1], [6, 2]],
    [[1, 1], [2, 1], [3, 1], [4, 4]],
    [[0, 3], [3, 1], [4, 2], [6, 1], [7, 1]],
    [[2, 2], [4, 1], [5, 1], [6, 2]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1]],
    [[0, 4], [5, 1], [6, 1], [7, 1]],
];
const SPARSE_RHYTHMS = [[[0, 4], [4, 4]], [[0, 6]], [[2, 2], [4, 4]], [[0, 3], [3, 5]]];
const CADENCE_RHYTHMS = [[[0, 2], [2, 6]], [[0, 1], [1, 1], [2, 6]], [[0, 7]]];
const SOLO_LOW = 67;
const SOLO_HIGH = 86;
const STEP_MOVES = [-2, -1, -1, 1, 1, 2, 3, -3];

const midiToFreq = (note) => 440 * 2 ** ((note - 69) / 12);

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function walkingLine(chords, bar) {
    const { root, third } = CHORDS[chords[bar]];
    const next = CHORDS[chords[(bar + 1) % chords.length]].root;
    const approach = next > root ? next - 1 : next + 1;
    return pick([
        [root, root + third, root + 7, approach],
        [root, root + 7, root + 12, approach],
        [root, root + 2, root + third, approach],
        [root + 12, root + 10, root + 7, approach],
    ]);
}

function improvise(chords, density) {
    let last = 76;
    let direction = 1;
    return chords.map((name, bar) => {
        const chord = CHORDS[name];
        const tones = new Set([chord.root % 12, ...chord.voicing.map((n) => n % 12)]);
        const notes = [];
        for (let n = SOLO_LOW; n <= SOLO_HIGH; n++) if (chord.scale.includes(n % 12)) notes.push(n);
        const rhythm = bar % 4 === 3 ? pick(CADENCE_RHYTHMS) : Math.random() < density ? pick(SOLO_RHYTHMS) : pick(SPARSE_RHYTHMS);
        return rhythm.map(([at, len], i) => {
            let index = notes.findIndex((n) => n >= last);
            if (index < 0) index = notes.length - 1;
            index += direction * Math.abs(pick(STEP_MOVES)) * (Math.random() < 0.25 ? -1 : 1);
            if (index <= 0 || index >= notes.length - 1) direction = -direction;
            index = Math.max(0, Math.min(notes.length - 1, index));
            const strong = at % 2 === 0 || i === rhythm.length - 1;
            if (strong) {
                while (!tones.has(notes[index] % 12) && index > 0) index--;
            }
            last = notes[index];
            return [at, last, len];
        });
    });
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
    let formIndex = 0;
    let key = 0;
    let section = SECTIONS.head;
    let melody = MELODY;
    let bassLine = [];
    let comp = [];

    function enterSection(index) {
        formIndex = index % FORM.length;
        if (formIndex === 0 && index > 0) key = KEYS[(KEYS.indexOf(key) + 1) % KEYS.length];
        section = SECTIONS[FORM[formIndex]];
        melody = FORM[formIndex] === 'head' ? MELODY : improvise(section.chords, section.density);
    }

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

    function horn(note, start, length, volume) {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = midiToFreq(note);
        lfo.frequency.value = 5;
        lfoDepth.gain.setValueAtTime(0, start);
        lfoDepth.gain.linearRampToValueAtTime(length > 0.3 ? 6 : 0, start + Math.max(length, 0.05));
        lfo.connect(lfoDepth).connect(osc.detune);
        filter.type = 'lowpass';
        filter.Q.value = 3;
        filter.frequency.setValueAtTime(900, start);
        filter.frequency.linearRampToValueAtTime(2200, start + 0.06);
        filter.frequency.exponentialRampToValueAtTime(1300, start + length + 0.1);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.03);
        gain.gain.setValueAtTime(volume * 0.8, start + length);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length + 0.12);
        osc.connect(filter).connect(gain);
        voice(gain, true);
        for (const o of [osc, lfo]) {
            o.start(start);
            o.stop(start + length + 0.15);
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
    const swing = () => (section.feel === 'bossa' ? STRAIGHT : SWING);
    const stepLength = (i) => beatSec() * (i % 2 === 0 ? swing() : 1 - swing());

    function playLead(note, t, length, volume) {
        if (section.lead === 'horn') horn(note, t, length, volume * 0.75);
        else vibes(note, t, length * 0.5, volume);
    }

    function swingDrums(bar, beat, t) {
        if (RIDE_STEPS.has(beat)) hiss(t, 0.22, 'highpass', 7000, beat % 2 === 1 ? 0.025 : 0.04, true);
        if (beat === 2 || beat === 6) hiss(t, 0.05, 'bandpass', 3500, 0.05);
        if (beat === 0 || beat === 4) kick(t, tense ? 0.35 : 0.14);
        const lastBar = bar === BARS_PER_SECTION - 1;
        if ((bar % 4 === 3 && beat >= 5) || (lastBar && beat >= 2)) {
            hiss(t, 0.09, 'bandpass', 1800 + beat * 120, 0.03 + beat * 0.008);
            if (lastBar && beat % 2 === 1) kick(t, 0.2);
        }
    }

    function bossaDrums(bar, beat, t) {
        hiss(t, 0.06, 'highpass', 8000, beat % 2 === 0 ? 0.03 : 0.018);
        if ((bar % 2 === 0 ? [0, 3, 6] : [2, 4]).includes(beat)) hiss(t, 0.03, 'bandpass', 2600, 0.06);
        if (beat === 0 || beat === 4) kick(t, tense ? 0.3 : 0.12);
        if (beat === 3 || beat === 7) kick(t, 0.07);
    }

    function playStep(i, t) {
        const bar = Math.floor(i / STEPS_PER_BAR);
        const beat = i % STEPS_PER_BAR;
        const chords = section.chords;
        const chord = CHORDS[chords[bar]];
        const beatLen = beatSec();
        const bossa = section.feel === 'bossa';
        const at = (note) => note + key;

        if (beat === 0) {
            bassLine = bossa ? [chord.root, chord.root + 7, chord.root, chord.root + 7] : walkingLine(chords, bar);
            comp = pick(bossa ? BOSSA_COMP : COMP_RHYTHMS);
            if (bar === 0) hiss(t, 1.6, 'highpass', 5000, 0.05, true);
        }

        if (bossa) {
            if (beat === 0 || beat === 3 || beat === 4 || beat === 7) bass(at(bassLine[Math.floor(beat / 2)]), t, beatLen * 0.8, 0.22);
        } else {
            if (beat % 2 === 0) bass(at(bassLine[beat / 2]), t, beatLen * 0.95, 0.22);
            else if (FORM[formIndex] !== 'head' && Math.random() < 0.15) bass(at(bassLine[(beat - 1) / 2] + 12), t, stepLength(i) * 0.7, 0.08);
        }
        if (comp.includes(beat)) {
            for (const note of chord.voicing) rhodes(at(note), t, beatLen * (tense ? 0.6 : bossa ? 0.8 : 1.4), bossa ? 0.035 : 0.03);
        }
        for (const [start, note, len] of melody[bar]) {
            if (start === beat) playLead(at(note), t, beatLen * len, tense ? 0.05 : 0.065);
        }

        if (bossa) bossaDrums(bar, beat, t);
        else swingDrums(bar, beat, t);

        if (tense) {
            hiss(t, 0.04, 'highpass', 9000, 0.05);
            hiss(t + stepLength(i) / 2, 0.04, 'highpass', 9000, 0.03);
            if (beat === 3) kick(t, 0.22);
            if (beat % 2 === 1) bass(at(chord.root + 12), t, stepLength(i) * 0.8, 0.14);
            if (beat === 0 && bar % 2 === 0) pad([chord.root + 24, chord.root + 24 + chord.third, chord.root + 31].map(at), t, beatLen * 8, 0.025);
            if (beat === 0 && bar % 4 === 3) hiss(t, beatLen * 4, 'bandpass', 1200, 0.04, true);
        }
    }

    // setTimeout の発火時刻は揺れるため、1音ずつ鳴らすとテンポがよれる。少し先までを AudioContext の時刻で予約する
    function schedule() {
        while (nextTime < ctx.currentTime + LOOKAHEAD_SEC) {
            playStep(step, nextTime);
            nextTime += stepLength(step);
            step = (step + 1) % TOTAL_STEPS;
            if (step === 0) enterSection(formIndex + 1);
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
            key = 0;
            enterSection(0);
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
