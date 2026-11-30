import { dangerLabel, resultText } from './logic.js';
import { tileName } from './tiles.js';
import { tileSvg } from './tile-art.js';

const $ = (id) => document.getElementById(id);
const GRADE_TEXT = { best: '★', good: '好', ok: '可', bad: '悪' };
const SEAT_LABEL = ['自分', '下家', '対面', '上家'];

export function tileHtml(t, cls = '') {
    return `<span class="tile ${cls}" role="img" aria-label="${tileName(t)}">${tileSvg(t)}</span>`;
}

const tilesHtml = (tiles, cls = 'mini') => tiles.map((t) => tileHtml(t, cls)).join('');

function seatHead(v, p) {
    const riichi = v.riichi[p] ? '<span class="riichi">リーチ</span>' : '';
    return `<span class="wind">${v.windName(p)}</span><span>${v.names[p]}</span><span class="label">${SEAT_LABEL[p]}</span>${riichi}<span class="score">${v.scores[p].toLocaleString()}</span>`;
}

function riverHtml(v, p) {
    return v.rivers[p]
        .map((d, i) => {
            const last = v.lastDiscard && v.lastDiscard.p === p && v.lastDiscard.i === i;
            return tileHtml(d.tile, `mini ${d.riichi ? 'sideways' : ''} ${d.called ? 'called' : ''} ${last ? 'last' : ''}`);
        })
        .join('');
}

export function renderTable(v) {
    $('round').textContent = `東${v.round + 1}局${v.honba ? ` ${v.honba}本場` : ''}`;
    $('wall').textContent = v.wallCount;
    $('dora').innerHTML = tilesHtml(v.dora);
    $('rate').textContent = v.stats.moves ? `${Math.round((v.stats.best / v.stats.moves) * 100)}%` : '-';
    $('opponents').innerHTML = [1, 2, 3]
        .map((p) => `<div class="seat ${v.turn === p ? 'turn' : ''}"><div class="seat-head">${seatHead(v, p)}</div><div class="river">${riverHtml(v, p)}</div></div>`)
        .join('');
    $('me-head').innerHTML = seatHead(v, 0);
    $('me-river').innerHTML = riverHtml(v, 0);
    document.querySelector('.seat.me').classList.toggle('turn', v.turn === 0);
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
    const head = sel ? `<b>${tileName(sel.tile)} を切ると → ${resultText(sel)}</b><br>もう一度タップで切ります。` : '<b>切る候補ランキング</b>（牌をタップで詳しく）';
    $('detail').innerHTML = `${head}<table>${rows.map((c) => candRow(c, selected)).join('')}</table>`;
}

function badgeText(c, analysis) {
    if (c.shanten > analysis.bestShanten) return '戻';
    return `${c.grade === 'best' ? '★' : ''}${c.total}`;
}

export function renderHand({ tiles, drawn, analysis, selected, hint, enabled, doraSet, onTap }) {
    const hand = $('hand');
    const byTile = new Map(analysis?.cands.map((c) => [c.tile, c]) ?? []);
    const slots = [...tiles.map((t) => ({ t, drawn: false })), ...(drawn !== null ? [{ t: drawn, drawn: true }] : [])];
    const drawnIndex = slots.findIndex((s) => s.drawn && s.t === selected);
    const raised = drawnIndex >= 0 ? drawnIndex : slots.findIndex((s) => s.t === selected);
    hand.innerHTML = slots
        .map(({ t, drawn: isDrawn }, i) => {
            const c = byTile.get(t);
            const danger = dangerLabel(c?.danger?.level);
            const badge = c && hint ? `<span class="badge ${c.grade}">${badgeText(c, analysis)}</span>` : '<span class="badge hidden">-</span>';
            return `<button type="button" class="slot ${isDrawn ? 'drawn' : ''} ${raised === i ? 'selected' : ''}" data-i="${i}" ${enabled(t, isDrawn) ? '' : 'disabled'}>
                <span class="danger-bar ${danger && hint ? danger.tone : ''}"></span>
                ${tileHtml(t, doraSet.has(t) ? 'dora-mark' : '')}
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

export function resultHtml({ tiles, winTile, result, lines, lesson }) {
    const yaku = result
        ? `<table class="yaku-list">${result.yaku.map(([n, h]) => `<tr><td>${n}</td><td>${h >= 13 ? '役満' : `${h}翻`}</td></tr>`).join('')}</table>
           <p><b>${result.han >= 13 ? '' : `${result.fu}符 `}${result.han}翻 ${result.pay.label} ${result.total.toLocaleString()}点</b></p>`
        : '';
    const hand = tiles ? `<div class="result-hand">${tilesHtml(tiles, '')}${winTile !== undefined ? `<span style="width:8px"></span>${tileHtml(winTile, 'last')}` : ''}</div>` : '';
    return `${hand}${yaku}${lines.map((l) => `<p>${l}</p>`).join('')}${lesson ? `<div class="lesson">👩‍🏫 ${lesson}</div>` : ''}`;
}
