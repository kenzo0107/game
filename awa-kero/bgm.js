const _ = null;

const STEP_SEC = 60 / 132 / 2;
const LOOKAHEAD_SEC = 0.12;
const SCHEDULE_INTERVAL_MS = 25;

const MELODY = [
    76, _, 79, 76, 72, _, 74, _,
    76, _, 77, 76, 74, _, _, _,
    77, _, 81, 77, 74, _, 76, _,
    77, _, 79, 77, 76, _, _, _,
    76, _, 79, 76, 72, _, 74, _,
    76, _, 77, 79, 81, _, 79, _,
    77, 76, 74, _, 71, _, 74, _,
    72, _, _, _, 79, _, _, _,
];
const BASS = [48, 48, 55, 55, 50, 50, 57, 57, 53, 53, 50, 50, 43, 43, 48, 43];

const midiToFreq = (note) => 440 * 2 ** ((note - 69) / 12);

export function createBgm(ctx, destination) {
    const out = ctx.createGain();
    out.connect(destination);

    let timer = null;
    let step = 0;
    let nextTime = 0;

    function tone(note, start, length, type, volume) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = midiToFreq(note);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        osc.connect(gain).connect(out);
        osc.start(start);
        osc.stop(start + length);
    }

    function playStep(i, t) {
        const note = MELODY[i];
        if (note !== null) tone(note, t, STEP_SEC * 1.6, 'square', 0.025);
        if (i % 4 === 0) tone(BASS[i / 4], t, STEP_SEC * 1.5, 'triangle', 0.07);
        if (i % 4 === 2) tone(BASS[(i - 2) / 4] + 12, t, STEP_SEC * 0.8, 'triangle', 0.04);
    }

    // setTimeout の発火時刻は揺れるため、1音ずつ鳴らすとテンポがよれる。少し先までを AudioContext の時刻で予約する
    function schedule() {
        while (nextTime < ctx.currentTime + LOOKAHEAD_SEC) {
            playStep(step, nextTime);
            step = (step + 1) % MELODY.length;
            nextTime += STEP_SEC;
        }
    }

    return {
        start() {
            if (timer !== null) return;
            step = 0;
            nextTime = ctx.currentTime + 0.05;
            schedule();
            timer = setInterval(schedule, SCHEDULE_INTERVAL_MS);
        },
        stop() {
            clearInterval(timer);
            timer = null;
        },
    };
}
