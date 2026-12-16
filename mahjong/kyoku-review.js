import { dangerOf, shanten, waitsOf } from './logic.js';
import { analyzeWith, riichiAdvice, teacher } from './policy.js';
import { KINDS, tileName } from './tiles.js';

const names = (tiles) => tiles.map(tileName).join('・');
const myTurns = (log) => log.filter((e) => e.kind === 'turn');
const discardsOf = (log, p) => log.filter((e) => e.kind === 'discard' && e.p === p);
const tenpaiTurnOf = (log, p) => discardsOf(log, p).find((e) => e.waits.length)?.turn ?? null;

/* 相手が切った牌は、その相手の手に戻らない限りロンされない。リーチ後は誰が切った牌でも見逃しになるので安全牌に足す */
function safeAgainst(log, q, until) {
    const safe = new Set();
    let riichi = false;
    for (const e of log.slice(0, until)) {
        if (e.kind !== 'discard') continue;
        if (e.p === q) {
            safe.add(e.tile);
            riichi ||= e.riichi;
        } else if (riichi) safe.add(e.tile);
    }
    return { safe, riichi };
}

const beats = (me, other, from) => (me - from + 4) % 4 < (other - from + 4) % 4;

/* 自分の打牌で変わったはずの他家の展開（鳴かれる・見逃される）まで追うと CPU の手番を丸ごと再現することになるので、他家の打牌と鳴きは実際のままとみなす */
export function replayTeacher(log, end) {
    const start = log.findIndex((e) => e.kind === 'turn' && e.miss);
    if (start < 0 || !log[start].menzen) return null;
    const from = log[start];
    const c = from.c14.slice();
    const river = new Set();
    const opp = new Map();
    const oppRiver = new Map([1, 2, 3].map((q) => [q, new Set()]));
    for (const e of log.slice(0, start)) {
        if (e.kind !== 'discard') continue;
        if (e.p === 0) {
            river.add(e.tile);
            continue;
        }
        opp.set(e.p, e.waits);
        oppRiver.get(e.p).add(e.tile);
    }
    const res = { from, tenpaiTurn: null, riichiTurn: null, win: null, dealIn: null, stopped: false };
    let riichi = false;
    let turn = from.turn;
    const lastIndex = log.length - 1;
    for (let i = start; i < log.length; i++) {
        const e = log[i];
        if (e.kind === 'call') {
            if (e.p === 0) return { ...res, stopped: true };
            continue;
        }
        if (e.kind === 'discard') {
            if (e.p === 0) continue;
            opp.set(e.p, e.waits);
            oppRiver.get(e.p).add(e.tile);
            const waits = riichi ? waitsOf(c) : [];
            const furiten = waits.some((w) => river.has(w));
            const robbed = i === lastIndex && end.from === e.p && end.winner !== 0 && !beats(0, end.winner, e.p);
            if (waits.includes(e.tile) && !furiten && !robbed) return { ...res, win: { turn, tile: e.tile, tsumo: false, from: e.p } };
            continue;
        }
        turn = e.turn;
        if (i !== start) {
            if (e.drawn === null) return { ...res, stopped: true };
            c[e.drawn]++;
            if (shanten(c) === -1) return { ...res, win: { turn, tile: e.drawn, tsumo: true } };
        }
        let tile = e.drawn;
        if (!riichi) {
            const a = analyzeWith(teacher, c, e.ctx);
            tile = a.best.tile;
            if (a.best.shanten === 0 && riichiAdvice({ analysis: a, menzen: true, score: e.score, wallCount: e.wallCount })) {
                riichi = true;
                res.riichiTurn = turn;
            }
        }
        for (const [q, waits] of opp) {
            const furiten = waits.some((w) => oppRiver.get(q).has(w));
            if (waits.includes(tile) && !furiten) return { ...res, dealIn: { turn, tile, to: q } };
        }
        c[tile]--;
        river.add(tile);
        if (res.tenpaiTurn === null && shanten(c) === 0) res.tenpaiTurn = turn;
    }
    return res;
}

function winnerLine(log, end, who) {
    const t = tenpaiTurnOf(log, end.winner);
    const riichiAt = discardsOf(log, end.winner).find((e) => e.riichi)?.turn;
    const how = riichiAt ? `${riichiAt}巡目にリーチ` : end.open ? '鳴いた手' : 'リーチなし（ダマ）';
    const since = t === null ? '' : `${t}巡目からテンパイ・`;
    return `${who}は${since}${how}で、待ちは ${names(end.waits)} でした。`;
}

function myLine(log) {
    const t = tenpaiTurnOf(log, 0);
    if (t !== null) return `あなたは ${t}巡目にテンパイ（待ち ${names(discardsOf(log, 0).find((e) => e.waits.length).waits)}）。`;
    const last = discardsOf(log, 0).at(-1);
    return last ? `あなたは最後まで ${last.shanten}シャンテンでした。` : '';
}

function replayLine(cf, actual, who) {
    if (!cf) return null;
    const head = `${cf.from.turn}巡目に ${tileName(cf.from.chosen)} ではなく先生のおすすめ ${tileName(cf.from.best)} を切っていれば、同じツモで`;
    if (cf.dealIn) return `${cf.from.turn}巡目からは先生どおりに打っても、${cf.dealIn.turn}巡目に切る ${tileName(cf.dealIn.tile)} が${who(cf.dealIn.to)}の当たり牌でした。`;
    if (cf.win && (actual.winTurn === null || cf.win.turn < actual.winTurn)) {
        const tenpai = cf.tenpaiTurn === null || cf.tenpaiTurn === cf.win.turn ? '' : `${cf.tenpaiTurn}巡目にテンパイ、`;
        return `${head}${tenpai}${cf.win.turn}巡目に ${tileName(cf.win.tile)} で${cf.win.tsumo ? 'ツモ' : `${who(cf.win.from)}からロン`}アガリできていました。`;
    }
    if (cf.tenpaiTurn !== null && (actual.tenpaiTurn === null || cf.tenpaiTurn < actual.tenpaiTurn)) {
        return `${head}${cf.tenpaiTurn}巡目にテンパイできていました${actual.tenpaiTurn === null ? '' : `（実際より ${actual.tenpaiTurn - cf.tenpaiTurn} 巡早い）`}。`;
    }
    return null;
}

function dealInLines(log, end, who) {
    const at = log.findLastIndex((e) => e.kind === 'turn');
    const e = log[at];
    if (!e || e.chosen !== end.tile) return [];
    const { safe, riichi } = safeAgainst(log, end.winner, at);
    const hand = [];
    for (let t = 0; t < KINDS; t++) if (e.c14[t]) hand.push(t);
    const passes = hand.filter((t) => !end.waits.includes(t));
    const genbutsu = passes.filter((t) => safe.has(t));
    const after = e.c14.slice();
    after[end.tile]--;
    const s = shanten(after);
    const lines = [];
    if (e.riichi) {
        lines.push('リーチ後はツモ切りしかできないので、この放銃はリーチを決めた時点で引き受けたリスクです。相手のリーチが先なら、待ちの広さと打点を見て追いかけるかを決めましょう。');
        return lines;
    }
    const state = s === 0 ? 'テンパイ' : `${s}シャンテン`;
    if (genbutsu.length) lines.push(`このときあなたは${state}。手には${who(end.winner)}の現物 ${names(genbutsu)} があり、これを切れば放銃は避けられました。`);
    else if (passes.length) {
        const seen = e.ctx.visible.map((n, t) => n + e.c14[t]);
        const safest = passes.sort((a, b) => dangerOf(a, [safe], seen).level - dangerOf(b, [safe], seen).level)[0];
        lines.push(`このときあなたは${state}。現物はありませんでしたが、${tileName(safest)}（${dangerOf(safest, [safe], seen).reason}）なら通っていました。`);
    }
    if (e.best !== end.tile && !end.waits.includes(e.best)) lines.push(`先生のおすすめは ${tileName(e.best)} で、これも通っていました。`);
    else if (!riichi && end.open) lines.push(`${who(end.winner)}は鳴いてテンパイしていました。鳴いた牌の色や役牌から、待ちの色を絞って警戒しましょう。`);
    else if (!riichi) lines.push('リーチのないテンパイ（ダマ）への放銃で、先生にも読めない牌でした。河に真ん中の牌が増えてきた人には注意しましょう。');
    if (riichi && s >= 2) lines.push(`${s}シャンテンでリーチに押しても、アガれる見込みは低いです。現物から切ってオリるのが正解の場面でした。`);
    if (riichi && s === 0) lines.push('テンパイからの勝負なので、押したこと自体は悪くありません。');
    return lines;
}

export function kyokuLessons({ log, end, names: playerNames }) {
    const who = (q) => playerNames[q];
    const turns = myTurns(log);
    const misses = turns.filter((e) => e.miss);
    const actual = {
        tenpaiTurn: tenpaiTurnOf(log, 0),
        winTurn: end.winner === 0 ? (turns.at(-1)?.turn ?? null) : null,
    };
    const cf = replayTeacher(log, end);
    const lines = [];
    if (end.draw) lines.push(myLine(log));
    else if (end.winner === 0) {
        lines.push(`${actual.tenpaiTurn === null ? '' : `${actual.tenpaiTurn}巡目にテンパイ、`}${actual.winTurn}巡目に ${tileName(end.tile)} でアガリ。`);
    } else {
        lines.push(winnerLine(log, end, who(end.winner)));
        if (end.from === 0) lines.push(...dealInLines(log, end, who));
        else lines.push(myLine(log));
    }
    const replay = replayLine(cf, actual, who);
    if (replay) lines.push(replay);
    else if (end.winner === 0) lines.push(misses.length ? `先生と違う打牌が ${misses.length} 回ありましたが、今回のツモでは先生どおりでも速さは同じでした。` : '打牌はすべて先生と同じでした。この調子！');
    else if (end.from !== 0) {
        lines.push(
            misses.length
                ? `先生と違う打牌が ${misses.length} 回ありましたが、今回のツモでは先生どおりでも間に合いませんでした。`
                : '打牌はすべて先生と同じでした。手が遠い配牌で、相手が早かった局です。',
        );
    }
    return lines.filter(Boolean);
}
