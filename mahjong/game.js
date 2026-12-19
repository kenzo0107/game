import { handAims } from './aims.js';
import { createBgm } from './bgm.js';
import { createVoice } from './voice.js';
import { kyokuPlan, planCheck } from './game-plan.js';
import { hanchanReview } from './hanchan-review.js';
import { kyokuLessons } from './kyoku-review.js';
import { explainDiscard, gradePrediction, inspectTile, predictWaits } from './insight.js';
import { handTraits, readRiver, reviewDiscard, shanten, waitsOf } from './logic.js';
import { CPU_LEVELS, analyzeWith, ownTiles, riichiJudge, standingOf, teacher } from './policy.js';
import { judgeInput, rankConditions, tenpaiValues } from './standing.js';
import { evaluateWin } from './score.js';
import { scoreBreakdownHtml } from './score-view.js';
import { DRAGONS, EAST, KINDS, akaOf, createRng, createWall, doraOf, isAka, kindOf, suitOf, toCounts } from './tiles.js';
import { adviseMove, announceCall, announcePlan, bindRiverReview, praiseMove, renderActions, renderAims, renderHand, renderPreview, riverFace, renderStanding, renderTable, renderWaitRead, resultHtml, roundName, scoreSummary, showOverlay, showWinBoard } from './view.js';

const NAMES = ['あなた', 'ナナ', 'ゴウ', 'リン'];
const CPU_SEATS = [1, 2, 3];
const policyOf = (p) => (p === 0 ? teacher : CPU_LEVELS[game.cpu]);
const WIND_NAMES = ['東', '南', '西', '北'];
const START_SCORE = 25000;
const SETTINGS_KEY = 'mahjong-settings';
const CPU_DELAY_MS = 450;
const RIICHI_CALL_MS = 900;
const MELD_CALL_MS = 800;
const MAX_KANS = 4;
const WIN_CALL_MS = 1900;
const HAND_FALL_MS = 700;
const DRAW_REVEAL_MS = 800;
const DRAW_LOOK_MS = 1400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rng = createRng(Date.now());
const sortTiles = (a) => a.sort((x, y) => x - y);
const tilesOf = (c) => c.flatMap((n, t) => Array(n).fill(t));

const game = { scores: [], dealer: 0, round: 0, honba: 0, sticks: 0, stats: { moves: 0, best: 0 }, records: [], hint: true, cpu: 'normal', rounds: 4, bgm: true, voice: true };
let K = null;
const ui = { resolve: null, analysis: null, baseShanten: null, selected: null, selectedSlot: null, riichiMode: false, ronChoice: null, callChoice: null, canTsumo: false, kans: [], open: null, reveal: null, waitSeat: null, waitSnap: {}, guesses: {}, answered: {}, aims: false, standing: false, riichiTip: null };

const seatWind = (p) => EAST + ((p - game.dealer + 4) % 4);
const handCounts = (p) => toCounts(K.drawn[p] === null ? K.hands[p] : [...K.hands[p], K.drawn[p]]);
const roundWind = () => EAST + Math.floor(game.round / 4);
const yakuhaiOf = (p) => new Set([...DRAGONS, seatWind(p), roundWind()]);
const standingFor = (p) => standingOf({ scores: game.scores, seat: p, round: game.round, rounds: game.rounds });
const isMenzen = (p) => K.melds[p].every((m) => m.kind === 'ankan');
const riverTiles = (p) => K.rivers[p].filter((d) => !d.taken).map((d) => d.tile);
const meldTiles = (p) => K.melds[p].flatMap((m) => m.tiles);

const faceOf = (t, red) => (red ? akaOf(t) : t);
function facesOf(tiles, reds) {
    const left = new Set(reds);
    return tiles.map((t) => faceOf(t, left.delete(t)));
}
const shownHand = (p) => facesOf(K.hands[p], K.reds[p]);
const shownDrawn = (p) => (K.drawn[p] === null ? null : faceOf(K.drawn[p], K.drawnRed[p]));
const closedAka = (p) => [...K.reds[p], ...(K.drawnRed[p] ? [K.drawn[p]] : [])];
const akaCount = (p) => closedAka(p).length + K.melds[p].reduce((n, m) => n + m.faces.filter(isAka).length, 0);

function takeTile(p, raw) {
    K.drawn[p] = kindOf(raw);
    K.drawnRed[p] = isAka(raw);
}

function mergeDrawn(p) {
    if (K.drawnRed[p]) K.reds[p].add(K.drawn[p]);
    K.drawnRed[p] = false;
}

/* 打牌は牌の種類で決まり、どの5を切るかは決まらない。赤5は1翻になるので、同じ5が他にあれば普通の5から切る */
function discardsRed(p, tile, face) {
    if (face !== undefined) return isAka(face);
    const all = handCounts(p);
    return closedAka(p).includes(tile) && all[tile] === 1;
}

function visibleFor() {
    const v = new Array(KINDS).fill(0);
    for (let p = 0; p < 4; p++) for (const t of [...riverTiles(p), ...meldTiles(p)]) v[t]++;
    for (const t of K.dora) v[t]++;
    return v;
}

const threatSeatsFor = (p) => [0, 1, 2, 3].filter((q) => q !== p && K.riichi[q]);

function threatsFor(p) {
    return threatSeatsFor(p).map((q) => new Set([...K.rivers[q].map((d) => d.tile), ...K.passed[q]]));
}

const ctxFor = (p) => ({ visible: visibleFor(), threats: threatsFor(p), yakuhai: yakuhaiOf(p), forbidden: K.forbidden[p], doraSet: new Set(K.dora.map(doraOf)), akaKinds: new Set(closedAka(p)), discarded: new Set(K.rivers[p].map((d) => d.tile)), opponents: [1, 2, 3].map((i) => (p + i) % 4).map((q) => ({ riichi: K.riichi[q], melds: K.melds[q].length, safe: new Set([...K.rivers[q].map((d) => d.tile), ...K.passed[q]]) })), threatReads: threatSeatsFor(p).map((q) => ({ river: K.rivers[q], passed: K.passed[q] })), standing: standingFor(p) });

function winCtx(p, winTile, tsumo, chankan = false, winRed = false) {
    return {
        aka: akaCount(p) + (winRed && !tsumo ? 1 : 0),
        tsumo,
        winTile,
        chankan,
        riichi: K.riichi[p],
        ippatsu: K.ippatsu[p],
        rinshan: tsumo && K.rinshan,
        last: K.wall.length === 0 && !(tsumo && K.rinshan) && !chankan,
        melds: K.melds[p],
        dealer: p === game.dealer,
        seatWind: seatWind(p),
        roundWind: roundWind(),
        dora: K.dora,
        ura: K.ura,
    };
}

function judgeFor(p, discardTile) {
    const c = handCounts(p);
    c[discardTile]--;
    const aka = akaCount(p) - (discardsRed(p, discardTile) ? 1 : 0);
    return judgeInput({ values: tenpaiValues(c, (w) => ({ ...winCtx(p, w, false), aka })), standing: standingFor(p), seat: p, honba: game.honba, sticks: game.sticks });
}

function ronCheck(p, tile, chankan = false, red = false) {
    const c = toCounts(K.hands[p]);
    const waits = waitsOf(c);
    if (!waits.includes(tile)) return null;
    if (K.riichiFuriten[p] || K.tempFuriten[p] || waits.some((w) => K.rivers[p].some((d) => d.tile === w))) return { furiten: true };
    c[tile]++;
    const result = evaluateWin(c, winCtx(p, tile, false, chankan, red));
    return result ? { result } : { noYaku: true };
}

function viewState() {
    return {
        ...game,
        wallCount: K.wall.length,
        dora: K.dora,
        rivers: K.rivers,
        riichi: K.riichi,
        turn: K.turn,
        lastDiscard: K.lastDiscard,
        names: NAMES,
        windName: (p) => WIND_NAMES[seatWind(p) - EAST],
        hands: [0, 1, 2, 3].map(shownHand),
        drawn: K.drawn,
        melds: K.melds,
        doraTiles: K.dora.map(doraOf),
        open: ui.open,
        reveal: ui.reveal,
    };
}

const readsOf = (p) => readRiver(K.rivers[p].map((d) => d.tile));

function tilesLeft(t) {
    return 4 - handCounts(0)[t] - visibleFor()[t];
}

function inspectState() {
    return {
        c14: handCounts(0),
        analysis: ui.analysis,
        rivers: [0, 1, 2, 3].flatMap((q) => [riverTiles(q), meldTiles(q)]),
        safe: K.rivers.map((r, q) => new Set([...r.map((d) => d.tile), ...K.passed[q]])),
        doraIndicators: K.dora,
        doraSet: new Set(K.dora.map(doraOf)),
        yakuhai: yakuhaiOf(0),
        names: NAMES,
        riichi: K.riichi,
        wallCount: K.wall.length,
    };
}

function aimsOf() {
    return handAims({
        c: handCounts(0),
        melds: K.melds[0],
        visible: visibleFor(),
        doraTiles: K.dora.map(doraOf),
        akaTiles: closedAka(0),
        yakuhai: yakuhaiOf(0),
        dealer: game.dealer === 0,
        wallCount: K.wall.length,
    });
}

function setAims(on) {
    ui.aims = on;
    if (on) ui.standing = false;
    syncToggles();
    if (K) render();
}

function setStanding(on) {
    ui.standing = on;
    if (on) ui.aims = false;
    syncToggles();
    if (K) render();
}

function syncToggles() {
    document.getElementById('aims').setAttribute('aria-pressed', String(ui.aims));
    const standing = document.getElementById('standing');
    standing.setAttribute('aria-pressed', String(ui.standing));
    standing.classList.toggle('alert', Boolean(K) && standingFor(0).allLast);
}

function standingOf0() {
    const conds = rankConditions({ scores: game.scores, seat: 0, dealer: game.dealer, honba: game.honba, sticks: game.sticks });
    const s = standingFor(0);
    return {
        rank: s.rank,
        allLast: s.allLast,
        roundsLeft: game.rounds - game.round,
        rows: CPU_SEATS.map((q) => ({ name: NAMES[q], score: game.scores[q], diff: game.scores[q] - game.scores[0], cond: conds.find((c) => c.seat === q) ?? null })).sort((a, b) => b.score - a.score),
        bonus: game.honba * 300 + game.sticks * 1000,
        plan: K.plan,
    };
}

function waitReadOf(q) {
    const mine = handCounts(0);
    const seen = visibleFor().map((n, t) => n + mine[t]);
    return predictWaits({ river: K.rivers[q], passed: K.passed[q], seen });
}

const readableSeats = () => CPU_SEATS.filter((q) => K.riichi[q]);

function toggleWaitRead(q) {
    ui.waitSeat = ui.waitSeat === q ? null : q;
    ui.selected = null;
    render();
}

const MAX_GUESSES = 3;

function toggleGuess(q, t) {
    const g = (ui.guesses[q] ??= new Set());
    if (g.has(t)) g.delete(t);
    else if (g.size < MAX_GUESSES) g.add(t);
    render();
}

/* 答え合わせは、最後に自分が打牌を決めたときに見えていた情報での予想と比べる。局の終わりの河で読むと、アガリ牌まで現物に数えてしまう */
function waitChecks() {
    return CPU_SEATS.filter((q) => K.riichi[q] && ui.waitSnap[q]).map((q) => {
        const waits = waitsOf(toCounts(K.hands[q]));
        const guess = [...(ui.guesses[q] ?? [])].sort((a, b) => a - b);
        const guessGrade = guess.length ? (guess.some((t) => waits.includes(t)) ? { tone: 'safe', text: 'あなたの読みが的中' } : { tone: 'danger', text: 'あなたの読みは外れ' }) : null;
        return { name: NAMES[q], waits, prediction: ui.waitSnap[q], grade: gradePrediction(ui.waitSnap[q], waits), guess, guessGrade };
    });
}

function tableAtEnd({ winner = null, from = null, winFace = null } = {}) {
    return [0, 1, 2, 3].map((p) => ({
        name: NAMES[p],
        tiles: shownHand(p),
        melds: K.melds[p],
        winTile: p === winner ? winFace : null,
        river: K.rivers[p],
        tag: p === winner ? 'アガリ' : p === from ? '放銃' : null,
        reads: p === 0 ? null : { aims: readsOf(p).map((x) => x.aim), traits: handTraits(toCounts(K.hands[p])) },
    }));
}

let audio = null;
let bgm = null;
let playing = false;

function syncBgm() {
    if (!audio) return;
    bgm ??= createBgm(audio);
    bgm.setTension(Boolean(K?.riichi.some(Boolean)));
    if (game.bgm && playing && !document.hidden) bgm.start();
    else bgm.stop();
}

function renderBgmToggle() {
    const button = document.getElementById('bgm');
    button.setAttribute('aria-pressed', String(game.bgm));
    button.textContent = game.bgm ? 'BGM ON' : 'BGM OFF';
}

const voice = createVoice();

function renderVoiceToggle() {
    const button = document.getElementById('voice');
    button.setAttribute('aria-pressed', String(game.voice));
    button.textContent = game.voice ? '声 ON' : '声 OFF';
}

function callout(kind, p, ms, tile = null) {
    if (game.voice && !document.hidden) voice.say(kind, p, audio);
    return announceCall(kind, NAMES[p], ms, tile);
}

function render() {
    syncBgm();
    const view = viewState();
    const myTurn = ui.resolve !== null;
    const recommend = myTurn && !K.riichi[0];
    const inspecting = myTurn && game.hint && ui.selected !== null;
    const myReveal = ui.reveal?.find((r) => r.p === 0);
    const info = inspecting ? inspectTile(ui.selected, inspectState()) : null;
    if (info && canRiichi() && info.cand.shanten === 0) info.riichi = riichiJudge(judgeFor(0, ui.selected));
    if (myTurn) for (const q of CPU_SEATS.filter((x) => K.riichi[x])) ui.waitSnap[q] = waitReadOf(q);
    if (!readableSeats().includes(ui.waitSeat)) ui.waitSeat = null;
    renderTable({ ...view, selected: myTurn ? ui.selected : null, readable: readableSeats(), reading: ui.waitSeat, onReadWaits: toggleWaitRead });
    if (ui.waitSeat !== null) {
        const q = ui.waitSeat;
        const read = waitReadOf(q);
        for (const t of read.genbutsu) ui.guesses[q]?.delete(t);
        renderWaitRead(read, {
            name: NAMES[q],
            mine: new Set(tilesOf(handCounts(0))),
            guess: ui.guesses[q] ?? new Set(),
            maxGuesses: MAX_GUESSES,
            answered: game.hint && Boolean(ui.answered[q]),
            canAnswer: game.hint,
            onGuess: (t) => toggleGuess(q, t),
            onAnswer: () => {
                ui.answered[q] = true;
                render();
            },
            onClose: () => toggleWaitRead(q),
        });
    } else if (!info && ui.aims) {
        renderAims(aimsOf(), () => setAims(false));
    } else if (!info && ui.standing) {
        renderStanding(standingOf0(), () => setStanding(false));
    } else {
        renderPreview(info, () => {
            ui.selected = null;
            render();
        });
    }
    renderHand({
        tiles: shownHand(0),
        melds: K.melds[0],
        drawn: ui.open?.p === 0 ? ui.open.winTile : shownDrawn(0),
        open: ui.open?.p === 0 || Boolean(myReveal),
        facedown: myReveal ? !myReveal.tenpai : false,
        status: myReveal ? (myReveal.tenpai ? 'tenpai' : 'noten') : null,
        settled: myReveal ? !myReveal.fresh : false,
        analysis: myTurn ? ui.analysis : null,
        baseShanten: ui.baseShanten,
        selected: ui.selected,
        selectedSlot: ui.selectedSlot,
        selectedLeft: myTurn && ui.selected !== null ? tilesLeft(ui.selected) : null,
        safety: info?.safety,
        hint: game.hint,
        recommend,
        doraSet: new Set(K.dora.map(doraOf)),
        enabled: (t, isDrawn) => {
            if (!myTurn) return canPreselect();
            if (K.forbidden[0]?.has(t)) return false;
            if (K.riichi[0]) return isDrawn;
            if (ui.riichiMode) return ui.analysis.cands.find((c) => c.tile === t).shanten === 0;
            return true;
        },
        onTap,
    });
    renderActions(actionButtons());
}

const CALL_LABELS = { pon: 'ポン', chi: 'チー', minkan: 'カン', ankan: 'カン', kakan: 'カン' };

const byKind = (a, b) => kindOf(a.face) - kindOf(b.face);

function callTiles(option) {
    const { tile, face } = ui.callChoice;
    const own = ownFaces(0, ownTiles(option, tile), option.useRed).map((f) => ({ face: f, called: false }));
    return [...own, { face, called: true }].sort(byKind);
}

function selfKanTiles({ kind, tile }) {
    if (kind === 'ankan') return ownFaces(0, [tile, tile, tile, tile]).map((face) => ({ face, called: false }));
    const pon = K.melds[0].find((m) => m.kind === 'pon' && m.tiles[0] === tile);
    return [...pon.faces.map((face, i) => ({ face, called: i === pon.faces.length - 1 })), { face: ownFaces(0, [tile])[0], called: false }];
}

function actionButtons() {
    if (ui.callChoice) {
        const { options, advice, choose } = ui.callChoice;
        const star = (o) => game.hint && o === advice;
        return [
            ...options.map((o) => ({ label: `${star(o) ? '★' : ''}${CALL_LABELS[o.kind]}`, tiles: callTiles(o), onClick: () => choose(o) })),
            { label: `${game.hint && !advice ? '★' : ''}スルー`, cls: 'alt', onClick: () => choose(null) },
        ];
    }
    if (ui.ronChoice) {
        return [
            { label: 'ロン', onClick: () => ui.ronChoice(true) },
            { label: '見逃す', cls: 'alt', onClick: () => ui.ronChoice(false) },
        ];
    }
    if (!ui.resolve) return [];
    const buttons = [];
    if (ui.canTsumo) buttons.push({ label: 'ツモ', onClick: () => finishTurn({ type: 'tsumo' }) });
    for (const o of ui.kans) {
        buttons.push({ label: 'カン', tiles: selfKanTiles(o), onClick: () => finishTurn({ type: 'kan', ...o }) });
    }
    if (canRiichi()) {
        buttons.push({
            label: ui.riichiMode ? 'リーチ取消' : `${game.hint && ui.riichiTip?.riichi ? '★' : ''}リーチ`,
            cls: ui.riichiMode ? 'on' : '',
            onClick: () => {
                ui.riichiMode = !ui.riichiMode;
                ui.selected = null;
                render();
            },
        });
    }
    return buttons;
}

const canRiichi = () => !K.riichi[0] && isMenzen(0) && game.scores[0] >= 1000 && K.wall.length >= 4 && ui.analysis.cands.some((c) => c.shanten === 0);

const canPreselect = () => !K.riichi[0] && !ui.open && !ui.reveal;

function onTap(t, isDrawn, face, slot) {
    const same = ui.selected === t && ui.selectedSlot === slot;
    if (!ui.resolve) {
        if (!canPreselect()) return;
        ui.selected = same ? null : t;
        ui.selectedSlot = slot;
        render();
        return;
    }
    if (same || (K.riichi[0] && isDrawn)) {
        discardByPlayer(t, face);
        return;
    }
    ui.selected = t;
    ui.selectedSlot = slot;
    ui.waitSeat = null;
    render();
}

function discardByPlayer(t, face) {
    const review = reviewDiscard(ui.analysis, t);
    if (!K.riichi[0]) {
        game.stats.moves++;
        if (review.grade === 'best') {
            game.stats.best++;
            praiseMove(t === ui.analysis.best.tile ? 'ナイス！' : 'グッド！');
        } else {
            adviseMove(review.advice, review.close);
        }
    }
    ui.turnLog.chosen = t;
    ui.turnLog.miss = !K.riichi[0] && review.grade === 'miss';
    if (K.riichi[0] && ui.analysis.agari) K.riichiFuriten[0] = true;
    const why = explainDiscard({ tile: t, analysis: ui.analysis, inRiichi: K.riichi[0], declaring: ui.riichiMode, threatNames: threatNames(0) });
    finishTurn({ type: 'discard', tile: t, face, riichi: ui.riichiMode, why, review: K.riichi[0] ? null : review });
}

function finishTurn(action) {
    const resolve = ui.resolve;
    ui.resolve = null;
    ui.selected = null;
    ui.riichiMode = false;
    resolve(action);
}

function playerTurn() {
    return new Promise((resolve) => {
        ui.resolve = resolve;
        if (ui.selected !== null && (!handCounts(0)[ui.selected] || K.forbidden[0]?.has(ui.selected))) ui.selected = null;
        const ctx = ctxFor(0);
        ui.analysis = analyzeWith(teacher, handCounts(0), ctx);
        ui.turnLog = { kind: 'turn', turn: K.rivers[0].length + 1, c14: handCounts(0), drawn: K.drawn[0], ctx, best: ui.analysis.best.tile, menzen: isMenzen(0), riichi: K.riichi[0], score: game.scores[0], wallCount: K.wall.length };
        K.log.push(ui.turnLog);
        /* 鳴いた直後は引く前の手がないので、引いて手が進んだかを比べない */
        ui.baseShanten = K.drawn[0] === null ? null : shanten(toCounts(K.hands[0]));
        ui.canTsumo = canTsumo(0);
        const tenpai = ui.analysis.cands.find((c) => c.shanten === 0);
        ui.riichiTip = canRiichi() && tenpai ? riichiJudge(judgeFor(0, tenpai.tile)) : null;
        ui.kans = selfKanOptions(0);
        render();
        if (K.riichi[0] && !ui.canTsumo && !ui.kans.length) setTimeout(() => ui.resolve === resolve && discardByPlayer(K.drawn[0], shownDrawn(0)), 700);
    });
}

async function cpuTurn(p) {
    await sleep(CPU_DELAY_MS);
    const c = handCounts(p);
    if (canTsumo(p)) return { type: 'tsumo' };
    const kan = cpuKan(p);
    if (kan) return { type: 'kan', ...kan };
    if (K.riichi[p]) return { type: 'discard', tile: K.drawn[p], face: shownDrawn(p), why: explainDiscard({ inRiichi: true }) };
    const a = analyzeWith(policyOf(p), c, ctxFor(p));
    const riichi = policyOf(p).riichi({ analysis: a, menzen: isMenzen(p), score: game.scores[p], wallCount: K.wall.length, judge: () => judgeFor(p, a.best.tile) });
    const why = explainDiscard({ tile: a.best.tile, analysis: a, inRiichi: false, declaring: riichi, threatNames: threatNames(p) });
    return { type: 'discard', tile: a.best.tile, riichi, why };
}

function cpuKan(p) {
    return policyOf(p).kan({ options: selfKanOptions(p), c: handCounts(p), riichi: K.riichi[p], threatened: threatsFor(p).length > 0 });
}

function canTsumo(p) {
    if (K.drawn[p] === null || shanten(handCounts(p)) !== -1) return false;
    return evaluateWin(handCounts(p), winCtx(p, K.drawn[p], true)) !== null;
}

const threatNames = (p) => [0, 1, 2, 3].filter((q) => q !== p && K.riichi[q]).map((q) => NAMES[q]);

function discard(p, tile, face, riichi, why, review) {
    const red = discardsRed(p, tile, face);
    const note = { turn: K.rivers[p].length + 1, hand: shownHand(p), drawn: shownDrawn(p), tsumogiri: tile === K.drawn[p] && red === K.drawnRed[p], why, review: review?.text, grade: review?.grade };
    const all = handCounts(p);
    mergeDrawn(p);
    if (red) K.reds[p].delete(tile);
    all[tile]--;
    K.hands[p] = sortTiles(all.flatMap((n, t) => Array(n).fill(t)));
    K.drawn[p] = null;
    if (K.riichi[p]) K.ippatsu[p] = false;
    K.tempFuriten[p] = false;
    const left = toCounts(K.hands[p]);
    const waits = waitsOf(left);
    note.tenpai = waits.length > 0;
    K.log.push({ kind: 'discard', p, tile, turn: note.turn, waits, shanten: shanten(left), riichi });
    K.rivers[p].push({ tile, red, riichi, note });
    K.lastDiscard = { p, i: K.rivers[p].length - 1 };
    for (let q = 0; q < 4; q++) if (q !== p && K.riichi[q]) K.passed[q].add(tile);
}

async function askPlayerRon() {
    return new Promise((resolve) => {
        ui.ronChoice = (yes) => {
            ui.ronChoice = null;
            resolve(yes);
        };
        render();
    });
}

function callOptions(q, from, t) {
    if (q === from || K.riichi[q] || K.wall.length === 0) return [];
    const c = toCounts(K.hands[q]);
    const out = [];
    if (c[t] >= 2) out.push({ kind: 'pon', tiles: [t, t, t] });
    if (c[t] >= 3 && K.kans < MAX_KANS) out.push({ kind: 'minkan', tiles: [t, t, t, t] });
    if (q === (from + 1) % 4 && t < 27) {
        for (const a of [t - 2, t - 1, t]) {
            if (a < 0 || suitOf(a) !== suitOf(t) || a % 9 > 6) continue;
            const tiles = [a, a + 1, a + 2];
            if (tiles.every((u) => u === t || c[u] > 0)) out.push({ kind: 'chi', tiles });
        }
    }
    return out.filter((o) => o.kind === 'minkan' || hasLegalDiscard(c, o, t));
}

function hasLegalDiscard(c, meld, called) {
    const after = c.slice();
    for (const u of ownTiles(meld, called)) after[u]--;
    const forbidden = kuikaeOf(meld, called);
    return tilesOf(after).some((u) => !forbidden.has(u));
}

/* 鳴いた牌と同じ牌や、チーした順子の反対側の牌をすぐ切ると、鳴く前と手が変わらない「喰い替え」になるので禁じる */
function kuikaeOf(meld, called) {
    const out = new Set([called]);
    if (meld.kind === 'chi') {
        const [a, , b] = meld.tiles;
        if (called === a && b % 9 < 8) out.add(b + 1);
        if (called === b && a % 9 > 0) out.add(a - 1);
    }
    return out;
}

const hasYakuhaiMeld = (q) => K.melds[q].some((m) => m.kind !== 'chi' && yakuhaiOf(q).has(m.tiles[0]));

function callAdvice(q, options, tile) {
    return policyOf(q).call({ c: toCounts(K.hands[q]), options, tile, yakuhai: yakuhaiOf(q), meldTiles: meldTiles(q), hasYakuhaiMeld: hasYakuhaiMeld(q), threatened: threatsFor(q).length > 0, standing: standingFor(q) });
}

function askPlayerCall(options, tile, face) {
    return new Promise((resolve) => {
        ui.callChoice = {
            options,
            tile,
            face,
            advice: callAdvice(0, options, tile),
            choose: (meld) => {
                ui.callChoice = null;
                resolve(meld);
            },
        };
        render();
    });
}

async function findCall(from, tile) {
    const options = [0, 1, 2, 3].map((q) => callOptions(q, from, tile));
    const ponner = CPU_SEATS.find((q) => options[q].some((o) => o.kind === 'pon'));
    if (ponner !== undefined) {
        const meld = callAdvice(ponner, options[ponner].filter((o) => o.kind === 'pon'), tile);
        if (meld) return { q: ponner, meld };
    }
    if (options[0].length) {
        const meld = await askPlayerCall(withRedChoices(0, options[0], tile), tile, riverFace(K.rivers[from].at(-1)));
        if (meld) return { q: 0, meld };
    }
    const next = (from + 1) % 4;
    if (next !== 0) {
        const meld = callAdvice(next, options[next].filter((o) => o.kind === 'chi'), tile);
        if (meld) return { q: next, meld };
    }
    return null;
}

/* 鳴きに使う5は、手に同じ5が残るなら普通の5を出す。赤5を手に残しても面子に入れても1翻なので、手に残して打牌の自由を保つ */
function ownFaces(p, tiles, useRed = false) {
    const c = handCounts(p);
    for (const t of tiles) c[t]--;
    return facesOf(tiles, closedAka(p).filter((t) => tiles.includes(t) && (useRed || c[t] === 0)));
}

const hasRedChoice = (p, tiles) => ownFaces(p, tiles).join() !== ownFaces(p, tiles, true).join();

/* 赤5を残すか晒すかは見た目と相手への情報が変わるので、プレイヤーには両方を選ばせる。推奨は赤5を残す元の候補のまま */
function withRedChoices(p, options, called) {
    return options.flatMap((o) => (hasRedChoice(p, ownTiles(o, called)) ? [o, { ...o, useRed: true }] : [o]));
}

function removeFromHand(p, tiles, useRed = false) {
    const faces = ownFaces(p, tiles, useRed);
    const c = handCounts(p);
    mergeDrawn(p);
    for (const t of tiles) c[t]--;
    for (const f of faces.filter(isAka)) K.reds[p].delete(kindOf(f));
    K.hands[p] = tilesOf(c);
    K.drawn[p] = null;
    return faces;
}

async function applyCall(q, from, { useRed, ...meld }, tile) {
    const own = removeFromHand(q, ownTiles(meld, tile), useRed);
    const calledFace = riverFace(K.rivers[from].at(-1));
    K.melds[q].push({ ...meld, faces: [...own, calledFace], called: tile, calledFace, from });
    K.rivers[from].at(-1).taken = true;
    K.log.push({ kind: 'call', p: q });
    K.lastDiscard = null;
    K.ippatsu.fill(false);
    K.turn = q;
    K.forbidden[q] = meld.kind === 'minkan' ? null : kuikaeOf(meld, tile);
    render();
    await callout(meld.kind === 'minkan' ? 'kan' : meld.kind, q, MELD_CALL_MS, calledFace);
    if (meld.kind === 'minkan') openKanDora(q);
}

function selfKanOptions(p) {
    if (K.drawn[p] === null || K.wall.length === 0 || K.kans >= MAX_KANS) return [];
    const c = handCounts(p);
    const out = [];
    for (let t = 0; t < KINDS; t++) if (c[t] === 4) out.push({ kind: 'ankan', tile: t });
    for (const m of K.melds[p]) if (m.kind === 'pon' && c[m.tiles[0]] > 0) out.push({ kind: 'kakan', tile: m.tiles[0] });
    if (!K.riichi[p]) return out;
    return out.filter((o) => o.kind === 'ankan' && o.tile === K.drawn[p] && keepsWaits(p, o.tile));
}

/* リーチ後の暗槓は、待ちが変わると手を組み替えたことになるので、待ちが変わらないときだけ認める */
function keepsWaits(p, t) {
    const before = toCounts(K.hands[p]);
    const after = before.slice();
    after[t] -= 3;
    return waitsOf(before).join() === waitsOf(after).join();
}

async function declareSelfKan(p, { kind, tile }) {
    const four = [tile, tile, tile, tile];
    K.log.push({ kind: 'call', p });
    let added;
    if (kind === 'ankan') {
        const faces = removeFromHand(p, four);
        added = faces.find(isAka) ?? tile;
        K.melds[p].push({ kind, tiles: four, faces, called: null, from: null });
    } else {
        [added] = removeFromHand(p, [tile]);
        const pon = K.melds[p].find((m) => m.kind === 'pon' && m.tiles[0] === tile);
        pon.kind = 'kakan';
        pon.tiles.push(tile);
        pon.faces.push(added);
    }
    render();
    await callout('kan', p, MELD_CALL_MS, added);
    const robbed = await findRon(p, tile, kind, kind === 'kakan' && isAka(added));
    if (robbed) {
        const kan = K.melds[p].find((m) => m.kind === kind && m.tiles[0] === tile);
        if (kind === 'kakan') {
            kan.kind = 'pon';
            kan.tiles.pop();
            kan.faces.pop();
        } else {
            K.melds[p].splice(K.melds[p].indexOf(kan), 1);
            K.hands[p] = sortTiles([...K.hands[p], tile, tile, tile]);
            if (kan.faces.some(isAka)) K.reds[p].add(tile);
        }
        render();
        return robbed;
    }
    K.ippatsu.fill(false);
    openKanDora(p);
    return null;
}

function openKanDora(p) {
    K.kans++;
    K.kanBy.push(p);
    K.dora.push(kindOf(K.dead[4 + 2 * K.kans]));
    K.ura.push(kindOf(K.dead[5 + 2 * K.kans]));
    /* 王牌は14枚のまま保つ決まりなので、嶺上牌を1枚使うたびに山の最後の1枚を王牌へ回す */
    K.wall.shift();
}

/* 加槓した牌はロンできる（槍槓）。暗槓は伏せたままなので、国士無双の13面待ちのような形だけが奪える決まりにする */
async function findRon(from, tile, kan = null, red = false) {
    for (let i = 1; i < 4; i++) {
        const q = (from + i) % 4;
        const res = ronCheck(q, tile, kan !== null, red);
        if (!res) continue;
        if (kan === 'ankan' && !res.result?.yaku.some(([n]) => n === '国士無双')) continue;
        if (res.result && (q !== 0 || (await askPlayerRon()))) return { p: q, result: res.result, face: faceOf(tile, red) };
        if (res.furiten) continue;
        K.tempFuriten[q] = true;
        if (K.riichi[q]) K.riichiFuriten[q] = true;
    }
    return null;
}

function setupKyoku() {
    const wall = createWall(rng);
    const dead = wall.splice(0, 14);
    const dealt = [0, 1, 2, 3].map(() => wall.splice(0, 13));
    K = {
        wall,
        dead,
        kans: 0,
        kanBy: [],
        rinshan: false,
        dora: [kindOf(dead[4])],
        ura: [kindOf(dead[5])],
        melds: [[], [], [], []],
        forbidden: [null, null, null, null],
        hands: dealt.map((raw) => sortTiles(raw.map(kindOf))),
        reds: dealt.map((raw) => new Set(raw.filter(isAka).map(kindOf))),
        drawn: [null, null, null, null],
        drawnRed: [false, false, false, false],
        rivers: [[], [], [], []],
        riichi: [false, false, false, false],
        ippatsu: [false, false, false, false],
        riichiFuriten: [false, false, false, false],
        tempFuriten: [false, false, false, false],
        passed: [0, 1, 2, 3].map(() => new Set()),
        turn: game.dealer,
        lastDiscard: null,
        log: [],
        plan: kyokuPlan({ scores: game.scores, seat: 0, dealer: game.dealer, round: game.round, rounds: game.rounds }),
        before: game.scores.slice(),
        end: null,
        dealIn: null,
    };
    ui.analysis = null;
    ui.selected = null;
    ui.open = null;
    ui.reveal = null;
    ui.waitSeat = null;
    ui.waitSnap = {};
    ui.guesses = {};
    ui.answered = {};
    syncToggles();
}

async function playKyoku() {
    setupKyoku();
    render();
    if (game.hint) announcePlan(K.plan);
    let p = game.dealer;
    let source = 'wall';
    for (;;) {
        if (source === 'wall' && K.wall.length === 0) return { draw: true, renchan: await exhaustiveDraw() };
        K.turn = p;
        K.rinshan = source === 'rinshan';
        if (source === 'wall') takeTile(p, K.wall.pop());
        if (source === 'rinshan') takeTile(p, K.dead[K.kans - 1]);
        if (p !== 0) render();
        const action = p === 0 ? await playerTurn() : await cpuTurn(p);
        if (action.type === 'tsumo') return { draw: false, renchan: await settleWin(p, null, K.drawn[p]) };
        if (action.type === 'kan') {
            const robbed = await declareSelfKan(p, action);
            if (robbed) return { draw: false, renchan: await settleWin(robbed.p, p, action.tile, robbed.result, robbed.face) };
            source = 'rinshan';
            continue;
        }
        discard(p, action.tile, action.face, action.riichi, action.why, action.review);
        K.forbidden[p] = null;
        render();
        if (action.riichi) await callout('riichi', p, RIICHI_CALL_MS);
        const ron = await findRon(p, action.tile, null, K.rivers[p].at(-1).red);
        if (ron) {
            K.rivers[p].at(-1).called = true;
            return { draw: false, renchan: await settleWin(ron.p, p, action.tile, ron.result, ron.face) };
        }
        if (action.riichi) {
            game.scores[p] -= 1000;
            game.sticks++;
            K.riichi[p] = true;
            K.ippatsu[p] = true;
            render();
        }
        /* 1人で4回カンした手は四槓子を狙えるので続け、2人以上で合わせて4回カンしたら、その後の打牌が通った時点で流局にする */
        if (K.kans === MAX_KANS && new Set(K.kanBy).size > 1) return { draw: true, renchan: await abortiveDraw() };
        const call = await findCall(p, action.tile);
        if (call) {
            await applyCall(call.q, p, call.meld, action.tile);
            p = call.q;
            source = call.meld.kind === 'minkan' ? 'rinshan' : 'none';
            continue;
        }
        p = (p + 1) % 4;
        source = 'wall';
    }
}

function winLesson(winner, from, tile, result) {
    const lines = kyokuLessons({ log: K.log, end: { winner, from, tile, waits: waitsOf(toCounts(K.hands[winner])), open: !isMenzen(winner) }, names: NAMES });
    if (from === 0 && result.yaku.some(([n]) => n === '槍槓')) lines.unshift(`カンした牌で${NAMES[winner]}にロンされました（槍槓）。リーチ者がいるときの加槓は、相手の当たり牌かもしれません。`);
    const check = planCheck(K.plan, { me: 0, end: K.end, dealIn: K.dealIn, after: game.scores });
    if (check) lines.push(check);
    return lines;
}

/* 放銃牌を切った後の形で測ると、手を崩してオリている途中の放銃まで「遠い手で押した」とみなしてしまうため、先生の押し引き（shouldFold）と同じく14枚の最良形で測る */
function dealInOf(winner, points) {
    const turn = K.log.findLast((e) => e.kind === 'turn');
    if (!turn) return null;
    return { shanten: shanten(turn.c14), riichi: K.riichi[winner], mine: turn.riichi, points };
}

const myMoves = () => K.rivers[0].filter((d) => d.note.grade).map((d) => ({ turn: d.note.turn, tile: riverFace(d), grade: d.note.grade, review: d.note.review }));

async function settleWin(winner, from, winTile, ronResult, ronFace) {
    const tsumo = from === null;
    const winFace = tsumo ? shownDrawn(winner) : ronFace;
    const c = handCounts(winner);
    if (!tsumo) c[winTile]++;
    const result = ronResult ?? evaluateWin(c, winCtx(winner, winTile, true));
    const dealer = game.dealer;
    if (tsumo) {
        for (let q = 0; q < 4; q++) {
            if (q === winner) continue;
            const pay = (q === dealer ? result.pay.tsumoDealer : result.pay.tsumoOther) + 100 * game.honba;
            game.scores[q] -= pay;
            game.scores[winner] += pay;
        }
    } else {
        const pay = result.pay.ron + 300 * game.honba;
        game.scores[from] -= pay;
        game.scores[winner] += pay;
        if (from === 0) K.dealIn = dealInOf(winner, pay);
    }
    K.end = { type: 'win', winner, from, points: result.total };
    const bonus = game.honba * 300 + game.sticks * 1000;
    game.scores[winner] += game.sticks * 1000;
    game.sticks = 0;
    const handTiles = shownHand(winner);
    const melds = K.melds[winner];
    const lines = [tsumo ? `${NAMES[winner]}のツモ！` : `${NAMES[winner]}のロン！（${NAMES[from]}から）`];
    if (bonus) lines.push(`本場・供託リーチ棒で +${bonus.toLocaleString()}点`);
    render();
    await callout(tsumo ? 'tsumo' : 'ron', winner, WIN_CALL_MS, winFace);
    ui.open = { p: winner, tiles: handTiles, winTile: winFace };
    render();
    if (winner !== 0) await sleep(HAND_FALL_MS);
    /* 自分の手牌は手元に大きく出ているので、卓の上で小さく横向きになる相手の手牌だけ読める向きと大きさで出し直す */
    await showWinBoard({ name: NAMES[winner], result, lines, hand: winner === 0 ? null : { tiles: handTiles, winTile: winFace, melds },
        ura: K.riichi[winner] ? K.ura.map(doraOf) : null,
    });
    const closed = showOverlay(
        'アガリ',
        resultHtml({
            lines: [`${lines[0]} ${scoreSummary(result)} ${result.total.toLocaleString()}点`],
            lesson: winLesson(winner, from, winTile, result),
            breakdown: { html: scoreBreakdownHtml(result, { tsumo, dealer: winner === dealer }), open: winner === 0 },
            table: tableAtEnd({ winner, from, winFace }),
            waitChecks: waitChecks(),
            moves: myMoves(),
        }),
        '次の局へ',
    );
    bindRiverReview(K.rivers, NAMES);
    await closed;
    return winner === dealer;
}

async function exhaustiveDraw() {
    const tenpai = [0, 1, 2, 3].filter((q) => shanten(toCounts(K.hands[q])) === 0);
    ui.reveal = [];
    for (let i = 0; i < 4; i++) {
        const p = (game.dealer + i) % 4;
        ui.reveal.forEach((r) => (r.fresh = false));
        ui.reveal.push({ p, tenpai: tenpai.includes(p), fresh: true });
        render();
        await sleep(DRAW_REVEAL_MS);
    }
    ui.reveal.forEach((r) => (r.fresh = false));
    await sleep(DRAW_LOOK_MS);
    if (tenpai.length > 0 && tenpai.length < 4) {
        const gain = 3000 / tenpai.length;
        const loss = 3000 / (4 - tenpai.length);
        for (let q = 0; q < 4; q++) game.scores[q] += tenpai.includes(q) ? gain : -loss;
    }
    K.end = { type: 'draw', tenpai };
    const me = tenpai.includes(0);
    const lesson = [
        ...kyokuLessons({ log: K.log, end: { draw: true }, names: NAMES }),
        me ? 'テンパイで流局すると、ノーテンの人から点数（ノーテン罰符）がもらえます。' : '流局時にノーテンだと罰符を払います。終盤は形式テンパイ（役がなくてもテンパイ）を目指すのも手。',
    ];
    render();
    const closed = showOverlay(
        '流局',
        resultHtml({ lines: [`テンパイ: ${tenpai.map((q) => NAMES[q]).join('・') || 'なし'}`], lesson, table: tableAtEnd(), waitChecks: waitChecks(), moves: myMoves() }),
        '次の局へ',
    );
    bindRiverReview(K.rivers, NAMES);
    await closed;
    return tenpai.includes(game.dealer);
}

async function abortiveDraw() {
    K.end = { type: 'abort' };
    render();
    const closed = showOverlay(
        '流局',
        resultHtml({
            lines: ['四槓散了：2人以上で合わせて4回カンしたので、この局は流れました'],
            lesson: '途中流局では点数のやりとりはありません。親はそのまま続け、本場が1本増えます。',
            table: tableAtEnd(),
            waitChecks: waitChecks(),
            moves: myMoves(),
        }),
        '次の局へ',
    );
    bindRiverReview(K.rivers, NAMES);
    await closed;
    return true;
}

async function playGame() {
    Object.assign(game, { scores: [START_SCORE, START_SCORE, START_SCORE, START_SCORE], dealer: 0, round: 0, honba: 0, sticks: 0, stats: { moves: 0, best: 0 }, records: [] });
    while (game.round < game.rounds && game.scores.every((s) => s >= 0)) {
        const label = `${roundName(game.round)}${game.honba ? ` ${game.honba}本場` : ''}`;
        const dealer = game.dealer;
        const { draw, renchan } = await playKyoku();
        game.records.push({ label, dealer, plan: K.plan, before: K.before, after: game.scores.slice(), end: K.end, dealIn: K.dealIn });
        game.honba = renchan || draw ? game.honba + 1 : 0;
        if (!renchan) {
            game.dealer = (game.dealer + 1) % 4;
            game.round++;
        }
    }
    const order = [0, 1, 2, 3].sort((a, b) => game.scores[b] - game.scores[a]);
    game.scores[order[0]] += game.sticks * 1000;
    game.sticks = 0;
    const rank = order.indexOf(0) + 1;
    const rate = game.stats.moves ? Math.round((game.stats.best / game.stats.moves) * 100) : 0;
    const review = hanchanReview(game.records, game.scores, NAMES);
    await showOverlay(
        `${rank}位`,
        resultHtml({
            lines: [order.map((q, i) => `${i + 1}位 ${NAMES[q]} ${game.scores[q].toLocaleString()}点`).join('<br>'), `先生との一致率: <b>${rate}%</b>（${game.stats.best}/${game.stats.moves}）`],
            lesson: [...review.lessons, `<b>次の半荘のテーマ</b> ${review.theme}`],
            hanchan: review,
        }),
        'もう一度',
    );
}

document.getElementById('hint').addEventListener('click', (e) => {
    game.hint = !game.hint;
    e.currentTarget.setAttribute('aria-pressed', String(game.hint));
    e.currentTarget.textContent = game.hint ? 'ヒント ON' : 'ヒント OFF';
    if (K) render();
});

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !ui.callChoice || e.repeat) return;
    e.preventDefault();
    ui.callChoice.choose(null);
});

document.getElementById('bgm').addEventListener('click', () => {
    game.bgm = !game.bgm;
    persistSettings();
    renderBgmToggle();
    syncBgm();
});

// 操作前の再生を許さないブラウザでは AudioContext が停止状態で作られるため、最初の操作の種類を問わず再開する
for (const type of ['pointerdown', 'touchend', 'keydown']) {
    document.addEventListener(type, () => {
        if (audio?.state === 'suspended') audio.resume();
    });
}
document.getElementById('voice').addEventListener('click', () => {
    game.voice = !game.voice;
    persistSettings();
    renderVoiceToggle();
    if (game.voice) voice.unlock();
    else voice.stop();
});

document.addEventListener('visibilitychange', syncBgm);

document.getElementById('aims').addEventListener('click', () => setAims(!ui.aims));
document.getElementById('standing').addEventListener('click', () => setStanding(!ui.standing));

function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
        if (Object.hasOwn(CPU_LEVELS, saved.cpu)) game.cpu = saved.cpu;
        if (saved.rounds === 4 || saved.rounds === 8) game.rounds = saved.rounds;
        if (typeof saved.bgm === 'boolean') game.bgm = saved.bgm;
        if (typeof saved.voice === 'boolean') game.voice = saved.voice;
    } catch {
        /* 壊れた設定は既定値で始め直す */
    }
    for (const el of document.querySelectorAll('input[name="cpu"]')) el.checked = el.value === game.cpu;
    for (const el of document.querySelectorAll('input[name="rounds"]')) el.checked = Number(el.value) === game.rounds;
}

function saveSettings() {
    game.cpu = document.querySelector('input[name="cpu"]:checked').value;
    game.rounds = Number(document.querySelector('input[name="rounds"]:checked').value);
    persistSettings();
}

function persistSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ cpu: game.cpu, rounds: game.rounds, bgm: game.bgm, voice: game.voice }));
}

loadSettings();
renderBgmToggle();
renderVoiceToggle();

document.getElementById('start').onclick = async () => {
    saveSettings();
    document.getElementById('overlay').hidden = true;
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    if (game.voice) voice.unlock();
    playing = true;
    syncBgm();
    for (;;) await playGame();
};
document.getElementById('start').disabled = false;
