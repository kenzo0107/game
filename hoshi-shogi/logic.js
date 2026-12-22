import { searchMove } from '../shared/search.js';

export const COLS = 4;
export const ROWS = 5;
export const other = (side) => (side === 'a' ? 'b' : 'a');

const STRAIGHT = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const DIAGONAL = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
export const PIECES = {
    sun: { name: 'たいよう', steps: [...STRAIGHT, ...DIAGONAL], value: 0 },
    moon: { name: 'つき', steps: DIAGONAL, value: 50 },
    rocket: { name: 'ロケット', steps: STRAIGHT, value: 60 },
    comet: { name: 'ほうきぼし', steps: [[-1, -1], [0, -1], [1, -1], [0, 1]], value: 60 },
    star: { name: 'ほし', steps: [[0, -1]], value: 15 },
    shooting: { name: 'ながれぼし', steps: [...STRAIGHT, [-1, -1], [1, -1]], value: 80 },
};
export const HAND_TYPES = ['rocket', 'comet', 'moon', 'star'];
const HAND_BONUS = 8;
const DEPTH = { normal: 2, hard: 5 };
const REPEAT_LIMIT = 3;

const step = (side, i, [dx, dy]) => {
    const sign = side === 'a' ? 1 : -1;
    const x = (i % COLS) + dx * sign;
    const y = Math.floor(i / COLS) + dy * sign;
    return x >= 0 && x < COLS && y >= 0 && y < ROWS ? y * COLS + x : -1;
};
const goalRow = (side) => (side === 'a' ? 0 : ROWS - 1);
const isGoal = (side, i) => Math.floor(i / COLS) === goalRow(side);
const emptyHand = () => ({ rocket: 0, comet: 0, moon: 0, star: 0 });

export function initialState(turn = 'a') {
    const board = Array(COLS * ROWS).fill(null);
    for (const [i, type] of [[16, 'moon'], [17, 'sun'], [18, 'rocket'], [19, 'comet'], [13, 'star'], [14, 'star']]) {
        board[i] = { side: 'a', type };
        board[board.length - 1 - i] = { side: 'b', type };
    }
    return { board, hands: { a: emptyHand(), b: emptyHand() }, turn, won: null };
}

export function destinations(board, from) {
    const { side, type } = board[from];
    return PIECES[type].steps.map((d) => step(side, from, d)).filter((to) => to >= 0 && board[to]?.side !== side);
}

export function isAttacked(board, i, bySide) {
    return board.some((piece, from) => piece?.side === bySide && destinations(board, from).includes(i));
}

const sunAt = (board, side) => board.findIndex((piece) => piece?.side === side && piece.type === 'sun');

export const inCheck = ({ board }, side) => isAttacked(board, sunAt(board, side), other(side));

// いちばん奥の「ほし」は動ける先がなくなるため、そこへは打てない
export const canDrop = (board, side, type, to) => !board[to] && !(type === 'star' && isGoal(side, to));

export function moves({ board, hands, turn }) {
    const captures = [];
    const quiet = [];
    for (const [from, piece] of board.entries()) {
        if (piece?.side !== turn) continue;
        for (const to of destinations(board, from)) (board[to] ? captures : quiet).push({ from, to });
    }
    for (const type of HAND_TYPES) {
        if (!hands[turn][type]) continue;
        for (const to of board.keys()) if (canDrop(board, turn, type, to)) quiet.push({ drop: type, to });
    }
    return [...captures, ...quiet];
}

export function apply({ board, hands, turn }, { from, drop, to }) {
    const next = board.slice();
    const hand = { ...hands[turn] };
    let won = null;
    let type = drop;
    if (drop) {
        hand[drop] -= 1;
    } else {
        type = board[from].type;
        next[from] = null;
        const taken = board[to];
        if (taken?.type === 'sun') won = turn;
        else if (taken) hand[taken.type === 'shooting' ? 'star' : taken.type] += 1;
        if (type === 'star' && isGoal(turn, to)) type = 'shooting';
    }
    next[to] = { side: turn, type };
    const rival = other(turn);
    if (isGoal(rival, sunAt(next, rival))) won ??= rival;
    if (type === 'sun' && isGoal(turn, to) && !isAttacked(next, to, other(turn))) won ??= turn;
    return { board: next, hands: { ...hands, [turn]: hand }, turn: other(turn), won };
}

export const winner = ({ won }) => won;

export const positionKey = ({ board, hands, turn }) =>
    JSON.stringify([board.map((p) => (p ? p.side + p.type : 0)), HAND_TYPES.map((t) => [hands.a[t], hands.b[t]]), turn]);

export const isRepetition = (keys) => keys.filter((key) => key === keys.at(-1)).length >= REPEAT_LIMIT;

function evaluate({ board, hands, turn }) {
    let score = 0;
    for (const [i, piece] of board.entries()) {
        if (!piece) continue;
        const reach = PIECES[piece.type].steps.filter((d) => step(piece.side, i, d) >= 0).length;
        const value = PIECES[piece.type].value + reach;
        score += piece.side === turn ? value : -value;
    }
    for (const type of HAND_TYPES) score += (hands[turn][type] - hands[other(turn)][type]) * (PIECES[type].value + HAND_BONUS);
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
