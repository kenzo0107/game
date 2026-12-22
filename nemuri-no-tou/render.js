import { DIRS } from '../shared/grid.js';
import { createSprites } from '../shared/pixel.js';
import { MAPS } from './data.js';
import { objectAt, tileAt } from './logic.js';
import { SPRITES } from './sprites.js';

export const VIEW = 9;
export const T = 28;
export const SIZE = VIEW * T;
export const sprites = createSprites(SPRITES);

const FLOOR = { cave: ['#5b4a42', '#53433b', '#2c211e'], default: ['#5a5580', '#544f78', '#2a2648'] };
const SKY = { field: ['#9fe0ff', '#7cc46a'], forest: ['#4f9f8a', '#2f6b45'], cave: ['#2c211e', '#5b4a42'], tower: ['#2a2648', '#5a5580'], top: ['#3b1450', '#7a3f8f'] };

const box = (ctx, color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
};
const blob = (ctx, color, x, y, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
};
const shape = (ctx, color, points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.fill();
};

function drawTile(ctx, map, name, px, py, x, y, time) {
    const seed = (x * 7 + y * 13) % 5;
    if (name === 'floor' || name === 'wall') {
        const [light, dark, wall] = FLOOR[map] ?? FLOOR.default;
        box(ctx, (x + y) % 2 ? light : dark, px, py, T + 1, T + 1);
        if (name === 'floor') return;
        box(ctx, wall, px, py, T + 1, T + 1);
        box(ctx, 'rgba(255,255,255,.09)', px + 2, py + 3, 13 + seed, 8);
        box(ctx, 'rgba(255,255,255,.06)', px + 8 - seed, py + 15, 16, 8);
        return;
    }
    box(ctx, (x + y) % 2 ? '#7cc46a' : '#77bf65', px, py, T + 1, T + 1);
    if (name === 'grass') box(ctx, '#5fa851', px + 5 + seed * 3, py + 8 + seed * 2, 2, 5);
    if (name === 'road') box(ctx, '#e3cf95', px, py, T + 1, T + 1);
    if (name === 'water') {
        box(ctx, '#3f8be0', px, py, T + 1, T + 1);
        const wave = Math.sin(time * 2 + x + y) * 3;
        box(ctx, '#a6d4ff', px + 5 + wave, py + 8, 9, 2);
        box(ctx, '#a6d4ff', px + 13 - wave, py + 19, 9, 2);
    }
    if (name === 'mountain') {
        shape(ctx, '#7a5b45', [[px, py + T], [px + 14, py + 2], [px + T, py + T]]);
        shape(ctx, '#5c4333', [[px + 14, py + 2], [px + T, py + T], [px + 15, py + T]]);
        shape(ctx, '#fff', [[px + 9, py + 10], [px + 14, py + 2], [px + 19, py + 10], [px + 14, py + 13]]);
    }
    if (name === 'tree' || name === 'forest') {
        const small = name === 'forest' ? 0.85 : 1;
        box(ctx, '#8a5a35', px + 12, py + 18, 4, 9);
        blob(ctx, '#2f8a4c', px + 14, py + 13, 11 * small);
        blob(ctx, '#46a862', px + 11, py + 10, 6 * small);
    }
}

function drawHouse(ctx, map, x, y, px, py, object) {
    const isHouse = (cx, cy) => 'HISWD'.includes(MAPS[map].rows[cy]?.[cx] ?? '.');
    if (isHouse(x, y - 1)) {
        box(ctx, '#ffe9c4', px, py, T + 1, T + 1);
        if (object) {
            box(ctx, '#7a4a2a', px + 7, py + 8, 14, T - 8);
            blob(ctx, '#ffd84a', px + 17, py + 19, 1.6);
        } else {
            box(ctx, '#6fc6f0', px + 8, py + 8, 12, 10);
            box(ctx, '#7a4a2a', px + 13, py + 8, 2, 10);
        }
        return;
    }
    box(ctx, '#d9553f', px, py, T + 1, T + 1);
    for (let i = 0; i < 3; i++) box(ctx, '#b53d2c', px, py + 7 + i * 9, T + 1, 2);
}

function drawSign(ctx, text, px, py) {
    ctx.font = '700 9px system-ui';
    ctx.textAlign = 'center';
    const width = ctx.measureText(text).width + 8;
    box(ctx, '#1b1730', px + (T - width) / 2, py - 5, width, 12);
    ctx.fillStyle = '#ffd84a';
    ctx.fillText(text, px + T / 2, py + 4);
}

function drawObject(ctx, state, object, px, py, time) {
    if (object.type === 'chest') return sprites[state.flags[`chest-${object.id}`] ? 'opened' : 'chest'](ctx, px + 2, py + 2, T - 4);
    if (object.type === 'npc') return sprites[object.look](ctx, px, py - 3, T, { squash: 1 + Math.sin(time * 3 + px) * 0.03 });
    if (object.type === 'boss') return sprites[object.monster](ctx, px - 5, py - 12, T + 10, { squash: 1 + Math.sin(time * 3) * 0.04 });
    if (object.type === 'spring') {
        blob(ctx, '#8b95ad', px + 14, py + 15, 12);
        blob(ctx, '#6fe3ff', px + 14, py + 15, 9);
        return blob(ctx, '#fff', px + 14 + Math.sin(time * 3) * 4, py + 12, 2);
    }
    const { look } = object;
    if (look === 'town') {
        box(ctx, '#ffe9c4', px + 4, py + 13, 20, 13);
        shape(ctx, '#d9553f', [[px + 1, py + 14], [px + 14, py + 3], [px + 27, py + 14]]);
        box(ctx, '#7a4a2a', px + 11, py + 18, 6, 8);
    } else if (look === 'cave') {
        blob(ctx, '#7a5b45', px + 14, py + 15, 13);
        blob(ctx, '#1b1730', px + 14, py + 18, 8);
        box(ctx, '#1b1730', px + 6, py + 18, 16, 9);
    } else if (look === 'tower') {
        box(ctx, '#8a86c0', px + 4, py - 22, 20, T + 21);
        for (const dx of [2, 11, 20]) box(ctx, '#8a86c0', px + dx, py - 28, 6, 8);
        box(ctx, '#6c679f', px + 17, py - 22, 7, T + 21);
        blob(ctx, '#ffd84a', px + 14, py - 10, 3);
        box(ctx, '#1b1730', px + 9, py + 12, 10, 15);
    } else if (look === 'up' || look === 'down') {
        for (let i = 0; i < 4; i++) box(ctx, `hsl(245 20% ${look === 'up' ? 45 + i * 12 : 60 - i * 13}%)`, px + 3, py + 21 - i * 6, 22, 6);
    } else {
        box(ctx, '#fff3c4', px + 4, py + 2, 20, T - 2);
    }
}

export function drawMap(ctx, state, moving, time) {
    const { rows, objects, ground } = MAPS[state.map];
    const slide = moving ? 1 - moving.t : 0;
    const [dx, dy] = moving ? DIRS[moving.dir] : [0, 0];
    const hx = state.x - dx * slide;
    const hy = state.y - dy * slide;
    const clamp = (value, size) => (size <= VIEW ? (size - VIEW) / 2 : Math.max(0, Math.min(size - VIEW, value - (VIEW - 1) / 2)));
    const camera = { x: clamp(hx, rows[0].length), y: clamp(hy, rows.length) };
    box(ctx, '#0d0a20', 0, 0, SIZE, SIZE);
    const later = [];
    const signs = [];
    for (let y = Math.max(0, Math.floor(camera.y)); y <= Math.min(rows.length - 1, Math.ceil(camera.y) + VIEW + 1); y++) {
        for (let x = Math.max(0, Math.floor(camera.x)); x <= Math.min(rows[0].length - 1, Math.ceil(camera.x) + VIEW); x++) {
            const px = (x - camera.x) * T;
            const py = (y - camera.y) * T;
            const { name } = tileAt(state.map, x, y);
            const object = objectAt(state, x, y);
            if (name === 'house' || object?.sign) {
                later.push(() => drawHouse(ctx, state.map, x, y, px, py, object));
                if (object) signs.push(() => drawSign(ctx, object.sign, px, py));
                continue;
            }
            drawTile(ctx, state.map, objects[rows[y][x]] ? (ground === '.' ? 'grass' : 'floor') : name, px, py, x, y, time);
            if (object) later.push(() => drawObject(ctx, state, object, px, py, time));
        }
    }
    for (const run of [...later, ...signs]) run();
    sprites.hero(ctx, (hx - camera.x) * T, (hy - camera.y) * T - 3, T, { flip: state.face === 'left', squash: moving ? 1 + Math.sin(time * 24) * 0.06 : 1 });
    return camera;
}

export function drawBattle(ctx, battle, zone, fx, time) {
    const [top, bottom] = SKY[zone];
    box(ctx, top, 0, 0, SIZE, SIZE * 0.62);
    box(ctx, bottom, 0, SIZE * 0.62, SIZE, SIZE * 0.38);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath();
    ctx.ellipse(SIZE / 2, SIZE * 0.78, 62, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    const size = battle.boss ? 156 : 116;
    const hurt = fx.hurt > 0;
    if (battle.hp > 0 || fx.fade > 0) {
        const alpha = battle.hp > 0 ? (hurt && Math.floor(time * 20) % 2 ? 0.3 : 1) : fx.fade;
        const sway = hurt ? Math.sin(time * 60) * 4 : 0;
        const lunge = fx.lunge > 0 ? Math.sin(fx.lunge * Math.PI) * 22 : 0;
        if (battle.charged) blob(ctx, `rgba(255,120,120,${0.3 + 0.15 * Math.sin(time * 12)})`, SIZE / 2, SIZE * 0.52, size * 0.62);
        sprites[battle.id](ctx, SIZE / 2 - size / 2 + sway, SIZE * 0.8 - size + lunge, size, { alpha, squash: 1 + Math.sin(time * 3) * 0.03 });
    }
    box(ctx, '#1b1730', 46, 14, SIZE - 92, 10);
    box(ctx, battle.hp / battle.maxHp > 0.35 ? '#7ed957' : '#ff9a3d', 48, 16, (SIZE - 96) * (battle.hp / battle.maxHp), 6);
    for (const { x, y, text, color, life } of fx.texts) {
        ctx.globalAlpha = Math.min(1, life);
        ctx.font = '900 26px system-ui';
        ctx.textAlign = 'center';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#1b1730';
        ctx.strokeText(text, x, y - (1.2 - life) * 26);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y - (1.2 - life) * 26);
        ctx.globalAlpha = 1;
    }
    if (fx.flash > 0) box(ctx, `${fx.flashColor}${Math.round(fx.flash * 160).toString(16).padStart(2, '0')}`, 0, 0, SIZE, SIZE);
}
