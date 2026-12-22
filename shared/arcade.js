import { createChiptune } from './chiptune.js';
import { store } from './store.js';

const STEP = 1 / 60;
const MAX_CATCH_UP = 0.1;
const SWIPE_PX = 14;
const RESTART_GUARD_MS = 700;

const KEY_DIRS = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
const ACTION_KEYS = new Set(['Space', 'KeyZ', 'KeyX']);

const MARKUP = `
<div class="hud">
    <div><span>SCORE</span><b data-ui="score">0</b></div>
    <div><span>HI</span><b data-ui="hi">0</b></div>
    <div><span>STAGE</span><b data-ui="stage">1</b></div>
    <b data-ui="lives" class="lives" aria-label="のこり"></b>
    <button type="button" data-ui="pause" aria-label="いちじていし">⏸</button>
    <button type="button" data-ui="sound" aria-label="おと">♪</button>
</div>
<div class="stage" data-ui="stage-box"><canvas></canvas><div class="toast" data-ui="toast" aria-live="polite"></div></div>
<div class="pad" data-ui="pad">
    <div class="stick" data-ui="stick" aria-label="いどう レバー"><i></i></div>
    <button type="button" class="action" data-ui="action"></button>
</div>
<div class="overlay" data-ui="overlay"><div class="panel">
    <h1 data-ui="title"></h1>
    <canvas class="hero" data-ui="hero" width="288" height="96" aria-hidden="true"></canvas>
    <div data-ui="text"></div>
    <button type="button" class="start" data-ui="start"></button>
</div></div>`;

export const directionOf = (dx, dy, min) => {
    if (Math.hypot(dx, dy) < min) return null;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
};

export function createArcade({ key, title, intro, width, height, control, sticky = false, action, song, createWorld, step, draw, drawHero, onEvent }) {
    const app = document.querySelector('.app');
    app.classList.add(`control-${control}`);
    app.innerHTML = MARKUP;
    const ui = Object.fromEntries([...app.querySelectorAll('[data-ui]')].map((node) => [node.dataset.ui, node]));
    const canvas = app.querySelector('.stage canvas');
    const ctx = canvas.getContext('2d');

    let world = createWorld();
    let phase = 'title';
    let phaseAt = 0;
    let hi = Number(store.get(`${key}:hi`, 0));
    let soundOn = store.get(`${key}:sound`, '1') === '1';
    let effects = [];
    let shake = 0;
    let clock = 0;
    const sound = createChiptune({ on: soundOn, song });

    const heldKeys = [];
    let touchDir = null;
    let actionHeld = false;
    let actionPressed = false;
    let pointerX = null;

    const stageApi = {
        sfx: sound.sfx,
        toast(text) {
            ui.toast.textContent = text;
            ui.toast.classList.remove('show');
            void ui.toast.offsetWidth;
            ui.toast.classList.add('show');
        },
        burst(x, y, color, count = 10, speed = width / 4) {
            for (let i = 0; i < count; i++) {
                const angle = Math.random() * Math.PI * 2;
                const v = speed * (0.3 + Math.random() * 0.7);
                effects.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life: 1, color });
            }
        },
        text: (x, y, text, color = '#ffe14a') => effects.push({ x, y, vx: 0, vy: -height / 14, life: 1.3, text, color }),
        halt: () => { touchDir = null; },
        shake: (amount) => { shake = Math.max(shake, amount); },
    };

    function updateHud() {
        ui.score.textContent = world.score;
        ui.hi.textContent = Math.max(hi, world.score);
        ui.stage.textContent = world.stage + 1;
        ui.lives.textContent = '♥'.repeat(Math.max(0, Math.min(world.lives, 5)));
    }

    function showOverlay(heading, html, button) {
        ui.title.textContent = heading;
        ui.text.innerHTML = html;
        ui.start.textContent = button;
        ui.overlay.hidden = false;
    }

    function releaseAll() {
        heldKeys.length = 0;
        actionHeld = false;
        actionPressed = false;
        releaseTouch(true);
    }

    function setPhase(next) {
        phase = next;
        phaseAt = performance.now();
        app.dataset.phase = next;
        if (next === 'play') sound.play();
        else sound.stop();
    }

    const saveHi = () => {
        if (world.score > Number(store.get(`${key}:hi`, 0))) store.set(`${key}:hi`, world.score);
    };

    function finish() {
        setPhase('over');
        sound.sfx('over');
        saveHi();
        const record = world.score > hi;
        hi = Math.max(hi, world.score);
        showOverlay(record ? 'ハイスコア！' : 'ゲームオーバー', `<p>スコア <b>${world.score}</b><br>ステージ <b>${world.stage + 1}</b> まで いけたよ</p>`, 'もういちど');
    }

    function pause() {
        if (phase !== 'play') return;
        setPhase('pause');
        saveHi();
        releaseAll();
        showOverlay('ひとやすみ', '<p>つづきから あそべるよ。</p>', 'つづける');
    }

    function start() {
        if (phase === 'over' && performance.now() - phaseAt < RESTART_GUARD_MS) return;
        sound.unlock();
        if (phase !== 'pause') {
            world = createWorld();
            effects = [];
            releaseAll();
            sound.sfx('start');
        }
        ui.overlay.hidden = true;
        setPhase('play');
        updateHud();
        resize();
    }

    function tick() {
        const input = { dir: heldKeys.at(-1) ?? touchDir, action: actionHeld, pressed: actionPressed, pointerX };
        actionPressed = false;
        for (const event of step(world, input, STEP)) onEvent(event, stageApi, world);
        clock += STEP;
        if (world.status === 'over') finish();
    }

    function resize() {
        const box = ui['stage-box'].getBoundingClientRect();
        const scale = Math.min(box.width / width, box.height / height);
        const dpr = Math.min(devicePixelRatio || 1, 2);
        canvas.style.width = `${width * scale}px`;
        canvas.style.height = `${height * scale}px`;
        canvas.width = Math.max(1, Math.round(width * scale * dpr));
        canvas.height = Math.max(1, Math.round(height * scale * dpr));
    }

    function render(dt) {
        const scale = canvas.width / width;
        shake = Math.max(0, shake - dt * 12);
        ctx.setTransform(scale, 0, 0, scale, (Math.random() - 0.5) * shake * scale, (Math.random() - 0.5) * shake * scale);
        draw(ctx, world, clock);
        for (const e of effects) {
            ctx.globalAlpha = Math.min(1, e.life);
            ctx.fillStyle = e.color;
            if (e.text === undefined) ctx.fillRect(e.x - width / 160, e.y - width / 160, width / 80, width / 80);
            else {
                ctx.font = `900 ${width / 20}px system-ui`;
                ctx.textAlign = 'center';
                ctx.strokeStyle = '#1b1730';
                ctx.lineWidth = width / 90;
                ctx.strokeText(e.text, e.x, e.y);
                ctx.fillText(e.text, e.x, e.y);
            }
        }
        ctx.globalAlpha = 1;
    }

    let last = performance.now();
    let pending = 0;
    function frame(now) {
        const dt = Math.min((now - last) / 1000, MAX_CATCH_UP);
        last = now;
        if (phase === 'play') {
            pending += dt;
            while (pending >= STEP && phase === 'play') {
                pending -= STEP;
                tick();
            }
            updateHud();
        }
        for (const e of effects) {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            e.life -= dt * 1.6;
        }
        effects = effects.filter((e) => e.life > 0);
        render(dt);
        requestAnimationFrame(frame);
    }

    const pressAction = () => {
        actionHeld = true;
        actionPressed = true;
    };

    addEventListener('keydown', (e) => {
        if (e.code === 'KeyP' || e.code === 'Escape') return phase === 'pause' ? start() : pause();
        if (!ui.overlay.hidden) {
            if (e.code !== 'Enter' && e.code !== 'Space') return;
            e.preventDefault();
            if (!e.repeat) start();
            return;
        }
        const dir = KEY_DIRS[e.code];
        if (!dir && !ACTION_KEYS.has(e.code)) return;
        e.preventDefault();
        if (e.repeat) return;
        if (dir) {
            heldKeys.push(dir);
            if (sticky) touchDir = dir;
        } else pressAction();
    });
    addEventListener('keyup', (e) => {
        const index = heldKeys.lastIndexOf(KEY_DIRS[e.code]);
        if (index >= 0) heldKeys.splice(index, 1);
        if (ACTION_KEYS.has(e.code)) actionHeld = false;
    });
    addEventListener('blur', releaseAll);
    addEventListener('contextmenu', (e) => e.preventDefault());

    const surface = control === 'dpad' ? ui.stick : app;
    const knob = ui.stick.querySelector('i');
    let pointer = null;
    let origin = null;

    function releaseTouch(force = false) {
        pointer = null;
        if (!sticky || force) touchDir = null;
        knob.style.transform = '';
    }

    function movePointer(e) {
        if (control === 'drag') {
            const rect = canvas.getBoundingClientRect();
            pointerX = ((e.clientX - rect.left) / rect.width) * width;
            return;
        }
        const dx = e.clientX - origin.x;
        const dy = e.clientY - origin.y;
        const dir = directionOf(dx, dy, SWIPE_PX);
        if (control === 'dpad') {
            touchDir = dir;
            const reach = Math.min(Math.hypot(dx, dy), 34) / (Math.hypot(dx, dy) || 1);
            knob.style.transform = `translate(${dx * reach}px, ${dy * reach}px)`;
        } else if (dir) {
            touchDir = dir;
            // 始点を固定しないのは、長くなぞった後に少し戻しただけでは向きが変わらず、切り返しが遅れるため
            origin = { x: e.clientX, y: e.clientY };
        }
    }

    surface.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, .overlay')) return;
        e.preventDefault();
        if (pointer !== null) return;
        pointer = e.pointerId;
        surface.setPointerCapture(e.pointerId);
        const rect = ui.stick.getBoundingClientRect();
        origin = control === 'dpad' ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: e.clientX, y: e.clientY };
        movePointer(e);
        if (control === 'drag') pressAction();
    });
    surface.addEventListener('pointermove', (e) => {
        if (e.pointerId === pointer || (control === 'drag' && e.pointerType === 'mouse')) movePointer(e);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        surface.addEventListener(type, (e) => {
            if (e.pointerId !== pointer) return;
            if (control === 'drag') actionHeld = false;
            releaseTouch();
        });
        ui.action.addEventListener(type, () => { actionHeld = false; });
    }
    ui.action.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        ui.action.setPointerCapture(e.pointerId);
        pressAction();
    });

    const showSound = () => ui.sound.setAttribute('aria-pressed', String(soundOn));
    ui.sound.addEventListener('click', () => {
        soundOn = !soundOn;
        store.set(`${key}:sound`, soundOn ? '1' : '0');
        sound.unlock();
        sound.setOn(soundOn);
        showSound();
    });
    ui.pause.addEventListener('click', pause);
    ui.start.addEventListener('click', start);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) pause();
    });

    ui.action.hidden = !action;
    ui.action.textContent = action ?? '';
    showSound();
    updateHud();
    showOverlay(title, intro, 'あそぶ');
    app.dataset.phase = 'title';
    const hero = ui.hero.getContext('2d');
    drawHero(hero);
    new ResizeObserver(resize).observe(ui['stage-box']);
    resize();
    requestAnimationFrame(frame);
}
