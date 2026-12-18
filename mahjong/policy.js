import { analyzeHand, dangerOf, shanten, shouldFold } from './logic.js';
import { isYaochu } from './tiles.js';

const tilesOf = (c) => c.flatMap((n, t) => Array(n).fill(t));

export const ownTiles = (meld, called) => {
    const own = [...meld.tiles];
    own.splice(own.indexOf(called), 1);
    return own;
};

export function riichiAdvice({ analysis, menzen, score, wallCount }) {
    return menzen && analysis.best.shanten === 0 && !analysis.fold && score >= 1000 && wallCount >= 4;
}

/* 鳴くと門前の役（リーチ・ツモ・平和）がなくなるので、役牌か断幺九が確実なときだけ鳴く */
const callAdviceWith = (maxYaochu) => ({ c, options, tile, yakuhai, meldTiles, hasYakuhaiMeld, threatened }) => {
    const now = shanten(c);
    let best = null;
    for (const o of options) {
        if (o.kind === 'minkan') continue;
        const after = c.slice();
        for (const t of ownTiles(o, tile)) after[t]--;
        const s = shanten(after);
        const isYakuhai = o.kind === 'pon' && yakuhai.has(tile);
        const tanyao = [...meldTiles, ...o.tiles].every((t) => !isYaochu(t)) && tilesOf(after).filter(isYaochu).length <= maxYaochu;
        const ok = isYakuhai ? s <= now : s < now && (hasYakuhaiMeld || tanyao);
        if (!ok || (threatened && s > 0)) continue;
        if (!best || s < best.s) best = { o, s };
    }
    return best?.o ?? null;
};

export const callAdvice = callAdviceWith(1);

/* カンは相手にドラを増やし槍槓の的にもなるので、リーチ者がいるときは自分もリーチしているときしかしない */
export function kanAdvice({ options, c, riichi, threatened }) {
    if (!options.length) return null;
    if (riichi) return options[0];
    if (threatened) return null;
    const now = shanten(c);
    return (
        options.find((o) => {
            const after = c.slice();
            after[o.tile] -= o.kind === 'ankan' ? 4 : 1;
            return shanten(after) <= now;
        }) ?? null
    );
}

/* 同点は席順の早いほうを上位にする（終局時の順位の付け方と同じ） */
export function standingOf({ scores, seat, round, rounds }) {
    const order = [0, 1, 2, 3].sort((a, b) => scores[b] - scores[a] || a - b);
    const rank = order.indexOf(seat) + 1;
    return {
        allLast: round === rounds - 1,
        rank,
        above: rank === 1 ? null : order[rank - 2],
        toAbove: rank === 1 ? 0 : scores[order[rank - 2]] - scores[seat],
        toBelow: rank === 4 ? 0 : scores[seat] - scores[order[rank]],
    };
}

export const isThreat = ({ riichi }) => riichi;

export const cpuBasic = { shouldFold, isThreat, riichi: riichiAdvice, call: callAdvice, kan: kanAdvice };

/* 先生の指示を改善しても CPU が同じだけ強くならないよう、CPU は cpuBasic に据え置き、改善は teacher だけに入れる */
/* 受け入れ4枚分までなら、ドラと最後の1枚の赤5を残す。重みは sim で 2・4 を比べ、4 だけが勝ちにつながった */
export const keepValueCost = (t, { doraSet, akaKinds, c14 }) => (doraSet.has(t) || (akaKinds.has(t) && c14[t] === 1) ? 4 : 0);

/* 押すときの危険度は同点の決め手にしか使っていなかった。受け入れ1枚と危険度1段階を同じ重さで比べると、放銃が減って勝ちにつながった（重み2は1と差が見えなかった） */
export const pushSaferCost = (t, { c14, visible, threats }) => (threats.length ? dangerOf(t, threats, c14.map((n, u) => n + visible[u])).level : 0);

/* 1・9・字牌が1枚残るだけでも断幺九の鳴きを許すと、鳴いた後にアガれない手が増えた。0枚・2枚を比べ、0枚だけが勝ちにつながった */
export const teacher = { ...cpuBasic, discardCost: (t, ctx) => keepValueCost(t, ctx) + pushSaferCost(t, ctx), call: callAdviceWith(0) };

const DAMA_ENOUGH = 7700;

export function riichiJudge({ dama, riichi, standing, need }) {
    if (dama.max === 0) return { riichi: true, reason: '役がないのでリーチしないとロンできない' };
    if (standing.allLast && standing.rank === 1) {
        return dama.min > 0
            ? { riichi: false, reason: 'オーラスのトップ目。アガれば終わりなので、ダマで出アガリを逃さない' }
            : { riichi: true, reason: 'オーラスのトップ目だが、待ちによっては役がない。リーチで確実にアガれる形にする' };
    }
    if (standing.allLast) {
        if (dama.min > 0 && dama.min >= need) return { riichi: false, reason: `ダマでも${dama.min.toLocaleString()}点で順位が上がる。リーチで警戒されるより出アガリ` };
        if (riichi >= need) return { riichi: true, reason: `ダマ${dama.max.toLocaleString()}点では足りない。リーチして${riichi.toLocaleString()}点にすれば順位が上がる` };
        return { riichi: true, reason: `逆転には${need.toLocaleString()}点必要。リーチしてツモ・裏ドラで届かせる` };
    }
    if (dama.min >= DAMA_ENOUGH) return { riichi: false, reason: `ダマでも${dama.min.toLocaleString()}点ある。リーチで警戒されるより出アガリ` };
    return { riichi: true, reason: dama.min > 0 ? `ダマだと${dama.min.toLocaleString()}点。リーチで打点を上げる` : '待ちによっては役がない。リーチで役を付ける' };
}

/* CPU「つよい」は先生と同じ打ち方に、ダマとオーラスの順位判断を足す。sim ではダマ（dama-if-7700）もオーラスの判断も勝ち負けに差が出なかったので、先生の★には入れず、リーチで待ちを教えてくれない相手として使う */
export const cpuStrong = { ...teacher, riichi: (s) => riichiAdvice(s) && riichiJudge(s.judge()).riichi };

export const CPU_LEVELS = { normal: cpuBasic, strong: cpuStrong };

export const analyzeWith = (policy, c14, ctx) =>
    analyzeHand(c14, { ...ctx, hand: c14, shouldFold: policy.shouldFold, dangerOf: policy.dangerOf && ((t, threats, seen) => policy.dangerOf(t, threats, seen, ctx)), discardCost: policy.discardCost && ((t, c) => policy.discardCost(t, { ...ctx, c14: c })) });
