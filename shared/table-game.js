const STEP_SEC = 60 / 104 / 2;
const LOOKAHEAD_SEC = 0.12;
const SCHEDULE_INTERVAL_MS = 25;
const BASS_PATTERN = [0, 12, 7, 12];

export const CPU_MODES = [
    { id: 'easy', label: 'CPU よわい' },
    { id: 'normal', label: 'CPU ふつう' },
    { id: 'hard', label: 'CPU つよい' },
    { id: 'pvp', label: 'ふたりで' },
];

const load = (key) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const save = (key, value) => {
    try {
        localStorage.setItem(key, value);
    } catch {}
};

export function el(tag, className = '', html = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (html) node.innerHTML = html;
    if (tag === 'button') node.type = 'button';
    return node;
}

function createSound({ melody, bass }) {
    let audio = null;
    let timer = null;
    let step = 0;
    let nextTime = 0;

    function context() {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state === 'suspended') audio.resume();
        return audio;
    }

    function tone(freq, start, length, type, volume) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + length);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start + length);
    }

    const midi = (note) => 440 * 2 ** ((note - 69) / 12);

    // setTimeout の発火時刻は揺れるため、1音ずつ鳴らすとテンポがよれる。少し先までを AudioContext の時刻で予約する
    function schedule() {
        while (nextTime < audio.currentTime + LOOKAHEAD_SEC) {
            const note = melody[step];
            if (note) tone(midi(note), nextTime, STEP_SEC * 0.85, 'triangle', 0.05);
            const beat = step % 8;
            if (beat % 2 === 0) {
                const root = bass[Math.floor(step / 8) % bass.length];
                tone(midi(root + BASS_PATTERN[beat / 2]), nextTime, STEP_SEC * 1.6, 'triangle', 0.09);
            }
            step = (step + 1) % melody.length;
            nextTime += STEP_SEC;
        }
    }

    function beep(notes, type = 'square') {
        try {
            const now = context().currentTime;
            for (const [freq, start, length] of notes) tone(freq, now + start, length, type, 0.06);
        } catch {}
    }

    return {
        unlock() {
            try {
                context();
            } catch {}
        },
        bgm(on) {
            if (!audio) return;
            if (!on) {
                clearInterval(timer);
                timer = null;
            } else if (!timer) {
                step = 0;
                nextTime = audio.currentTime + 0.05;
                schedule();
                timer = setInterval(schedule, SCHEDULE_INTERVAL_MS);
            }
        },
        sfx: {
            place: () => beep([[520, 0, 0.07]]),
            reply: () => beep([[390, 0, 0.07]]),
            select: () => beep([[700, 0, 0.04]], 'triangle'),
            match: () => beep([[659, 0, 0.08], [880, 0.08, 0.16]]),
            miss: () => beep([[294, 0, 0.12]], 'triangle'),
            win: () => beep([[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.3]]),
            lose: () => beep([[392, 0, 0.15], [330, 0.15, 0.15], [262, 0.3, 0.35]], 'triangle'),
            draw: () => beep([[523, 0, 0.12], [523, 0.15, 0.2]], 'triangle'),
        },
    };
}

export function createTable({ key, title, modes, defaultMode, players = [], help, bgm, onStart }) {
    const app = document.querySelector('.app');
    app.append(el('h1', '', title));

    const saved = load(`${key}Mode`);
    let mode = modes.some(({ id }) => id === saved) ? saved : defaultMode;
    const modeRow = el('div', 'modes');
    modeRow.setAttribute('role', 'radiogroup');
    modeRow.setAttribute('aria-label', 'あそびかたを えらぶ');
    const modeButtons = modes.map(({ id, label }) => {
        const button = el('button', '', label);
        button.setAttribute('role', 'radio');
        button.addEventListener('click', () => {
            if (id === mode) return;
            mode = id;
            save(`${key}Mode`, mode);
            reset();
        });
        modeRow.append(button);
        return { id, button };
    });
    app.append(modeRow);

    const panels = new Map();
    if (players.length) {
        const row = el('div', 'score');
        const columns = [players[0], { id: 'draw', mark: '－', name: () => 'ひきわけ' }, players[1]];
        for (const { id, mark, name } of columns) {
            const panel = el('div', `player ${id}`, `<span class="mark">${mark}</span><span class="name"></span><b>0</b>`);
            panels.set(id, { panel, name, nameEl: panel.querySelector('.name'), scoreEl: panel.querySelector('b'), score: 0 });
            row.append(panel);
        }
        app.append(row);
    }

    const message = el('p', 'message');
    message.setAttribute('aria-live', 'polite');
    const area = el('div', 'area');
    const actions = el('div', 'actions');
    const again = el('button', 'primary', 'もういちど');
    const resetButton = el('button', 'ghost', 'スコアをリセット');
    const bgmButton = el('button', 'ghost bgm', '♪');
    bgmButton.setAttribute('aria-label', 'BGM');
    actions.append(again, ...(players.length ? [resetButton] : []), bgmButton);
    app.append(message, area, actions, el('details', 'help', `<summary>あそびかた</summary>${help}`));

    const sound = createSound(bgm);
    let bgmOn = load(`${key}Bgm`) !== 'off';
    let playing = false;
    let round = -1;
    const timers = new Set();

    const syncBgm = () => sound.bgm(bgmOn && playing && !document.hidden);

    function newRound() {
        for (const timer of timers) clearTimeout(timer);
        timers.clear();
        round += 1;
        playing = true;
        syncBgm();
        onStart({ mode, round });
    }

    function reset() {
        round = -1;
        for (const { id, button } of modeButtons) button.setAttribute('aria-checked', String(id === mode));
        bgmButton.setAttribute('aria-pressed', String(bgmOn));
        for (const entry of panels.values()) {
            entry.score = 0;
            entry.scoreEl.textContent = 0;
            entry.nameEl.textContent = entry.name(mode);
        }
        newRound();
    }

    again.addEventListener('click', newRound);
    resetButton.addEventListener('click', reset);
    bgmButton.addEventListener('click', () => {
        bgmOn = !bgmOn;
        save(`${key}Bgm`, bgmOn ? 'on' : 'off');
        bgmButton.setAttribute('aria-pressed', String(bgmOn));
        syncBgm();
    });
    // 操作前の再生を許さないブラウザでは AudioContext が停止状態で作られるため、最初の操作の種類を問わず再開する
    for (const type of ['pointerdown', 'touchend', 'keydown', 'click']) {
        document.addEventListener(type, () => {
            sound.unlock();
            syncBgm();
        });
    }
    document.addEventListener('visibilitychange', syncBgm);

    const say = (text, strong = false) => {
        message.textContent = text;
        message.className = strong ? 'message win' : 'message';
    };
    const turn = (id) => {
        for (const [key, { panel }] of panels) panel.classList.toggle('turn', key === id);
    };

    return {
        area,
        sfx: sound.sfx,
        start: reset,
        say,
        turn,
        // 「もういちど」のあとに前の回の CPU の手が打たれないよう、予約は必ずここを通して回の始まりで消す
        after(ms, run) {
            const timer = setTimeout(() => {
                timers.delete(timer);
                run();
            }, ms);
            timers.add(timer);
        },
        finish(text, sfxName, scoreId = null) {
            playing = false;
            syncBgm();
            turn(null);
            say(text, true);
            sound.sfx[sfxName]();
            const entry = panels.get(scoreId);
            if (entry) {
                entry.score += 1;
                entry.scoreEl.textContent = entry.score;
            }
        },
    };
}
