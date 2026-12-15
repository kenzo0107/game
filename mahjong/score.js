import { KINDS, isDragon, isHonor, isWind, isYaochu, doraOf, suitOf, tileName } from './tiles.js';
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

/* 鳴くと翻数が1つ下がる役（喰い下がり） */
const opened = (han, ctx) => han - (ctx.menzen ? 0 : 1);

function suitYaku(tiles, y, ctx) {
    const suits = new Set(tiles.filter((t) => !isHonor(t)).map(suitOf));
    if (suits.size !== 1) return;
    if (tiles.some(isHonor)) y.push(['混一色', opened(3, ctx)]);
    else y.push(['清一色', opened(6, ctx)]);
}

function commonYaku(ctx, y) {
    if (ctx.riichi) y.push(['リーチ', 1]);
    if (ctx.ippatsu) y.push(['一発', 1]);
    if (ctx.tsumo && ctx.menzen) y.push(['門前清自摸和', 1]);
    if (ctx.chankan) y.push(['槍槓', 1]);
    if (ctx.rinshan) y.push(['嶺上開花', 1]);
    else if (ctx.last) y.push([ctx.tsumo ? '海底摸月' : '河底撈魚', 1]);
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
    const closedTris = d.melds.filter((m) => m.type === 'tri' && !m.open).length - (!ctx.tsumo && wait.type === 'shanpon' ? 1 : 0);
    const kans = d.melds.filter((m) => m.kan).length;
    const valueWinds = [ctx.seatWind, ctx.roundWind];

    if (closedTris === 4) yakuman.push(['四暗刻', 13]);
    if ([31, 32, 33].every((t) => tris.includes(t))) yakuman.push(['大三元', 13]);
    if (tiles.every(isHonor)) yakuman.push(['字一色', 13]);
    const windTris = tris.filter(isWind).length;
    if (windTris === 4) yakuman.push(['大四喜', 13]);
    else if (windTris === 3 && isWind(d.head)) yakuman.push(['小四喜', 13]);
    if (tiles.every((t) => !isHonor(t) && (t % 9 === 0 || t % 9 === 8))) yakuman.push(['清老頭', 13]);
    if (tiles.every((t) => GREEN_TILES.includes(t))) yakuman.push(['緑一色', 13]);
    if (ctx.menzen && isChuuren(tiles)) yakuman.push(['九蓮宝燈', 13]);
    if (kans === 4) yakuman.push(['四槓子', 13]);
    if (yakuman.length) return yakuman;

    commonYaku(ctx, y);
    const headValue = isDragon(d.head) || valueWinds.includes(d.head);
    if (ctx.menzen && seqs.length === 4 && !headValue && wait.type === 'ryanmen') y.push(['平和', 1]);
    if (tiles.every((t) => !isYaochu(t))) y.push(['断幺九', 1]);
    const sorted = [...seqs].sort((a, b) => a - b);
    if (ctx.menzen) {
        if (sorted.length === 4 && sorted[0] === sorted[1] && sorted[2] === sorted[3]) y.push(['二盃口', 3]);
        else if (sorted.some((t, i) => i > 0 && t === sorted[i - 1])) y.push(['一盃口', 1]);
    }
    for (const t of tris) {
        if (isDragon(t)) y.push([`役牌 ${['白', '發', '中'][t - 31]}`, 1]);
        if (t === ctx.seatWind) y.push(['自風', 1]);
        if (t === ctx.roundWind) y.push(['場風', 1]);
    }
    for (let n = 0; n < 7; n++) {
        if ([n, n + 9, n + 18].every((s) => seqs.includes(s))) {
            y.push(['三色同順', opened(2, ctx)]);
            break;
        }
    }
    for (let n = 0; n < 9; n++) {
        if ([n, n + 9, n + 18].every((t) => tris.includes(t))) y.push(['三色同刻', 2]);
    }
    for (let s = 0; s < 3; s++) {
        if ([0, 3, 6].every((k) => seqs.includes(s * 9 + k))) y.push(['一気通貫', opened(2, ctx)]);
    }
    if (tris.length === 4) y.push(['対々和', 2]);
    if (closedTris === 3) y.push(['三暗刻', 2]);
    if (kans === 3) y.push(['三槓子', 2]);
    const dragonTris = tris.filter(isDragon).length;
    if (dragonTris === 2 && isDragon(d.head)) y.push(['小三元', 2]);
    const blockHasYaochu = isYaochu(d.head) && d.melds.every((m) => (m.type === 'tri' ? isYaochu(m.tile) : m.tile % 9 === 0 || m.tile % 9 === 6));
    if (tiles.every(isYaochu)) y.push(['混老頭', 2]);
    else if (blockHasYaochu && seqs.length > 0) y.push(tiles.some(isHonor) ? ['混全帯幺九', opened(2, ctx)] : ['純全帯幺九', opened(3, ctx)]);
    suitYaku(tiles, y, ctx);
    return y;
}

const MELD_KIND = [['明刻', '暗刻'], ['明槓', '暗槓']];
const WAIT_NAMES = { kanchan: '嵌張待ち', penchan: '辺張待ち', tanki: '単騎待ち' };

function regularFu(d, wait, ctx, yaku) {
    if (yaku.some(([n]) => n === '平和')) return ctx.tsumo ? { fu: 20, parts: [['平和ツモ', 20]] } : { fu: 30, parts: [['副底', 20], ['門前ロン', 10]] };
    const parts = [['副底', 20]];
    if (ctx.tsumo) parts.push(['ツモ', 2]);
    else if (ctx.menzen) parts.push(['門前ロン', 10]);
    d.melds.forEach((m, i) => {
        if (m.type !== 'tri') return;
        const ronShanpon = !m.open && !ctx.tsumo && wait.type === 'shanpon' && wait.meld === i;
        const open = m.open || ronShanpon;
        const fu = ((isYaochu(m.tile) ? 8 : 4) / (open ? 2 : 1)) * (m.kan ? 4 : 1);
        parts.push([`${tileName(m.tile)}の${MELD_KIND[m.kan ? 1 : 0][open ? 0 : 1]}${ronShanpon ? '（ロンで明刻扱い）' : ''}`, fu]);
    });
    if (isDragon(d.head)) parts.push([`雀頭 ${tileName(d.head)}`, 2]);
    if (d.head === ctx.seatWind) parts.push([`雀頭 ${tileName(d.head)}（自風）`, 2]);
    if (d.head === ctx.roundWind) parts.push([`雀頭 ${tileName(d.head)}（場風）`, 2]);
    if (WAIT_NAMES[wait.type]) parts.push([WAIT_NAMES[wait.type], 2]);
    const raw = parts.reduce((s, [, fu]) => s + fu, 0);
    /* 鳴いた平和形のロンは20符になるが、30符に切り上げる決まり */
    return { fu: Math.max(Math.ceil(raw / 10) * 10, 30 - (ctx.tsumo || ctx.menzen ? 10 : 0)), parts };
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

function finish(yaku, { fu, parts, form = null }, c, ctx) {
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
        const aka = ctx.aka ?? 0;
        list = [...yaku];
        if (dora) list.push(['ドラ', dora]);
        if (aka) list.push(['赤ドラ', aka]);
        if (ura) list.push(['裏ドラ', ura]);
        han += dora + aka + ura;
    }
    const pay = payment(han, fu, ctx.dealer);
    const total = ctx.tsumo ? (ctx.dealer ? pay.tsumoOther * 3 : pay.tsumoDealer + pay.tsumoOther * 2) : pay.ron;
    return { han, fu, fuParts: parts, form, yaku: list, pay, total };
}

const WAIT_FORMS = { ryanmen: ['両面待ち', 0], shanpon: ['双碰待ち', 0], kanchan: ['嵌張待ち', 2], penchan: ['辺張待ち', 2], tanki: ['単騎待ち', 2] };
const blockTiles = (m) => (m.type === 'seq' ? [m.tile, m.tile + 1, m.tile + 2] : Array(m.kan ? 4 : 3).fill(m.tile));

function headWhy(t, ctx) {
    const why = [];
    if (isDragon(t)) why.push('役牌');
    if (t === ctx.seatWind) why.push('自風');
    if (t === ctx.roundWind) why.push('場風');
    return why;
}

function fuForm(d, wait, ctx, pinfu) {
    const head = headWhy(d.head, ctx);
    const blocks = [
        {
            tiles: [d.head, d.head],
            kind: '雀頭',
            fu: pinfu ? 0 : head.length * 2,
            why: head.length ? `${head.join('・')}の雀頭は1つにつき2符` : '役牌でない雀頭は0符',
        },
        ...d.melds.map((m, i) => {
            if (m.type === 'seq') return { tiles: blockTiles(m), kind: m.open ? 'チー' : '順子', fu: 0, why: '順子は0符', open: m.open };
            const ronShanpon = !m.open && !ctx.tsumo && wait.type === 'shanpon' && wait.meld === i;
            const open = m.open || ronShanpon;
            const kind = m.kan ? (open ? '明槓' : '暗槓') : open ? '明刻' : '暗刻';
            const fu = ((isYaochu(m.tile) ? 8 : 4) / (open ? 2 : 1)) * (m.kan ? 4 : 1);
            const why = `${isYaochu(m.tile) ? '1・9・字牌' : '2〜8'}の${kind}${ronShanpon ? '（ロンで完成したので明刻扱い）' : ''}`;
            return { tiles: blockTiles(m), kind, fu, why, open: m.open };
        }),
    ];
    const [name, waitFu] = WAIT_FORMS[wait.type];
    const at = wait.type === 'tanki' ? 0 : wait.meld + 1;
    blocks[at].wait = { name, fu: pinfu ? 0 : waitFu, winAt: blocks[at].tiles.indexOf(ctx.winTile) };
    const base = pinfu && ctx.tsumo ? [['平和ツモ', 20, '平和をツモでアガると20符ちょうど']] : [['副底', 20, 'どの手にも付く基本の符']];
    if (!pinfu || !ctx.tsumo) {
        if (ctx.tsumo) base.push(['ツモ', 2, 'ツモでアガった']);
        else if (ctx.menzen) base.push(['門前ロン', 10, '鳴かずにロンでアガった']);
    }
    return { blocks, base };
}

export const blockOf = (meld) => ({ type: meld.kind === 'chi' ? 'seq' : 'tri', tile: meld.tiles[0], open: meld.kind !== 'ankan', kan: meld.tiles.length === 4 });

export function evaluateWin(closed, winCtx) {
    if (shanten(closed) !== -1) return null;
    const melds = winCtx.melds ?? [];
    const fixed = melds.map(blockOf);
    const ctx = { ...winCtx, menzen: fixed.every((m) => !m.open) };
    const c = closed.slice();
    for (const m of melds) for (const t of m.tiles) c[t]++;
    const results = [];
    const pairs = closed.filter((n) => n === 2).length;
    const kokushi = melds.length === 0 && c.every((n, t) => (isYaochu(t) ? n >= 1 : n === 0));
    if (kokushi) results.push(finish([['国士無双', 13]], { fu: 0, parts: [] }, c, ctx));
    if (melds.length === 0 && pairs === 7) {
        const tiles = c.flatMap((n, t) => Array(n).fill(t));
        const y = [];
        if (tiles.every(isHonor)) y.push(['字一色', 13]);
        else {
            commonYaku(ctx, y);
            y.push(['七対子', 2]);
            if (tiles.every((t) => !isYaochu(t))) y.push(['断幺九', 1]);
            if (tiles.every(isYaochu)) y.push(['混老頭', 2]);
            suitYaku(tiles, y, ctx);
        }
        const pairs7 = tiles.filter((t, i) => i % 2 === 0).map((t) => ({ tiles: [t, t], kind: '対子', fu: 0, why: '' }));
        const win = pairs7.find((b) => b.tiles[0] === ctx.winTile);
        if (win) win.wait = { name: '単騎待ち', fu: 0, winAt: 0 };
        results.push(finish(y, { fu: 25, parts: [['七対子', 25]], form: { blocks: pairs7, base: [['七対子', 25, '七対子は25符ちょうど。待ちや対子の符は数えない']] } }, c, ctx));
    }
    for (const d of decompositions(closed)) {
        const full = { head: d.head, melds: [...d.melds, ...fixed] };
        for (const wait of waitTypes(d, ctx.winTile)) {
            const y = regularYaku(full, wait, ctx);
            const pinfu = y.some(([n]) => n === '平和');
            results.push(finish(y, { ...regularFu(full, wait, ctx, y), form: fuForm(full, wait, ctx, pinfu) }, c, ctx));
        }
    }
    return results.filter(Boolean).sort((a, b) => b.total - a.total || b.han - a.han)[0] ?? null;
}
