export const KINDS = 34;
const SUITS = ['萬', '筒', '索'];
const HONORS = ['東', '南', '西', '北', '白', '發', '中'];
export const EAST = 27;
export const DRAGONS = [31, 32, 33];

export const isHonor = (t) => t >= 27;
export const suitOf = (t) => Math.floor(t / 9);
export const numOf = (t) => (t % 9) + 1;
export const isTerminal = (t) => !isHonor(t) && (t % 9 === 0 || t % 9 === 8);
export const isYaochu = (t) => isHonor(t) || isTerminal(t);
export const isDragon = (t) => t >= 31;
export const isWind = (t) => t >= 27 && t <= 30;

/* 赤ドラは種類の番号（0〜33）を変えずに数えられるよう、山・表示でだけ 34〜36 の番号で持ち、手牌の計算には種類の番号で渡す */
export const RED_FIVES = [4, 13, 22];
const AKA = KINDS;
export const isAka = (t) => t >= AKA;
export const akaOf = (t) => AKA + suitOf(t);
export const kindOf = (t) => (isAka(t) ? RED_FIVES[t - AKA] : t);

export function tileName(t) {
    if (isAka(t)) return `赤${tileName(kindOf(t))}`;
    return isHonor(t) ? HONORS[t - 27] : `${numOf(t)}${SUITS[suitOf(t)]}`;
}

export function doraOf(indicator) {
    if (indicator < 27) return suitOf(indicator) * 9 + ((indicator % 9) + 1) % 9;
    if (indicator <= 30) return 27 + ((indicator - 27 + 1) % 4);
    return 31 + ((indicator - 31 + 1) % 3);
}

export function toCounts(tiles) {
    const c = new Array(KINDS).fill(0);
    for (const t of tiles) c[t]++;
    return c;
}

export function parseTiles(text) {
    const out = [];
    let digits = [];
    for (const ch of text) {
        if (/\d/.test(ch)) digits.push(Number(ch));
        else {
            const base = { m: 0, p: 9, s: 18, z: 27 }[ch];
            if (base === undefined) throw new Error(`unknown suit: ${ch}`);
            for (const d of digits) out.push(base + d - 1);
            digits = [];
        }
    }
    return out;
}

export function createRng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return (s >>> 0) / 4294967296;
    };
}

export function createWall(rng) {
    const wall = [];
    for (let t = 0; t < KINDS; t++) for (let i = 0; i < 4; i++) wall.push(RED_FIVES.includes(t) && i === 0 ? akaOf(t) : t);
    for (let i = wall.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [wall[i], wall[j]] = [wall[j], wall[i]];
    }
    return wall;
}
