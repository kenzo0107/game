import { CPU_MODES, createTable, el } from '../shared/table-game.js';
import { PASS, SIZE, apply, count, cpuMove, flips, initialState, legalMoves, moves, other, winner } from './logic.js';

const CPU_DELAY_MS = 700;
const PASS_DELAY_MS = 1100;

const table = createTable({
    key: 'reversi',
    title: 'リバーシ',
    modes: CPU_MODES,
    defaultMode: 'easy',
    players: [
        { id: 'a', mark: '<i class="disc a"></i>', name: (mode) => (mode === 'pvp' ? 'くろ' : 'あなた') },
        { id: 'b', mark: '<i class="disc b"></i>', name: (mode) => (mode === 'pvp' ? 'しろ' : 'CPU') },
    ],
    help: `<ul>
        <li>あいての石を じぶんの石で はさむと、うらがえって じぶんの色に なるよ。</li>
        <li>おけるのは、はさめる ところだけ。<b>まるい しるし</b>が 目じるし。</li>
        <li>おける ところが ないときは パス。</li>
        <li>さいごに 石が おおい ほうの かち。<b>かど</b>の 石は うらがえされないよ。</li>
    </ul>`,
    bgm: {
        melody: [72, 0, 76, 79, 0, 76, 74, 0, 71, 0, 74, 79, 0, 74, 72, 0, 69, 0, 72, 76, 0, 72, 71, 0, 67, 69, 71, 74, 72, 0, 0, 0],
        bass: [48, 43, 45, 43],
    },
    onStart,
});

const counts = el('div', 'counts', '<span><i class="disc a"></i><b></b></span><span><i class="disc b"></i><b></b></span>');
const [countA, countB] = counts.querySelectorAll('b');
const boardEl = el('div', 'board');
const cells = Array.from({ length: SIZE * SIZE }, (_, i) => {
    const cell = el('button', 'cell');
    cell.addEventListener('click', () => play(i));
    boardEl.append(cell);
    return cell;
});
table.area.append(counts, boardEl);

let mode;
let state;

const isCpu = () => mode !== 'pvp' && state.turn === 'b';
const sideName = (side) => {
    if (mode === 'pvp') return side === 'a' ? 'くろ' : 'しろ';
    return side === 'a' ? 'あなた' : 'CPU';
};

function render(placed = null, flipped = []) {
    const legal = isCpu() || winner(state) ? [] : legalMoves(state.board, state.turn);
    for (const [i, cell] of cells.entries()) {
        const side = state.board[i];
        const playable = legal.includes(i);
        cell.className = `cell${playable ? ' playable' : ''}${i === placed ? ' last' : ''}`;
        cell.disabled = !playable;
        cell.innerHTML = side ? `<i class="disc ${side}${flipped.includes(i) ? ' flip' : ''}${i === placed ? ' drop' : ''}"></i>` : '';
        const content = side ? (side === 'a' ? 'くろ' : 'しろ') : playable ? 'おける' : 'あき';
        cell.setAttribute('aria-label', `${Math.floor(i / SIZE) + 1}ぎょう ${(i % SIZE) + 1}れつ ${content}`);
    }
    countA.textContent = count(state.board, 'a');
    countB.textContent = count(state.board, 'b');
}

function next() {
    const won = winner(state);
    if (won) {
        const score = `${count(state.board, 'a')} たい ${count(state.board, 'b')}`;
        if (won === 'draw') table.finish(`${score} で ひきわけ！`, 'draw', 'draw');
        else table.finish(`${score} で ${sideName(won)}の かち！`, mode !== 'pvp' && won === 'b' ? 'lose' : 'win', won);
        return;
    }
    table.turn(state.turn);
    if (moves(state)[0] === PASS) {
        table.say(`${sideName(state.turn)}は おけないので パス`, true);
        table.after(PASS_DELAY_MS, () => {
            state = apply(state, PASS);
            render();
            next();
        });
        return;
    }
    table.say(isCpu() ? 'CPU が かんがえちゅう…' : `${sideName(state.turn)}の ばん`);
    if (isCpu()) table.after(CPU_DELAY_MS, () => play(cpuMove(state, mode)));
}

function play(i) {
    const flipped = flips(state.board, i, state.turn);
    table.sfx[state.turn === 'a' ? 'place' : 'reply']();
    state = apply(state, i);
    render(i, flipped);
    next();
}

function onStart(options) {
    mode = options.mode;
    state = initialState(options.round % 2 ? other('a') : 'a');
    render();
    next();
}

table.start();
