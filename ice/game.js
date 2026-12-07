import {
    SHOTS_PER_GAME,
    advance,
    buildRound,
    gaugePeriod,
    gaugeValue,
    hasFallen,
    judge,
    launchSpeed,
    shotScore,
    speedBonus,
} from './logic.js';

const HI_KEY = 'ice-giri-hi';
const SOUND_KEY = 'ice-giri-sound';
const VIEW_METERS = 14;
const GRAVITY = 18;

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const ctx = canvas.getContext('2d');
const actionButton = $('action');
const gaugeEl = $('gauge');
const gaugeMarker = $('gauge-marker');
const toast = $('toast');
const overlay = $('overlay');

let hi = Number(localStorage.getItem(HI_KEY)) || 0;
let soundOn = localStorage.getItem(SOUND_KEY) !== 'off';

const game = {
    phase: 'title',
    shotIndex: 0,
    total: 0,
    history: [],
    round: buildRound(0),
    gaugeStart: 0,
    power: 0,
    slide: { x: 0, v: 0, braking: false },
    fall: null,
    cameraX: -3,
    particles: [],
    nextReadyAt: 0,
};

function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

let audio = null;
function audioContext() {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    return audio;
}

function tone(freq, duration, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
    if (!soundOn) return;
    audioContext();
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + duration);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration);
}

function noise(duration, gain = 0.15, cutoff = 3000) {
    if (!soundOn) return;
    audioContext();
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = audio.createBufferSource();
    src.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const g = audio.createGain();
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    src.connect(filter).connect(g).connect(audio.destination);
    src.start();
}

const sfx = {
    launch: () => tone(220, 0.35, { type: 'triangle', slide: 2.5 }),
    brake: () => noise(0.9, 0.2, 4200),
    stop: () => tone(880, 0.15, { type: 'square', gain: 0.06 }),
    great: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'square', gain: 0.06, delay: i * 0.09 })),
    splash: () => noise(0.8, 0.3, 700),
};

function updateHud() {
    $('shot').textContent = `${Math.min(game.shotIndex + 1, SHOTS_PER_GAME)}/${SHOTS_PER_GAME}`;
    $('score').textContent = game.total;
    $('hi').textContent = hi;
    $('course').textContent = `コース ${game.round.length}m ／ こおり：${game.round.ice.name}`;
    $('sound').setAttribute('aria-pressed', String(soundOn));
}

function setAction(label, { brake = false, disabled = false } = {}) {
    actionButton.textContent = label;
    actionButton.classList.toggle('brake', brake);
    actionButton.disabled = disabled;
}

function showToast(html, fall = false) {
    toast.innerHTML = html;
    toast.classList.toggle('fall', fall);
    toast.hidden = false;
}

function startShot() {
    game.round = buildRound(game.shotIndex);
    game.slide = { x: 0, v: 0, braking: false };
    game.fall = null;
    game.particles = [];
    game.phase = 'aim';
    game.gaugeStart = performance.now();
    game.nextReadyAt = game.gaugeStart + 300;
    toast.hidden = true;
    gaugeEl.classList.remove('locked');
    setAction('すべる！');
    updateHud();
}

function startGame() {
    if (performance.now() < game.nextReadyAt) return;
    game.shotIndex = 0;
    game.total = 0;
    game.history = [];
    overlay.hidden = true;
    document.activeElement?.blur();
    startShot();
}

function press() {
    if (performance.now() < game.nextReadyAt) return;
    switch (game.phase) {
        case 'aim':
            game.power = gaugeValue((performance.now() - game.gaugeStart) / 1000, gaugePeriod(game.shotIndex));
            game.slide = { x: 0, v: launchSpeed(game.round, game.power), braking: false };
            game.phase = 'slide';
            gaugeEl.classList.add('locked');
            setAction('ブレーキ！', { brake: true });
            sfx.launch();
            break;
        case 'slide':
            if (game.slide.braking) return;
            game.slide = { ...game.slide, braking: true };
            setAction('ブレーキちゅう', { disabled: true });
            sfx.brake();
            break;
        case 'result':
            game.shotIndex++;
            if (game.shotIndex >= SHOTS_PER_GAME) finishGame();
            else startShot();
            break;
    }
}

function settle(remaining) {
    const result = judge(remaining);
    const points = shotScore(remaining, game.power);
    game.total += points;
    game.history.push({ label: result.label, remaining, points });
    game.phase = 'result';
    game.nextReadyAt = performance.now() + 500;
    const fell = remaining < 0;
    const detail = fell
        ? '0てん'
        : `のこり ${formatDistance(remaining)}<br>${result.precision}てん × ${speedBonus(game.power).toFixed(1)} = <b>${points}</b>てん`;
    showToast(`<span class="big">${result.label}</span>${detail}`, fell);
    setAction(game.shotIndex + 1 >= SHOTS_PER_GAME ? 'けっかへ' : 'つぎへ');
    updateHud();
    if (fell) return;
    if (result.precision >= 90) sfx.great();
    else sfx.stop();
}

function formatDistance(meters) {
    const cm = meters * 100;
    return cm < 100 ? `${cm.toFixed(cm < 10 ? 1 : 0)}cm` : `${meters.toFixed(2)}m`;
}

function finishGame() {
    game.phase = 'title';
    game.nextReadyAt = performance.now() + 800;
    const best = game.total > hi;
    if (best) {
        hi = game.total;
        localStorage.setItem(HI_KEY, String(hi));
    }
    toast.hidden = true;
    $('overlay-title').textContent = best ? 'ハイスコア こうしん！' : 'けっか';
    const rows = game.history
        .map((h, i) => `<tr><td>${i + 1}かいめ</td><td>${h.label}</td><td>${h.points}てん</td></tr>`)
        .join('');
    $('overlay-text').innerHTML = `<table class="results">${rows}</table><p>ごうけい <b>${game.total}</b> てん</p>`;
    $('start').textContent = 'もういちど';
    overlay.hidden = false;
    setAction('すべる！', { disabled: true });
    updateHud();
}

function spawnSpray(x, amount) {
    for (let i = 0; i < amount; i++) {
        game.particles.push({
            x,
            y: 0,
            vx: -1 - Math.random() * 3 + game.slide.v * 0.4,
            vy: 1.5 + Math.random() * 3,
            life: 0.4 + Math.random() * 0.4,
        });
    }
}

function update(dt, now) {
    if (game.phase === 'aim') {
        const value = gaugeValue((now - game.gaugeStart) / 1000, gaugePeriod(game.shotIndex));
        gaugeMarker.style.left = `${value * 100}%`;
    }

    if (game.phase === 'slide') {
        game.slide = advance(game.slide, game.round, dt);
        if (game.slide.braking) spawnSpray(game.slide.x, game.slide.v > 0.5 ? 3 : 1);
        if (hasFallen(game.slide, game.round)) {
            game.phase = 'fall';
            game.fall = { x: game.slide.x, y: 0, vx: Math.max(game.slide.v, 1.5), vy: 0, spin: 0, splashed: false };
        } else if (game.slide.v <= 0) {
            settle(game.round.length - game.slide.x);
        }
    }

    if (game.phase === 'fall' || (game.phase === 'result' && game.fall)) {
        const f = game.fall;
        f.vy -= GRAVITY * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.spin += dt * 6;
        if (!f.splashed && f.y < -1.2) {
            f.splashed = true;
            sfx.splash();
            for (let i = 0; i < 30; i++) {
                game.particles.push({ x: f.x, y: -1.2, vx: (Math.random() - 0.5) * 6, vy: 3 + Math.random() * 5, life: 0.8, water: true });
            }
            if (game.phase === 'fall') settle(-1);
        }
    }

    for (const p of game.particles) {
        p.vy -= 12 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);

    const focusX = game.fall ? game.fall.x : game.slide.x;
    const target = Math.min(Math.max(focusX - VIEW_METERS * 0.35, -3), game.round.length + 5 - VIEW_METERS);
    game.cameraX += (target - game.cameraX) * Math.min(1, dt * 6);

    const progress = Math.min(focusX / game.round.length, 1.08) / 1.08;
    $('minimap-dot').style.left = `${progress * 100}%`;
}

function draw(now) {
    const w = innerWidth;
    const h = innerHeight;
    const scale = w / VIEW_METERS;
    const groundY = h * 0.62;
    const toX = (m) => (m - game.cameraX) * scale;
    const toY = (m) => groundY - m * scale;
    const edgeX = toX(game.round.length);

    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#0d2a4a');
    sky.addColorStop(1, '#5fa8d8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#c9e4f5';
    for (let i = -1; i < 8; i++) {
        const base = i * 260 - ((game.cameraX * scale * 0.2) % 260);
        ctx.beginPath();
        ctx.moveTo(base, groundY);
        ctx.lineTo(base + 130, groundY - 120 - (i % 3) * 30);
        ctx.lineTo(base + 260, groundY);
        ctx.fill();
    }

    const water = ctx.createLinearGradient(0, groundY, 0, h);
    water.addColorStop(0, '#1d6fb0');
    water.addColorStop(1, '#0a2f55');
    ctx.fillStyle = water;
    ctx.fillRect(0, groundY + 6, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 3; row++) {
        ctx.beginPath();
        const y = groundY + 24 + row * 30;
        for (let x = edgeX; x < w + 20; x += 10) {
            ctx.lineTo(x, y + Math.sin(x / 30 + now / 400 + row) * 3);
        }
        ctx.stroke();
    }

    const iceLeft = Math.max(toX(-5), -10);
    const iceDepth = 1.2 * scale;
    ctx.fillStyle = '#e8f6ff';
    ctx.fillRect(iceLeft, groundY, edgeX - iceLeft, iceDepth);
    ctx.fillStyle = '#9fd3f0';
    ctx.fillRect(iceLeft, groundY + iceDepth * 0.25, edgeX - iceLeft, iceDepth * 0.75);
    ctx.fillStyle = 'rgba(255, 90, 90, 0.35)';
    const zoneStart = toX(game.round.length - 1);
    ctx.fillRect(zoneStart, groundY, edgeX - zoneStart, 6);

    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(11, scale * 0.28)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    for (let m = 0; m < game.round.length; m += 5) {
        const x = toX(m);
        if (x < -40 || x > w + 40) continue;
        ctx.fillRect(x - 1, groundY, 2, iceDepth * 0.25);
        ctx.fillText(`${game.round.length - m}m`, x, groundY + iceDepth * 0.25 + 16);
    }

    ctx.strokeStyle = '#333';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(edgeX, groundY);
    ctx.lineTo(edgeX, groundY - scale * 1.6);
    ctx.stroke();
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.moveTo(edgeX, groundY - scale * 1.6);
    ctx.lineTo(edgeX - scale * 0.7, groundY - scale * 1.35);
    ctx.lineTo(edgeX, groundY - scale * 1.1);
    ctx.fill();

    for (const p of game.particles) {
        ctx.fillStyle = p.water ? `rgba(160, 220, 255, ${p.life})` : `rgba(255, 255, 255, ${Math.min(1, p.life * 2)})`;
        ctx.beginPath();
        ctx.arc(toX(p.x), toY(p.y), p.water ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
    }

    if (game.fall) {
        drawPenguin(toX(game.fall.x), toY(game.fall.y), scale, game.fall.spin, false);
    } else {
        const lean = game.slide.braking && game.slide.v > 0 ? -0.35 : game.phase === 'slide' ? 0.12 : 0;
        drawPenguin(toX(game.slide.x), groundY, scale, lean, game.slide.braking);
    }

    if (game.phase === 'result' && !game.fall) {
        drawGapLabel(toX(game.slide.x), edgeX, groundY, scale);
    }
}

function drawPenguin(x, y, scale, angle, braking) {
    const s = scale * 0.9;
    ctx.save();
    ctx.translate(x - s * 0.44, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(-s * 0.15, -s * 0.03, s * 0.16, s * 0.05, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.15, -s * 0.03, s * 0.16, s * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b2533';
    ctx.beginPath();
    ctx.ellipse(-s * 0.05, -s * 0.5, s * 0.36, s * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(s * 0.06, -s * 0.44, s * 0.24, s * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s * 0.12, -s * 0.78, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(s * 0.15, -s * 0.78, s * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(s * 0.26, -s * 0.72);
    ctx.lineTo(s * 0.44, -s * 0.66);
    ctx.lineTo(s * 0.26, -s * 0.62);
    ctx.fill();
    ctx.fillStyle = '#1b2533';
    ctx.beginPath();
    ctx.ellipse(-s * 0.3, -s * 0.45, s * 0.08, s * 0.28, braking ? -0.9 : 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawGapLabel(penguinX, edgeX, groundY, scale) {
    const front = penguinX;
    const y = groundY - scale * 2;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(front, y);
    ctx.lineTo(Math.max(edgeX, front + 2), y);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold ${Math.max(14, scale * 0.35)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(formatDistance(game.round.length - game.slide.x), (front + edgeX) / 2, y - 8);
}

let last = performance.now();
function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt, now);
    draw(now);
    requestAnimationFrame(loop);
}

actionButton.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    press();
});
canvas.addEventListener('pointerdown', () => {
    if (game.phase !== 'title') press();
});
document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    if (e.repeat) return;
    if (game.phase === 'title') startGame();
    else press();
});
$('start').addEventListener('click', startGame);
$('sound').addEventListener('click', () => {
    soundOn = !soundOn;
    localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
    updateHud();
});

// 操作前の再生を許さないブラウザでは AudioContext が停止状態で作られ、iOS Safari はタッチの pointerdown では再開を許さないため、操作の種類を問わず再開を試みる
for (const type of ['pointerdown', 'touchend', 'keydown', 'click']) {
    document.addEventListener(type, () => {
        if (!soundOn) return;
        try {
            audioContext();
        } catch {}
    });
}

addEventListener('resize', resize);
resize();
updateHud();
setAction('すべる！', { disabled: true });
requestAnimationFrame(loop);
