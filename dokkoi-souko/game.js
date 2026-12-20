import { DIRS, boxesOnGoal, isSolved, move, parseLevel, pathTo, rank, stuckBoxes } from './logic.js';
import { LEVELS } from './levels.js';
import { PX, buildSprites } from './sprites.js';

const PROGRESS_KEY = 'dokkoi-souko-progress-v2';
const SOUND_KEY = 'dokkoi-souko-sound';
const STEP_MS = 110;
const WALK_MS = 70;
const REPEAT_DELAY_MS = 260;
const REPEAT_MS = 130;
const SWIPE_PX = 24;
const OPEN_AHEAD = 3;
const MAX_TILE_CSS_PX = 80;

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const ctx = canvas.getContext('2d');
const sprites = buildSprites();

const progress = loadProgress();
let soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
let clearTimer = 0;

const game = {
    index: 0,
    level: null,
    state: null,
    history: [],
    facing: 'down',
    step: 0,
    anim: null,
    queue: [],
    sparks: [],
    cleared: false,
};

function loadProgress() {
    try {
        const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
        if (saved && typeof saved.records === 'object') return saved;
    } catch {}
    return { records: {}, last: 0 };
}

function saveProgress() {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
}

function highestCleared() {
    return Math.max(-1, ...Object.keys(progress.records).map(Number));
}

function isOpen(index) {
    return index <= highestCleared() + OPEN_AHEAD;
}

function firstUncleared() {
    const i = LEVELS.findIndex((_, n) => !progress.records[n]);
    return i < 0 ? 0 : i;
}

function loadLevel(index) {
    clearTimeout(clearTimer);
    const { level, state } = parseLevel(LEVELS[index].map);
    Object.assign(game, {
        index,
        level,
        state,
        history: [],
        facing: 'down',
        anim: null,
        queue: [],
        sparks: [],
        cleared: false,
    });
    progress.last = index;
    saveProgress();
    hideToast();
    updateHud();
}

function updateHud() {
    $('stage-no').textContent = String(game.index + 1).padStart(2, '0');
    $('moves').textContent = game.state.moves;
    $('pushes').textContent = game.state.pushes;
    $('goals').textContent = `${boxesOnGoal(game.level, game.state)}/${game.level.goals.size}`;
}


let audio = null;
function audioContext() {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    return audio;
}

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

function tone(freq, duration, { type = 'square', gain = 0.05, slide = 0, at = 0 } = {}) {
    if (!soundOn) return;
    const ac = audioContext();
    const t = (at || ac.currentTime) + 0.005;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(freq + slide, t + duration);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
}

const sfx = {
    step: () => tone(330, 0.03, { gain: 0.025 }),
    push: () => tone(130, 0.09, { slide: -40, gain: 0.06 }),
    bump: () => tone(70, 0.08, { type: 'triangle', gain: 0.2 }),
    undo: () => tone(700, 0.06, { slide: -300, gain: 0.03 }),
    goal: () => [988, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.12, { gain: 0.04 }), i * 70)),
    clear: () =>
        [72, 76, 79, 84, 79, 84].forEach((n, i) =>
            setTimeout(() => tone(midi(n), i === 5 ? 0.5 : 0.12, { gain: 0.05 }), i * 110),
        ),
};

const MELODY_EIGHTHS = [
    [76, 2], [79, 2], [81, 2], [79, 2],
    [76, 1], [74, 1], [72, 2], [74, 2], [null, 2],
    [76, 2], [76, 1], [79, 1], [81, 2], [84, 2],
    [79, 6], [null, 2],
    [81, 2], [84, 2], [86, 2], [84, 2],
    [81, 1], [79, 1], [76, 2], [79, 2], [null, 2],
    [81, 2], [79, 1], [76, 1], [74, 2], [76, 2],
    [72, 6], [null, 2],
];
const BASS_ROOTS = [48, 43, 48, 43, 41, 48, 43, 48];
const EIGHTH = 60 / 150 / 2;

const bgm = { timer: null, nextTime: 0, melodyAt: 0, noteIndex: 0, eighth: 0 };

function scheduleBgm() {
    const ac = audioContext();
    while (bgm.nextTime < ac.currentTime + 0.25) {
        const bar = Math.floor(bgm.eighth / 8) % BASS_ROOTS.length;
        const root = BASS_ROOTS[bar] + (bgm.eighth % 2 ? 12 : 0);
        tone(midi(root), EIGHTH * 0.9, { type: 'triangle', gain: 0.07, at: bgm.nextTime });
        if (bgm.eighth === bgm.melodyAt) {
            const [note, len] = MELODY_EIGHTHS[bgm.noteIndex];
            if (note) tone(midi(note), EIGHTH * len * 0.85, { gain: 0.025, at: bgm.nextTime });
            bgm.melodyAt += len;
            bgm.noteIndex = (bgm.noteIndex + 1) % MELODY_EIGHTHS.length;
        }
        bgm.eighth++;
        bgm.nextTime += EIGHTH;
    }
}

function startBgm() {
    if (!soundOn || bgm.timer) return;
    Object.assign(bgm, { nextTime: audioContext().currentTime + 0.1, melodyAt: 0, noteIndex: 0, eighth: 0 });
    bgm.timer = setInterval(scheduleBgm, 60);
}

function stopBgm() {
    clearInterval(bgm.timer);
    bgm.timer = null;
}

function renderSound() {
    $('sound').setAttribute('aria-pressed', String(soundOn));
}


function busy() {
    return game.anim || game.cleared || !$('title-screen').hidden || !$('select-screen').hidden;
}

function tryMove(dir) {
    if (game.cleared) return false;
    game.facing = dir;
    const next = move(game.level, game.state, dir);
    if (!next) {
        sfx.bump();
        game.queue = [];
        return false;
    }
    const { pushed, ...state } = next;
    game.history.push(game.state);
    game.anim = {
        start: performance.now(),
        duration: game.queue.length ? WALK_MS : STEP_MS,
        from: game.state.player,
        to: state.player,
        pushed,
    };
    game.step ^= 1;
    game.state = state;
    if (pushed) sfx.push();
    else sfx.step();
    updateHud();
    return true;
}

function finishMove() {
    const { pushed } = game.anim;
    game.anim = null;
    if (pushed && game.level.goals.has(pushed.to)) {
        sfx.goal();
        burst(pushed.to);
    }
    if (isSolved(game.level, game.state)) {
        game.queue = [];
        onClear();
        return;
    }
    if (pushed && stuckBoxes(game.level, game.state).includes(pushed.to)) {
        showToast('その にもつは もう うごかせない… 「もどす」で やりなおそう');
    }
    const dir = game.queue.shift();
    if (dir) tryMove(dir);
}

function input(dir) {
    if (busy()) {
        if (game.anim && !game.queue.length) game.queue.push(dir);
        return;
    }
    hideToast();
    tryMove(dir);
}

function undo() {
    if (game.cleared || !game.history.length) return;
    game.queue = [];
    game.anim = null;
    game.state = game.history.pop();
    sfx.undo();
    hideToast();
    updateHud();
}

function retry() {
    if (!game.history.length) return;
    sfx.undo();
    loadLevel(game.index);
}

function walkTo(cell) {
    if (busy() || cell < 0) return;
    const { level, state } = game;
    for (const [dir] of Object.entries(DIRS)) {
        const next = move(level, state, dir);
        if (next?.pushed?.from === cell) {
            tryMove(dir);
            return;
        }
    }
    const path = pathTo(level, state, cell);
    if (!path?.length) return;
    game.queue = path.slice(1);
    tryMove(path[0]);
}


function onClear() {
    game.cleared = true;
    sfx.clear();
    const { moves, pushes } = game.state;
    const best = LEVELS[game.index].best;
    const prev = progress.records[game.index];
    if (!prev || pushes < prev.pushes || (pushes === prev.pushes && moves < prev.moves)) {
        progress.records[game.index] = { moves, pushes };
    }
    saveProgress();
    const stars = rank(pushes, best);
    clearTimer = setTimeout(() => {
        $('clear-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stars ? '' : 'off'}">★</span>`).join('');
        const tip = stars === 3 ? 'さいしょうの おしかず！ おみごと！' : `${best}かい で とける みちも あるよ`;
        $('clear-text').innerHTML = `ほすう ${moves} ・ おした ${pushes}<br>${tip}`;
        const last = game.index === LEVELS.length - 1;
        $('next').textContent = last ? 'ステージ セレクト' : 'つぎへ ▶';
        $('clear-screen').hidden = false;
        $('next').focus();
    }, 700);
}

function goNext() {
    $('clear-screen').hidden = true;
    if (game.index === LEVELS.length - 1) {
        openSelect();
        return;
    }
    loadLevel(game.index + 1);
}


function openSelect() {
    clearTimeout(clearTimer);
    const grid = $('stage-grid');
    grid.innerHTML = '';
    const next = firstUncleared();
    LEVELS.forEach((lv, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        const rec = progress.records[i];
        const stars = rec ? '★'.repeat(rank(rec.pushes, lv.best)) : '';
        b.innerHTML = `${String(i + 1).padStart(2, '0')}<small>${isOpen(i) ? stars || '&nbsp;' : '🔒'}</small>`;
        b.disabled = !isOpen(i);
        if (rec) b.classList.add('cleared');
        if (i === next) b.classList.add('next');
        b.addEventListener('click', () => {
            $('select-screen').hidden = true;
            $('title-screen').hidden = true;
            startBgm();
            loadLevel(i);
        });
        grid.append(b);
    });
    $('clear-screen').hidden = true;
    $('select-screen').hidden = false;
    grid.querySelector('.next, button:not(:disabled)')?.focus();
}

let toastTimer = 0;
function showToast(text) {
    const t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 4000);
}

function hideToast() {
    $('toast').hidden = true;
}

function burst(cell) {
    const now = performance.now();
    for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10;
        game.sparks.push({ cell, a, start: now });
    }
}


const view = { scale: 1, ox: 0, oy: 0 };

function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
}

function layout() {
    const { width, height } = game.level;
    const dpr = canvas.width / canvas.getBoundingClientRect().width;
    const pad = 8 * dpr;
    const fit = Math.min(
        (canvas.width - pad * 2) / (width * PX),
        (canvas.height - pad * 2) / (height * PX),
        (MAX_TILE_CSS_PX * dpr) / PX,
    );
    view.scale = fit >= 1 ? Math.floor(fit) : fit;
    const size = PX * view.scale;
    view.ox = Math.round((canvas.width - width * size) / 2);
    view.oy = Math.round((canvas.height - height * size) / 2);
}

function cellXY(i) {
    const w = game.level.width;
    return [i % w, Math.floor(i / w)];
}

function drawTile(img, x, y) {
    const size = PX * view.scale;
    ctx.drawImage(img, Math.round(view.ox + x * size), Math.round(view.oy + y * size), Math.ceil(size), Math.ceil(size));
}

function lerpCell(from, to, t) {
    const [fx, fy] = cellXY(from);
    const [tx, ty] = cellXY(to);
    return [fx + (tx - fx) * t, fy + (ty - fy) * t];
}

function draw(now) {
    if (game.anim && now - game.anim.start >= game.anim.duration) finishMove();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!game.level) return;
    layout();
    const { level, state, anim } = game;
    const t = anim ? Math.min(1, (now - anim.start) / anim.duration) : 1;
    const twinkle = Math.floor(now / 400) % 2 ? sprites.goal : sprites.goalDim;

    for (const i of level.floor) {
        const [x, y] = cellXY(i);
        drawTile(level.goals.has(i) ? twinkle : sprites.floor, x, y);
    }
    for (const i of level.walls) {
        const [x, y] = cellXY(i);
        drawTile(sprites.wall, x, y);
    }
    for (const b of state.boxes) {
        const moving = anim?.pushed?.to === b;
        const [x, y] = moving ? lerpCell(anim.pushed.from, b, t) : cellXY(b);
        const done = level.goals.has(b) && (!moving || t === 1);
        drawTile(done ? sprites.boxDone : sprites.box, x, y);
    }
    const [px, py] = anim ? lerpCell(anim.from, anim.to, t) : cellXY(state.player);
    const bob = anim && t < 0.5 ? -1 / PX : 0;
    drawTile(sprites.heroes[`${game.facing}${game.step}`], px, py + bob);

    drawSparks(now);
}

function drawSparks(now) {
    const size = PX * view.scale;
    game.sparks = game.sparks.filter((s) => now - s.start < 450);
    ctx.fillStyle = '#fcfc9c';
    for (const s of game.sparks) {
        const k = (now - s.start) / 450;
        const [x, y] = cellXY(s.cell);
        const r = size * (0.3 + k * 0.6);
        const dot = Math.max(2, Math.round(view.scale * 2 * (1 - k)));
        ctx.fillRect(
            Math.round(view.ox + (x + 0.5) * size + Math.cos(s.a) * r - dot / 2),
            Math.round(view.oy + (y + 0.5) * size + Math.sin(s.a) * r - dot / 2),
            dot,
            dot,
        );
    }
}

function loop(now) {
    draw(now);
    requestAnimationFrame(loop);
}


const KEYS = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
};

document.addEventListener('keydown', (e) => {
    const overlayOpen = !$('title-screen').hidden || !$('select-screen').hidden || !$('clear-screen').hidden;
    if (overlayOpen) return;
    const dir = KEYS[e.key];
    if (dir) {
        e.preventDefault();
        input(dir);
    } else if (e.key === 'z' || e.key === 'Backspace') {
        e.preventDefault();
        undo();
    } else if (e.key === 'r') {
        retry();
    } else if (e.key === 'Escape') {
        openSelect();
    }
});

for (const btn of document.querySelectorAll('.dpad button')) {
    let timer = 0;
    const stop = () => {
        clearTimeout(timer);
        btn.classList.remove('held');
    };
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        btn.classList.add('held');
        input(btn.dataset.dir);
        const repeat = () => {
            input(btn.dataset.dir);
            timer = setTimeout(repeat, REPEAT_MS);
        };
        timer = setTimeout(repeat, REPEAT_DELAY_MS);
    });
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
}

let touch = null;
canvas.addEventListener('pointerdown', (e) => {
    touch = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
    if (!touch) return;
    const dx = e.clientX - touch.x;
    const dy = e.clientY - touch.y;
    touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE_PX) {
        input(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
        return;
    }
    const rect = canvas.getBoundingClientRect();
    const size = PX * view.scale;
    const x = Math.floor(((e.clientX - rect.left) * (canvas.width / rect.width) - view.ox) / size);
    const y = Math.floor(((e.clientY - rect.top) * (canvas.height / rect.height) - view.oy) / size);
    const { width, height } = game.level;
    walkTo(x >= 0 && y >= 0 && x < width && y < height ? y * width + x : -1);
});

$('undo').addEventListener('click', undo);
$('retry').addEventListener('click', retry);
$('menu').addEventListener('click', openSelect);
$('sound').addEventListener('click', () => {
    soundOn = !soundOn;
    localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
    renderSound();
    if (soundOn) startBgm();
    else stopBgm();
});
$('start').addEventListener('click', () => {
    $('title-screen').hidden = true;
    startBgm();
    loadLevel(progress.records[progress.last] ? firstUncleared() : progress.last);
});
$('open-select').addEventListener('click', () => {
    $('title-screen').hidden = true;
    openSelect();
});
$('close-select').addEventListener('click', () => {
    $('select-screen').hidden = true;
    if (!game.cleared) return;
    loadLevel(game.index);
});
$('next').addEventListener('click', goNext);
$('again').addEventListener('click', () => {
    $('clear-screen').hidden = true;
    loadLevel(game.index);
});

new ResizeObserver(resize).observe(canvas);
renderSound();
loadLevel(Math.min(progress.last, LEVELS.length - 1));
resize();
requestAnimationFrame(loop);
$('start').focus();
