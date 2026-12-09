import { isAka, kindOf } from './tiles.js';

const RED = '#b8161d';
const NAVY = '#1c2766';
const GREEN = '#0d6a3c';
const GOLD = '#e0b52a';
const PAPER = '#ffffff';
const SERIF = "'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif";
const KANJI_NUM = ['一', '二', '三', '四', '伍', '六', '七', '八', '九'];

const text = (x, y, size, color, s, weight = 700) =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-family="${SERIF}" font-weight="${weight}" text-anchor="middle" dominant-baseline="central">${s}</text>`;

function man(n, red) {
    return text(15, 11, 12, red ? RED : NAVY, KANJI_NUM[n - 1], 800) + text(15, 28, 16, RED, '萬', 800);
}

const dot = ([x, y, r, c]) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="${PAPER}" stroke-opacity="0.55" stroke-width="${r * 0.14}" stroke-dasharray="${r * 0.34} ${r * 0.2}"/><circle cx="${x}" cy="${y}" r="${r * 0.22}" fill="${PAPER}" fill-opacity="0.6"/>`;

const PIN = {
    2: [[15, 11, 6.8, NAVY], [15, 29, 6.8, NAVY]],
    3: [[8, 8.5, 5.6, NAVY], [15, 20, 5.6, RED], [22, 31.5, 5.6, NAVY]],
    4: [[8.5, 11, 5.4, NAVY], [21.5, 11, 5.4, NAVY], [8.5, 29, 5.4, NAVY], [21.5, 29, 5.4, NAVY]],
    5: [[8, 9, 5, NAVY], [22, 9, 5, NAVY], [15, 20, 5, RED], [8, 31, 5, NAVY], [22, 31, 5, NAVY]],
    6: [[9.5, 8, 4.6, NAVY], [20.5, 8, 4.6, NAVY], [9.5, 22.5, 4.6, RED], [20.5, 22.5, 4.6, RED], [9.5, 32.5, 4.6, RED], [20.5, 32.5, 4.6, RED]],
    7: [[6.5, 5.5, 4.1, NAVY], [15, 8.5, 4.1, NAVY], [23.5, 11.5, 4.1, NAVY], [9.5, 23, 4.5, RED], [20.5, 23, 4.5, RED], [9.5, 33, 4.5, RED], [20.5, 33, 4.5, RED]],
    8: [5.5, 15, 24.5, 34].flatMap((y) => [[9, y, 4.5, NAVY], [21, y, 4.5, NAVY]]),
    9: [[7, NAVY], [20, RED], [33, NAVY]].flatMap(([y, c]) => [6, 15, 24].map((x) => [x, y, 4.4, c])),
};

function pin(n, red) {
    if (n === 1) {
        const petals = Array.from({ length: 10 }, (_, i) => {
            const a = (i * Math.PI) / 5;
            return `<circle cx="${(15 + 7 * Math.cos(a)).toFixed(2)}" cy="${(20 + 7 * Math.sin(a)).toFixed(2)}" r="1.6" fill="${PAPER}" fill-opacity="0.55"/>`;
        }).join('');
        return `<circle cx="15" cy="20" r="12.5" fill="${NAVY}"/><circle cx="15" cy="20" r="10.6" fill="none" stroke="${PAPER}" stroke-opacity="0.45" stroke-width="0.8"/>${petals}<circle cx="15" cy="20" r="4" fill="${PAPER}" fill-opacity="0.5"/><circle cx="15" cy="20" r="2.4" fill="${NAVY}"/>`;
    }
    return PIN[n].map(([x, y, r, c]) => dot([x, y, r, red ? RED : c])).join('');
}

const stick = ([x, y, h, c, rot = 0]) => {
    const top = y - h / 2;
    const node = (ny) => `<rect x="${x - 2.3}" y="${ny - 0.8}" width="4.6" height="1.6" rx="0.8" fill="${c}"/>`;
    return `<g transform="rotate(${rot} ${x} ${y})"><rect x="${x - 1.5}" y="${top}" width="3" height="${h}" rx="1" fill="${c}"/>${node(top + 0.8)}${node(y)}${node(top + h - 0.8)}<path d="M${x} ${top + 2.4}V${y - 1.4}M${x} ${y + 1.4}V${top + h - 2.4}" stroke="${PAPER}" stroke-opacity="0.6" stroke-width="0.7" stroke-linecap="round"/></g>`;
};

const TILT = 18;
const SOU = {
    2: [[15, 11, 14, NAVY], [15, 29, 14, NAVY]],
    3: [[15, 11, 14, NAVY], [8.5, 29, 14, NAVY], [21.5, 29, 14, NAVY]],
    4: [[9, 11, 14, NAVY], [21, 11, 14, NAVY], [9, 29, 14, NAVY], [21, 29, 14, NAVY]],
    5: [[7.5, 11, 14, NAVY], [22.5, 11, 14, NAVY], [15, 20, 14, RED], [7.5, 29, 14, NAVY], [22.5, 29, 14, NAVY]],
    6: [7, 15, 23].flatMap((x) => [[x, 11, 14, NAVY], [x, 29, 14, NAVY]]),
    7: [[15, 7, 10, RED], ...[7, 15, 23].flatMap((x) => [[x, 21.5, 10, NAVY], [x, 33, 10, NAVY]])],
    8: [5.5, 12, 18, 24.5].flatMap((x, i) => {
        const w = i % 2 === 0 ? -TILT : TILT;
        return [[x, 11, 14, NAVY, w], [x, 29, 14, NAVY, -w]];
    }),
    9: [[7, NAVY], [15, RED], [23, NAVY]].flatMap(([x, c]) => [7.5, 20, 32.5].map((y) => [x, y, 10.5, c])),
};

function peacock() {
    const feathers = [-46, -31, -15, 15, 31, 46]
        .map((a, i) => `<ellipse cx="15" cy="11" rx="2" ry="8" fill="${i % 3 === 1 ? NAVY : GREEN}" transform="rotate(${a} 15 24)"/>`)
        .join('');
    return `${feathers}<ellipse cx="15" cy="11" rx="2.4" ry="9" fill="${GOLD}"/><ellipse cx="15" cy="11" rx="0.9" ry="6" fill="${NAVY}"/>
        <path d="M8 27 Q15 21 22 27 Q15 31 8 27Z" fill="${GREEN}"/><ellipse cx="15" cy="30" rx="3.2" ry="4.2" fill="${RED}"/>
        <circle cx="15" cy="24.5" r="2" fill="${RED}"/><path d="M13 35 L11 38 M17 35 L19 38" stroke="${RED}" stroke-width="1.2" stroke-linecap="round"/>`;
}

function sou(n, red) {
    return n === 1 ? peacock() : SOU[n].map(([x, y, h, c, rot]) => stick([x, y, h, red ? RED : c, rot])).join('');
}

const HONOR = { 27: ['東', NAVY], 28: ['南', NAVY], 29: ['西', NAVY], 30: ['北', NAVY], 32: ['發', GREEN], 33: ['中', RED] };

function honor(t) {
    if (t === 31) return '';
    const [s, c] = HONOR[t];
    return text(15, 20.5, 22, c, s, 800);
}

const cache = new Map();

export function tileSvg(t) {
    if (!cache.has(t)) {
        const kind = kindOf(t);
        const n = (kind % 9) + 1;
        const body = kind >= 27 ? honor(kind) : [man, pin, sou][Math.floor(kind / 9)](n, isAka(t));
        cache.set(t, `<svg viewBox="0 0 30 40" aria-hidden="true">${body}</svg>`);
    }
    return cache.get(t);
}
