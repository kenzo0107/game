import { cardFace, cardName } from '../shared/cards.js';
import { createTable, el } from '../shared/table-game.js';
import { deal, draw, target } from './logic.js';

const CPU_DELAY_MS = 1300;
const SHOW_DRAWN_MS = 1200;
const FAST_DELAY_MS = 350;
const NAMES = ['あなた', 'ねこ', 'いぬ', 'うさぎ'];
const ICONS = ['🙂', '🐱', '🐶', '🐰'];

const table = createTable({
    key: 'babanuki',
    title: 'ババぬき',
    modes: [
        { id: '3', label: '3にんで' },
        { id: '4', label: '4にんで' },
    ],
    defaultMode: '3',
    help: `<ul>
        <li>おなじ 数字が 2まい そろうと、すてられるよ。</li>
        <li>じぶんの ばんに なったら、ひかっている あいての カードを 1まい ひこう。</li>
        <li>さきに カードが なくなった ひとから あがり。</li>
        <li>さいごまで <b>ババ</b>を もっていた ひとの まけ。</li>
    </ul>`,
    bgm: {
        melody: [64, 0, 67, 0, 71, 0, 67, 0, 66, 0, 69, 0, 72, 0, 69, 0, 64, 0, 67, 71, 76, 0, 71, 0, 74, 72, 71, 69, 67, 0, 0, 0],
        bass: [40, 42, 40, 47],
    },
    onStart,
});

const rivals = el('div', 'rivals');
const drawn = el('div', 'drawn');
const hand = el('div', 'hand');
table.area.append(rivals, drawn, hand);

let state;
let busy;

const rankOf = (player) => state.ranking.indexOf(player);

function rivalCards(player, pickable) {
    const row = el('div', 'fan');
    for (const index of state.hands[player].keys()) {
        const card = el('button', 'card');
        card.disabled = !pickable;
        card.setAttribute('aria-label', `${NAMES[player]}の ${index + 1}まいめの カード`);
        card.addEventListener('click', () => take(index));
        row.append(card);
    }
    return row;
}

function render(added = null) {
    const from = state.over ? -1 : target(state);
    rivals.replaceChildren(...state.hands.slice(1).map((cards, i) => {
        const player = i + 1;
        const pickable = !busy && state.turn === 0 && from === player;
        const box = el('div', `rival${pickable ? ' pickable' : ''}${state.turn === player && !state.over ? ' turn' : ''}`);
        const rank = rankOf(player);
        const status = rank >= 0 ? `${rank + 1}い` : `${cards.length}まい`;
        box.append(el('div', 'who', `<span>${ICONS[player]}</span>${NAMES[player]}<b>${status}</b>`), rivalCards(player, pickable));
        return box;
    }));
    hand.replaceChildren(...state.hands[0].map((card) => {
        const node = el('div', card === added ? 'card new' : 'card', cardFace(card));
        node.setAttribute('role', 'img');
        node.setAttribute('aria-label', cardName(card));
        return node;
    }));
    if (rankOf(0) >= 0 && !state.hands[0].length) hand.append(el('p', 'out', `${rankOf(0) + 1}いで あがり！`));
}

function showDrawn(cards) {
    drawn.replaceChildren(...cards.map((card) => el('div', 'card', cardFace(card))));
}

function take(index) {
    const player = state.turn;
    const result = draw(state, index);
    state = result.state;
    busy = true;
    // CPU どうし・CPU が引いた札は、組にならなければ何を引いたか伏せる（ババのありかがわかってしまうため）。自分の札が引かれたときは手札を見ればわかるので出す
    const visible = result.pair || player === 0 || result.from === 0;
    if (result.pair) showDrawn([result.card, result.pair]);
    else showDrawn(visible && player !== 0 ? [result.card] : []);
    table.sfx[result.pair ? 'match' : player === 0 ? 'place' : 'reply']();
    render(player === 0 ? result.card : null);
    const what = visible ? cardName(result.card) : 'カード';
    const outcome = result.pair ? '。そろった！' : '';
    table.say(`${NAMES[player]}が ${NAMES[result.from]}から ${what}を ひいた${outcome}`);
    table.after(rankOf(0) >= 0 ? FAST_DELAY_MS : SHOW_DRAWN_MS, next);
}

function finish() {
    showDrawn([]);
    const loser = state.ranking.at(-1);
    if (loser === 0) table.finish('ババが のこっちゃった… あなたの まけ', 'lose');
    else table.finish(`あなたは ${rankOf(0) + 1}い！ ババは ${NAMES[loser]}が もっていた`, 'win');
}

function next() {
    if (state.over) {
        finish();
        return;
    }
    busy = false;
    render();
    const from = target(state);
    if (state.turn === 0) {
        table.say(`あなたの ばん：${NAMES[from]}の カードを 1まい ひこう`);
        return;
    }
    if (rankOf(0) < 0) table.say(`${NAMES[state.turn]}が ${NAMES[from]}の カードを えらんでいる…`);
    const index = Math.floor(Math.random() * state.hands[from].length);
    table.after(rankOf(0) >= 0 ? FAST_DELAY_MS : CPU_DELAY_MS, () => take(index));
}

function onStart({ mode }) {
    state = deal(Number(mode));
    showDrawn([]);
    next();
}

table.start();
