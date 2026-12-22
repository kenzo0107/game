import { searchMove } from '../shared/search.js';

export const COLS = 7;
export const ROWS = 6;
export const other = (side) => (side === 'a' ? 'b' : 'a');

const LINES = [];
for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
            const endX = x + dx * 3;
            if (endX < 0 || endX >= COLS || y + dy * 3 >= ROWS) continue;
            LINES.push([0, 1, 2, 3].map((k) => (y + dy * k) * COLS + x + dx * k));
        }
    }
}
const LINES_AT = Array.from({ length: COLS * ROWS }, (_, i) => LINES.filter((line) => line.includes(i)));
const COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6];
const LINE_SCORE = [0, 1, 6, 30];
const DEPTH = { normal: 2, hard: 7 };

export const initialState = (turn = 'a') => ({ board: Array(COLS * ROWS).fill(null), turn, last: null });

export function landing(board, col) {
    for (let y = ROWS - 1; y >= 0; y--) if (!board[y * COLS + col]) return y * COLS + col;
    return -1;
}

// 盤全体を調べると先読みが数倍遅くなるため、最後の石を通る並びだけを見る
export function winningLine({ board, last }) {
    if (last === null) return null;
    return LINES_AT[last].find(([a, b, c, d]) => board[a] && board[a] === board[b] && board[a] === board[c] && board[a] === board[d]) ?? null;
}

export function winner(state) {
    const { board, last } = state;
    if (winningLine(state)) return board[last];
    return board.every(Boolean) ? 'draw' : null;
}

export const moves = ({ board }) => COLUMN_ORDER.filter((col) => !board[col]);

export function apply({ board, turn }, col) {
    const next = board.slice();
    const last = landing(board, col);
    next[last] = turn;
    return { board: next, turn: other(turn), last };
}

function evaluate({ board, turn }) {
    let score = 0;
    for (const line of LINES) {
        let mine = 0;
        let theirs = 0;
        for (const i of line) {
            if (board[i] === turn) mine += 1;
            else if (board[i]) theirs += 1;
        }
        if (!theirs) score += LINE_SCORE[mine];
        else if (!mine) score -= LINE_SCORE[theirs];
    }
    return score;
}

const rules = { moves, apply, winner, evaluate };

export function cpuMove(state, level, random = Math.random) {
    if (level === 'easy') {
        const options = moves(state);
        return options[Math.floor(random() * options.length)];
    }
    return searchMove(rules, state, DEPTH[level], random);
}
