const LOOKAHEAD_SEC = 0.12;
const SCHEDULE_INTERVAL_MS = 25;

const SFX = {
    start: [[523, 0, 0.1], [784, 0.1, 0.18]],
    pick: [[988, 0, 0.06], [1319, 0.06, 0.1]],
    crumb: [[620, 0, 0.03, 'triangle']],
    dig: [[150, 0, 0.05, 'triangle', 0.6]],
    hit: [[240, 0, 0.08, 'square', 0.6]],
    clink: [[1200, 0, 0.04]],
    bounce: [[440, 0, 0.05, 'triangle']],
    shoot: [[880, 0, 0.08, 'square', 0.4]],
    place: [[300, 0, 0.08, 'triangle', 1.4]],
    boom: [[110, 0, 0.3, 'sawtooth', 0.4], [70, 0.03, 0.35, 'square', 0.5]],
    power: [[523, 0, 0.07], [659, 0.07, 0.07], [784, 0.14, 0.07], [1047, 0.21, 0.16]],
    score: [[784, 0, 0.07], [1175, 0.07, 0.14]],
    miss: [[523, 0, 0.14], [440, 0.12, 0.14], [349, 0.24, 0.14], [262, 0.36, 0.22]],
    clear: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.3]],
    over: [[392, 0, 0.25, 'triangle'], [330, 0.2, 0.25, 'triangle'], [262, 0.4, 0.25, 'triangle'], [196, 0.6, 0.45, 'triangle']],
};

const midi = (note) => 440 * 2 ** ((note - 69) / 12);

export function createChiptune({ on, song, volume = 1 }) {
    let audio = null;
    let master = null;
    let timer = null;
    let step = 0;
    let nextTime = 0;
    let enabled = on;
    let current = song;

    function tone(freq, start, length, type = 'square', slide = 1, volume = 0.05) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * slide, start + length);
        gain.gain.setValueAtTime(type === 'triangle' ? volume * 1.6 : volume, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + length);
        osc.connect(gain).connect(master);
        osc.start(start);
        osc.stop(start + length);
    }

    // setTimeout の発火時刻は揺れるため、1音ずつ鳴らすとテンポがよれる。少し先までを AudioContext の時刻で予約する
    function schedule() {
        const { melody, bass, tempo } = current;
        const length = 60 / tempo / 2;
        while (nextTime < audio.currentTime + LOOKAHEAD_SEC) {
            const note = melody[step % melody.length];
            if (note) tone(midi(note), nextTime, length * 1.4, 'square', 1, 0.022);
            if (step % 2 === 0) {
                const root = bass[Math.floor(step / 8) % bass.length];
                tone(midi(root + (step % 4 === 2 ? 12 : 0)), nextTime, length * 1.4, 'triangle', 1, 0.045);
            }
            step += 1;
            nextTime += length;
        }
    }

    function stop() {
        clearInterval(timer);
        timer = null;
    }

    return {
        unlock() {
            if (!audio) {
                audio = new AudioContext();
                master = audio.createGain();
                master.gain.value = enabled ? volume : 0;
                master.connect(audio.destination);
            }
            if (audio.state !== 'running') audio.resume();
        },
        setOn(value) {
            enabled = value;
            if (master) master.gain.value = enabled ? volume : 0;
        },
        play(nextSong = current) {
            const changed = nextSong !== current;
            current = nextSong;
            if (!audio || (timer && !changed)) return;
            stop();
            step = 0;
            nextTime = audio.currentTime + 0.05;
            schedule();
            timer = setInterval(schedule, SCHEDULE_INTERVAL_MS);
        },
        stop,
        sfx(name) {
            if (!audio) return;
            for (const [freq, start, length, type, slide] of SFX[name]) tone(freq, audio.currentTime + start, length, type, slide);
        },
    };
}
