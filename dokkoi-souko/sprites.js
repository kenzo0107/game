export const PX = 16;

export const PALETTE = {
    k: '#000000',
    w: '#fcfcfc',
    h: '#f8b800',
    H: '#fce0a8',
    m: '#a0602c',
    M: '#583010',
    p: '#f878f8',
    o: '#0058f8',
    O: '#3cbcfc',
    C: '#fca044',
    c: '#c84c0c',
    d: '#7c2800',
    L: '#fc9070',
    b: '#d83800',
    B: '#881400',
    g: '#3c1000',
    f: '#18183c',
    F: '#24245c',
    y: '#f8d800',
    Y: '#fcfc9c',
};

export const GOAL_BOX = { ...PALETTE, C: '#b8f818', c: '#00a800', d: '#005800' };
const GOAL_DIM = { ...PALETTE, y: '#a87c00', Y: '#f8b800' };

export const FACE_DOWN = [
    '......kkkk......',
    '....kkhhhhkk....',
    '...khhhhhhHHk...',
    '..khhhhhhhhHHk..',
    '..kkkkkkkkkkkk..',
    '..kmmmmmmmmmmk..',
    '..kmmkmmmmkmmk..',
    '..kmmmmppmmmmk..',
    '..kmmmmmmmmmmk..',
    '..kkooooooookk..',
    '..kmoOooooOomk..',
    '..kmoooooooomk..',
    '...kooooooook...',
    '...kookkkkook...',
];

const FACE_UP = [
    '......kkkk......',
    '....kkhhhhkk....',
    '...khHHhhhhhk...',
    '..khHHhhhhhhhk..',
    '..kkkkkkkkkkkk..',
    '..kmmmmmmmmmmk..',
    '..kmmmmmmmmmmk..',
    '..kmMmmmmmmMmk..',
    '..kmmmmmmmmmmk..',
    '..kkooooooookk..',
    '..kmoOooooOomk..',
    '..kmoooooooomk..',
    '...kooooooook...',
    '...kookkkkook...',
];

const FACE_RIGHT = [
    '......kkkk......',
    '....kkhhhhkk....',
    '...khhhhhhHHk...',
    '..khhhhhhhhHHk..',
    '..kkkkkkkkkkkkk.',
    '..kmmmmmmmmmmmk.',
    '..kmmmmmmmkmmmk.',
    '..kmmmmmmmmmmpk.',
    '..kmmmmmmmmmmk..',
    '..kkooooooookk..',
    '...kooOoooomk...',
    '...kooooooomk...',
    '...kooooooook...',
    '...kookkkkook...',
];

export const FEET = [
    ['...kMMk..kMMk...', '....kk....kk....'],
    ['....kMMkkMMk....', '.....kk..kk.....'],
];

export const BOX = [
    'kkkkkkkkkkkkkkkk',
    'kCCCCCCCCCCCCCCk',
    'kCCddddddddddCCk',
    'kCdCCccccccCCdCk',
    'kCdcCCccccCCcdCk',
    'kCdccCCccCCccdCk',
    'kCdcccCCCCcccdCk',
    'kCdccccCCccccdCk',
    'kCdccccCCccccdCk',
    'kCdcccCCCCcccdCk',
    'kCdccCCccCCccdCk',
    'kCdcCCccccCCcdCk',
    'kCdCCccccccCCdCk',
    'kCCddddddddddCCk',
    'kCCCCCCCCCCCCCCk',
    'kkkkkkkkkkkkkkkk',
];

const BRICK_ROWS = [
    'LLLLLLLgLLLLLLLg',
    'LbbbbbBgLbbbbbBg',
    'LbbbbbBgLbbbbbBg',
    'BBBBBBBgBBBBBBBg',
    'LLLgLLLLLLLgLLLL',
    'bbBgLbbbbbBgLbbb',
    'bbBgLbbbbbBgLbbb',
    'BBBgBBBBBBBgBBBB',
];
export const WALL = [...BRICK_ROWS, ...BRICK_ROWS];

export const FLOOR = [
    'FFFFFFFFFFFFFFFF',
    ...Array.from({ length: 15 }, () => 'Ffffffffffffffff'),
];

export const GOAL = [
    'FFFFFFFFFFFFFFFF',
    'Ffffffffffffffff',
    'Ffffffffffffffff',
    'Fffffffkkfffffff',
    'FfffffkYYkffffff',
    'FffffkYyyykfffff',
    'FfffkYyyyyykffff',
    'FffkYyyyyyyykfff',
    'Fffkyyyyyyyykfff',
    'Ffffkyyyyyykffff',
    'Fffffkyyyykfffff',
    'Ffffffkyykffffff',
    'Fffffffkkfffffff',
    'Ffffffffffffffff',
    'Ffffffffffffffff',
    'Ffffffffffffffff',
];

function paint(rows, palette = PALETTE, mirror = false) {
    const c = document.createElement('canvas');
    c.width = PX;
    c.height = PX;
    const ctx = c.getContext('2d');
    const top = PX - rows.length;
    rows.forEach((row, y) => {
        [...row].forEach((ch, x) => {
            const color = palette[ch];
            if (!color) return;
            ctx.fillStyle = color;
            ctx.fillRect(mirror ? PX - 1 - x : x, top + y, 1, 1);
        });
    });
    return c;
}

function hero(face, step, mirror = false) {
    return paint([...face, ...FEET[step]], PALETTE, mirror);
}

export function buildSprites() {
    const heroes = {};
    for (const step of [0, 1]) {
        heroes[`down${step}`] = hero(FACE_DOWN, step);
        heroes[`up${step}`] = hero(FACE_UP, step);
        heroes[`right${step}`] = hero(FACE_RIGHT, step);
        heroes[`left${step}`] = hero(FACE_RIGHT, step, true);
    }
    return {
        heroes,
        wall: paint(WALL),
        floor: paint(FLOOR),
        goal: paint(GOAL),
        goalDim: paint(GOAL, GOAL_DIM),
        box: paint(BOX),
        boxDone: paint(BOX, GOAL_BOX),
    };
}
