import { createQuestion, paymentSteps } from './quiz-gen.js';
import { payment } from './score.js';
import { EAST, createRng, doraOf, tileName } from './tiles.js';
import { meldsHtml, tileHtml, tilesHtml } from './tile-view.js';

const $ = (id) => document.getElementById(id);
const rng = createRng(Date.now());
const WINDS = ['東', '南', '西', '北'];
const tally = { right: 0, total: 0, streak: 0 };
let current = null;

const chip = (text, cls = '') => `<span class="q-chip ${cls}">${text}</span>`;

function situationHtml({ ctx }) {
    const seat = WINDS[ctx.seatWind - EAST];
    const ind = ctx.dora[0];
    return `<div class="q-situation">
        ${chip(`${WINDS[ctx.roundWind - EAST]}場`)}
        ${chip(`${seat}家（${ctx.dealer ? '親' : '子'}）`, ctx.dealer ? 'dealer' : '')}
        ${ctx.riichi ? chip('リーチ', 'riichi') : ''}
        ${chip(ctx.tsumo ? 'ツモ' : 'ロン', 'win')}
        <span class="q-dora">ドラ表示牌 ${tileHtml(ind, 'mini')}<small>→ ドラは${tileName(doraOf(ind))}</small></span>
    </div>`;
}

function handHtml(q) {
    return `<div class="q-hand">
        <span class="q-closed">${tilesHtml(q.hand, '')}</span>
        <span class="q-win">${tileHtml(q.winTile, 'last')}<small>${q.ctx.tsumo ? 'ツモ' : 'ロン'}</small></span>
        ${meldsHtml(q.melds, 0, '')}
    </div>`;
}

function renderTally() {
    $('tally').textContent = tally.total ? `${tally.right} / ${tally.total} 問正解${tally.streak >= 3 ? `・${tally.streak}連続！` : ''}` : '';
}

function renderQuestion() {
    current = createQuestion(rng);
    $('explain').hidden = true;
    $('question').innerHTML = `${situationHtml(current)}${handHtml(current)}
        <p class="q-ask">この手は何点？</p>
        <div class="q-choices">${current.choices.map((c) => `<button type="button" class="q-choice">${c}</button>`).join('')}</div>`;
    $('question')
        .querySelectorAll('.q-choice')
        .forEach((btn) => btn.addEventListener('click', () => answer(btn)));
}

function yakuHtml({ yaku, han }) {
    const rows = yaku.map(([n, h]) => `<li><span>${n}</span><span>${h}翻</span></li>`).join('');
    return `<h3>① 翻を数える</h3><ol class="q-list">${rows}<li class="sum"><span>合計</span><span>${han}翻</span></li></ol>`;
}

function fuHtml({ fu, fuParts, han }) {
    const raw = fuParts.reduce((s, [, f]) => s + f, 0);
    const rows = fuParts.map(([n, f]) => `<li><span>${n}</span><span>${f}符</span></li>`).join('');
    const sum = raw === fu ? `${fu}符` : `${raw}符 → ${fu}符`;
    const notes = [];
    if (raw !== fu && raw < fu - 9) notes.push('鳴いた手のロンで20符になるときは30符として数えます');
    else if (raw !== fu) notes.push('符は10符単位に切り上げます');
    if (han >= 5) notes.push('5翻以上は符に関係なく点数が決まります');
    return `<h3>② 符を数える</h3><ol class="q-list">${rows}<li class="sum"><span>合計</span><span>${sum}</span></li></ol>${notes.map((n) => `<p class="small">${n}</p>`).join('')}`;
}

function answer(btn) {
    const q = current;
    const ok = btn.textContent === q.answer;
    tally.total++;
    tally.right += ok ? 1 : 0;
    tally.streak = ok ? tally.streak + 1 : 0;
    renderTally();
    $('question')
        .querySelectorAll('.q-choice')
        .forEach((b) => {
            b.disabled = true;
            if (b.textContent === q.answer) b.classList.add('right');
            else if (b === btn) b.classList.add('wrong');
        });
    const steps = paymentSteps(q.result, q.ctx);
    $('explain').innerHTML = `<p class="q-verdict ${ok ? 'right' : 'wrong'}">${ok ? '正解！' : `ざんねん… 正解は <b>${q.answer}</b>`}</p>
        <p class="q-score">${q.result.fu}符 ${q.result.han}翻${q.result.pay.label ? ` ${q.result.pay.label}` : ''}</p>
        <div class="q-explain-cols"><div>${yakuHtml(q.result)}</div><div>${fuHtml(q.result)}</div></div>
        <h3>③ 点数を出す</h3><ul class="q-steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ul>
        <button type="button" class="primary" id="next">次の問題</button>`;
    $('explain').hidden = false;
    $('next').addEventListener('click', () => {
        renderQuestion();
        $('question').scrollIntoView({ block: 'start' });
    });
    $('explain').scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function cheatHtml() {
    const HANS = [1, 2, 3, 4];
    const FUS = [20, 25, 30, 40, 50];
    const cell = (han, fu, dealer) => {
        if (fu === 25 && han < 2) return '—';
        const p = payment(han, fu, dealer);
        return p.label || p.ron.toLocaleString();
    };
    const table = (dealer) => `<table class="q-cheat-table"><caption>${dealer ? '親' : '子'}のロン</caption>
        <tr><th></th>${HANS.map((h) => `<th>${h}翻</th>`).join('')}</tr>
        ${FUS.filter((f) => f !== 20)
            .map((f) => `<tr><th>${f}符</th>${HANS.map((h) => `<td>${cell(h, f, dealer)}</td>`).join('')}</tr>`)
            .join('')}</table>`;
    return `<div class="q-cheat-tables">${table(false)}${table(true)}</div>
        <p class="small">5翻 満貫（子8,000・親12,000）／6〜7翻 跳満（12,000・18,000）／8〜10翻 倍満（16,000・24,000）／11〜12翻 三倍満（24,000・36,000）</p>
        <p class="small">25符は七対子。平和ツモは20符（ツモの払いで数えます）。</p>`;
}

$('cheat').innerHTML = cheatHtml();
renderTally();
renderQuestion();
