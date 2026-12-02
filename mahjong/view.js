import { dangerLabel, resultText } from './logic.js';
import { tileName } from './tiles.js';
import { tileSvg } from './tile-art.js';

const $ = (id) => document.getElementById(id);
const GRADE_TEXT = { best: '★', good: '好', ok: '可', bad: '悪' };
const RIVER_ROW = 6;

export function tileHtml(t, cls = '') {
    return `<span class="tile ${cls}" role="img" aria-label="${tileName(t)}">${tileSvg(t)}</span>`;
}

const tilesHtml = (tiles, cls = 'mini') => tiles.map((t) => tileHtml(t, cls)).join('');

function seatTag(v, p) {
    const cls = `tag p${p} ${v.turn === p ? 'turn' : ''} ${v.riichi[p] ? 'riichi' : ''}`;
    return `<div class="${cls}"><span class="wind">${v.windName(p)}</span>${v.names[p]}<br><b>${v.scores[p].toLocaleString()}</b><i class="stick" aria-label="リーチ"></i></div>`;
}

function riverHtml(v, p) {
    const tiles = v.rivers[p].map((d, i) => {
        const last = v.lastDiscard && v.lastDiscard.p === p && v.lastDiscard.i === i;
        return tileHtml(d.tile, `mini ${d.riichi ? 'sideways' : ''} ${d.called ? 'called' : ''} ${last ? 'last' : ''} ${d.tile === v.selected ? 'same' : ''}`);
    });
    const rows = [tiles.slice(0, RIVER_ROW), tiles.slice(RIVER_ROW, RIVER_ROW * 2), tiles.slice(RIVER_ROW * 2)];
    return `<div class="river p${p}">${rows.map((r) => `<div class="river-row">${r.join('')}</div>`).join('')}</div>`;
}

function seatHandHtml(v, p) {
    const back = (cls = '') => `<span class="tile mini back ${cls}"></span>`;
    const drawn = v.drawn[p] === null ? '' : back('drawn');
    return `<div class="seat-hand p${p}" aria-hidden="true">${v.hands[p].map(() => back()).join('')}${drawn}</div>`;
}

export function renderTable(v) {
    $('round').textContent = `東${v.round + 1}局${v.honba ? ` ${v.honba}本場` : ''}`;
    $('wall').textContent = v.wallCount;
    $('dora').innerHTML = tilesHtml(v.dora);
    $('rate').textContent = v.stats.moves ? `${Math.round((v.stats.best / v.stats.moves) * 100)}%` : '-';
    const seats = [0, 1, 2, 3];
    $('board').innerHTML = `${[1, 2, 3].map((p) => seatHandHtml(v, p)).join('')}${seats.map((p) => riverHtml(v, p)).join('')}
        <div class="center">${seats.map((p) => seatTag(v, p)).join('')}<div class="mid"><span class="label">ドラ</span>${tilesHtml(v.doraTiles)}<span class="left">残り<b>${v.wallCount}</b></span></div></div>`;
}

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
        ${list([
            `見えている: 手牌${facts.hand}・河${facts.river}${facts.shown ? `・ドラ表示${facts.shown}` : ''} → 残り <b>${facts.left}</b> 枚（山か相手の手の中）`,
            `手の中の役割: ${facts.role}`,
            `相手への安全度: ${safety.map((x) => `${x.name}${chip(x.label)}<span class="why">${x.reason}</span>`).join(' ')}${anyRiichi ? '' : '<div class="why">※まだ誰もリーチしていないので参考程度</div>'}`,
        ])}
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

function candRow(c, selected) {
    const danger = dangerLabel(c.danger?.level);
    const dangerChip = danger ? `<span class="chip ${danger.tone}">${danger.text}</span> <span class="why">${c.danger.reason}</span>` : '';
    return `<tr class="${c.tile === selected ? 'sel' : ''}">
        <td>${tileHtml(c.tile)}</td>
        <td><span class="chip ${c.grade === 'bad' ? 'danger' : c.grade === 'ok' ? 'warn' : 'safe'}">${GRADE_TEXT[c.grade]}</span></td>
        <td>${resultText(c)}<div class="why">${c.reason}</div></td>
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
    $('detail').innerHTML = `${head}<table>${rows.map((c) => candRow(c, selected)).join('')}</table>`;
}

function badgeText(c, analysis) {
    if (c.shanten > analysis.bestShanten) return '戻';
    return `${c.grade === 'best' ? '★' : ''}${c.total}`;
}

export function renderHand({ tiles, drawn, analysis, selected, selectedLeft, hint, recommend, enabled, doraSet, onTap }) {
    const hand = $('hand');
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
            return `<button type="button" class="slot ${isDrawn ? 'drawn' : ''} ${raised === i ? 'selected' : ''} ${pick === i ? 'pick' : ''}" data-i="${i}" ${enabled(t, isDrawn) ? '' : 'disabled'}>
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
    $('overlay-body').innerHTML = bodyHtml;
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
        (r) => `<div class="reveal-row"><b>${r.name}</b><div class="result-hand">${tilesHtml(r.tiles, '')}</div>
            <p class="small">読み: ${r.reads.map((x) => x.aim).join('・') || 'なし'} ／ 実際: ${r.traits.join('・')}</p></div>`,
    );
    return `<div class="reveal"><h2>答え合わせ（相手の手牌）</h2>${rows.join('')}</div>`;
}

function riverReviewHtml(rivers, names) {
    if (!rivers) return '';
    const rows = rivers.map(
        (river, p) => `<div class="rv-row"><b>${names[p]}</b><div class="rv-tiles">${river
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

export function resultHtml({ tiles, winTile, result, lines, lesson, reveal, rivers, names }) {
    const yaku = result
        ? `<table class="yaku-list">${result.yaku.map(([n, h]) => `<tr><td>${n}</td><td>${h >= 13 ? '役満' : `${h}翻`}</td></tr>`).join('')}</table>
           <p><b>${result.han >= 13 ? '' : `${result.fu}符 `}${result.han}翻 ${result.pay.label} ${result.total.toLocaleString()}点</b></p>`
        : '';
    const hand = tiles ? `<div class="result-hand">${tilesHtml(tiles, '')}${winTile !== undefined ? `<span style="width:8px"></span>${tileHtml(winTile, 'last')}` : ''}</div>` : '';
    return `${hand}${yaku}${lines.map((l) => `<p>${l}</p>`).join('')}${lesson ? `<div class="lesson"><img src="art/sensei-face.webp" alt="" width="56" height="56">${lesson}</div>` : ''}${revealHtml(reveal)}${riverReviewHtml(rivers, names)}`;
}
