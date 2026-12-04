import { createBgm } from './bgm.js';
import { HEIGHT, WIDTH, createWorld, loadStage, step, stickDirs } from './logic.js';
import { drawEnemy, drawFrog, drawFruit, render } from './render.js';

const SOUND_KEY = 'awa-kero:sound';
const HI_KEY = 'awa-kero:hi';
const RESTART_GUARD_MS = 1000;
const MAX_DT = 1 / 30;

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const ctx = canvas.getContext('2d');
const overlay = $('overlay');
const toast = $('toast');

const storage = {
    get(key, fallback) {
        try {
            return localStorage.getItem(key) ?? fallback;
        } catch {
            return fallback;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, String(value));
        } catch {}
    },
};

let phase = 'title';
let world = createWorld();
let hi = Number(storage.get(HI_KEY, 0));
let fx = [];
let overAt = 0;
const view = { s: 1, ox: 0, oy: 0 };
const held = { left: false, right: false, jump: false, fire: false };
const stickHeld = { left: false, right: false, up: false };
let jumpPressed = false;

function updateHud() {
    $('score').textContent = world.score;
    $('hi').textContent = Math.max(hi, world.score);
    $('stage-no').textContent = world.stage + 1;
    $('lives').textContent = '♥'.repeat(Math.min(world.lives, 6));
}

function showToast(text) {
    toast.textContent = text;
    toast.classList.remove('show');
    void toast.offsetWidth;
    toast.classList.add('show');
}

function burst(x, y, color, count, speed = 60) {
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.6);
        fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.6, life: 1, color });
    }
}

const floatText = (x, y, text, color = '#ffe14a') => fx.push({ x, y, vx: 0, vy: -20, life: 1.2, text, color });

function onEvent(e) {
    switch (e.type) {
        case 'jump':
            return sfx.jump();
        case 'bounce':
            return sfx.bounce();
        case 'shoot':
            return sfx.shoot();
        case 'trap':
            burst(e.x, e.y, '#bfffe0', 6, 40);
            return sfx.trap();
        case 'pop':
            for (const b of e.bubbles) burst(b.x, b.y, '#dfffee', 6, 50);
            if (e.trapped > 0) floatText(e.x, e.y - 10, e.score);
            if (e.trapped >= 2) showToast(`${e.trapped}ひき まとめて！`);
            return sfx.pop(e.trapped);
        case 'fizz':
            burst(e.x, e.y, '#bfffe0', 4, 20);
            return;
        case 'escape':
            burst(e.x, e.y, '#ff8a8a', 8, 50);
            return sfx.escape();
        case 'collect':
            floatText(e.x, e.y, e.score, '#fff');
            return sfx.collect();
        case 'die':
            burst(e.x, e.y, '#7cff8a', 14, 80);
            return sfx.die();
        case 'hurry':
            showToast('いそいで！');
            return sfx.hurry();
        case 'ghost':
            showToast('おばけが きた！');
            return sfx.hurry();
        case 'clear':
            showToast('ステージ クリア！');
            return sfx.clear();
        case 'extend':
            showToast('のこり +1');
            return sfx.clear();
        case 'over':
            return gameOver();
    }
}

function gameOver() {
    phase = 'over';
    overAt = performance.now();
    bgm?.stop();
    sfx.over();
    const record = world.score > hi;
    if (record) {
        hi = world.score;
        storage.set(HI_KEY, hi);
    }
    updateHud();
    showOverlay(record ? 'ハイスコア！' : 'ゲームオーバー', `スコア <b>${world.score}</b><br>ステージ <b>${world.stage + 1}</b> まで いけたよ`, 'もういちど');
}

function update(dt) {
    const input = {
        left: held.left || stickHeld.left,
        right: held.right || stickHeld.right,
        jump: held.jump || stickHeld.up,
        fire: held.fire,
        jumpPressed,
    };
    jumpPressed = false;
    const events = step(world, input, dt);
    events.forEach(onEvent);
    if (world.status === 'next') {
        loadStage(world, world.stage + 1);
        fx = [];
    }
    for (const f of fx) {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.life -= dt * 1.6;
    }
    fx = fx.filter((f) => f.life > 0);
    updateHud();
}

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    const hudH = 44 * dpr;
    view.s = Math.min(canvas.width / WIDTH, (canvas.height - hudH) / HEIGHT);
    view.ox = (canvas.width - WIDTH * view.s) / 2;
    view.oy = hudH + (canvas.height - hudH - HEIGHT * view.s) / 2;
}

function drawHero() {
    const c = $('hero-art').getContext('2d');
    c.clearRect(0, 0, 160, 60);
    c.setTransform(3, 0, 0, 3, 0, 0);
    drawFrog(c, 2, 4, 1, { blow: true });
    c.fillStyle = 'rgba(160, 255, 210, 0.3)';
    c.strokeStyle = 'rgba(190, 255, 225, 0.9)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.arc(26, 10, 7, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    drawEnemy(c, 'puni', 21, 4, { scale: 0.8 });
    drawFruit(c, 0, 38, 8);
    drawFruit(c, 4, 46, 6);
    c.setTransform(1, 0, 0, 1, 0, 0);
}

function showOverlay(title, html, button) {
    $('overlay-title').textContent = title;
    $('overlay-text').innerHTML = html;
    $('start').textContent = button;
    for (const el of document.querySelectorAll('.title-only')) el.hidden = phase !== 'title';
    $('pad').classList.add('off');
    overlay.hidden = false;
}


let audio = null;
let bgm = null;
let master = null;
let soundOn = storage.get(SOUND_KEY, '1') === '1';

function ensureAudio() {
    if (audio) return;
    audio = new AudioContext();
    master = audio.createGain();
    master.gain.value = soundOn ? 1 : 0;
    master.connect(audio.destination);
    bgm = createBgm(audio, master);
}

function beep(freq, len, type = 'square', vol = 0.06, delay = 0, slide = 0) {
    if (!audio) return;
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + len);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + len);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + len);
}

const sfx = {
    jump: () => beep(330, 0.14, 'square', 0.04, 0, 2),
    bounce: () => beep(440, 0.16, 'triangle', 0.08, 0, 2.2),
    shoot: () => beep(700, 0.1, 'sine', 0.07, 0, 0.6),
    trap: () => beep(520, 0.2, 'triangle', 0.08, 0, 1.6),
    pop: (n) => {
        beep(900, 0.08, 'square', 0.05, 0, 0.4);
        for (let i = 0; i < n; i++) beep(660 * 2 ** (i * 4 / 12), 0.14, 'triangle', 0.07, 0.05 + i * 0.07);
    },
    escape: () => beep(200, 0.25, 'sawtooth', 0.05, 0, 1.8),
    collect: () => [988, 1319].forEach((f, i) => beep(f, 0.1, 'square', 0.04, i * 0.06)),
    die: () => [523, 440, 349, 262].forEach((f, i) => beep(f, 0.16, 'square', 0.05, i * 0.1)),
    hurry: () => [880, 880, 880].forEach((f, i) => beep(f, 0.08, 'square', 0.05, i * 0.12)),
    clear: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.18, 'triangle', 0.08, i * 0.09)),
    over: () => [392, 330, 262, 196].forEach((f, i) => beep(f, 0.3, 'triangle', 0.08, i * 0.2)),
};

function setSound(on) {
    soundOn = on;
    storage.set(SOUND_KEY, on ? '1' : '0');
    $('sound').setAttribute('aria-pressed', String(on));
    if (master) master.gain.value = on ? 1 : 0;
}


function press(key) {
    if (key === 'jump' && !held.jump) jumpPressed = true;
    held[key] = true;
}

function releaseAll() {
    for (const key of Object.keys(held)) held[key] = false;
    releaseStick();
    for (const b of document.querySelectorAll('.pad .held')) b.classList.remove('held');
}

const KEYS = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'jump',
    KeyW: 'jump',
    KeyZ: 'jump',
    Space: 'jump',
    KeyX: 'fire',
    KeyJ: 'fire',
    ShiftLeft: 'fire',
    ShiftRight: 'fire',
};

addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') return togglePause();
    if ((e.code === 'Enter' || e.code === 'Space') && !overlay.hidden) {
        e.preventDefault();
        // 即座に再開しないのは、ジャンプのつもりで連打したスペースで結果を見る前に次のゲームが始まってしまうため
        if (phase === 'over' && performance.now() - overAt < RESTART_GUARD_MS) return;
        if (!e.repeat) $('start').click();
        return;
    }
    const key = KEYS[e.code];
    if (!key) return;
    e.preventDefault();
    if (!e.repeat) press(key);
});
addEventListener('keyup', (e) => {
    const key = KEYS[e.code];
    if (key) held[key] = false;
});
addEventListener('blur', releaseAll);
addEventListener('contextmenu', (e) => e.preventDefault());

for (const button of document.querySelectorAll('.pad [data-key]')) {
    const key = button.dataset.key;
    button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        button.classList.add('held');
        press(key);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, () => {
            button.classList.remove('held');
            held[key] = false;
        });
    }
}

const stick = $('stick');
const stickKnob = stick.querySelector('.stick-knob');
let stickPointer = null;

function moveStick(e) {
    const rect = stick.getBoundingClientRect();
    const radius = rect.width / 2;
    const dx = e.clientX - (rect.left + radius);
    const dy = e.clientY - (rect.top + radius);
    const dirs = stickDirs(dx, dy, radius);
    if (dirs.up && !stickHeld.up && !held.jump) jumpPressed = true;
    Object.assign(stickHeld, { left: dirs.left, right: dirs.right, up: dirs.up });
    const distance = Math.hypot(dx, dy);
    const k = Math.min(distance, radius * 0.6) / (distance || 1);
    stickKnob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
}

function releaseStick() {
    stickPointer = null;
    Object.assign(stickHeld, { left: false, right: false, up: false });
    stickKnob.style.transform = '';
    stick.classList.remove('held');
}

stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (stickPointer !== null) return;
    stickPointer = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    stick.classList.add('held');
    moveStick(e);
});
stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickPointer) moveStick(e);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(type, (e) => {
        if (e.pointerId === stickPointer) releaseStick();
    });
}

$('sound').addEventListener('click', () => {
    ensureAudio();
    setSound(!soundOn);
});
$('pause').addEventListener('click', () => togglePause());

function togglePause() {
    if (phase === 'play') {
        phase = 'pause';
        releaseAll();
        bgm?.stop();
        showOverlay('ひとやすみ', 'つづきから あそべるよ。', 'つづける');
    } else if (phase === 'pause') {
        resume();
    }
}

function resume() {
    overlay.hidden = true;
    $('pad').classList.remove('off');
    phase = 'play';
    last = performance.now();
    bgm?.start();
}

$('start').addEventListener('click', () => {
    ensureAudio();
    audio.resume();
    if (phase !== 'pause') {
        world = createWorld();
        fx = [];
        releaseAll();
    }
    resume();
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'play') togglePause();
});


let last = performance.now();

function frame(now) {
    // タブ復帰直後などで一度に大きく進めると、体が足場をすり抜けるため上限を設ける
    const dt = Math.min((now - last) / 1000, MAX_DT);
    last = now;
    if (phase === 'play') update(dt);
    render(ctx, world, view, fx);
    requestAnimationFrame(frame);
}

setSound(soundOn);
updateHud();
drawHero();
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
