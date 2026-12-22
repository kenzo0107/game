import { cardFace, cardName } from '../shared/cards.js';
import { CPU_MODES, createTable, el } from '../shared/table-game.js';
import { createMemory, deal } from './logic.js';

const PAIRS = 10;
const CPU_DELAY_MS = 800;
const LOOK_MS = 1300;
const MATCH_MS = 700;

const table = createTable({
    key: 'shinkei',
    title: 'しんけいすいじゃく',
    modes: CPU_MODES,
    defaultMode: 'easy',
    players: [
        { id: 'a', mark: '●', name: (mode) => (mode === 'pvp' ? 'あお' : 'あなた') },
        { id: 'b', mark: '●', name: (mode) => (mode === 'pvp' ? 'ピンク' : 'CPU') },
    ],
    help: `<ul>
        <li>カードを 2まい めくって、おなじ 数字なら もらえるよ。</li>
        <li>そろったら、つづけて もういちど めくれる。</li>
        <li>ちがったら うらに もどって、あいての ばん。ばしょを おぼえておこう！</li>
        <li>さいごに たくさん とった ほうの かち。</li>
    </ul>`,
    bgm: {
        melody: [76, 0, 0, 72, 74, 0, 0, 71, 72, 0, 0, 69, 71, 0, 67, 0, 69, 0, 0, 72, 77, 0, 0, 76, 74, 0, 71, 0, 72, 0, 0, 0],
        bass: [48, 45, 41, 43],
    },
    onStart,
});

const taken = el('div', 'taken', '<span class="a">とった くみ <b></b></span><span class="b">とった くみ <b></b></span>');
const takenEls = { a: taken.querySelector('.a b'), b: taken.querySelector('.b b') };
const grid = el('div', 'grid');
const nodes = Array.from({ length: PAIRS * 2 }, (_, i) => {
    const node = el('button', 'card');
    node.addEventListener('click', () => flip(i));
    grid.append(node);
    return node;
});
table.area.append(taken, grid);

let mode;
let cards;
let owners;
let pairs;
let turn;
let faceUp;
let memory;

const isCpu = () => mode !== 'pvp' && turn === 'b';
const sideName = (side) => {
    if (mode === 'pvp') return side === 'a' ? 'あお' : 'ピンク';
    return side === 'a' ? 'あなた' : 'CPU';
};
const openCards = () => owners.flatMap((owner, i) => (owner ? [] : [i]));

function render() {
    for (const [i, node] of nodes.entries()) {
        const shown = owners[i] || faceUp.includes(i);
        node.className = `card${shown ? ' up' : ''}${owners[i] ? ` got ${owners[i]}` : ''}`;
        // めくるたびに全部を作り直すと、すでに開いている札までめくる動きをやり直してしまう
        if (shown && !node.firstChild) node.innerHTML = cardFace(cards[i]);
        if (!shown) node.replaceChildren();
        node.disabled = Boolean(shown) || isCpu() || faceUp.length === 2;
        node.setAttribute('aria-label', `${i + 1}ばんめ ${shown ? cardName(cards[i]) : 'うらむき'}`);
    }
    takenEls.a.textContent = pairs.a;
    takenEls.b.textContent = pairs.b;
}

function startTurn() {
    faceUp = [];
    render();
    table.turn(turn);
    table.say(`${sideName(turn)}の ばん`);
    if (!isCpu()) return;
    table.after(CPU_DELAY_MS, () => {
        const first = memory.first(openCards());
        flip(first);
        table.after(CPU_DELAY_MS, () => flip(memory.second(openCards(), first, cards[first].rank)));
    });
}

function finish() {
    render();
    const score = `${pairs.a} たい ${pairs.b}`;
    if (pairs.a === pairs.b) {
        table.finish(`${score} で ひきわけ！`, 'draw', 'draw');
        return;
    }
    const won = pairs.a > pairs.b ? 'a' : 'b';
    table.finish(`${score} で ${sideName(won)}の かち！`, mode !== 'pvp' && won === 'b' ? 'lose' : 'win', won);
}

function judge() {
    const [first, second] = faceUp;
    if (cards[first].rank !== cards[second].rank) {
        table.after(LOOK_MS, () => {
            table.sfx.miss();
            turn = turn === 'a' ? 'b' : 'a';
            startTurn();
        });
        return;
    }
    for (const i of faceUp) {
        owners[i] = turn;
        memory?.forget(i);
    }
    pairs[turn] += 1;
    table.sfx.match();
    table.say('そろった！', true);
    render();
    table.after(MATCH_MS, openCards().length ? startTurn : finish);
}

function flip(i) {
    faceUp.push(i);
    memory?.see(i, cards[i].rank);
    table.sfx.place();
    render();
    if (faceUp.length === 2) judge();
}

function onStart(options) {
    mode = options.mode;
    cards = deal(PAIRS);
    owners = Array(cards.length).fill(null);
    pairs = { a: 0, b: 0 };
    memory = mode === 'pvp' ? null : createMemory(mode);
    turn = options.round % 2 ? 'b' : 'a';
    for (const node of nodes) node.replaceChildren();
    startTurn();
}

table.start();
