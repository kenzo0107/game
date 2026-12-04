import { BUBBLE_R, COLS, FIRE_COOLDOWN, HEIGHT, ROWS, STAGES, TILE, TRAP_LIFE, WIDTH, solidAt } from './logic.js';

const PALETTES = [
    { bg: ['#10204a', '#1d3c7a'], tile: '#ff8ac6', edge: '#ffd1e8', shade: '#b2457f' },
    { bg: ['#0f2a2a', '#1f5a4c'], tile: '#7ee081', edge: '#d6ffc9', shade: '#3a8a45' },
    { bg: ['#2a1438', '#53267a'], tile: '#ffc94a', edge: '#fff1b8', shade: '#b97f12' },
    { bg: ['#101b38', '#2b3f8a'], tile: '#5fd4ff', edge: '#d1f4ff', shade: '#2779b5' },
    { bg: ['#2c1020', '#6a2342'], tile: '#c7a6ff', edge: '#eee2ff', shade: '#7253b8' },
];
const FRUITS = [
    { body: '#ff3d5a', leaf: '#4fc36b' },
    { body: '#ff9f2e', leaf: '#4fc36b' },
    { body: '#ffe14a', leaf: '#7bbd3a' },
    { body: '#b45cff', leaf: '#4fc36b' },
    { body: '#7ee07f', leaf: '#2f7a3a', stripes: true },
    { body: '#fff4b0', leaf: '#ff6fa8', star: true },
];
const ENEMY_COLORS = {
    puni: { body: '#b98cff', dark: '#6d45c4' },
    pyon: { body: '#ffb054', dark: '#c4641c' },
};
const ANGRY = { body: '#ff5a6a', dark: '#a8243a' };
const INK = '#1c1030';

export const paletteOf = (stage) => PALETTES[stage % PALETTES.length];

function circle(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
}

function drawTiles(c, world, pal) {
    for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
            if (!solidAt(world, col, r)) continue;
            const x = col * TILE;
            const y = r * TILE;
            c.fillStyle = pal.shade;
            c.fillRect(x, y, TILE, TILE);
            c.fillStyle = pal.tile;
            c.fillRect(x, y, TILE - 1, TILE - 1);
            if (!solidAt(world, col, r - 1)) {
                c.fillStyle = pal.edge;
                c.fillRect(x, y, TILE, 2);
            }
            c.fillStyle = pal.edge;
            c.globalAlpha = 0.35;
            c.fillRect(x + 2, y + 3, 2, 2);
            c.globalAlpha = 1;
        }
    }
}

export function drawFrog(c, x, y, facing, { blow = false, walk = 0, alpha = 1 } = {}) {
    c.save();
    c.globalAlpha = alpha;
    c.translate(x + 6, y + 14);
    c.scale(facing, 1);
    const bob = Math.abs(Math.sin(walk * 12)) * 1;
    c.fillStyle = '#2f9a4a';
    c.beginPath();
    c.ellipse(-3, -1, 3, 1.6, 0, 0, Math.PI * 2);
    c.ellipse(3, -1, 3, 1.6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5fd36a';
    c.beginPath();
    c.ellipse(0, -6 - bob, 7, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e9ffd6';
    c.beginPath();
    c.ellipse(1, -4 - bob, 4.5, 3.5, 0, 0, Math.PI * 2);
    c.fill();
    for (const ex of [-3, 3]) {
        c.fillStyle = '#5fd36a';
        circle(c, ex, -11 - bob, 3);
        c.fillStyle = '#fff';
        circle(c, ex, -11 - bob, 2.2);
        c.fillStyle = INK;
        circle(c, ex + 0.9, -11 - bob, 1.1);
    }
    c.fillStyle = '#ff8fb0';
    circle(c, 5, -7 - bob, 1.2);
    if (blow) {
        c.fillStyle = INK;
        circle(c, 6, -6 - bob, 1.6);
    } else {
        c.strokeStyle = INK;
        c.lineWidth = 0.8;
        c.beginPath();
        c.arc(3.5, -7 - bob, 2, 0.2, Math.PI * 0.8);
        c.stroke();
    }
    c.restore();
}

export function drawEnemy(c, kind, x, y, { angry = false, dir = 1, t = 0, scale = 1 } = {}) {
    const col = angry ? ANGRY : ENEMY_COLORS[kind];
    c.save();
    c.translate(x + 6, y + 13);
    c.scale(dir * scale, scale);
    const squish = 1 + Math.sin(t * (angry ? 18 : 10)) * 0.06;
    if (kind === 'pyon') {
        c.fillStyle = col.dark;
        c.beginPath();
        c.ellipse(-3, -12, 1.6, 4, -0.3, 0, Math.PI * 2);
        c.ellipse(3, -12, 1.6, 4, 0.3, 0, Math.PI * 2);
        c.fill();
    }
    c.fillStyle = col.dark;
    c.beginPath();
    c.ellipse(0, -5.5, 6.5 * squish, 6.5 / squish, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = col.body;
    c.beginPath();
    c.ellipse(-0.5, -6, 5.6 * squish, 5.8 / squish, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    circle(c, 0.5, -7, 2);
    circle(c, 4, -7, 2);
    c.fillStyle = INK;
    circle(c, 1.3, -7, 1);
    circle(c, 4.6, -7, 1);
    if (angry) {
        c.strokeStyle = INK;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-1, -10.5);
        c.lineTo(2, -9.2);
        c.moveTo(6, -10.5);
        c.lineTo(3, -9.2);
        c.stroke();
    }
    c.restore();
}

function drawBubble(c, b, time) {
    const wobble = Math.sin(time * 6 + b.id) * 0.6;
    const r = BUBBLE_R + (b.shoot ? -2 + (b.t / 0.32) * 2 : wobble);
    if (b.trapped) {
        const warn = b.t > TRAP_LIFE - 2 && Math.floor(time * 8) % 2 === 0;
        drawEnemy(c, b.trapped.kind, b.x - 6 * 0.8, b.y - 7 * 0.8, { angry: warn || b.trapped.angry, t: time, scale: 0.8 });
    }
    c.fillStyle = b.trapped ? 'rgba(120, 255, 190, 0.28)' : 'rgba(160, 255, 210, 0.22)';
    circle(c, b.x, b.y, r);
    c.strokeStyle = 'rgba(190, 255, 225, 0.9)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(b.x, b.y, r, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = 'rgba(255, 255, 255, 0.85)';
    c.beginPath();
    c.ellipse(b.x - r * 0.4, b.y - r * 0.45, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
    c.fill();
}

export function drawFruit(c, kind, x, y) {
    const f = FRUITS[kind];
    c.save();
    c.translate(x + 5, y + 5);
    if (f.star) {
        c.fillStyle = f.body;
        c.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            const rr = i % 2 ? 2.4 : 5.5;
            c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.fill();
        c.restore();
        return;
    }
    c.fillStyle = f.leaf;
    c.beginPath();
    c.ellipse(1.5, -4.5, 2.2, 1.1, -0.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = f.body;
    circle(c, 0, 0.5, 4.3);
    if (f.stripes) {
        c.strokeStyle = f.leaf;
        c.lineWidth = 0.8;
        for (const dx of [-2, 0, 2]) {
            c.beginPath();
            c.moveTo(dx, -3.5);
            c.quadraticCurveTo(dx * 1.6, 0.5, dx, 4.5);
            c.stroke();
        }
    }
    c.fillStyle = 'rgba(255, 255, 255, 0.7)';
    circle(c, -1.6, -1.2, 1.1);
    c.restore();
}

function drawGhost(c, g, time) {
    c.save();
    c.translate(g.x + 7, g.y + 7 + Math.sin(time * 4) * 1.5);
    c.globalAlpha = 0.9;
    c.fillStyle = '#f3f0ff';
    c.beginPath();
    c.arc(0, -1, 7, Math.PI, 0);
    for (let i = 0; i <= 4; i++) c.lineTo(7 - i * 3.5, 7 + (i % 2 ? -2 : 0));
    c.closePath();
    c.fill();
    c.fillStyle = INK;
    circle(c, -2.5, -1, 1.4);
    circle(c, 2.5, -1, 1.4);
    c.beginPath();
    c.ellipse(0, 3, 1.6, 1.2, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
}

export function render(c, world, view, fx) {
    const pal = paletteOf(world.stage);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#05030f';
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(view.s, 0, 0, view.s, view.ox, view.oy);
    c.save();
    c.beginPath();
    c.rect(0, 0, WIDTH, HEIGHT);
    c.clip();
    const g = c.createLinearGradient(0, 0, 0, HEIGHT);
    g.addColorStop(0, pal.bg[0]);
    g.addColorStop(1, pal.bg[1]);
    c.fillStyle = g;
    c.fillRect(0, 0, WIDTH, HEIGHT);
    drawTiles(c, world, pal);

    for (const it of world.items) {
        if (it.t > 6 && Math.floor(it.t * 10) % 2 === 0) continue;
        drawFruit(c, it.fruit, it.x, it.y);
    }
    for (const e of world.enemies) drawEnemy(c, e.kind, e.x, e.y, { angry: e.angry, dir: e.dir, t: world.time });

    const p = world.player;
    if (p.dead > 0) {
        const spin = (1.4 - p.dead) * 12;
        c.save();
        c.translate(p.x + 6, p.y + 7);
        c.rotate(spin);
        drawFrog(c, -6, -7, p.facing, { alpha: Math.min(1, p.dead) });
        c.restore();
    } else if (!(p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0)) {
        drawFrog(c, p.x, p.y, p.facing, { blow: p.fireCd > FIRE_COOLDOWN - 0.12, walk: p.vx && p.onGround ? world.time : 0 });
    }

    for (const b of world.bubbles) drawBubble(c, b, world.time);
    if (world.ghost) drawGhost(c, world.ghost, world.time);

    for (const f of fx) {
        c.globalAlpha = Math.max(0, f.life);
        if (f.text) {
            c.fillStyle = f.color;
            c.font = 'bold 7px system-ui, sans-serif';
            c.textAlign = 'center';
            c.fillText(f.text, f.x, f.y);
        } else {
            c.fillStyle = f.color;
            circle(c, f.x, f.y, f.r * f.life);
        }
    }
    c.globalAlpha = 1;

    if (world.time < 2 && world.status === 'play') {
        c.fillStyle = 'rgba(0, 0, 0, 0.45)';
        c.fillRect(0, HEIGHT / 2 - 18, WIDTH, 34);
        c.fillStyle = '#ffe14a';
        c.textAlign = 'center';
        c.font = 'bold 12px system-ui, sans-serif';
        c.fillText(`ステージ ${world.stage + 1}`, WIDTH / 2, HEIGHT / 2 - 3);
        c.fillStyle = '#fff';
        c.font = 'bold 9px system-ui, sans-serif';
        c.fillText(STAGES[world.stage % STAGES.length].name, WIDTH / 2, HEIGHT / 2 + 10);
    }
    c.restore();
}
