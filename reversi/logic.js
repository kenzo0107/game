import { searchMove } from '../shared/search.js';

export const SIZE = 8;
export const PASS = -1;
export const other = (side) => (side === 'a' ? 'b' : 'a');

const DIRECTIONS = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy])).filter(([dx, dy]) => dx || dy);
const RAYS = Array.from({ length: SIZE * SIZE }, (_, i) =>
    DIRECTIONS.map(([dx, dy]) => {
        const ray = [];
        let x = (i % SIZE) + dx;
        let y = Math.floor(i / SIZE) + dy;
        while (x >= 0 && x < SIZE && y >= 0 && y < SIZE) {
            ray.push(y * SIZE + x);
            x += dx;
            y += dy;
        }
        return ray;
    }).filter((ray) => ray.length > 1));

const WEIGHTS = [
    100, -25, 10, 5, 5, 10, -25, 100,
    -25, -45, 1, 1, 1, 1, -45, -25,
    10, 1, 3, 2, 2, 3, 1, 10,
    5, 1, 2, 1, 1, 2, 1, 5,
    5, 1, 2, 1, 1, 2, 1, 5,
    10, 1, 3, 2, 2, 3, 1, 10,
    -25, -45, 1, 1, 1, 1, -45, -25,
    100, -25, 10, 5, 5, 10, -25, 100,
];
const DEPTH = { normal: 2, hard: 5 };
const ENDGAME_EMPTIES = 9;

// 角から順に読むと枝刈りが早く効く
const ORDER = [...WEIGHTS.keys()].sort((i, j) => WEIGHTS[j] - WEIGHTS[i]);

export function initialState(turn = 'a') {
    const board = Array(SIZE * SIZE).fill(null);
    board[27] = board[36] = 'b';
    board[28] = board[35] = 'a';
    return { board, turn };
}

export function flips(board, i, side) {
    if (board[i]) return [];
    const result = [];
    for (const ray of RAYS[i]) {
        const end = ray.findIndex((j) => board[j] === side || !board[j]);
        if (end > 0 && board[ray[end]] === side) result.push(...ray.slice(0, end));
    }
    return result;
}

export const legalMoves = (board, side) => ORDER.filter((i) => flips(board, i, side).length > 0);

export const isOver = (board) => !legalMoves(board, 'a').length && !legalMoves(board, 'b').length;

export const count = (board, side) => board.filter((v) => v === side).length;

export function winner({ board }) {
    if (!isOver(board)) return null;
    const diff = count(board, 'a') - count(board, 'b');
    if (diff === 0) return 'draw';
    return diff > 0 ? 'a' : 'b';
}

export function moves({ board, turn }) {
    const legal = legalMoves(board, turn);
    return legal.length ? legal : [PASS];
}

export function apply({ board, turn }, move) {
    if (move === PASS) return { board, turn: other(turn) };
    const next = board.slice();
    for (const i of flips(board, move, turn)) next[i] = turn;
    next[move] = turn;
    return { board: next, turn: other(turn) };
}

function evaluate({ board, turn }) {
    let score = 0;
    for (const [i, side] of board.entries()) if (side) score += side === turn ? WEIGHTS[i] : -WEIGHTS[i];
    return score + 8 * (legalMoves(board, turn).length - legalMoves(board, other(turn)).length);
}

const rules = { moves, apply, winner, evaluate };

export function cpuMove(state, level, random = Math.random) {
    if (level === 'easy') {
        const options = moves(state);
        return options[Math.floor(random() * options.length)];
    }
    const empties = count(state.board, null);
    const depth = level === 'hard' && empties <= ENDGAME_EMPTIES ? empties * 2 : DEPTH[level];
    return searchMove(rules, state, depth, random);
}
