import { pickChoice } from './logic.js';
import { SCENARIOS } from './scenarios.js';
import { canListen, cancelListening, listen, say, stopListening, stopSpeaking } from './speech.js';

const FAILS_BEFORE_TAP = 2;
const NEXT_DELAY_MS = 900;
const CLEARED_KEY = 'eigoNazotokiCleared';

const $ = (id) => document.getElementById(id);
const el = {
    place: $('place'),
    stars: $('stars'),
    clueCount: $('clue-count'),
    jaToggle: $('ja-toggle'),
    face: $('face'),
    name: $('name'),
    lineEn: $('line-en'),
    lineJa: $('line-ja'),
    prompt: $('prompt'),
    choices: $('choices'),
    mic: $('mic'),
    micLabel: $('mic-label'),
    heard: $('heard'),
    notebook: $('notebook'),
    clues: $('clues'),
    cluesEmpty: $('clues-empty'),
    overlay: $('overlay'),
    panel: $('panel'),
};

let state = null;

const node = () => state.scenario.nodes[state.nodeId];
const portrait = (who) => `<img src="art/people/${who}.png" alt=""><img class="mouth" src="art/people/${who}-talk.png" alt="">`;
const speakerOf = (n) => state.scenario.characters[n.who];
const quiet = () => state && !state.busy && !state.listening;
// ホームや やりなおしの あとに、前の会話の待ち時間が明けて進んでしまわないよう、待つ前と同じ会話の途中かを確かめる
const stillAt = (s, nodeId) => state === s && s.nodeId === nodeId;

function loadCleared() {
    try {
        return new Set(JSON.parse(localStorage.getItem(CLEARED_KEY) ?? '[]'));
    } catch {
        return new Set();
    }
}

function saveCleared(id) {
    const cleared = loadCleared();
    cleared.add(id);
    try {
        localStorage.setItem(CLEARED_KEY, JSON.stringify([...cleared]));
    } catch {}
}

let audio = null;
function chime(notes) {
    try {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        const t = audio.currentTime;
        notes.forEach(([freq, at], i) => {
            const osc = audio.createOscillator();
            const gain = audio.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.12, t + at);
            gain.gain.exponentialRampToValueAtTime(0.001, t + at + 0.35);
            osc.connect(gain).connect(audio.destination);
            osc.start(t + at);
            osc.stop(t + at + 0.4 + i * 0.01);
        });
    } catch {}
}
const sfx = {
    ok: () => chime([[784, 0], [1047, 0.1], [1319, 0.2]]),
    miss: () => chime([[330, 0], [262, 0.12]]),
    clue: () => chime([[1175, 0], [1568, 0.08]]),
};

function showMenu() {
    state = null;
    stopSpeaking();
    cancelListening();
    const cleared = loadCleared();
    el.panel.innerHTML = `
        <h1>えいごで なぞとき</h1>
        <p>みんなに <b>えいごで はなしかけて</b>、なぞを といてね。</p>
        <ol class="howto">
            <li>🔈 あいての えいごを よく きこう</li>
            <li>こたえの カードを おすと おてほんが きけるよ</li>
            <li>🎤 を おして、カードの どれかを こえに だして いおう</li>
        </ol>
        ${canListen ? '' : '<p class="warn">この ブラウザでは こえを きけないので、カードを タップして こたえてね。（Chrome か Safari が おすすめ）</p>'}
        <div class="scenarios">
            ${SCENARIOS.map(
                (s, i) => `
                <button type="button" class="scenario" data-index="${i}">
                    <span class="big" aria-hidden="true">${s.emoji}</span>
                    <span class="title">${s.title}${cleared.has(s.id) ? ' <span class="medal">🏅 クリア</span>' : ''}</span>
                    <span class="lead">${s.lead}</span>
                    <span class="cast">${Object.keys(s.characters).map((who) => `<img src="art/people/${who}.png" alt="">`).join('')}</span>
                </button>`,
            ).join('')}
        </div>
        <p class="credit">イラスト: <a href="https://kenney.nl" target="_blank" rel="noopener">Kenney</a> (CC0)</p>`;
    el.panel.querySelectorAll('.scenario').forEach((b) => b.addEventListener('click', () => start(SCENARIOS[Number(b.dataset.index)])));
    el.overlay.hidden = false;
}

function start(scenario) {
    state = { scenario, nodeId: null, clues: [], stars: 0, turns: 0, fails: 0, busy: false, listening: false };
    el.overlay.hidden = true;
    renderClues();
    el.stars.textContent = '0';
    enter(scenario.start);
}

function enter(id) {
    state.nodeId = id;
    state.fails = 0;
    state.busy = false;
    el.mic.classList.remove('on');
    el.micLabel.textContent = 'おして はなす';
    const n = node();
    if (n.place) {
        const place = state.scenario.places[n.place];
        document.body.dataset.theme = place.theme;
        el.place.textContent = `📍 ${place.ja}`;
    }
    if (n.clue && !state.clues.includes(n.clue)) {
        state.clues.push(n.clue);
        renderClues();
        sfx.clue();
        el.clueCount.parentElement.classList.remove('pop');
        void el.clueCount.offsetWidth;
        el.clueCount.parentElement.classList.add('pop');
    }
    const who = speakerOf(n);
    el.face.innerHTML = portrait(n.who);
    el.name.textContent = who.name;
    el.lineEn.textContent = n.en;
    el.lineJa.textContent = n.ja;
    el.face.classList.remove('talking');
    void el.face.offsetWidth;
    el.face.classList.add('talking');
    el.heard.textContent = '';
    el.heard.className = 'heard';
    renderChoices();
    const spoken = speakLine();
    const s = state;
    if (n.end) spoken.then(() => setTimeout(() => stillAt(s, id) && finish(), 600));
}

let speakingId = 0;
function speakLine(slow = false) {
    const id = ++speakingId;
    el.face.classList.add('speaking');
    // もういちど を押すと前の発話が後から終わるので、最後に始めた発話の終わりでだけ口を閉じる
    return say(node().en, { slow, pitch: speakerOf(node()).pitch ?? 1 }).finally(() => id === speakingId && el.face.classList.remove('speaking'));
}

function renderChoices() {
    const n = node();
    const tapAllowed = !canListen || state.fails >= FAILS_BEFORE_TAP;
    el.choices.innerHTML = '';
    el.mic.hidden = Boolean(n.end) || !canListen;
    el.prompt.hidden = Boolean(n.end);
    el.prompt.textContent = canListen ? '🎤 を おして、どれかを えいごで いってみよう！' : 'どれかを えらんで、こえに だして いってみよう！';
    for (const choice of n.choices ?? []) {
        const li = document.createElement('li');
        li.className = 'choice';
        li.innerHTML = `
            <button type="button" class="sample" aria-label="おてほんを きく">
                <span class="en"></span><span class="ja"></span><span class="ear" aria-hidden="true">🔈</span>
            </button>
            ${tapAllowed ? '<button type="button" class="pick">これにする</button>' : ''}`;
        li.querySelector('.en').textContent = choice.en;
        li.querySelector('.ja').textContent = choice.ja;
        li.querySelector('.sample').addEventListener('click', () => quiet() && say(choice.en, { slow: true }));
        li.querySelector('.pick')?.addEventListener('click', () => choose(choice, false));
        el.choices.append(li);
    }
}

async function choose(choice, spoken) {
    if (state.busy) return;
    cancelListening();
    const s = state;
    const from = s.nodeId;
    s.busy = true;
    s.turns++;
    if (spoken) {
        state.stars++;
        el.stars.textContent = String(state.stars);
        sfx.ok();
    }
    el.choices.querySelectorAll('.choice').forEach((li, i) => li.classList.toggle('chosen', node().choices[i] === choice));
    if (!spoken) await say(choice.en);
    setTimeout(() => stillAt(s, from) && enter(choice.next), spoken ? NEXT_DELAY_MS : 300);
}

async function onMic() {
    if (state.busy) return;
    if (state.listening) {
        stopListening();
        return;
    }
    const s = state;
    const at = s.nodeId;
    s.listening = true;
    el.mic.classList.add('on');
    el.micLabel.textContent = 'きいてるよ…';
    el.heard.textContent = '';
    el.heard.className = 'heard';
    let transcripts = [];
    try {
        transcripts = await listen();
    } catch (e) {
        s.listening = false;
        if (!stillAt(s, at)) return;
        state.fails = FAILS_BEFORE_TAP;
        el.heard.textContent = e.message === 'not-allowed' ? 'マイクが つかえないよ。 カードを えらんで こたえてね。' : 'うまく きけなかったよ。 カードを えらんでも いいよ。';
        renderChoices();
    }
    s.listening = false;
    if (!stillAt(s, at) || s.busy) return;
    el.mic.classList.remove('on');
    el.micLabel.textContent = 'おして はなす';
    if (!transcripts.length && state.fails >= FAILS_BEFORE_TAP) return;

    const index = pickChoice(node().choices, transcripts);
    if (index >= 0) {
        el.heard.textContent = `✨ Great! 「${transcripts[0]}」`;
        el.heard.classList.add('ok');
        choose(node().choices[index], true);
        return;
    }
    state.fails++;
    sfx.miss();
    el.heard.classList.add('miss');
    el.heard.textContent = transcripts.length
        ? `「${transcripts[0]}」に きこえたよ。 もういちど いってみよう！`
        : 'きこえなかったよ。 もうすこし おおきな こえで いってみよう！';
    if (state.fails === FAILS_BEFORE_TAP) {
        el.heard.textContent += ' 「これにする」で えらんでも いいよ。';
        renderChoices();
    }
}

function renderClues() {
    el.clueCount.textContent = String(state.clues.length);
    el.clues.innerHTML = '';
    for (const clue of state.clues) {
        const li = document.createElement('li');
        li.textContent = clue;
        el.clues.append(li);
    }
    el.cluesEmpty.hidden = state.clues.length > 0;
}

function finish() {
    const { scenario, stars, turns } = state;
    const end = node().end;
    saveCleared(scenario.id);
    const rate = turns ? stars / turns : 0;
    const praise = rate >= 0.8 ? 'えいごの たつじん！' : rate >= 0.5 ? 'とっても じょうず！' : 'つぎは もっと こえに だしてみよう！';
    el.panel.innerHTML = `
        <div class="big" aria-hidden="true">${end.emoji}</div>
        <h1>${end.title}</h1>
        <p class="score">えいごで はなせた かず<br><b>⭐ ${stars}</b> / ${turns}</p>
        <p>${praise}</p>
        <div class="buttons">
            <button type="button" class="primary" id="again">もういちど</button>
            <button type="button" class="secondary" id="menu">ほかの おはなし</button>
        </div>`;
    $('again').addEventListener('click', () => start(scenario));
    $('menu').addEventListener('click', showMenu);
    el.overlay.hidden = false;
}

el.mic.addEventListener('click', onMic);
$('replay').addEventListener('click', () => quiet() && speakLine());
$('replay-slow').addEventListener('click', () => quiet() && speakLine(true));
$('home').addEventListener('click', showMenu);
el.jaToggle.addEventListener('click', () => {
    const on = el.jaToggle.getAttribute('aria-pressed') !== 'true';
    el.jaToggle.setAttribute('aria-pressed', String(on));
    document.body.classList.toggle('no-ja', !on);
});
$('notebook-open').addEventListener('click', () => el.notebook.showModal());
$('notebook-close').addEventListener('click', () => el.notebook.close());

showMenu();
