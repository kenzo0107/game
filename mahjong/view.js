import { dangerLabel, resultText } from './logic.js';
import { tileName } from './tiles.js';
import { tileSvg } from './tile-art.js';

const $ = (id) => document.getElementById(id);
const GRADE_TEXT = { best: '★', good: '好', ok: '可', bad: '悪' };
const RIVER_ROW = 6;
const FACES = { ナナ: 'nana', ゴウ: 'gou', リン: 'rin' };

const faceHtml = (name) => (FACES[name] ? `<img class="face" src="art/${FACES[name]}-face.webp" alt="" width="40" height="40">` : '');

export function tileHtml(t, cls = '') {
    return `<span class="tile ${cls}" role="img" aria-label="${tileName(t)}">${tileSvg(t)}</span>`;
}

const tilesHtml = (tiles, cls = 'mini') => tiles.map((t) => tileHtml(t, cls)).join('');

const DORA_WINDOWS = 4;

function doraHtml(tiles) {
    const empty = '<i class="dora-slot"></i>'.repeat(Math.max(DORA_WINDOWS - tiles.length, 0));
    return `<div class="dora" aria-label="ドラ">${tilesHtml(tiles, 'dora-tile')}${empty}</div>`;
}

function seatTag(v, p) {
    const cls = `tag p${p} ${v.turn === p ? 'turn' : ''} ${v.riichi[p] ? 'riichi' : ''}`;
    return `<div class="${cls}">${faceHtml(v.names[p])}<span class="who"><span>${v.names[p]}</span>${v.riichi[p] ? '<em class="riichi-badge">リーチ</em>' : ''}</span></div>`;
}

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

const CALL_KINDS = { riichi: 'リーチ', ron: 'ロン', tsumo: 'ツモ' };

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
    if (kind !== 'riichi') board.classList.add(`win-${kind}`);
    return new Promise((resolve) => {
        setTimeout(() => {
            el.hidden = true;
            board.classList.remove('win-ron', 'win-tsumo');
            resolve();
        }, ms);
    });
}

function riverHtml(v, p) {
    const tiles = v.rivers[p].map((d, i) => {
        const last = v.lastDiscard && v.lastDiscard.p === p && v.lastDiscard.i === i;
        return tileHtml(d.tile, `mini ${d.riichi ? 'sideways' : ''} ${d.called ? 'called' : ''} ${last ? 'last' : ''} ${d.tile === v.selected ? 'same' : ''}`);
    });
    const rows = [tiles.slice(0, RIVER_ROW), tiles.slice(RIVER_ROW, RIVER_ROW * 2), tiles.slice(RIVER_ROW * 2)];
    if (p === 1) rows.forEach((r) => r.reverse());
    return `<div class="river p${p}">${rows.map((r) => `<div class="river-row">${r.join('')}</div>`).join('')}</div>`;
}

function seatHandHtml(v, p) {
    if (v.open?.p === p) {
        const fall = (i) => `style="--i:${i}"`;
        const tiles = v.open.tiles.map((t, i) => `<span class="tile mini open" ${fall(i)} role="img" aria-label="${tileName(t)}">${tileSvg(t)}</span>`);
        return `<div class="seat-hand p${p}">${tiles.join('')}<span class="tile mini open drawn last" ${fall(tiles.length)} role="img" aria-label="${tileName(v.open.winTile)}">${tileSvg(v.open.winTile)}</span></div>`;
    }
    const back = (cls = '') => `<span class="tile mini back ${cls}"></span>`;
    const drawn = v.drawn[p] === null ? '' : back('drawn');
    return `<div class="seat-hand p${p}" aria-hidden="true">${v.hands[p].map(() => back()).join('')}${drawn}</div>`;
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

function renderRoundInfo(v) {
    const label = `東${v.round + 1}局 ${v.honba}本場 供託リーチ棒${v.sticks}本 残り${v.wallCount}枚`;
    $('round-info').setAttribute('aria-label', label);
    $('round-info').innerHTML = `<b class="round">東${v.round + 1}局</b>
        <span class="sticks"><span><i class="stick-icon riichi"></i>×${v.sticks}</span><span><i class="stick-icon honba"></i>×${v.honba}</span></span>
        <span class="left">残<b>${v.wallCount}</b></span>`;
}

export function renderTable(v) {
    const rate = v.stats.moves ? `${Math.round((v.stats.best / v.stats.moves) * 100)}%` : '-';
    const seats = [0, 1, 2, 3];
    $('board').innerHTML = `<div class="seams" aria-hidden="true"><i class="lid"></i>${seats.map((p) => `<i class="lift p${p}"></i>`).join('')}</div>${[1, 2, 3].map((p) => seatHandHtml(v, p)).join('')}${seats.map((p) => riverHtml(v, p)).join('')}
        <div class="center"></div>`;
    renderRoundInfo(v);
    $('hud').innerHTML = `${[1, 2, 3].map((p) => seatTag(v, p)).join('')}
        <div class="mid">${seats.map((p) => seatScoreHtml(v, p)).join('')}${doraHtml(v.doraTiles)}</div>`;
    $('match').innerHTML = `先生と一致<b>${rate}</b>`;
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
    placeAboveHand($('hud').querySelector('.tag.p2'), $('board').querySelector('.seat-hand.p2'), base);
}

function placeBesideHand(tag, hand, base, dir) {
    const tiles = [...hand.querySelectorAll('.tile')].map((t) => t.getBoundingClientRect());
    const middle = (Math.min(...tiles.map((r) => r.top)) + Math.max(...tiles.map((r) => r.bottom))) / 2;
    const edge = dir < 0 ? Math.min(...tiles.map((r) => r.left)) : Math.max(...tiles.map((r) => r.right));
    const half = tag.offsetWidth / 2;
    const x = Math.min(Math.max(edge - base.left + dir * (half + 1), half), base.width - half);
    tag.style.left = `${x}px`;
    tag.style.top = `${middle - base.top}px`;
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
});

/* スマホの横画面は高さが足りず、卓の上に手牌を置くと牌が指で押せない大きさまで縮むため、手牌だけ画面幅いっぱいの下段へ移す */
const touchLayout = matchMedia('(pointer: coarse)');
function mountHand() {
    const hand = $('hand');
    if (touchLayout.matches) document.querySelector('.hand-area').append(hand);
    else document.querySelector('.board').append(hand);
    if ($('board').querySelector('.center')) placeHud();
}
touchLayout.addEventListener('change', mountHand);
mountHand();

function signsHtml({ riichi, near, count, reads }) {
    const parts = [];
    if (riichi) parts.push('<b class="alert">リーチ＝テンパイ中</b>');
    if (near) parts.push('<b class="alert">テンパイが近いかも</b><span class="why">（最近、真ん中の牌を切っている）</span>');
    parts.push(...reads.map((r) => `<b>${r.aim}</b>かも<span class="why">（${r.why}）→ 危ない: ${r.danger}</span>`));
    if (!parts.length) parts.push(`<span class="why">${count < 5 ? 'まだ捨て牌が少なくて読めない' : '目立った偏りなし（ふつうに手を進めている）'}</span>`);
    return parts.join('<br>');
}

const WAIT_STEPS = [
    ['① 現物は100%安全', 'リーチした人が切った牌（リーチ後に見逃した牌も）では、絶対にロンされない。'],
    ['② スジはかなり安全', '4を切っていれば、1と7の両面待ち（1-4・4-7 の形）はない。真ん中の4〜6は両側のスジがそろって安全寄りになる。'],
    ['③ 宣言牌の周りは注意', 'リーチの直前に切った牌のそばは、待ちの形が残りやすい。'],
    ['④ 無スジの3〜7が一番危ない', '両面待ちになりやすい真ん中の牌。現物もスジもないなら切らない。'],
];

const tileRow = (tiles) => (tiles.length ? `<div class="progress">${tiles.map((t) => tileHtml(t, 'mini')).join('')}</div>` : '<span class="why">なし</span>');

function waitReadHtml(r) {
    const steps = [
        [...WAIT_STEPS[0], r.genbutsu],
        [...WAIT_STEPS[1], r.suji],
        [`③ 宣言牌${r.declared === null ? '' : ` ${tileName(r.declared)}`} の周りは注意`, WAIT_STEPS[2][1], r.around],
        [...WAIT_STEPS[3], r.danger],
    ];
    return `<div class="wait-read"><h3>🎯 ${r.name}のリーチの待ちを読む</h3><ol class="steps">
        ${steps.map(([title, why, tiles]) => `<li><b>${title}</b><div class="why">${why}</div>${tileRow(tiles)}</li>`).join('')}
        <li><b>⑤ 字牌</b><div class="why">3枚見えている字牌は単騎待ちしかないのでほぼ安全。見えていない字牌は注意。</div>
            ほぼ安全: ${tileRow(r.honorsSafe)} 注意: ${tileRow(r.honorsRisky)}</li>
    </ol></div>`;
}

function waitGuideHtml() {
    return `<details class="wait-guide"><summary>リーチした人の待ちの読み方</summary><ol class="steps">${WAIT_STEPS.map(([title, why]) => `<li><b>${title}</b><div class="why">${why}</div></li>`).join('')}</ol>
        <p class="why">誰かがリーチすると、ここにその人の捨て牌での読みが出ます。</p></details>`;
}

export function renderFlow(flow, windName, waitReads) {
    $('flow-dot').hidden = !flow.players.some((x) => x.riichi);
    $('flow').innerHTML = `
        <p class="outlook">🔮 ${flow.outlook}</p>
        ${waitReads.map(waitReadHtml).join('')}
        <h3>${flow.phase}・残り${flow.wallCount}枚</h3>
        ${flow.players.map((x) => `<div class="read"><span class="who"><span class="wind">${windName(x.p)}</span>${x.name}</span><div>${signsHtml(x)}</div></div>`).join('')}
        ${flow.suits.length ? `<h3>色の偏り</h3><ul>${flow.suits.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
        <p class="why">相手の狙いは捨て牌からの推理です。局の終わりに答え合わせできます。</p>
        ${waitReads.length ? '' : waitGuideHtml()}`;
}

export function renderTabs(active) {
    document.querySelectorAll('.tabs [role=tab]').forEach((el) => el.setAttribute('aria-selected', String(el.dataset.tab === active)));
    for (const name of ['teacher', 'flow', 'tile']) $(`tab-${name}`).hidden = name !== active;
}

const chip = ({ text, tone }) => `<span class="chip ${tone}">${text}</span>`;
const list = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;

function etaText({ eta, draws, verdict }) {
    if (eta === 0) return `<b>${verdict}</b>`;
    if (eta === Infinity) return `進む牌が残っていない → <b>${verdict}</b>`;
    return `テンパイまで目安 約${eta}巡（あなたの残りツモ ${draws} 回）→ <b>${verdict}</b>`;
}

function safetyMap(t, safety) {
    const tone = Object.fromEntries(safety.map((x) => [x.seat, x.label.tone]));
    const seat = (x) =>
        `<span class="sm-seat p${x.seat} ${x.label.tone}"><b>${x.name}${x.riichi ? '<i>リーチ</i>' : ''}</b>${x.label.text}<small>${x.reason}</small></span>`;
    return `<div class="safety-map" style="--c1:var(--risk-${tone[1]});--c2:var(--risk-${tone[2]});--c3:var(--risk-${tone[3]})">
        ${safety.map(seat).join('')}
        <span class="sm-tile">${tileHtml(t)}</span>
    </div>`;
}

export function renderInspect(info, onClose) {
    const box = $('inspect');
    if (!info) {
        box.innerHTML = '<p class="why">手牌の牌をタップすると、その牌の情報と、切った後の待ちの広さがここに出ます。</p>';
        return;
    }
    const { facts, safety, cand, forecast, direction } = info;
    const anyRiichi = safety.some((x) => x.riichi);
    const progress = cand.tiles.map((x) => `<span class="prog">${tileHtml(x.tile, 'mini')}<small>残${x.left}</small></span>`).join('');
    box.innerHTML = `
        <div class="insp-head">${tileHtml(info.tile)}<b>${tileName(info.tile)}</b><span class="left-big">残り${facts.left}</span>${facts.tags.map(chip).join('')}<button type="button" class="insp-close" aria-label="閉じる">×</button></div>
        <h3>この牌の情報</h3>
        ${list([`手の中の役割: ${facts.role}`])}
        <h3>相手への安全度</h3>
        ${safetyMap(info.tile, safety)}
        ${anyRiichi ? '' : '<p class="why">※まだ誰もリーチしていないので参考程度</p>'}
        <h3>切ると</h3>
        ${list([
            `<b>${resultText(cand)}</b> ${chip(forecast.compare)}`,
            `${cand.shanten === 0 ? '待ち' : '手が進む牌'}: <div class="progress">${progress || '<span class="why">なし</span>'}</div>`,
            etaText(forecast),
            `手の方向: ${direction.join(' ／ ')}`,
        ])}
        <p class="again">もう一度タップで切ります</p>`;
    box.querySelector('.insp-close').addEventListener('click', onClose);
}

export function renderPick(analysis, show) {
    const box = $('pick');
    box.hidden = !show;
    if (!show) return;
    const best = analysis.best;
    const why = analysis.fold ? `リーチへの安全度が一番高い（${best.danger.reason}）` : `${best.reason}。切ると ${resultText(best)}`;
    box.innerHTML = `👉 おすすめ ${tileHtml(best.tile)}<b>${tileName(best.tile)}</b>を切る<span class="why">${why}</span>`;
}

function distanceHtml(c, bestShanten) {
    if (c.shanten === 0) return '<span class="sh tenpai">テンパイ</span>';
    return `<span class="sh ${c.shanten > bestShanten ? 'back' : ''}"><b>${c.shanten}</b>シャンテン</span>`;
}

function acceptHtml(c) {
    if (c.shanten === 0) {
        const left = c.tiles.reduce((s, x) => s + x.left, 0);
        return `<span class="accept">待ち${c.waits.map((t) => tileHtml(t, 'mini')).join('')}<span class="count"><b>${left}</b>枚</span></span>`;
    }
    return `<span class="accept">受け入れ<span class="kind"><b>${c.tiles.length}</b>種</span><span class="count"><b>${c.total}</b>枚</span></span>`;
}

function candRow(c, selected, analysis) {
    const danger = dangerLabel(c.danger?.level);
    const dangerChip = danger ? `<span class="chip ${danger.tone}">${danger.text}</span> <span class="why">${c.danger.reason}</span>` : '';
    return `<tr class="${c.tile === selected ? 'sel' : ''}">
        <td>${tileHtml(c.tile)}</td>
        <td><span class="chip ${c.grade === 'bad' ? 'danger' : c.grade === 'ok' ? 'warn' : 'safe'}">${GRADE_TEXT[c.grade]}</span></td>
        <td><div class="meter">${distanceHtml(c, analysis.bestShanten)}${acceptHtml(c)}</div><div class="why">${c.reason}</div></td>
        <td>${dangerChip}</td>
    </tr>`;
}

export function renderTeacher({ review, tip, analysis, selected, hint }) {
    const reviewEl = $('review');
    reviewEl.hidden = !review;
    if (review) {
        reviewEl.textContent = review.text;
        reviewEl.className = `review ${review.grade}`;
    }
    $('tip').textContent = tip ?? '';
    if (!analysis || !hint) {
        $('detail').innerHTML = '';
        return;
    }
    const rows = analysis.cands.slice(0, 4);
    const sel = analysis.cands.find((c) => c.tile === selected);
    if (sel && !rows.includes(sel)) rows.push(sel);
    const head = sel
        ? `<b>${tileName(sel.tile)} を切ると → ${resultText(sel)}</b><br>もう一度タップで切ります。`
        : '<b>切る候補ランキング</b>（牌をタップで詳しく）';
    $('detail').innerHTML = `${head}<table>${rows.map((c) => candRow(c, selected, analysis)).join('')}</table>`;
}

const isBackward = (c, analysis) => c.shanten > analysis.bestShanten;

function badgeText(c, analysis) {
    if (isBackward(c, analysis)) return '遅れ';
    return `${c.grade === 'best' ? '★' : ''}${c.total}`;
}

export function renderHand({ tiles, drawn, analysis, selected, selectedLeft, hint, recommend, enabled, doraSet, onTap, open = false }) {
    const hand = $('hand');
    hand.classList.toggle('open', open);
    const byTile = new Map(analysis?.cands.map((c) => [c.tile, c]) ?? []);
    const slots = [...tiles.map((t) => ({ t, drawn: false })), ...(drawn !== null ? [{ t: drawn, drawn: true }] : [])];
    const drawnIndex = slots.findIndex((s) => s.drawn && s.t === selected);
    const raised = drawnIndex >= 0 ? drawnIndex : slots.findIndex((s) => s.t === selected);
    const pick = recommend && hint && analysis && selected === null ? slots.findLastIndex((s) => s.t === analysis.best.tile) : -1;
    hand.innerHTML = slots
        .map(({ t, drawn: isDrawn }, i) => {
            const c = byTile.get(t);
            const danger = dangerLabel(c?.danger?.level);
            const badge = c && hint ? `<span class="badge ${c.grade}">${badgeText(c, analysis)}</span>` : '<span class="badge hidden">-</span>';
            return `<button type="button" style="--i:${i}" class="slot ${isDrawn ? 'drawn' : ''} ${raised === i ? 'selected' : ''} ${pick === i ? 'pick' : ''} ${c && hint && isBackward(c, analysis) ? 'backward' : ''}" data-i="${i}" ${enabled(t, isDrawn) ? '' : 'disabled'}>
                ${raised === i && selectedLeft !== null ? `<span class="left-tag">残り${selectedLeft}</span>` : ''}
                ${tileHtml(t, `${doraSet.has(t) ? 'dora-mark' : ''} ${danger && hint ? `risk-${danger.tone}` : ''}`)}
                ${badge}
            </button>`;
        })
        .join('');
    hand.querySelectorAll('.slot').forEach((el) => {
        el.addEventListener('click', () => {
            const s = slots[Number(el.dataset.i)];
            onTap(s.t, s.drawn);
        });
    });
}

export function renderActions(buttons) {
    const box = $('actions');
    box.innerHTML = '';
    for (const b of buttons) {
        const el = document.createElement('button');
        el.type = 'button';
        el.textContent = b.label;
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

function revealHtml(reveal) {
    if (!reveal?.length) return '';
    const rows = reveal.map(
        (r) => `<div class="reveal-row"><b>${faceHtml(r.name)}${r.name}</b><div class="result-hand">${tilesHtml(r.tiles, '')}</div>
            <p class="small">読み: ${r.reads.map((x) => x.aim).join('・') || 'なし'} ／ 実際: ${r.traits.join('・')}</p></div>`,
    );
    return `<div class="reveal"><h2>答え合わせ（相手の手牌）</h2>${rows.join('')}</div>`;
}

function riverReviewHtml(rivers, names) {
    if (!rivers) return '';
    const rows = rivers.map(
        (river, p) => `<div class="rv-row"><b>${faceHtml(names[p])}${names[p]}</b><div class="rv-tiles">${river
            .map((d, i) => `<button type="button" class="rv-tile" data-p="${p}" data-i="${i}" aria-label="${names[p]} ${i + 1}巡目 ${tileName(d.tile)}">${tileHtml(d.tile, `mini ${d.riichi ? 'sideways' : ''} ${d.called ? 'called' : ''}`)}</button>`)
            .join('')}</div></div>`,
    );
    return `<div class="rv"><h2>捨て牌をふり返る</h2><p class="small">牌をタップすると、なぜその牌を切ったかが出ます</p>${rows.join('')}<div class="rv-detail" id="rv-detail" hidden></div></div>`;
}

function discardDetailHtml(d, name) {
    const n = d.note;
    const hand = n.hand.map((t) => tileHtml(t, 'mini')).join('');
    const drawn = n.drawn === null ? '' : `<span class="rv-gap"></span>${tileHtml(n.drawn, 'mini last')}`;
    return `<div class="rv-head">${tileHtml(d.tile)}<b>${name}・${n.turn}巡目</b>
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
const delay = (ms) => `style="--d:${ms}ms"`;

export function scoreSummary(result) {
    return `${result.han >= 13 ? '' : `${result.fu}符 `}${result.han}翻${result.pay.label ? ` ${result.pay.label}` : ''}`;
}

function winBoardHtml({ name, result, lines: [head, ...rest] }) {
    let t = YAKU_FIRST_MS;
    const yaku = result.yaku
        .map(([n, h], i) => `<li class="seq" ${delay((t = YAKU_FIRST_MS + i * YAKU_STEP_MS))}><span>${n}</span><span>${h >= 13 ? '役満' : `${h}翻`}</span></li>`)
        .join('');
    t += YAKU_STEP_MS;
    const score = `<div class="seq score-line" ${delay(t)}>
        <span class="score-fu">${scoreSummary(result)}</span>
        <span class="score-pt">${result.total.toLocaleString()}<small>点</small></span></div>`;
    t += 600;
    return `<h2>${faceHtml(name)}${head}</h2><ol class="yaku-list">${yaku}</ol>${score}
        ${rest.map((l) => `<p class="seq small" ${delay(t)}>${l}</p>`).join('')}
        <p class="seq tap-next" ${delay(t + 300)}>タップで振り返りへ</p>`;
}

/* 役の読み上げ中のタップは演出の早送りにし、続けて振り返りまで飛ばしてしまわないようにする */
export function showWinBoard(info) {
    const el = $('win-board');
    el.innerHTML = winBoardHtml(info);
    el.classList.remove('seq-skip');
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
    const more = misses.length > 3 ? `<p class="small">ほか ${misses.length - 3} 打は下の「捨て牌をふり返る」で確認できます</p>` : '';
    return `<div class="self-review"><h2>あなたの打牌</h2>
        <p>先生のおすすめと一致: <b>${best} / ${moves.length}</b> 打</p>
        ${items ? `<ul class="sr-list">${items}</ul>${more}` : '<p class="small">すべて先生と同じ判断でした！</p>'}</div>`;
}

export function resultHtml({ tiles, winTile, lines, lesson, reveal, rivers, names, moves }) {
    const hand = tiles ? `<div class="result-hand">${tilesHtml(tiles, '')}${winTile !== undefined ? `<span style="width:8px"></span>${tileHtml(winTile, 'last')}` : ''}</div>` : '';
    const info = lines.map((l) => `<p>${l}</p>`).join('');
    return `${hand}${info}${lesson ? `<div class="lesson"><img src="art/sensei-face.webp" alt="" width="56" height="56">${lesson}</div>` : ''}${selfReviewHtml(moves)}${revealHtml(reveal)}${riverReviewHtml(rivers, names)}`;
}
