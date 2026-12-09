import { chiitoiShanten, kokushiShanten, regularShanten } from './logic.js';
import { blockOf, payment } from './score.js';
import { DRAGONS, KINDS, isAka, isHonor, isYaochu, suitOf, tileName } from './tiles.js';

const ALL_TILES = 136;
/* 一番近い狙いより3枚以上遠い手は、点数が高くても現実的に選ばないので一覧に出さない */
const MAX_GAP = 2;
const YAKUMAN_MAX_SHANTEN = 3;
const LIKELY_RATE = 0.6;

const sum = (a) => a.reduce((x, y) => x + y, 0);
const anyTile = () => true;
const anyMeld = () => true;
const tri = (tile) => ({ type: 'tri', tile });
const seq = (tile) => ({ type: 'seq', tile });
const blockTiles = (b) => (b.type === 'tri' ? [b.tile, b.tile, b.tile] : [b.tile, b.tile + 1, b.tile + 2]);

/* 役牌は刻子があれば全ての狙いに付く翻として数え、1枚だけなら重なる見込みが薄いので、対子のときだけ狙いとして挙げる */
function targets(yakuhai, c, menzen) {
    const list = [{ family: 'base', name: menzen ? 'リーチ' : '今ある役のまま', yaku: [] }];
    list.push({ family: 'tanyao', name: '断幺九', yaku: [['断幺九', 1, 1]], allow: (t) => !isYaochu(t) });
    for (const y of [...yakuhai].filter((t) => c[t] === 2)) list.push({ family: `yakuhai${y}`, name: `役牌 ${tileName(y)}`, yaku: [[`役牌 ${tileName(y)}`, 1, 1]], blocks: [tri(y)] });
    for (let s = 0; s < 3; s++) {
        list.push({ family: 'honitsu', name: '混一色', yaku: [['混一色', 3, 2]], allow: (t) => isHonor(t) || suitOf(t) === s });
        list.push({ family: 'chinitsu', name: '清一色', yaku: [['清一色', 6, 5]], allow: (t) => !isHonor(t) && suitOf(t) === s });
        list.push({ family: 'ittsu', name: '一気通貫', yaku: [['一気通貫', 2, 1]], blocks: [seq(s * 9), seq(s * 9 + 3), seq(s * 9 + 6)] });
    }
    for (let n = 0; n < 7; n++) list.push({ family: 'sanshoku', name: '三色同順', yaku: [['三色同順', 2, 1]], blocks: [seq(n), seq(n + 9), seq(n + 18)] });
    list.push({ family: 'toitoi', name: '対々和', yaku: [['対々和', 2, 2]], kind: 'toitoi', fu: 40, meldOk: (m) => m.kind !== 'chi' });
    list.push({ family: 'chiitoi', name: '七対子', yaku: [['七対子', 2, null]], kind: 'chiitoi', fu: 25, menzenOnly: true });
    list.push({ family: 'daisangen', name: '大三元', yaku: [['大三元', 13, 13]], blocks: DRAGONS.map(tri), yakuman: true });
    list.push({ family: 'suuankou', name: '四暗刻', yaku: [['四暗刻', 13, null]], kind: 'toitoi', menzenOnly: true, yakuman: true });
    list.push({ family: 'kokushi', name: '国士無双', yaku: [['国士無双', 13, null]], kind: 'kokushi', menzenOnly: true, yakuman: true, allow: isYaochu });
    return list.map((x) => ({ allow: anyTile, meldOk: anyMeld, blocks: [], kind: 'regular', fu: 30, ...x }));
}

function toitoiShanten(w, called) {
    const sets = called + w.filter((n) => n >= 3).length;
    const pairs = w.filter((n) => n === 2).length;
    const head = pairs > 0 ? 1 : 0;
    return 8 - 2 * sets - Math.min(pairs - head, 4 - sets) - head;
}

/* 役の面子を含む組み方を全探索すると狙いごとに重くなるため、役の面子を先に決め打ちする。遠めに見積もることはあっても近く見積もることはない */
function targetShanten(target, c, melds, left) {
    if (!melds.every(target.meldOk) || !melds.every((m) => m.tiles.every(target.allow))) return Infinity;
    const w = c.map((n, t) => (target.allow(t) ? n : 0));
    if ((target.kind === 'chiitoi' || target.kind === 'kokushi') && melds.length) return Infinity;
    if (target.kind === 'chiitoi') return chiitoiShanten(w);
    if (target.kind === 'kokushi') return kokushiShanten(w);
    if (target.kind === 'toitoi') return toitoiShanten(w, melds.length);
    const free = melds.map(blockOf);
    const need = new Array(KINDS).fill(0);
    for (const b of target.blocks) {
        const i = free.findIndex((m) => m.type === b.type && m.tile === b.tile);
        if (i >= 0) {
            free.splice(i, 1);
            continue;
        }
        for (const t of blockTiles(b)) {
            if (w[t] > 0) w[t]--;
            else need[t]++;
        }
    }
    if (need.some((n, t) => n > left[t])) return Infinity;
    const called = target.blocks.length + free.length;
    if (called > 4) return Infinity;
    return regularShanten(w, called) + sum(need);
}

function usefulCount(target, c, melds, left, base) {
    let total = 0;
    for (let t = 0; t < KINDS; t++) {
        if (left[t] <= 0 || !target.allow(t)) continue;
        c[t]++;
        if (targetShanten(target, c, melds, left) < base) total += left[t];
        c[t]--;
    }
    return total;
}

const heldTriplet = (y, c, melds) => c[y] >= 3 || melds.some((m) => m.kind !== 'chi' && m.tiles[0] === y);

function bonusYaku(target, { c, melds, menzen, yakuhai, doraTiles, akaTiles }) {
    if (target.yakuman) return [];
    const out = [];
    if (menzen) out.push(['リーチ', 1]);
    if (target.kind === 'regular' || target.kind === 'toitoi') {
        for (const y of yakuhai) {
            if (target.allow(y) && !target.blocks.some((b) => b.type === 'tri' && b.tile === y) && heldTriplet(y, c, melds)) out.push([`役牌 ${tileName(y)}`, 1]);
        }
    }
    const meldTiles = melds.flatMap((m) => m.tiles);
    const dora = sum(doraTiles.map((d) => (target.allow(d) ? c[d] : 0) + meldTiles.filter((t) => t === d).length));
    if (dora) out.push(['ドラ', dora]);
    const aka = akaTiles.filter(target.allow).length + melds.reduce((n, m) => n + (m.faces ?? []).filter(isAka).length, 0);
    if (aka) out.push(['赤ドラ', aka]);
    return out;
}

function realismOf(shanten, useful, unseen, draws) {
    if (shanten < 0) return { tone: 'safe', text: 'アガリ形', eta: 0 };
    if (shanten === 0) return { tone: 'safe', text: 'テンパイ', eta: 0 };
    if (useful === 0) return { tone: 'danger', text: '必要な牌が残っていない', eta: Infinity };
    const eta = Math.ceil((shanten * unseen) / useful);
    if (eta <= draws * LIKELY_RATE) return { tone: 'safe', text: '現実的', eta };
    if (eta <= draws) return { tone: 'warn', text: 'がんばれば届く', eta };
    return { tone: 'danger', text: '厳しい', eta };
}

function evaluate(target, s) {
    if (target.menzenOnly && !s.menzen) return null;
    const shanten = targetShanten(target, s.c, s.melds, s.left);
    if (!Number.isFinite(shanten) || (target.yakuman && shanten > YAKUMAN_MAX_SHANTEN)) return null;
    const yaku = [...target.yaku.map(([name, closed, open]) => [name, s.menzen ? closed : open]), ...bonusYaku(target, s)];
    if (!yaku.some(([name]) => name !== 'ドラ')) return null;
    const han = sum(yaku.map(([, h]) => h));
    const pay = payment(han, target.fu, s.dealer);
    const useful = usefulCount(target, s.c, s.melds, s.left, shanten);
    const realism = realismOf(shanten, useful, s.unseen, s.draws);
    return { family: target.family, name: target.name, yaku, han, fu: target.fu, label: pay.label, points: pay.ron, shanten, useful, draws: s.draws, realism };
}

const closer = (a, b) => a.shanten - b.shanten || b.useful - a.useful || b.points - a.points;

export function handAims({ c, melds = [], visible, doraTiles, akaTiles = [], yakuhai, dealer, wallCount }) {
    const left = c.map((n, t) => Math.max(0, 4 - n - visible[t]));
    const s = {
        c: c.slice(),
        melds,
        left,
        menzen: melds.every((m) => m.kind === 'ankan'),
        yakuhai,
        doraTiles,
        akaTiles,
        dealer,
        unseen: ALL_TILES - sum(visible) - sum(c),
        draws: Math.floor(wallCount / 4),
    };
    const best = new Map();
    for (const target of targets(yakuhai, c, s.menzen)) {
        const aim = evaluate(target, s);
        if (!aim) continue;
        const prev = best.get(aim.family);
        if (!prev || closer(aim, prev) < 0) best.set(aim.family, aim);
    }
    const aims = [...best.values()];
    const nearest = Math.min(...aims.map((a) => a.shanten));
    return aims.filter((a) => a.shanten <= nearest + MAX_GAP).sort((a, b) => b.points - a.points || a.shanten - b.shanten);
}
