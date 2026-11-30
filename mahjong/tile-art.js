const RED = '#c8282d';
const GREEN = '#1d7a44';
const BLUE = '#1f4fa8';
const INK = '#1b1b1b';
const SERIF = "'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif";
const KANJI_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

const text = (x, y, size, color, s, weight = 700) =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-family="${SERIF}" font-weight="${weight}" text-anchor="middle" dominant-baseline="central">${s}</text>`;

function man(n) {
    return text(15, 12, 13, INK, KANJI_NUM[n - 1]) + text(15, 29, 15, RED, '萬');
}

const dot = ([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="#fbf8ee"/><circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="${c}"/>`;

const PIN = {
    1: [],
    2: [[15, 11, 6.5, GREEN], [15, 29, 6.5, BLUE]],
    3: [[8, 8, 5, BLUE], [15, 20, 5, RED], [22, 32, 5, GREEN]],
    4: [[9, 11, 5, BLUE], [21, 11, 5, GREEN], [9, 29, 5, GREEN], [21, 29, 5, BLUE]],
    5: [[8, 9, 4.8, BLUE], [22, 9, 4.8, GREEN], [15, 20, 4.8, RED], [8, 31, 4.8, GREEN], [22, 31, 4.8, BLUE]],
    6: [[9, 8, 4.4, GREEN], [21, 8, 4.4, GREEN], [9, 22, 4.4, RED], [21, 22, 4.4, RED], [9, 32, 4.4, RED], [21, 32, 4.4, RED]],
    7: [[7, 6, 3.9, GREEN], [15, 10, 3.9, GREEN], [23, 14, 3.9, GREEN], [9, 24, 3.9, RED], [21, 24, 3.9, RED], [9, 33, 3.9, RED], [21, 33, 3.9, RED]],
    8: [6, 15, 24, 33].flatMap((y) => [[9, y, 4, BLUE], [21, y, 4, BLUE]]),
    9: [[9, BLUE], [20, RED], [31, GREEN]].flatMap(([y, c]) => [7, 15, 23].map((x) => [x, y, 3.9, c])),
};

function pin(n) {
    if (n === 1) {
        return `<circle cx="15" cy="20" r="12" fill="${GREEN}"/><circle cx="15" cy="20" r="9.5" fill="#fbf8ee"/><circle cx="15" cy="20" r="8" fill="${RED}"/><circle cx="15" cy="20" r="5" fill="#fbf8ee"/><circle cx="15" cy="20" r="3" fill="${BLUE}"/>`;
    }
    return PIN[n].map(dot).join('');
}

const stick = ([x, y, h, c]) =>
    `<rect x="${x - 1.9}" y="${y - h / 2}" width="3.8" height="${h}" rx="1.9" fill="${c}"/><line x1="${x - 1.9}" x2="${x + 1.9}" y1="${y}" y2="${y}" stroke="#fbf8ee" stroke-width="0.9"/>`;

const SOU = {
    2: [[15, 11, 13, GREEN], [15, 29, 13, BLUE]],
    3: [[15, 11, 13, GREEN], [9, 29, 13, BLUE], [21, 29, 13, BLUE]],
    4: [[9, 11, 13, GREEN], [21, 11, 13, BLUE], [9, 29, 13, BLUE], [21, 29, 13, GREEN]],
    5: [[8, 11, 13, GREEN], [22, 11, 13, BLUE], [15, 20, 13, RED], [8, 29, 13, BLUE], [22, 29, 13, GREEN]],
    6: [7, 15, 23].flatMap((x) => [[x, 11, 13, GREEN], [x, 29, 13, BLUE]]),
    7: [[15, 7, 10, RED], ...[7, 15, 23].flatMap((x) => [[x, 21, 9, GREEN], [x, 33, 9, BLUE]])],
    8: [6, 12, 18, 24].flatMap((x) => [[x, 11, 13, GREEN], [x, 29, 13, GREEN]]),
    9: [[7, GREEN], [15, RED], [23, BLUE]].flatMap(([x, c]) => [7, 20, 33].map((y) => [x, y, 10, c])),
};

function sou(n) {
    if (n === 1) {
        return `<path d="M15 33 L7 37 L10 30 L5 28 L11 26 Z" fill="${BLUE}"/><path d="M15 33 L23 37 L20 30 L25 28 L19 26 Z" fill="${BLUE}"/><ellipse cx="15" cy="23" rx="6" ry="9" fill="${GREEN}"/><ellipse cx="15" cy="25" rx="3" ry="5" fill="${RED}"/><circle cx="15" cy="10" r="4.5" fill="${GREEN}"/><circle cx="16.5" cy="9" r="1.2" fill="#fbf8ee"/><path d="M19 10 L23 11 L19 12 Z" fill="${RED}"/><path d="M14 5.5 L13 2 M15.5 5.5 L16 2" stroke="${RED}" stroke-width="1.2" stroke-linecap="round"/>`;
    }
    return SOU[n].map(stick).join('');
}

const HONOR = { 27: ['東', INK], 28: ['南', INK], 29: ['西', INK], 30: ['北', INK], 32: ['發', GREEN], 33: ['中', RED] };

function honor(t) {
    if (t === 31) return `<rect x="6" y="7" width="18" height="26" rx="2" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
    const [s, c] = HONOR[t];
    return text(15, 20.5, 22, c, s, 800);
}

const cache = new Map();

export function tileSvg(t) {
    if (!cache.has(t)) {
        const n = (t % 9) + 1;
        const body = t >= 27 ? honor(t) : [man, pin, sou][Math.floor(t / 9)](n);
        cache.set(t, `<svg viewBox="0 0 30 40" aria-hidden="true">${body}</svg>`);
    }
    return cache.get(t);
}
