import { dangerOf, shanten, shouldFold, ukeire, waitsOf } from '../logic.js';
import { cpuBasic, cpuStrong, keepValueCost, ownTiles, teacher } from '../policy.js';
import { predictWaits } from '../insight.js';
import { isHonor, isYaochu, numOf } from '../tiles.js';

const doraCost = (w) => (t, { doraSet }) => (doraSet.has(t) ? w : 0);
const yaochuIn = (c) => c.reduce((n, k, t) => n + (isYaochu(t) ? k : 0), 0);
const waitsAfter = (c14, t) => {
    c14[t]--;
    const w = waitsOf(c14);
    c14[t]++;
    return w;
};
const furitenCost = (t, { c14, discarded }) => (waitsAfter(c14, t).some((w) => discarded.has(w) || w === t) ? 20 : 0);
const dangerCost = (w) => (t, { c14, visible, threats }) => (threats.length ? w * dangerOf(t, threats, c14.map((n, u) => n + visible[u])).level : 0);
/* 受け入れ枚数だけだと、テンパイしたときの待ちの広さを見ない。引いた後に最善に切ったときの受け入れで重み付けする */
const lookaheadCost = (k) => (t, { c14, visible }) => {
    c14[t]--;
    const u = ukeire(c14, visible);
    let next = 0;
    if (u.shanten >= 1 && u.shanten <= 2) {
        for (const { tile: x, left } of u.tiles) {
            if (!left) continue;
            c14[x]++;
            let best = 0;
            for (let d = 0; d < c14.length; d++) {
                if (!c14[d]) continue;
                c14[d]--;
                if (shanten(c14) < u.shanten) best = Math.max(best, ukeire(c14, visible).total);
                c14[d]++;
            }
            c14[x]--;
            next += left * best;
        }
    }
    c14[t]++;
    return next ? u.total - next / k : 0;
};
/* スジに加えて、両面の形に要る牌が4枚見えていれば（壁）その側の両面はないとみなす */
function kabeTileDanger(t, safe, seen) {
    if (safe.has(t)) return { level: 0, reason: '現物' };
    if (isHonor(t)) {
        const v = seen[t];
        if (v >= 3) return { level: 1, reason: `字牌・${v}枚見え` };
        if (v === 2) return { level: 2, reason: '字牌・2枚見え' };
        if (v === 1) return { level: 3, reason: '字牌・1枚見え' };
        return { level: 5, reason: '生牌の字牌' };
    }
    const n = numOf(t);
    const low = n >= 4 && (safe.has(t - 3) || seen[t - 1] >= 4 || seen[t - 2] >= 4);
    const high = n <= 6 && (safe.has(t + 3) || seen[t + 1] >= 4 || seen[t + 2] >= 4);
    if (n <= 3 || n >= 7) {
        const suji = n <= 3 ? high : low;
        const edge = Math.min(n, 10 - n);
        if (suji) return { level: edge + 1, reason: 'スジ・壁' };
        return { level: edge + 5, reason: '無スジ' };
    }
    if (low && high) return { level: 2, reason: '両スジ・壁' };
    if (low || high) return { level: 5, reason: '片スジ・壁' };
    return { level: 9, reason: '無スジの真ん中' };
}
const kabeDangerOf = (t, threats, seen) =>
    threats.length ? threats.map((safe) => kabeTileDanger(t, safe, seen)).reduce((a, b) => (b.level > a.level ? b : a)) : null;
const kabeCost = (t, { c14, visible, threats }) => (threats.length ? kabeDangerOf(t, threats, c14.map((n, u) => n + visible[u])).level : 0);
const callLoose = (maxYaochu, yakuhaiNeedsProgress = false) => ({ c, options, tile, yakuhai, meldTiles, hasYakuhaiMeld, threatened }) => {
    const now = shanten(c);
    let best = null;
    for (const o of options) {
        if (o.kind === 'minkan') continue;
        const after = c.slice();
        for (const t of ownTiles(o, tile)) after[t]--;
        const s = shanten(after);
        const isYakuhai = o.kind === 'pon' && yakuhai.has(tile);
        const tanyao = [...meldTiles, ...o.tiles].every((t) => !isYaochu(t)) && yaochuIn(after) <= maxYaochu;
        const ok = isYakuhai ? (yakuhaiNeedsProgress ? s < now : s <= now) : s < now && (hasYakuhaiMeld || tanyao);
        if (!ok || (threatened && s > 0)) continue;
        if (!best || s < best.s) best = { o, s };
    }
    return best?.o ?? null;
};
const readScores = new WeakMap();
const scoresOf = (ctx, i, seen) => {
    if (!readScores.has(ctx)) readScores.set(ctx, []);
    const cache = readScores.get(ctx);
    if (!cache[i]) {
        const p = predictWaits({ ...ctx.threatReads[i], seen });
        cache[i] = new Map([...p.likely, ...p.caution, ...p.safer].map((x) => [x.tile, x.score]));
    }
    return cache[i];
};
/* 予想の点数は無スジの真ん中で約11。今の危険度（0〜9）と同じ目盛りにそろえるため 0.8 倍する */
const readDangerOf = (mix) => (t, threats, seen, ctx) => {
    if (!threats.length) return null;
    let worst = null;
    threats.forEach((safe, i) => {
        const base = dangerOf(t, [safe], seen);
        const level = base.level === 0 ? 0 : (1 - mix) * base.level + mix * 0.8 * (scoresOf(ctx, i, seen).get(t) ?? 0);
        if (!worst || level > worst.level) worst = { level, reason: base.reason };
    });
    return worst;
};
const readCost = (mix) => (t, ctx) => (ctx.threats.length ? readDangerOf(mix)(t, ctx.threats, ctx.c14.map((n, u) => n + ctx.visible[u]), ctx).level : 0);
/* オリるほどではないが、2つ以上鳴いた相手にも押しながら安全寄りの牌を選ぶ */
const meldedCost = (w) => (t, { c14, visible, opponents }) => {
    const soft = opponents.filter((o) => !o.riichi && o.melds >= 2).map((o) => o.safe);
    return soft.length ? w * dangerOf(t, soft, c14.map((n, u) => n + visible[u])).level : 0;
};
/* 役がなくても流局時のテンパイは罰符をもらえるので、残り山が少ないときはテンパイになる鳴きを取る */
const keishikiCall = (wall) => (a) => {
    if (a.wallCount <= wall && !a.threatened) {
        const o = a.options.find((x) => {
            if (x.kind === 'minkan') return false;
            const after = a.c.slice();
            for (const t of ownTiles(x, a.tile)) after[t]--;
            return shanten(after) === 0;
        });
        if (o) return o;
    }
    return teacher.call(a);
};
const openOpponents = (pick) => (w) => (t, { c14, visible, opponents }) => {
    const soft = opponents.filter((o) => !o.riichi && o.melds >= 1 && pick(o)).map((o) => o.safe);
    return soft.length ? w * dangerOf(t, soft, c14.map((n, u) => n + visible[u])).level : 0;
};
/* 鳴いた数字の牌が1色にそろっていれば、その色で手を作っている（混一色・清一色）とみて、その色と字牌を危険とみる */
const flushSuitOf = (o) => {
    const suits = new Set(o.meldTiles.filter((t) => !isHonor(t)).map((t) => Math.floor(t / 9)));
    return suits.size === 1 ? [...suits][0] : null;
};
const flushCost = (w) => (t, { opponents }) =>
    opponents.some((o) => !o.riichi && !o.safe.has(t) && flushSuitOf(o) !== null && (isHonor(t) || Math.floor(t / 9) === flushSuitOf(o))) ? w : 0;
/* 受け入れのうち、ドラを引く分を重く数える（ドラ受けを残す） */
const doraUkeireCost = (w) => (t, { c14, visible, doraSet }) => {
    c14[t]--;
    const u = ukeire(c14, visible);
    c14[t]++;
    return -w * u.tiles.reduce((s, x) => s + (doraSet.has(x.tile) ? x.left : 0), 0);
};
/* 序盤の孤立した役牌は、まだ2枚以上残っていればポンの種として残す */
const yakuhaiKeepCost = (w) => (t, { c14, visible, yakuhai, wallCount }) => (wallCount >= 50 && yakuhai.has(t) && c14[t] === 1 && visible[t] <= 1 ? w : 0);
/* 中盤以降、誰もリーチしていないうちから、2枚以上見えた字牌を安全牌として1枚残す */
const safeKeepCost = (w) => (t, { c14, visible, threats, wallCount }) => (!threats.length && wallCount <= 54 && isHonor(t) && c14[t] === 1 && visible[t] >= 2 ? w : 0);
/* 他家が切った牌は他家の手に残りにくく、山にいやすいとみて、その受け入れを重く数える */
const yamaReadCost = (w) => (t, { c14, visible, opponents }) => {
    c14[t]--;
    const u = ukeire(c14, visible);
    c14[t]++;
    return -w * u.tiles.reduce((s, x) => s + (x.left * opponents.filter((o) => o.safe.has(x.tile)).length) / 3, 0);
};
const handValue = ({ hand, doraSet, akaKinds }) => hand.reduce((s, n, t) => s + (doraSet.has(t) ? n : 0), 0) + akaKinds.size;
/* オリるときも、ほぼ安全な牌（危険度1〜max）の中では手が進む牌を選ぶ（回し打ち） */
const mawashiDangerOf = (max) => (t, threats, seen) => {
    const d = dangerOf(t, threats, seen);
    return d && d.level >= 1 && d.level <= max ? { ...d, level: 1 } : d;
};
const plus = (...fs) => (t, ctx) => fs.reduce((s, f) => s + f(t, ctx), 0);

export const POLICIES = {
    cpuBasic,
    teacher,
    cpuStrong,
    'push-1shanten': { ...teacher, shouldFold: (bestShanten) => bestShanten >= 2 },
    'fold-1shanten': { ...teacher, shouldFold: (bestShanten) => bestShanten >= 1 },
    'no-call': { ...teacher, call: () => null },
    'fear-2melds': { ...teacher, isThreat: ({ riichi, melds }) => riichi || melds >= 2 },
    'fear-3melds': { ...teacher, isThreat: ({ riichi, melds }) => riichi || melds >= 3 },
    'dama-if-yaku': { ...teacher, riichi: (s) => teacher.riichi(s) && s.damaValue() === 0 },
    'keep-dora-2': { ...teacher, discardCost: doraCost(2) },
    'keep-dora-4': { ...teacher, discardCost: doraCost(4) },
    'keep-dora-aka-4': { ...cpuBasic, discardCost: keepValueCost },
    'tanyao-lean': { ...teacher, discardCost: (t, { c14 }) => (isYaochu(t) && yaochuIn(c14) <= 3 ? -3 : 0) },
    'dama-if-7700': { ...teacher, riichi: (s) => teacher.riichi(s) && s.damaValue() < 7700 },
    'avoid-furiten': { ...teacher, discardCost: plus(keepValueCost, furitenCost) },
    'push-safer-1': { ...cpuBasic, discardCost: plus(keepValueCost, dangerCost(1)) },
    'push-safer-2': { ...cpuBasic, discardCost: plus(keepValueCost, dangerCost(2)) },
    'fold-weak-tenpai': { ...teacher, shouldFold: (s, total) => shouldFold(s, total) || (s === 0 && total <= 2) },
    'lookahead-10': { ...teacher, discardCost: plus(keepValueCost, lookaheadCost(10)) },
    'ps-half': { ...cpuBasic, discardCost: plus(keepValueCost, dangerCost(0.5)) },
    'ps-push-1shanten': { ...teacher, shouldFold: (bestShanten) => bestShanten >= 2 },
    'ps-fold-1shanten-12': { ...teacher, shouldFold: (s, total) => s >= 2 || (s === 1 && total < 12) },
    'ps-furiten': { ...teacher, discardCost: plus(keepValueCost, dangerCost(1), furitenCost) },
    kabe: { ...teacher, dangerOf: kabeDangerOf, discardCost: plus(keepValueCost, kabeCost) },
    'call-tanyao-2': { ...teacher, call: callLoose(2) },
    'ps-fear-2melds': { ...teacher, isThreat: ({ riichi, melds }) => riichi || melds >= 2 },
    'ps-fear-3melds': { ...teacher, isThreat: ({ riichi, melds }) => riichi || melds >= 3 },
    'call-tanyao-0': { ...teacher, call: callLoose(0) },
    'call-yakuhai-only': { ...teacher, call: callLoose(-1) },
    'call-yakuhai-strict': { ...teacher, call: callLoose(0, true) },
    'fold-1shanten-6': { ...teacher, shouldFold: (s, total) => s >= 2 || (s === 1 && total < 6) },
    'al-last-no-fold': { ...teacher, shouldFold: (s, total, { standing }) => !(standing.allLast && standing.rank === 4) && shouldFold(s, total) },
    'al-top-fold': { ...teacher, shouldFold: (s, total, { standing }) => (standing.allLast && standing.rank === 1 ? s >= 1 : shouldFold(s, total)) },
    'al-low-no-fold': { ...teacher, shouldFold: (s, total, { standing }) => !(standing.allLast && standing.rank >= 3) && shouldFold(s, total) },
    'al-top-fold-all': { ...teacher, shouldFold: (s, total, { standing }) => (standing.allLast && standing.rank === 1 ? true : shouldFold(s, total)) },
    'al-top-call-1': { ...teacher, call: (a) => (a.standing.allLast && a.standing.rank === 1 ? callLoose(1) : teacher.call)(a) },
    'al-top-call-2': { ...teacher, call: (a) => (a.standing.allLast && a.standing.rank === 1 ? callLoose(2) : teacher.call)(a) },
    'lead-fold': { ...teacher, shouldFold: (s, total, { standing }) => (standing.rank === 1 && standing.toBelow >= 12000 ? s >= 1 : shouldFold(s, total)) },
    'read-danger': { ...teacher, dangerOf: readDangerOf(1), discardCost: plus(keepValueCost, readCost(1)) },
    'read-blend': { ...teacher, dangerOf: readDangerOf(0.5), discardCost: plus(keepValueCost, readCost(0.5)) },
    'soft-melds-half': { ...teacher, discardCost: plus(teacher.discardCost, meldedCost(0.5)) },
    'plan-defend-call': { ...teacher, call: (a) => (a.late && a.standing.rank === 1 && a.standing.toBelow >= 8000 ? callLoose(1) : teacher.call)(a) },
    'plan-value-push': { ...teacher, shouldFold: (s, total, { late, standing }) => (late && standing.rank === 4 && standing.toAbove >= 8000 ? s >= 2 : shouldFold(s, total)) },
    'dealer-push': { ...teacher, shouldFold: (s, total, { dealer }) => (dealer ? s >= 2 : shouldFold(s, total)) },
    'keishiki-12': { ...teacher, call: keishikiCall(12) },
    'keishiki-24': { ...teacher, call: keishikiCall(24) },
    'soft-open1-half': { ...teacher, discardCost: plus(teacher.discardCost, openOpponents(() => true)(0.5)) },
    'soft-open1-1': { ...teacher, discardCost: plus(teacher.discardCost, openOpponents(() => true)(1)) },
    'soft-open-late-1': { ...teacher, discardCost: plus(teacher.discardCost, openOpponents((o) => o.river >= 8)(1)) },
    'flush-read-3': { ...teacher, discardCost: plus(teacher.discardCost, flushCost(3)) },
    'soft-melds-1': { ...teacher, discardCost: plus(teacher.discardCost, meldedCost(1)) },
    'dora-ukeire-half': { ...teacher, discardCost: plus(teacher.discardCost, doraUkeireCost(0.5)) },
    'yakuhai-keep-2': { ...teacher, discardCost: plus(teacher.discardCost, yakuhaiKeepCost(2)) },
    'safe-keep-2': { ...teacher, discardCost: plus(teacher.discardCost, safeKeepCost(2)) },
    'yama-read-1': { ...teacher, discardCost: plus(teacher.discardCost, yamaReadCost(1)) },
    'value-push-2': { ...teacher, shouldFold: (s, total, ctx) => (s === 1 && handValue(ctx) >= 2 ? false : shouldFold(s, total)) },
    'cheap-fold-12': { ...teacher, shouldFold: (s, total, ctx) => shouldFold(s, total) || (s === 1 && handValue(ctx) === 0 && total < 12) },
    'mawashi-2': { ...teacher, dangerOf: mawashiDangerOf(2) },
    'mawashi-3': { ...teacher, dangerOf: mawashiDangerOf(3) },
    'cheap-tenpai-fold': { ...teacher, shouldFold: (s, total, ctx) => shouldFold(s, total) || (s === 0 && total <= 4 && handValue(ctx) === 0) },
    'value-push-2shanten': { ...teacher, shouldFold: (s, total, ctx) => (s === 2 && handValue(ctx) >= 3 && ctx.wallCount >= 36 ? false : shouldFold(s, total)) },
};
