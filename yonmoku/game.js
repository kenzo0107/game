import { CPU_MODES, createTable, el } from '../shared/table-game.js';
import { COLS, ROWS, apply, cpuMove, initialState, moves, winner, winningLine } from './logic.js';

const CPU_DELAY_MS = 650;
const FALL_MS = 450;

const table = createTable({
    key: 'yonmoku',
    title: '四目ならべ',
    modes: CPU_MODES,
    defaultMode: 'easy',
    players: [
        { id: 'a', mark: '●', name: (mode) => (mode === 'pvp' ? 'きいろ' : 'あなた') },
        { id: 'b', mark: '●', name: (mode) => (mode === 'pvp' ? 'あか' : 'CPU') },
    ],
    help: `<ul>
        <li>おとしたい れつを タップすると、コインが 下まで おちるよ。</li>
        <li>たて・よこ・ななめの どれかで、さきに <b>4つ</b> ならべたら かち。</li>
        <li>あいてが 3つ ならべたら、4つめの ばしょを ふさごう。</li>
    </ul>`,
    bgm: {
        melody: [67, 71, 74, 0, 79, 0, 74, 71, 69, 72, 76, 0, 81, 0, 76, 72, 71, 74, 79, 0, 83, 0, 79, 74, 72, 71, 69, 0, 67, 0, 0, 0],
        bass: [43, 45, 47, 38],
    },
    onStart,
});

const boardEl = el('div', 'board');
const columns = Array.from({ length: COLS }, (_, col) => {
    const column = el('button', 'column');
    column.setAttribute('aria-label', `${col + 1}れつめに おとす`);
    column.addEventListener('click', () => play(col));
    boardEl.append(column);
    return { column, holes: Array.from({ length: ROWS }, () => column.appendChild(el('span', 'hole'))) };
});
table.area.append(boardEl);

let mode;
let state;
let falling;

const isCpu = () => mode !== 'pvp' && state.turn === 'b';
const sideName = (side) => {
    if (mode === 'pvp') return side === 'a' ? 'きいろ' : 'あか';
    return side === 'a' ? 'あなた' : 'CPU';
};

function syncColumns() {
    const over = winner(state) !== null;
    const open = moves(state);
    for (const [col, { column }] of columns.entries()) column.disabled = over || falling || isCpu() || !open.includes(col);
}

function render() {
    const line = winningLine(state) ?? [];
    boardEl.classList.toggle('over', line.length > 0);
    for (const [col, { holes }] of columns.entries()) {
        for (const [row, hole] of holes.entries()) {
            const i = row * COLS + col;
            const side = state.board[i];
            hole.innerHTML = side ? `<i class="coin ${side}${i === state.last ? ' fall' : ''}${line.includes(i) ? ' line' : ''}" style="--row:${row + 1}"></i>` : '';
        }
    }
    syncColumns();
}

function next() {
    render();
    const won = winner(state);
    if (won === 'draw') {
        table.finish('ぜんぶ うまって ひきわけ！', 'draw', 'draw');
        return;
    }
    if (won) {
        table.finish(`${sideName(won)}の かち！`, mode !== 'pvp' && won === 'b' ? 'lose' : 'win', won);
        return;
    }
    table.turn(state.turn);
    table.say(isCpu() ? 'CPU が かんがえちゅう…' : `${sideName(state.turn)}の ばん`);
    if (isCpu()) table.after(CPU_DELAY_MS, () => play(cpuMove(state, mode)));
}

function play(col) {
    table.sfx[state.turn === 'a' ? 'place' : 'reply']();
    state = apply(state, col);
    // 列は落としたあとも押せるままなので、止めておかないと「ふたりで」の連打が相手の手になる
    falling = true;
    table.after(FALL_MS, () => {
        falling = false;
        syncColumns();
    });
    next();
}

function onStart(options) {
    mode = options.mode;
    falling = false;
    state = initialState(options.round % 2 ? 'b' : 'a');
    next();
}

table.start();
