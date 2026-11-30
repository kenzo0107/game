import { KINDS, isDragon, isHonor, isWind, isYaochu, doraOf, suitOf } from './tiles.js';
import { shanten } from './logic.js';

function decompositions(c) {
    const res = [];
    const w = c.slice();
    const melds = [];
    let head = -1;
    const extract = (i) => {
        while (i < KINDS && w[i] === 0) i++;
        if (i >= KINDS) {
            res.push({ head, melds: melds.slice() });
            return;
        }
        if (w[i] >= 3) {
            w[i] -= 3;
            melds.push({ type: 'tri', tile: i });
            extract(i);
            melds.pop();
            w[i] += 3;
        }
        if (i < 27 && i % 9 <= 6 && w[i + 1] && w[i + 2]) {
            w[i]--, w[i + 1]--, w[i + 2]--;
            melds.push({ type: 'seq', tile: i });
            extract(i);
            melds.pop();
            w[i]++, w[i + 1]++, w[i + 2]++;
        }
    };
    for (let h = 0; h < KINDS; h++) {
        if (w[h] < 2) continue;
        w[h] -= 2;
        head = h;
        extract(0);
        w[h] += 2;
    }
    return res;
}

function waitTypes(d, win) {
    const out = [];
    if (d.head === win) out.push({ type: 'tanki', meld: -1 });
    d.melds.forEach((m, i) => {
        if (m.type === 'tri') {
            if (m.tile === win) out.push({ type: 'shanpon', meld: i });
            return;
        }
        const pos = win - m.tile;
        if (pos === 1) out.push({ type: 'kanchan', meld: i });
        else if (pos === 0) out.push({ type: m.tile % 9 === 6 ? 'penchan' : 'ryanmen', meld: i });
        else if (pos === 2) out.push({ type: m.tile % 9 === 0 ? 'penchan' : 'ryanmen', meld: i });
    });
    return out;
}

const flatten = (d) => [d.head, d.head, ...d.melds.flatMap((m) => (m.type === 'tri' ? [m.tile, m.tile, m.tile] : [m.tile, m.tile + 1, m.tile + 2]))];

function suitYaku(tiles, y) {
    const suits = new Set(tiles.filter((t) => !isHonor(t)).map(suitOf));
    if (suits.size !== 1) return;
    if (tiles.some(isHonor)) y.push(['混一色', 3]);
    else y.push(['清一色', 6]);
}

function commonYaku(ctx, y) {
    if (ctx.riichi) y.push(['リーチ', 1]);
    if (ctx.ippatsu) y.push(['一発', 1]);
    if (ctx.tsumo) y.push(['門前清自摸和', 1]);
    if (ctx.last) y.push([ctx.tsumo ? '海底摸月' : '河底撈魚', 1]);
}

const GREEN_TILES = [19, 20, 21, 23, 25, 32];

function isChuuren(tiles) {
    const suit = suitOf(tiles[0]);
    if (tiles.some((t) => isHonor(t) || suitOf(t) !== suit)) return false;
    const n = new Array(9).fill(0);
    for (const t of tiles) n[t % 9]++;
    return n.every((k, i) => k >= (i === 0 || i === 8 ? 3 : 1));
}

function regularYaku(d, wait, ctx) {
    const y = [];
    const yakuman = [];
    const tiles = flatten(d);
    const seqs = d.melds.filter((m) => m.type === 'seq').map((m) => m.tile);
    const tris = d.melds.filter((m) => m.type === 'tri').map((m) => m.tile);
    const closedTris = tris.length - (!ctx.tsumo && wait.type === 'shanpon' ? 1 : 0);
    const valueWinds = [ctx.seatWind, ctx.roundWind];

    if (closedTris === 4) yakuman.push(['四暗刻', 13]);
    if ([31, 32, 33].every((t) => tris.includes(t))) yakuman.push(['大三元', 13]);
    if (tiles.every(isHonor)) yakuman.push(['字一色', 13]);
    const windTris = tris.filter(isWind).length;
    if (windTris === 4) yakuman.push(['大四喜', 13]);
    else if (windTris === 3 && isWind(d.head)) yakuman.push(['小四喜', 13]);
    if (tiles.every((t) => !isHonor(t) && (t % 9 === 0 || t % 9 === 8))) yakuman.push(['清老頭', 13]);
    if (tiles.every((t) => GREEN_TILES.includes(t))) yakuman.push(['緑一色', 13]);
    if (isChuuren(tiles)) yakuman.push(['九蓮宝燈', 13]);
    if (yakuman.length) return yakuman;

    commonYaku(ctx, y);
    const headValue = isDragon(d.head) || valueWinds.includes(d.head);
    if (seqs.length === 4 && !headValue && wait.type === 'ryanmen') y.push(['平和', 1]);
    if (tiles.every((t) => !isYaochu(t))) y.push(['断幺九', 1]);
    const sorted = [...seqs].sort((a, b) => a - b);
    if (sorted.length === 4 && sorted[0] === sorted[1] && sorted[2] === sorted[3]) y.push(['二盃口', 3]);
    else if (sorted.some((t, i) => i > 0 && t === sorted[i - 1])) y.push(['一盃口', 1]);
    for (const t of tris) {
        if (isDragon(t)) y.push([`役牌 ${['白', '發', '中'][t - 31]}`, 1]);
        if (t === ctx.seatWind) y.push(['自風', 1]);
        if (t === ctx.roundWind) y.push(['場風', 1]);
    }
    for (let n = 0; n < 7; n++) {
        if ([n, n + 9, n + 18].every((s) => seqs.includes(s))) {
            y.push(['三色同順', 2]);
            break;
        }
    }
    for (let n = 0; n < 9; n++) {
        if ([n, n + 9, n + 18].every((t) => tris.includes(t))) y.push(['三色同刻', 2]);
    }
    for (let s = 0; s < 3; s++) {
        if ([0, 3, 6].every((k) => seqs.includes(s * 9 + k))) y.push(['一気通貫', 2]);
    }
    if (tris.length === 4) y.push(['対々和', 2]);
    if (closedTris === 3) y.push(['三暗刻', 2]);
    const dragonTris = tris.filter(isDragon).length;
    if (dragonTris === 2 && isDragon(d.head)) y.push(['小三元', 2]);
    const blockHasYaochu = isYaochu(d.head) && d.melds.every((m) => (m.type === 'tri' ? isYaochu(m.tile) : m.tile % 9 === 0 || m.tile % 9 === 6));
    if (tiles.every(isYaochu)) y.push(['混老頭', 2]);
    else if (blockHasYaochu && seqs.length > 0) y.push(tiles.some(isHonor) ? ['混全帯幺九', 2] : ['純全帯幺九', 3]);
    suitYaku(tiles, y);
    return y;
}

function regularFu(d, wait, ctx, yaku) {
    if (yaku.some(([n]) => n === '平和')) return ctx.tsumo ? 20 : 30;
    let fu = 20 + (ctx.tsumo ? 2 : 10);
    d.melds.forEach((m, i) => {
        if (m.type !== 'tri') return;
        const open = !ctx.tsumo && wait.type === 'shanpon' && wait.meld === i;
        fu += (isYaochu(m.tile) ? 8 : 4) / (open ? 2 : 1);
    });
    if (isDragon(d.head)) fu += 2;
    if (d.head === ctx.seatWind) fu += 2;
    if (d.head === ctx.roundWind) fu += 2;
    if (['kanchan', 'penchan', 'tanki'].includes(wait.type)) fu += 2;
    return Math.ceil(fu / 10) * 10;
}

function countDora(c, indicators) {
    return indicators.reduce((s, ind) => s + c[doraOf(ind)], 0);
}

const roundUp = (n) => Math.ceil(n / 100) * 100;

export function payment(han, fu, dealer) {
    let base = fu * 2 ** (han + 2);
    let label = '';
    if (han >= 13) [base, label] = [8000 * Math.floor(han / 13), han >= 26 ? 'ダブル役満' : '役満'];
    else if (han >= 11) [base, label] = [6000, '三倍満'];
    else if (han >= 8) [base, label] = [4000, '倍満'];
    else if (han >= 6) [base, label] = [3000, '跳満'];
    else if (han >= 5 || base > 2000) [base, label] = [2000, '満貫'];
    return {
        label,
        ron: roundUp(base * (dealer ? 6 : 4)),
        tsumoDealer: roundUp(base * 2),
        tsumoOther: roundUp(base * (dealer ? 2 : 1)),
    };
}

function finish(yaku, fu, c, ctx) {
    const yakumanHan = yaku.filter(([, h]) => h >= 13).reduce((s, [, h]) => s + h, 0);
    let han;
    let list = yaku;
    if (yakumanHan) {
        han = yakumanHan;
        list = yaku.filter(([, h]) => h >= 13);
    } else {
        han = yaku.reduce((s, [, h]) => s + h, 0);
        if (han === 0) return null;
        const dora = countDora(c, ctx.dora);
        const ura = ctx.riichi ? countDora(c, ctx.ura) : 0;
        list = [...yaku];
        if (dora) list.push(['ドラ', dora]);
        if (ura) list.push(['裏ドラ', ura]);
        han += dora + ura;
    }
    const pay = payment(han, fu, ctx.dealer);
    const total = ctx.tsumo ? (ctx.dealer ? pay.tsumoOther * 3 : pay.tsumoDealer + pay.tsumoOther * 2) : pay.ron;
    return { han, fu, yaku: list, pay, total };
}

export function evaluateWin(c, ctx) {
    if (shanten(c) !== -1) return null;
    const results = [];
    const pairs = c.filter((n) => n === 2).length;
    const kokushi = c.every((n, t) => (isYaochu(t) ? n >= 1 : n === 0));
    if (kokushi) results.push(finish([['国士無双', 13]], 0, c, ctx));
    if (pairs === 7) {
        const tiles = c.flatMap((n, t) => Array(n).fill(t));
        const y = [];
        if (tiles.every(isHonor)) y.push(['字一色', 13]);
        else {
            commonYaku(ctx, y);
            y.push(['七対子', 2]);
            if (tiles.every((t) => !isYaochu(t))) y.push(['断幺九', 1]);
            if (tiles.every(isYaochu)) y.push(['混老頭', 2]);
            suitYaku(tiles, y);
        }
        results.push(finish(y, 25, c, ctx));
    }
    for (const d of decompositions(c)) {
        for (const wait of waitTypes(d, ctx.winTile)) {
            const y = regularYaku(d, wait, ctx);
            results.push(finish(y, regularFu(d, wait, ctx, y), c, ctx));
        }
    }
    return results.filter(Boolean).sort((a, b) => b.total - a.total || b.han - a.han)[0] ?? null;
}
