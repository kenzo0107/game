import { KINDS, isHonor, isTerminal, isYaochu, numOf, suitOf, tileName } from './tiles.js';

export const SUIT_NAMES = ['萬子', '筒子', '索子'];

const cache = new Map();
const CACHE_LIMIT = 300000;

export function regularShanten(c, called) {
    const w = c.slice();
    let best = 8;
    const scan = (i, m, t, head) => {
        while (i < KINDS && w[i] === 0) i++;
        if (i >= KINDS) {
            const s = 8 - 2 * m - Math.min(t, 4 - m) - (head ? 1 : 0);
            if (s < best) best = s;
            return;
        }
        const seqOk = i < 27 && i % 9 <= 6;
        if (w[i] >= 3) {
            w[i] -= 3;
            scan(i, m + 1, t, head);
            w[i] += 3;
        }
        if (seqOk && w[i + 1] && w[i + 2]) {
            w[i]--, w[i + 1]--, w[i + 2]--;
            scan(i, m + 1, t, head);
            w[i]++, w[i + 1]++, w[i + 2]++;
        }
        if (m + t < 4) {
            if (w[i] >= 2) {
                w[i] -= 2;
                scan(i, m, t + 1, head);
                w[i] += 2;
            }
            if (i < 27 && i % 9 <= 7 && w[i + 1]) {
                w[i]--, w[i + 1]--;
                scan(i, m, t + 1, head);
                w[i]++, w[i + 1]++;
            }
            if (seqOk && w[i + 2]) {
                w[i]--, w[i + 2]--;
                scan(i, m, t + 1, head);
                w[i]++, w[i + 2]++;
            }
        }
        const k = w[i];
        w[i] = 0;
        scan(i + 1, m, t, head);
        w[i] = k;
    };
    scan(0, called, 0, false);
    for (let i = 0; i < KINDS; i++) {
        if (w[i] >= 2) {
            w[i] -= 2;
            scan(0, called, 0, true);
            w[i] += 2;
        }
    }
    return best;
}

export function chiitoiShanten(c) {
    let pairs = 0;
    let kinds = 0;
    for (const n of c) {
        if (n >= 1) kinds++;
        if (n >= 2) pairs++;
    }
    return 6 - pairs + Math.max(0, 7 - kinds);
}

export function kokushiShanten(c) {
    let kinds = 0;
    let pair = 0;
    for (let t = 0; t < KINDS; t++) {
        if (!isYaochu(t) || c[t] === 0) continue;
        kinds++;
        if (c[t] >= 2) pair = 1;
    }
    return 13 - kinds - pair;
}

/* 鳴いた面子は手の中から抜けるので、手の中の枚数（13・14枚から3枚ずつ減る）から鳴いた面子の数がわかる */
export const calledOf = (c) => Math.floor((14 - c.reduce((a, b) => a + b, 0)) / 3);

export function shanten(c) {
    const key = c.join('');
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const called = calledOf(c);
    const v = called > 0 ? regularShanten(c, called) : Math.min(regularShanten(c, 0), chiitoiShanten(c), kokushiShanten(c));
    if (cache.size > CACHE_LIMIT) cache.clear();
    cache.set(key, v);
    return v;
}

export function ukeire(c, visible) {
    const base = shanten(c);
    const tiles = [];
    let total = 0;
    for (let t = 0; t < KINDS; t++) {
        if (c[t] >= 4) continue;
        c[t]++;
        const s = shanten(c);
        c[t]--;
        if (s < base) {
            const left = Math.max(0, 4 - c[t] - visible[t]);
            tiles.push({ tile: t, left });
            total += left;
        }
    }
    return { shanten: base, tiles, total };
}

export function waitsOf(c13) {
    if (shanten(c13) !== 0) return [];
    const waits = [];
    for (let t = 0; t < KINDS; t++) {
        if (c13[t] >= 4) continue;
        c13[t]++;
        if (shanten(c13) === -1) waits.push(t);
        c13[t]--;
    }
    return waits;
}

export function dangerOf(t, threats, seen) {
    if (threats.length === 0) return null;
    let worst = { level: -1, reason: '' };
    for (const safe of threats) {
        const d = tileDanger(t, safe, seen);
        if (d.level > worst.level) worst = d;
    }
    return worst;
}

function tileDanger(t, safe, seen) {
    if (safe.has(t)) return { level: 0, reason: '現物' };
    if (isHonor(t)) {
        const v = seen[t];
        if (v >= 3) return { level: 1, reason: `字牌・${v}枚見え` };
        if (v === 2) return { level: 2, reason: '字牌・2枚見え' };
        if (v === 1) return { level: 3, reason: '字牌・1枚見え' };
        return { level: 5, reason: '生牌の字牌' };
    }
    const n = numOf(t);
    const low = n >= 4 && safe.has(t - 3);
    const high = n <= 6 && safe.has(t + 3);
    if (n <= 3 || n >= 7) {
        const suji = n <= 3 ? high : low;
        const edge = Math.min(n, 10 - n);
        if (suji) return { level: edge + 1, reason: 'スジ' };
        return { level: edge + 5, reason: '無スジ' };
    }
    if (low && high) return { level: 2, reason: '両スジ' };
    if (low || high) return { level: 5, reason: '片スジ' };
    return { level: 9, reason: '無スジの真ん中' };
}

export function dangerLabel(level) {
    if (level === null || level === undefined) return null;
    if (level === 0) return { text: '安全', tone: 'safe' };
    if (level <= 3) return { text: 'ほぼ安全', tone: 'safe' };
    if (level <= 6) return { text: '注意', tone: 'warn' };
    return { text: '危険', tone: 'danger' };
}

function neighbors(c, t) {
    if (isHonor(t)) return 0;
    let n = 0;
    for (const d of [-2, -1, 1, 2]) {
        const u = t + d;
        if (u >= 0 && Math.floor(u / 9) === Math.floor(t / 9) && c[u] > 0) n++;
    }
    return n;
}

// 受け入れが同じときに、より使い道の少ない牌から切るための目安
function keepValue(c, t, yakuhai) {
    const isolated = c[t] === 1 && neighbors(c, t) === 0;
    if (isolated) {
        if (isHonor(t)) return yakuhai.has(t) ? 1 : 0;
        if (isTerminal(t)) return 2;
        const n = numOf(t);
        return n === 2 || n === 8 ? 3 : 4;
    }
    return 5 + c[t] + neighbors(c, t);
}

function describe(c, t, yakuhai) {
    if (c[t] >= 3) return '刻子を崩す';
    if (c[t] === 2) return isHonor(t) && yakuhai.has(t) ? '役牌の対子を崩す（もったいない）' : '対子を崩す';
    if (isHonor(t)) {
        if (yakuhai.has(t)) return '孤立した役牌。重なれば1翻だが、序盤で切るのもアリ';
        return '孤立した字牌。役にならないので切りやすい';
    }
    if (neighbors(c, t) === 0) return isTerminal(t) ? '孤立した端の牌。使い道が少ない' : '孤立牌';
    const s = Math.floor(t / 9);
    const inSuit = (u) => u >= s * 9 && u < s * 9 + 9 && c[u] > 0;
    const inSeq = [t - 2, t - 1, t].some((a) => inSuit(a) && inSuit(a + 1) && inSuit(a + 2) && a % 9 <= 6);
    if (inSeq) return '順子（完成した面子）の一部';
    return 'ターツ（2枚の組み合わせ）を崩す';
}

export const shouldFold = (bestShanten, total) => bestShanten >= 2 || (bestShanten === 1 && total < 8);

export function analyzeHand(c14, ctx) {
    const seen = c14.map((n, t) => n + ctx.visible[t]);
    const cands = [];
    for (let t = 0; t < KINDS; t++) {
        if (c14[t] === 0 || ctx.forbidden?.has(t)) continue;
        c14[t]--;
        ctx.visible[t]++;
        const u = ukeire(c14, ctx.visible);
        ctx.visible[t]--;
        const waits = u.shanten === 0 ? waitsOf(c14) : [];
        c14[t]++;
        cands.push({
            tile: t,
            shanten: u.shanten,
            tiles: u.tiles,
            total: u.total,
            waits,
            value: u.total - (ctx.discardCost?.(t, c14) ?? 0),
            danger: (ctx.dangerOf ?? dangerOf)(t, ctx.threats, seen),
            keep: keepValue(c14, t, ctx.yakuhai),
            reason: describe(c14, t, ctx.yakuhai),
        });
    }
    const byEfficiency = (a, b) => a.shanten - b.shanten || b.value - a.value || a.keep - b.keep || (a.danger?.level ?? 0) - (b.danger?.level ?? 0);
    const eff = [...cands].sort(byEfficiency);
    const bestShanten = eff[0].shanten;
    const fold = ctx.threats.length > 0 && (ctx.shouldFold ?? shouldFold)(bestShanten, eff[0].total, ctx);
    const ranked = fold ? [...cands].sort((a, b) => a.danger.level - b.danger.level || byEfficiency(a, b)) : eff;
    const top = ranked[0];
    for (const cand of cands) {
        cand.grade = gradeOf(cand, top, fold, bestShanten);
    }
    return { cands: ranked, best: top, bestShanten, fold, agari: shanten(c14) === -1 };
}

function gradeOf(cand, top, fold, bestShanten) {
    if (cand.tile === top.tile) return 'best';
    if (fold) return cand.danger.level <= Math.max(1, top.danger.level) ? 'good' : cand.danger.level >= 7 ? 'bad' : 'ok';
    if (cand.shanten > bestShanten) return 'bad';
    if (cand.total >= top.total * 0.85) return 'good';
    return 'ok';
}

export function resultText(cand) {
    if (cand.shanten === 0) {
        const left = cand.tiles.reduce((s, x) => s + x.left, 0);
        return `テンパイ・待ち ${cand.waits.map(tileName).join(' ')}（残り${left}枚）`;
    }
    return `${cand.shanten}シャンテン・受け入れ ${cand.tiles.length}種${cand.total}枚`;
}

export function reviewDiscard(analysis, tile) {
    const chosen = analysis.cands.find((x) => x.tile === tile);
    const best = analysis.best;
    if (chosen.tile === best.tile || chosen.grade === 'good') {
        return { grade: 'best', text: chosen.tile === best.tile ? '◎ 最善手！' : '○ 好打。ほぼ最善と同じ価値です' };
    }
    const close = chosen.grade === 'ok';
    const verdict = close ? 'おしい！' : 'うーん…';
    if (analysis.fold) {
        return {
            grade: 'miss',
            close,
            advice: { verdict: close ? 'おしい！' : 'あぶない！', text: `オリるなら ${tileName(best.tile)} が安全（${best.danger.reason}）` },
            text: `△ オリるなら ${tileName(best.tile)}（${best.danger.reason}）が安全でした。${tileName(tile)} は ${chosen.danger.reason}`,
        };
    }
    if (chosen.shanten > best.shanten) {
        return {
            grade: 'miss',
            close,
            advice: { verdict, text: `シャンテン数が戻ったよ。${tileName(best.tile)} を切ろう` },
            text: `✕ シャンテン数が戻りました。${tileName(best.tile)} を切れば ${resultText(best)}`,
        };
    }
    const more = best.total - chosen.total;
    return {
        grade: 'miss',
        close,
        advice: { verdict, text: more > 0 ? `${tileName(best.tile)} なら受け入れ +${more}枚` : `${tileName(best.tile)} を切るほうが手が育つよ` },
        text: `△ ${tileName(best.tile)} を切れば受け入れが ${more} 枚多くなりました`,
    };
}

export function situationTip({ analysis, turn, threatNames, hasYakuDama }) {
    const s = analysis.bestShanten;
    if (analysis.agari) return 'アガリの形です！ ツモ ボタンでアガりましょう。';
    if (threatNames.length > 0) {
        const who = threatNames.join('と');
        if (analysis.fold) {
            return `${who}がリーチ。あなたは${s}シャンテンで勝ち目が薄いので「ベタオリ」がおすすめ。安全な順は 現物 → 字牌（見えている枚数が多いもの）→ スジ。手牌の色が危険度です（緑=安全・黄=注意・赤=危険）。`;
        }
        return `${who}がリーチ。手が進んでいるので押してもよい場面。ただし危険度が赤い牌は放銃（相手に振り込むこと）に注意。`;
    }
    if (s === 0) {
        return hasYakuDama
            ? 'テンパイ！ 役があるのでリーチしなくてもアガれます（ダマ）。リーチすると1翻アップ＋裏ドラのチャンス。'
            : 'テンパイ！ このままでは役がないのでロンできません。リーチ ボタンを押してから切りましょう。';
    }
    if (s === 1) return '1シャンテン。あと1枚でテンパイ。受け入れ枚数（★の牌）が最も多くなる切り方を選びましょう。';
    if (turn < 6) return '序盤は孤立した字牌・端の牌（1・9）から切り、真ん中の牌（3〜7）を残すのが基本です。';
    return `${s}シャンテン。2枚の組み合わせ（ターツ）を大事にして、孤立牌から整理しましょう。`;
}

const READ_MIN_DISCARDS = 5;
export const isMiddle = (t) => !isHonor(t) && numOf(t) >= 3 && numOf(t) <= 7;

export function readRiver(tiles) {
    if (tiles.length < READ_MIN_DISCARDS) return [];
    const reads = [];
    const early = tiles.slice(0, 6);
    const perSuit = [0, 1, 2].map((s) => tiles.filter((t) => !isHonor(t) && suitOf(t) === s).length);
    const numbers = perSuit.reduce((a, b) => a + b, 0);
    const fewest = Math.min(...perSuit);
    const kept = perSuit.indexOf(fewest);
    if ((fewest === 0 && numbers >= 8) || (fewest === 1 && numbers >= 12)) {
        const suit = SUIT_NAMES[kept];
        const why = fewest === 0 ? `${suit}を1枚も切っていない` : `${suit}を1枚しか切っていない`;
        reads.push({ aim: `${suit}の染め手（混一色・清一色）`, why, danger: `${suit}と字牌`, focus: (t) => isHonor(t) || suitOf(t) === kept });
    }
    if (early.filter(isYaochu).length >= early.length - 1) {
        reads.push({ aim: 'タンヤオ（2〜8だけの手）', why: '最初に1・9・字牌ばかり切っている', danger: '3〜7の数牌', focus: (t) => !isYaochu(t) });
    }
    if (early.filter(isMiddle).length >= 4) {
        const kokushi = tiles.length >= 8 && tiles.every((t) => !isYaochu(t));
        reads.push({
            aim: kokushi ? '国士無双' : '1・9・字牌を使う手（チャンタ・国士無双）',
            why: kokushi ? '1・9・字牌を1枚も切っていない' : '序盤から真ん中の牌を切っている',
            danger: '1・9・字牌',
            focus: isYaochu,
        });
    }
    if (tiles.length >= 8 && tiles.every((t) => !isHonor(t)) && fewest > 0) {
        reads.push({ aim: '字牌を使う手（役牌・七対子）', why: '字牌を1枚も切っていない', danger: '字牌', focus: isHonor });
    }
    return reads;
}

export function handTraits(c13) {
    const s = shanten(c13);
    const traits = [s === 0 ? `テンパイ（待ち ${waitsOf(c13).map(tileName).join(' ')}）` : `${s}シャンテン`];
    if (c13.every((n, t) => n === 0 || !isYaochu(t))) traits.push('タンヤオ形');
    const perSuit = [0, 1, 2].map((su) => c13.slice(su * 9, su * 9 + 9).reduce((a, b) => a + b, 0));
    const honors = c13.slice(27).reduce((a, b) => a + b, 0);
    const main = perSuit.indexOf(Math.max(...perSuit));
    if (perSuit[main] + honors === 13) traits.push(`${SUIT_NAMES[main]}の染め手`);
    const honorPairs = c13.flatMap((n, t) => (isHonor(t) && n >= 2 ? [tileName(t)] : []));
    if (honorPairs.length) traits.push(`字牌の対子 ${honorPairs.join(' ')}`);
    return traits;
}
