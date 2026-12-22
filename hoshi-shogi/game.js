import { CPU_MODES, createTable, el } from '../shared/table-game.js';
import { COLS, HAND_TYPES, PIECES, ROWS, apply, cpuMove, inCheck, initialState, isRepetition, moves, other, positionKey } from './logic.js';
import { pieceSvg } from './pieces.js';

const CPU_DELAY_MS = 800;

const table = createTable({
    key: 'hoshiShogi',
    title: 'ほしの しょうぎ',
    modes: CPU_MODES,
    defaultMode: 'easy',
    players: [
        { id: 'a', mark: '▲', name: (mode) => (mode === 'pvp' ? 'した' : 'あなた') },
        { id: 'b', mark: '▼', name: (mode) => (mode === 'pvp' ? 'うえ' : 'CPU') },
    ],
    help: `<ul>
        <li>こまを タップして、ひかった マスへ うごかそう。こまの まわりの <b>点</b>が うごける むきだよ。</li>
        <li>あいての こまを とると、じぶんの もちごまに なって、あいている マスに おけるよ。</li>
        <li>あいての <b>たいよう</b>を とったら かち。</li>
        <li>じぶんの たいようが いちばん おくに つき、すぐに とられないときも かち。</li>
        <li><b>ほし</b>は おくに つくと <b>ながれぼし</b>に へんしん！</li>
        <li>おなじ かたちが 3かい でたら ひきわけ。</li>
    </ul>
    <div class="guide">${Object.values(PIECES).map(({ name }, i) => `<span>${pieceSvg(Object.keys(PIECES)[i], PIECES[Object.keys(PIECES)[i]].steps)}${name}</span>`).join('')}</div>`,
    bgm: {
        melody: [69, 0, 72, 0, 76, 0, 74, 72, 69, 0, 67, 0, 64, 0, 0, 0, 65, 0, 69, 0, 72, 0, 71, 69, 71, 0, 68, 0, 64, 0, 0, 0],
        bass: [45, 40, 41, 40],
    },
    onStart,
});

const hands = { a: el('div', 'hand a'), b: el('div', 'hand b') };
const boardEl = el('div', 'board');
const cells = Array.from({ length: COLS * ROWS }, (_, i) => {
    const cell = el('button', 'cell');
    cell.addEventListener('click', () => onCell(i));
    boardEl.append(cell);
    return cell;
});
table.area.append(hands.b, boardEl, hands.a);

let mode;
let state;
let keys;
let selected;
let last;
let over;

const isCpu = () => mode !== 'pvp' && state.turn === 'b';
const sideName = (side) => {
    if (mode === 'pvp') return side === 'a' ? 'した' : 'うえ';
    return side === 'a' ? 'あなた' : 'CPU';
};
const isSelected = (move) => selected && move.from === selected.from && move.drop === selected.drop;
const pieceHtml = (side, type) => `<span class="piece ${side}">${pieceSvg(type, PIECES[type].steps)}</span>`;

function select(next) {
    selected = isSelected(next) ? null : next;
    table.sfx.select();
    render();
}

function renderHand(side) {
    const active = !over && !isCpu() && state.turn === side;
    const buttons = HAND_TYPES.filter((type) => state.hands[side][type]).map((type) => {
        const amount = state.hands[side][type];
        const button = el('button', `held${active && selected?.drop === type ? ' selected' : ''}`, pieceHtml(side, type) + (amount > 1 ? `<b>${amount}</b>` : ''));
        button.disabled = !active;
        button.setAttribute('aria-label', `もちごま ${PIECES[type].name} ${amount}こ`);
        button.addEventListener('click', () => select({ drop: type }));
        return button;
    });
    hands[side].replaceChildren(el('span', 'hand-label', 'もちごま'), ...buttons);
}

function render() {
    const targets = moves(state).filter(isSelected).map(({ to }) => to);
    const active = !over && !isCpu();
    for (const [i, cell] of cells.entries()) {
        const piece = state.board[i];
        const classes = ['cell'];
        if (selected?.from === i) classes.push('selected');
        if (targets.includes(i)) classes.push('target');
        if (last === i) classes.push('last');
        cell.className = classes.join(' ');
        cell.innerHTML = piece ? pieceHtml(piece.side, piece.type) : '';
        cell.disabled = !active || !(targets.includes(i) || piece?.side === state.turn);
        const content = piece ? `${sideName(piece.side)}の ${PIECES[piece.type].name}` : 'あき';
        cell.setAttribute('aria-label', `${Math.floor(i / COLS) + 1}ぎょう ${(i % COLS) + 1}れつ ${content}`);
    }
    renderHand('a');
    renderHand('b');
}

function next() {
    const repeated = isRepetition(keys);
    over = Boolean(state.won) || repeated;
    render();
    if (state.won) {
        const how = state.board.some((p) => p?.type === 'sun' && p.side !== state.won) ? 'おくに とうちゃく！' : 'たいようを とった！';
        table.finish(`${how} ${sideName(state.won)}の かち`, mode !== 'pvp' && state.won === 'b' ? 'lose' : 'win', state.won);
        return;
    }
    if (repeated) {
        table.finish('おなじ かたちが 3かい。ひきわけ！', 'draw', 'draw');
        return;
    }
    table.turn(state.turn);
    if (isCpu()) {
        table.say('CPU が かんがえちゅう…');
        table.after(CPU_DELAY_MS, () => play(cpuMove(state, mode)));
    } else if (inCheck(state, state.turn)) {
        table.say(`${sideName(state.turn)}の ばん：たいようが ねらわれてる！`, true);
    } else {
        table.say(`${sideName(state.turn)}の ばん`);
    }
}

function play(move) {
    table.sfx[state.board[move.to] ? 'match' : state.turn === 'a' ? 'place' : 'reply']();
    state = apply(state, move);
    keys.push(positionKey(state));
    selected = null;
    last = move.to;
    next();
}

function onCell(i) {
    const move = moves(state).find((m) => isSelected(m) && m.to === i);
    if (move) play(move);
    else if (state.board[i]?.side === state.turn) select({ from: i });
}

function onStart(options) {
    mode = options.mode;
    state = initialState(options.round % 2 ? other('a') : 'a');
    keys = [positionKey(state)];
    selected = null;
    last = null;
    next();
}

table.start();
