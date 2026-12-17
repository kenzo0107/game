import { dangerLabel } from './logic.js';
import { akaOf, isAka, kindOf, tileName } from './tiles.js';
import { tileSvg } from './tile-art.js';
import { meldsHtml, tileHtml, tilesHtml } from './tile-view.js';

const $ = (id) => document.getElementById(id);
const RIVER_ROW = 6;
const FACES = { ナナ: 'nana', ゴウ: 'gou', リン: 'rin' };

const faceHtml = (name) => (FACES[name] ? `<img class="face" src="art/${FACES[name]}-face.webp" alt="" width="40" height="40">` : '');

export const riverFace = (d) => (d.red ? akaOf(d.tile) : d.tile);

const DORA_WINDOWS = 4;

function doraHtml(tiles) {
    const empty = '<i class="dora-slot"></i>'.repeat(Math.max(DORA_WINDOWS - tiles.length, 0));
    return `<div class="dora" aria-label="ドラ">${tilesHtml(tiles, 'dora-tile')}${empty}</div>`;
}

function seatTag(v, p) {
    const readable = v.readable?.includes(p);
    const cls = `tag p${p} ${v.turn === p ? 'turn' : ''} ${v.riichi[p] ? 'riichi' : ''} ${readable ? 'readable' : ''} ${v.reading === p ? 'reading' : ''}`;
    const attrs = readable ? `role="button" tabindex="0" data-read="${p}" aria-pressed="${v.reading === p}" aria-label="${v.names[p]}の待ちを読む"` : '';
    const cue = readable ? '<em class="read-cue">待ちを読む</em>' : '';
    return `<div class="${cls}" ${attrs}>${faceHtml(v.names[p])}<span class="who"><span>${v.names[p]}</span>${v.riichi[p] ? '<em class="riichi-badge">リーチ</em>' : ''}${cue}</span>${drawBadge(v.reveal?.find((r) => r.p === p))}</div>`;
}

function bindReadWaits(v) {
    $('hud').querySelectorAll('.tag[data-read]').forEach((el) => {
        const open = () => v.onReadWaits(Number(el.dataset.read));
        el.addEventListener('click', open);
        el.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            open();
        });
    });
}

const DRAW_STATUS = { tenpai: 'テンパイ', noten: 'ノーテン' };
const drawStatusHtml = (status, cls) => `<em class="${cls} ${status}">${DRAW_STATUS[status]}</em>`;
const drawBadge = (r) => (r ? drawStatusHtml(r.tenpai ? 'tenpai' : 'noten', `draw-badge ${r.fresh ? '' : 'settled'}`) : '');

const STICK_DROP_MS = 600;
const stickPlacedAt = new Map();

function riichiStickHtml(v, p) {
    if (!v.riichi[p]) {
        stickPlacedAt.delete(p);
        return '';
    }
    if (!stickPlacedAt.has(p)) stickPlacedAt.set(p, performance.now());
    const elapsed = performance.now() - stickPlacedAt.get(p);
    const drop = elapsed < STICK_DROP_MS ? ` drop" style="animation-delay: -${Math.round(elapsed)}ms` : '';
    return `<i class="riichi-stick${drop}"></i>`;
}

const CALL_KINDS = { riichi: 'リーチ', ron: 'ロン', tsumo: 'ツモ', pon: 'ポン', chi: 'チー', kan: 'カン' };

const PRAISE_MS = 1300;
const ADVICE_MS = 3200;
const PRAISE_GAP = 6;
let praiseTimer = 0;

export function praiseMove(text) {
    senseiSays(`<b>${text}</b>`, 'praise', PRAISE_MS);
}

export function adviseMove({ verdict, text }, close) {
    senseiSays(`<div class="say"><b>${verdict}</b><span>${text}</span></div>`, `praise advice ${close ? 'close' : 'far'}`, ADVICE_MS);
}

const PLAN_MS = 4200;

export function announcePlan(plan) {
    senseiSays(`<div class="say"><b>この局は「${plan.title}」</b><span>${plan.rules[0]}</span></div>`, 'praise advice plan', PLAN_MS);
}

function senseiSays(body, cls, ms) {
    const el = $('praise');
    el.innerHTML = `<img class="face" src="art/sensei-face.webp" alt="" width="40" height="40">${body}`;
    const board = el.closest('.board').getBoundingClientRect();
    const mid = document.querySelector('.board .mid').getBoundingClientRect();
    el.style.left = `${mid.right - board.left + PRAISE_GAP}px`;
    el.style.top = `${mid.top + mid.height / 2 - board.top}px`;
    el.style.setProperty('--praise-ms', `${ms}ms`);
    el.className = cls;
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(praiseTimer);
    praiseTimer = setTimeout(() => {
        el.hidden = true;
    }, ms);
}

export function announceCall(kind, name, ms, tile = null) {
    const el = $('call');
    const board = el.closest('.board');
    const tileTag = tile === null ? '' : `<span class="call-tile">${tileHtml(tile)}</span>`;
    el.innerHTML = `<b>${CALL_KINDS[kind]}</b>${tileTag}<span>${faceHtml(name)}${name}</span>`;
    el.className = `call ${kind}`;
    el.style.setProperty('--call-ms', `${ms}ms`);
    board.classList.remove('win-ron', 'win-tsumo');
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add('show');
    if (kind === 'ron' || kind === 'tsumo') board.classList.add(`win-${kind}`);
    return new Promise((resolve) => {
        setTimeout(() => {
            el.hidden = true;
            board.classList.remove('win-ron', 'win-tsumo');
            resolve();
        }, ms);
    });
}

function riverHtml(v, p) {
    const tiles = v.rivers[p].flatMap((d, i) => {
        if (d.taken) return [];
        const last = v.lastDiscard && v.lastDiscard.p === p && v.lastDiscard.i === i;
        return [tileHtml(riverFace(d), `mini ${d.riichi ? 'sideways' : ''} ${d.called ? 'called' : ''} ${last ? 'last' : ''} ${d.tile === v.selected ? 'same' : ''}`)];
    });
    const rows = [tiles.slice(0, RIVER_ROW), tiles.slice(RIVER_ROW, RIVER_ROW * 2), tiles.slice(RIVER_ROW * 2)];
    if (p === 1) rows.forEach((r) => r.reverse());
    return `<div class="river p${p}">${rows.map((r) => `<div class="river-row">${r.join('')}</div>`).join('')}</div>`;
}

function seatHandHtml(v, p) {
    if (v.open?.p === p) {
        const fall = (i) => `style="--i:${i}"`;
        const tiles = v.open.tiles.map((t, i) => `<span class="tile mini open" ${fall(i)} role="img" aria-label="${tileName(t)}">${tileSvg(t)}</span>`);
        return `<div class="seat-hand p${p}">${tiles.join('')}<span class="tile mini open drawn last" ${fall(tiles.length)} role="img" aria-label="${tileName(v.open.winTile)}">${tileSvg(v.open.winTile)}</span>${meldsHtml(v.melds[p], p)}</div>`;
    }
    const reveal = v.reveal?.find((r) => r.p === p);
    if (reveal) {
        const tiles = v.hands[p].map((t, i) =>
            reveal.tenpai
                ? `<span class="tile mini open" style="--i:${i}" role="img" aria-label="${tileName(t)}">${tileSvg(t)}</span>`
                : `<span class="tile mini open facedown" style="--i:${i}"></span>`,
        );
        return `<div class="seat-hand p${p} ${reveal.fresh ? '' : 'settled'}" aria-label="${v.names[p]}は${DRAW_STATUS[reveal.tenpai ? 'tenpai' : 'noten']}">${tiles.join('')}${meldsHtml(v.melds[p], p)}</div>`;
    }
    const back = (cls = '') => `<span class="tile mini back ${cls}"></span>`;
    const drawn = v.drawn[p] === null ? '' : back('drawn');
    return `<div class="seat-hand p${p}"><span class="closed" aria-hidden="true">${v.hands[p].map(() => back()).join('')}${drawn}</span>${meldsHtml(v.melds[p], p)}</div>`;
}

const SEGMENTS = {
    a: [1.5, 1, 2.5, 0, 7.5, 0, 8.5, 1, 7.5, 2, 2.5, 2],
    b: [9, 1.5, 10, 2.5, 10, 7.5, 9, 8.5, 8, 7.5, 8, 2.5],
    c: [9, 9.5, 10, 10.5, 10, 15.5, 9, 16.5, 8, 15.5, 8, 10.5],
    d: [1.5, 17, 2.5, 16, 7.5, 16, 8.5, 17, 7.5, 18, 2.5, 18],
    e: [1, 9.5, 2, 10.5, 2, 15.5, 1, 16.5, 0, 15.5, 0, 10.5],
    f: [1, 1.5, 2, 2.5, 2, 7.5, 1, 8.5, 0, 7.5, 0, 2.5],
    g: [1.5, 9, 2.5, 8, 7.5, 8, 8.5, 9, 7.5, 10, 2.5, 10],
};
const LIT = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
const DIGIT_PITCH = 13;

function segmentHtml(text) {
    const digits = [...String(text)].map((ch, i) => {
        const polys = Object.entries(SEGMENTS).map(([seg, pts]) => `<polygon class="${LIT[ch]?.includes(seg) ? 'on' : 'off'}" points="${pts.join(' ')}"/>`);
        return `<g transform="translate(${i * DIGIT_PITCH + 2} 0) skewX(-6)">${polys.join('')}</g>`;
    });
    return `<svg class="seg" viewBox="0 0 ${digits.length * DIGIT_PITCH + 2} 18" aria-hidden="true">${digits.join('')}</svg>`;
}

function seatScoreHtml(v, p) {
    const wind = v.windName(p);
    const cls = `seat-score s${p} ${wind === '東' ? 'dealer' : ''} ${v.turn === p ? 'turn' : ''} ${v.riichi[p] ? 'riichi' : ''}`;
    return `<span class="${cls}" aria-label="${v.names[p]}は${wind}家 ${v.scores[p]}点${v.riichi[p] ? ' リーチ' : ''}"><b class="seat-wind">${wind}</b><span class="pts">${segmentHtml(v.scores[p])}</span>${riichiStickHtml(v, p)}</span>`;
}

export const roundName = (round) => `${'東南'[Math.floor(round / 4)]}${(round % 4) + 1}局`;

function renderRoundInfo(v) {
    const label = `${roundName(v.round)} ${v.honba}本場 供託リーチ棒${v.sticks}本 残り${v.wallCount}枚`;
    $('round-info').setAttribute('aria-label', label);
    $('round-info').innerHTML = `<b class="round">${roundName(v.round)}</b>
        <span class="sticks"><span><i class="stick-icon riichi"></i>×${v.sticks}</span><span><i class="stick-icon honba"></i>×${v.honba}</span></span>
        <span class="left">残<b>${v.wallCount}</b></span>`;
}

/* 名札は描画のたびに作り直すので、キーボードで押した名札のフォーカスを作り直した名札へ戻す */
export function renderTable(v) {
    const seats = [0, 1, 2, 3];
    const focused = document.activeElement?.dataset?.read;
    $('board').innerHTML = `<div class="seams" aria-hidden="true"><i class="lid"></i>${seats.map((p) => `<i class="lift p${p}"></i>`).join('')}</div>${[1, 2, 3].map((p) => seatHandHtml(v, p)).join('')}${seats.map((p) => riverHtml(v, p)).join('')}
        <div class="center"></div>`;
    renderRoundInfo(v);
    $('hud').innerHTML = `${[1, 2, 3].map((p) => seatTag(v, p)).join('')}
        <div class="mid">${seats.map((p) => seatScoreHtml(v, p)).join('')}${doraHtml(v.doraTiles)}</div>`;
    bindReadWaits(v);
    if (focused !== undefined) $('hud').querySelector(`.tag[data-read="${focused}"]`)?.focus();
    placeHud();
}

function placeHud() {
    const base = $('hud').getBoundingClientRect();
    const pin = (el, anchor) => {
        const r = anchor.getBoundingClientRect();
        el.style.left = `${r.left + r.width / 2 - base.left}px`;
        el.style.top = `${r.top + r.height / 2 - base.top}px`;
        el.style.setProperty('--fit', `${r.width}px`);
        el.style.setProperty('--fit-h', `${r.height}px`);
    };
    pin($('hud').querySelector('.mid'), $('board').querySelector('.center'));
    placeBesideHand($('hud').querySelector('.tag.p3'), $('board').querySelector('.seat-hand.p3'), base, -1);
    placeBesideHand($('hud').querySelector('.tag.p1'), $('board').querySelector('.seat-hand.p1'), base, 1);
    /* スマホは卓を画面の上端まで広げるため、対面の名札を手牌の上ではなく横に置く */
    if (touchLayout.matches) placeBesideHand($('hud').querySelector('.tag.p2'), $('board').querySelector('.seat-hand.p2'), base, 1);
    else placeAboveHand($('hud').querySelector('.tag.p2'), $('board').querySelector('.seat-hand.p2'), base);
}

/* リーチの札は名札の上にはみ出すので、その分も画面の上端から離す */
const tagMinCenter = (tag) => tag.offsetHeight / 2 + 10;

function placeBesideHand(tag, hand, base, dir) {
    const tiles = [...hand.querySelectorAll('.tile')].map((t) => t.getBoundingClientRect());
    const middle = (Math.min(...tiles.map((r) => r.top)) + Math.max(...tiles.map((r) => r.bottom))) / 2;
    const edge = dir < 0 ? Math.min(...tiles.map((r) => r.left)) : Math.max(...tiles.map((r) => r.right));
    const half = tag.offsetWidth / 2;
    const x = Math.min(Math.max(edge - base.left + dir * (half + 1), half), base.width - half);
    tag.style.left = `${x}px`;
    tag.style.top = `${Math.max(middle, tagMinCenter(tag)) - base.top}px`;
}

function placeAboveHand(tag, hand, base) {
    const tiles = [...hand.querySelectorAll('.tile')].map((t) => t.getBoundingClientRect());
    const left = Math.min(...tiles.map((r) => r.left));
    const right = Math.max(...tiles.map((r) => r.right));
    const top = Math.min(...tiles.map((r) => r.top));
    tag.style.left = `${(left + right) / 2 - base.left}px`;
    tag.style.top = `${top - 1 - tag.offsetHeight / 2 - base.top}px`;
}

window.addEventListener('resize', () => {
    if ($('board').querySelector('.center')) placeHud();
    placeEta();
});

/* スマホの横画面は高さが足りず、卓の上に手牌を置くと牌が指で押せない大きさまで縮むため、手牌だけ画面幅いっぱいの下段へ移す */
const touchLayout = matchMedia('(pointer: coarse)');
function mountHand() {
    const hand = $('hand');
    if (touchLayout.matches) {
        document.querySelector('.hand-area').before($('preview'));
        document.querySelector('.hand-area').append(hand);
        document.querySelector('.board').append($('eta'));
    } else {
        document.querySelector('.board').append($('preview'), $('eta'), hand);
    }
    placeEta();
    if ($('board').querySelector('.center')) placeHud();
}
touchLayout.addEventListener('change', mountHand);
mountHand();

const chip = ({ text, tone }) => `<span class="chip ${tone}">${text}</span>`;

const tenpaiText = ({ eta, verdict }) => (eta === 0 ? `<b>${verdict}</b><br>` : '');

function progressLabel(shanten) {
    if (shanten === 0) return '待ち';
    if (shanten === 1) return '引けばテンパイ';
    return '手が進む牌';
}

const etaText = (shanten) => (shanten === 0 ? '<b class="eta-big">テンパイ</b>' : `<span class="eta-head">テンパイまで</span><span class="eta-big"><b>${shanten}</b>枚</span>`);

/* 卓の左下、上家(リン)の手牌の内側に置く。手牌の上には選んだ牌の「残り」の札が出るため、その高さ分だけ離す */
const TAG_ROOM = 30;
function placeEta() {
    const eta = $('eta');
    eta.style.left = eta.style.top = '';
    if (eta.hidden) return;
    const rin = $('board').querySelector('.seat-hand.p3')?.getBoundingClientRect();
    const tiles = [...$('hand').querySelectorAll('.tile')].map((t) => t.getBoundingClientRect());
    if (!rin || !tiles.length) return;
    const base = document.querySelector('.board').getBoundingClientRect();
    const floor = Math.min(rin.bottom, Math.min(...tiles.map((r) => r.top)) - TAG_ROOM);
    eta.style.left = `${rin.right + 6 - base.left}px`;
    eta.style.top = `${floor - eta.offsetHeight - base.top}px`;
}

export function renderPreview(info, onClose) {
    const box = $('preview');
    box.hidden = $('eta').hidden = !info;
    if (!info) {
        box.innerHTML = $('eta').innerHTML = '';
        return;
    }
    const { cand, forecast, direction } = info;
    const progress = cand.tiles.map((x) => `<span class="prog">${tileHtml(x.tile, 'mini')}<small>${x.left}</small></span>`).join('');
    box.innerHTML = `
        <button type="button" class="pv-close" aria-label="閉じる">×</button>
        <p class="pv-head">${chip(forecast.compare)}</p>
        <div class="pv-row"><span class="pv-label">${progressLabel(cand.shanten)}</span><div class="progress">${progress || '<span class="why">なし</span>'}</div></div>
        ${info.riichi ? `<p class="pv-row riichi-tip">リーチ判断: <b>${info.riichi.riichi ? 'リーチ' : 'ダマ'}</b>（${info.riichi.reason}）</p>` : ''}
        <p class="pv-row why">${tenpaiText(forecast)}手の方向: ${direction.join(' ／ ')}</p>`;
    box.querySelector('.pv-close').addEventListener('click', onClose);
    $('eta').innerHTML = etaText(cand.shanten);
    placeEta();
}

function aimRoute({ shanten, useful, draws, realism }) {
    if (shanten < 0) return 'アガリ形';
    if (shanten === 0) return `テンパイ・受け入れ${useful}枚`;
    const eta = Number.isFinite(realism.eta) ? `・約${realism.eta}巡（残りツモ${draws}回）` : '';
    return `テンパイまで${shanten}枚・受け入れ${useful}枚${eta}`;
}

function aimHtml(a) {
    const score = a.label || `${a.han}翻${a.fu}符`;
    return `<li class="aim">
        <div class="aim-head"><b>${a.name}</b><b class="aim-points">${a.points.toLocaleString()}点</b><span>${score}</span>${chip(a.realism)}</div>
        <small>${a.yaku.map(([n, h]) => `${n}${h}`).join('・')}</small>
        <small>${aimRoute(a)}</small>
    </li>`;
}

export function renderAims(aims, onClose) {
    const box = $('preview');
    box.hidden = false;
    $('eta').hidden = true;
    $('eta').innerHTML = '';
    const list = aims.length ? `<ol class="aims">${aims.map(aimHtml).join('')}</ol>` : '<p class="pv-row why">役を作れる見込みが薄い手。守備も考えよう</p>';
    box.innerHTML = `
        <button type="button" class="pv-close" aria-label="閉じる">×</button>
        <p class="pv-head"><b>狙える手</b>（点数の高い順）</p>
        ${list}
        <p class="pv-row why">点数はロンしたときの目安（門前ならリーチ込み・裏ドラなし）。巡目は受け入れ枚数からの目安です</p>`;
    box.querySelector('.pv-close').addEventListener('click', onClose);
}

const condText = (c) => (c ? `${c.name}（${c.points.toLocaleString()}点）` : '役満でも届かない');

function standingRowHtml({ name, score, diff, cond }) {
    const gap = diff > 0 ? `<span class="chip danger">${diff.toLocaleString()}点上</span>` : diff < 0 ? `<span class="chip safe">${(-diff).toLocaleString()}点下</span>` : '<span class="chip">同点</span>';
    const need = cond ? `<small>抜くには 直撃ロン ${condText(cond.direct)} ／ 他家からロン ${condText(cond.ron)} ／ ツモ ${condText(cond.tsumo)}</small>` : '';
    return `<li class="aim"><div class="aim-head">${faceHtml(name)}<b>${name}</b><span>${score.toLocaleString()}点</span>${gap}</div>${need}</li>`;
}

export function renderStanding(s, onClose) {
    const box = $('preview');
    box.hidden = false;
    $('eta').hidden = true;
    $('eta').innerHTML = '';
    const when = s.allLast ? '<span class="chip danger">オーラス</span>' : `<span class="chip">残り${s.roundsLeft}局</span>`;
    box.innerHTML = `
        <button type="button" class="pv-close" aria-label="閉じる">×</button>
        <p class="pv-head"><b>順位と条件</b> あなたは<b>${s.rank}位</b> ${when}</p>
        <ol class="aims">${s.rows.map(standingRowHtml).join('')}</ol>
        ${s.bonus && s.rank > 1 ? `<p class="pv-row why">条件は本場・供託の +${s.bonus.toLocaleString()}点込み</p>` : ''}
        <p class="pv-row"><b>この局の方針「${s.plan.title}」</b></p>
        <ul class="plan-rules">${s.plan.rules.map((r) => `<li>${r}</li>`).join('')}</ul>`;
    box.querySelector('.pv-close').addEventListener('click', onClose);
}

const readTiles = (group, mine) => group.map((x) => tileHtml(x.tile, `mini ${mine.has(x.tile) ? 'mine' : ''}`)).join('');

function readReason(x) {
    const forms = x.forms.length ? `${x.forms.join('・')}待ちの形` : '待ちの形なし';
    return `<b>${tileName(x.tile)}</b> ${[forms, ...x.notes].join('／')}`;
}

/* 比較的安全・現物は数が多く一覧しても切る牌を選べないので、自分の手牌にある牌だけ出す */
const GUESS_ROWS = [
    [0, 9],
    [9, 18],
    [18, 27],
    [27, 34],
];

function guessGridHtml(read, guess) {
    const safe = new Set(read.genbutsu);
    const cell = (t) =>
        `<button type="button" class="guess ${guess.has(t) ? 'on' : ''}" data-t="${t}" ${safe.has(t) ? 'disabled' : ''} aria-pressed="${guess.has(t)}" aria-label="${tileName(t)}${safe.has(t) ? '（現物）' : ''}">${tileHtml(t, 'mini')}</button>`;
    return `<div class="guess-grid">${GUESS_ROWS.map(([a, b]) => `<div class="guess-row">${Array.from({ length: b - a }, (_, i) => cell(a + i)).join('')}</div>`).join('')}</div>`;
}

export function renderWaitRead(read, { name, mine, guess, maxGuesses, answered, canAnswer, onGuess, onAnswer, onClose }) {
    const box = $('preview');
    box.hidden = false;
    $('eta').hidden = true;
    $('eta').innerHTML = '';
    if (!answered) {
        const declared = read.declared === null ? '' : `<span class="chip">宣言牌 ${tileName(read.declared)}</span>`;
        box.innerHTML = `
            <button type="button" class="pv-close" aria-label="閉じる">×</button>
            <p class="pv-head"><b>${name}の待ちを読もう</b> ${declared}</p>
            <p class="pv-row why">当たりそうな牌を${maxGuesses}つまで選ぶ（暗い牌は現物）。手がかり: 宣言牌の周り・序盤に切った色・スジ・壁</p>
            ${guessGridHtml(read, guess)}
            <p class="pv-row">${canAnswer ? `<button type="button" class="guess-answer" ${guess.size ? '' : 'disabled'}>先生の読みと比べる</button>` : '<span class="why">ヒント OFF のときは、局の終わりに答え合わせします</span>'}</p>`;
        box.querySelector('.pv-close').addEventListener('click', onClose);
        box.querySelectorAll('.guess').forEach((el) => el.addEventListener('click', () => onGuess(Number(el.dataset.t))));
        box.querySelector('.guess-answer')?.addEventListener('click', onAnswer);
        return;
    }
    const inHand = (group) => group.filter((x) => mine.has(x.tile));
    const row = (label, tone, group, marks = mine) => `<div class="pv-row"><span class="pv-label ${tone}">${label}</span><div class="progress">${readTiles(group, marks) || '<span class="why">なし</span>'}</div></div>`;
    const declared = read.declared === null ? '' : `<span class="chip">宣言牌 ${tileName(read.declared)}</span>`;
    box.innerHTML = `
        <button type="button" class="pv-close" aria-label="閉じる">×</button>
        <p class="pv-head"><b>${name}の待ち予想</b> ${declared}</p>
        ${row('あなたの読み', '', [...guess].map((tile) => ({ tile })), new Set())}
        ${row('本命', 'danger', read.likely)}
        <p class="pv-row why">${read.likely.map(readReason).join('<br>')}</p>
        ${row('要注意', 'warn', read.caution)}
        ${row('手牌の比較的安全', 'safe', inHand(read.safer), new Set())}
        ${row('手牌の現物', 'safe', inHand(read.genbutsu.map((tile) => ({ tile }))), new Set())}
        <p class="pv-row why">赤い枠は自分の手牌にある牌。予想は河と見えている牌からの目安で、外れることもあります</p>`;
    box.querySelector('.pv-close').addEventListener('click', onClose);
}

const isBackward = (c, analysis) => c.shanten > analysis.bestShanten;

function badgeText(c, analysis) {
    if (isBackward(c, analysis)) return '遅れ';
    return `${c.grade === 'best' ? '★' : ''}${c.total}`;
}

function advanceText(c, baseShanten) {
    if (baseShanten === null || c.shanten >= baseShanten) return null;
    return c.shanten === 0 ? 'テンパイ' : '進む';
}

function topTag(c, hint, baseShanten, left) {
    const advance = c && hint ? advanceText(c, baseShanten) : null;
    const text = [advance, left !== null ? `残り${left}` : null].filter(Boolean).join('・');
    return text ? `<span class="left-tag ${advance ? 'advance' : ''}">${text}</span>` : '';
}

const safetyVars = (safety) => safety.map((x) => `--s${x.seat}:var(--risk-${x.label.tone});`).join('');
const safetyText = (safety) => safety.map((x) => `${x.name}に${x.label.text}（${x.reason}）`).join('、');

export function renderHand({ tiles, melds, drawn, analysis, baseShanten = null, selected, selectedSlot = null, selectedLeft, safety, hint, recommend, enabled, doraSet, onTap, open = false, facedown = false, status = null, settled = false }) {
    const hand = $('hand');
    hand.classList.toggle('open', open);
    const byTile = new Map(analysis?.cands.map((c) => [c.tile, c]) ?? []);
    const slots = [...tiles.map((face) => ({ face, t: kindOf(face), drawn: false })), ...(drawn !== null ? [{ face: drawn, t: kindOf(drawn), drawn: true }] : [])];
    const drawnIndex = slots.findIndex((s) => s.drawn && s.t === selected);
    const raised = slots[selectedSlot]?.t === selected ? selectedSlot : drawnIndex >= 0 ? drawnIndex : slots.findIndex((s) => s.t === selected);
    const pick = recommend && hint && analysis && selected === null ? slots.findLastIndex((s) => s.t === analysis.best.tile) : -1;
    hand.innerHTML = slots
        .map(({ t, face, drawn: isDrawn }, i) => {
            const c = byTile.get(t);
            const danger = dangerLabel(c?.danger?.level);
            const badge = c && hint ? `<span class="badge ${c.grade}">${badgeText(c, analysis)}</span>` : '<span class="badge hidden">-</span>';
            const judged = raised === i && safety;
            const judgeAttrs = judged ? `aria-label="${tileName(face)}。${safetyText(safety)}"` : '';
            return `<button type="button" style="${judged ? safetyVars(safety) : ''}" ${judgeAttrs} class="slot ${isDrawn ? 'drawn' : ''} ${!facedown && (doraSet.has(t) || isAka(face)) ? 'dora-gleam' : ''} ${raised === i ? 'selected' : ''} ${judged ? 'judged' : ''} ${pick === i ? 'pick' : ''} ${c && hint && isBackward(c, analysis) ? 'backward' : ''}" data-i="${i}" ${enabled(t, isDrawn) ? '' : 'disabled'}>
                ${topTag(c, hint, baseShanten, raised === i ? selectedLeft : null)}
                ${facedown ? '<span class="tile facedown"></span>' : tileHtml(face, danger && hint ? `risk-${danger.tone}` : '')}
                ${badge}
            </button>`;
        })
        .join('');
    hand.insertAdjacentHTML('beforeend', meldsHtml(melds, 0, ''));
    if (status) hand.insertAdjacentHTML('beforeend', drawStatusHtml(status, `hand-status ${settled ? 'settled' : ''}`));
    if (drawn === null && tiles.length % 3 === 1) hand.insertAdjacentHTML('beforeend', `<span class="slot drawn ghost" aria-hidden="true">${tileHtml(tiles[0], '')}<span class="badge hidden">-</span></span>`);
    hand.querySelectorAll('button.slot').forEach((el) => {
        el.addEventListener('click', () => {
            const i = Number(el.dataset.i);
            const s = slots[i];
            onTap(s.t, s.drawn, s.face, i);
        });
    });
    placeEta();
}

export function renderActions(buttons) {
    const box = $('actions');
    box.innerHTML = '';
    for (const b of buttons) {
        const el = document.createElement('button');
        el.type = 'button';
        if (b.tiles) {
            el.innerHTML = `<span>${b.label}</span><span class="act-tiles">${b.tiles.map((x) => tileHtml(x.face, `mini ${x.called ? 'call-in' : ''}`)).join('')}</span>`;
            el.setAttribute('aria-label', `${b.label} ${b.tiles.map((x) => tileName(x.face)).join(' ')}`);
        } else {
            el.textContent = b.label;
        }
        if (b.cls) el.className = b.cls;
        el.addEventListener('click', b.onClick);
        box.append(el);
    }
}

export function showOverlay(title, bodyHtml, buttonLabel) {
    $('overlay').classList.remove('title-screen');
    $('title-art').hidden = true;
    $('overlay-title').textContent = title;
    const body = $('overlay-body');
    body.innerHTML = bodyHtml;
    body.classList.remove('seq-skip');
    body.onclick = () => body.classList.add('seq-skip');
    body.closest('.panel').scrollTop = 0;
    const btn = $('start');
    btn.textContent = buttonLabel;
    $('overlay').hidden = false;
    return new Promise((resolve) => {
        btn.onclick = () => {
            $('overlay').hidden = true;
            resolve();
        };
    });
}

function waitCheckHtml(checks) {
    if (!checks?.length) return '';
    const rows = checks.map(({ name, waits, prediction, grade, guess, guessGrade }) => {
        const hit = (group) => group.map((x) => tileHtml(x.tile, `mini ${waits.includes(x.tile) ? 'hit' : ''}`)).join('');
        const mine = guessGrade ? `<div class="wc-line"><span>あなたの読み</span>${hit(guess.map((tile) => ({ tile })))} <span class="chip ${guessGrade.tone}">${guessGrade.text}</span></div>` : '';
        return `<div class="reveal-row"><b>${faceHtml(name)}${name}</b> <span class="chip ${grade.tone}">先生: ${grade.text}</span>
            <div class="wc-line"><span>実際の待ち</span>${tilesHtml(waits)}</div>${mine}
            <div class="wc-line"><span>本命</span>${hit(prediction.likely)}</div>
            <div class="wc-line"><span>要注意</span>${hit(prediction.caution)}</div></div>`;
    });
    return `<div class="reveal"><h2>待ち予想の答え合わせ</h2><p class="small">先生の予想は、最後にあなたが牌を切ったときのものです</p>${rows.join('')}</div>`;
}

function endRiverHtml(river, p, name) {
    const tenpaiAt = river.findIndex((d) => d.note.tenpai);
    return river
        .map((d, i) => {
            const cls = `rv-tile ${i === tenpaiAt ? 'tenpai-from' : ''}`;
            return `<button type="button" class="${cls}" data-p="${p}" data-i="${i}" aria-label="${name} ${i + 1}巡目 ${tileName(riverFace(d))}">${tileHtml(riverFace(d), `mini ${d.riichi ? 'sideways' : ''} ${d.called ? 'called' : ''}`)}</button>`;
        })
        .join('');
}

function tableHtml(table) {
    if (!table) return '';
    const rows = table.map((r, p) => {
        const tag = r.tag ? `<span class="chip ${r.tag === '放銃' ? 'danger' : 'safe'}">${r.tag}</span>` : '';
        const win = r.winTile === null ? '' : `<span class="rv-gap"></span>${tileHtml(r.winTile, 'mini last')}`;
        const reads = r.reads ? `<p class="small">河の読み: ${r.reads.aims.join('・') || 'なし'} ／ 実際: ${r.reads.traits.join('・')}</p>` : '';
        return `<div class="end-row"><b>${faceHtml(r.name)}${r.name}${tag}</b>
            <div class="end-hand">${tilesHtml(r.tiles, 'mini')}${win}${meldsHtml(r.melds, p, 'mini')}</div>
            <div class="rv-tiles">${endRiverHtml(r.river, p, r.name)}</div>${reads}</div>`;
    });
    return `<div class="rv end-table"><h2>全員の手牌と捨て牌</h2>
        <p class="small">上段が手牌、下段が捨て牌。<span class="tenpai-key"></span>の牌を切った時点でテンパイ。牌をタップすると、切ったときの手牌と理由が出ます</p>
        ${rows.join('')}<div class="rv-detail" id="rv-detail" hidden></div></div>`;
}

function discardDetailHtml(d, name) {
    const n = d.note;
    const hand = n.hand.map((t) => tileHtml(t, 'mini')).join('');
    const drawn = n.drawn === null ? '' : `<span class="rv-gap"></span>${tileHtml(n.drawn, 'mini last')}`;
    return `<div class="rv-head">${tileHtml(riverFace(d))}<b>${name}・${n.turn}巡目</b>
        <span class="chip">${n.tsumogiri ? 'ツモ切り' : '手出し'}</span>${d.riichi ? '<span class="chip danger">リーチ宣言</span>' : ''}${d.called ? '<span class="chip danger">この牌でロン</span>' : ''}</div>
        <p class="small">切る前の手牌（右端が引いた牌）</p><div class="result-hand rv-hand">${hand}${drawn}</div>
        <p><b>理由:</b> ${n.why}</p>${n.review ? `<p><b>先生の評価:</b> ${n.review}</p>` : ''}`;
}

export function bindRiverReview(rivers, names) {
    const detail = $('rv-detail');
    if (!detail) return;
    $('overlay-body').querySelectorAll('.rv-tile').forEach((el) => {
        el.addEventListener('click', () => {
            const p = Number(el.dataset.p);
            $('overlay-body').querySelectorAll('.rv-tile.on').forEach((x) => x.classList.remove('on'));
            el.classList.add('on');
            detail.hidden = false;
            detail.innerHTML = discardDetailHtml(rivers[p][Number(el.dataset.i)], names[p]);
            detail.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
    });
}

const YAKU_FIRST_MS = 300;
const YAKU_STEP_MS = 450;
const URA_REVEAL_MS = 1100;
const delay = (ms) => `style="--d:${ms}ms"`;

export function scoreSummary(result) {
    return `${result.han >= 13 ? '' : `${result.fu}符 `}${result.han}翻${result.pay.label ? ` ${result.pay.label}` : ''}`;
}

function winHandHtml(hand) {
    if (!hand) return '';
    return `<div class="win-hand">${tilesHtml(hand.tiles, '')}${tileHtml(hand.winTile, 'win-tile last')}${meldsHtml(hand.melds, 0, '')}</div>`;
}

function uraHtml(ura) {
    if (!ura) return '';
    return `<div class="seq ura-row" ${delay(YAKU_FIRST_MS)}><span>裏ドラ</span>${tilesHtml(ura, 'ura-tile')}</div>`;
}

function winBoardHtml({ name, result, lines: [head, ...rest], hand, ura }) {
    const first = YAKU_FIRST_MS + (ura ? URA_REVEAL_MS : 0);
    let t = first;
    const yaku = result.yaku
        .map(([n, h], i) => `<li class="seq" ${delay((t = first + i * YAKU_STEP_MS))}><span>${n}</span><span>${h >= 13 ? '役満' : `${h}翻`}</span></li>`)
        .join('');
    t += YAKU_STEP_MS;
    const score = `<div class="seq score-line" ${delay(t)}>
        <span class="score-fu">${scoreSummary(result)}</span>
        <span class="score-pt">${result.total.toLocaleString()}<small>点</small></span></div>`;
    t += 600;
    return `<h2>${faceHtml(name)}${head}</h2>${winHandHtml(hand)}${uraHtml(ura)}<ol class="yaku-list">${yaku}</ol>${score}
        ${rest.map((l) => `<p class="seq small" ${delay(t)}>${l}</p>`).join('')}
        <p class="seq tap-next" ${delay(t + 300)}>タップで結果へ</p>`;
}

/* 役の読み上げ中のタップは演出の早送りにし、続けて結果まで飛ばしてしまわないようにする */
export function showWinBoard(info) {
    const el = $('win-board');
    el.innerHTML = winBoardHtml(info);
    el.classList.remove('seq-skip');
    el.classList.toggle('with-hand', Boolean(info.hand));
    el.hidden = false;
    const items = [...el.querySelectorAll('.seq')];
    return new Promise((resolve) => {
        const onTap = (e) => {
            e.preventDefault();
            const done = el.classList.contains('seq-skip') || items.every((x) => x.getAnimations().every((a) => a.playState === 'finished' || a.effect.getTiming().iterations === Infinity));
            if (!done) {
                el.classList.add('seq-skip');
                return;
            }
            document.removeEventListener('pointerup', onTap, true);
            el.hidden = true;
            resolve();
        };
        document.addEventListener('pointerup', onTap, true);
    });
}

function selfReviewHtml(moves) {
    if (!moves?.length) return '';
    const misses = moves.filter((m) => m.grade === 'miss');
    const best = moves.length - misses.length;
    const items = misses
        .slice(0, 3)
        .map((m) => `<li><span class="sr-turn">${m.turn}巡目</span>${tileHtml(m.tile, 'mini')}<span>${m.review}</span></li>`)
        .join('');
    const more = misses.length > 3 ? `<p class="small">ほか ${misses.length - 3} 打は「全員の手牌と捨て牌」で自分の牌をタップすると確認できます</p>` : '';
    return `<div class="self-review"><h2>あなたの打牌</h2>
        <p>先生のおすすめと一致: <b>${best} / ${moves.length}</b> 打</p>
        ${items ? `<ul class="sr-list">${items}</ul>${more}` : '<p class="small">すべて先生と同じ判断でした！</p>'}</div>`;
}

function lessonHtml(lesson) {
    const lines = [lesson ?? []].flat();
    if (!lines.length) return '';
    return `<div class="lesson"><img src="art/sensei-face.webp" alt="" width="56" height="56"><div>${lines.map((l) => `<p>${l}</p>`).join('')}</div></div>`;
}

const deltaHtml = (n) => `<b class="hc-delta ${n > 0 ? 'up' : n < 0 ? 'down' : ''}">${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n).toLocaleString()}</b>`;

function hanchanHtml(review) {
    if (!review) return '';
    const rows = review.rows
        .map((r) => `<li><span class="sr-turn">${r.label}</span><span class="hc-result">${r.result}<small>${r.plan}</small></span>${deltaHtml(r.delta)}<span class="hc-rank">${r.rank}位</span></li>`)
        .join('');
    return `<details class="review-more" open><summary>半荘の流れ</summary><div class="self-review"><h2>半荘の流れ</h2><p>${review.summary}</p><ul class="sr-list">${rows}</ul></div></details>`;
}

export function resultHtml({ lines, lesson, breakdown, table, waitChecks, moves, hanchan }) {
    const info = lines.map((l) => `<p>${l}</p>`).join('');
    const review = `${selfReviewHtml(moves)}${waitCheckHtml(waitChecks)}`;
    const score = breakdown ? `<details class="review-more score-more" ${breakdown.open ? 'open' : ''}><summary>点数の内訳</summary>${breakdown.html}</details>` : '';
    return `${info}${lessonHtml(lesson)}${hanchanHtml(hanchan)}${tableHtml(table)}${score}${review ? `<details class="review-more"><summary>あなたの打牌と待ち読み</summary>${review}</details>` : ''}`;
}
