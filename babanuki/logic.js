import { JOKER, fullDeck, shuffle } from '../shared/cards.js';

export function discardPairs(hand) {
    const kept = new Map();
    for (const card of hand) {
        if (kept.has(card.rank)) kept.delete(card.rank);
        else kept.set(card.rank, card);
    }
    return hand.filter((card) => kept.get(card.rank) === card);
}

export function nextActive(hands, from) {
    for (let k = 1; k < hands.length; k++) {
        const player = (from + k) % hands.length;
        if (hands[player].length) return player;
    }
    return -1;
}

function settle(state) {
    const finished = state.hands.flatMap((hand, i) => (hand.length || state.ranking.includes(i) ? [] : [i]));
    const ranking = [...state.ranking, ...finished];
    const left = state.hands.flatMap((hand, i) => (hand.length ? [i] : []));
    const over = left.length === 1;
    return { ...state, ranking: over ? [...ranking, left[0]] : ranking, over };
}

export function deal(playerCount, random = Math.random) {
    const hands = Array.from({ length: playerCount }, () => []);
    for (const [i, card] of shuffle([...fullDeck(), JOKER], random).entries()) hands[i % playerCount].push(card);
    const state = settle({ hands: hands.map(discardPairs), turn: 0, ranking: [], over: false });
    return state.hands[0].length ? state : { ...state, turn: nextActive(state.hands, 0) };
}

export const target = ({ hands, turn }) => nextActive(hands, turn);

export function draw(state, index, random = Math.random) {
    const { turn } = state;
    const from = target(state);
    const card = state.hands[from][index];
    const pair = state.hands[turn].find(({ rank }) => rank === card.rank) ?? null;
    const hands = state.hands.slice();
    hands[from] = hands[from].filter((c) => c !== card);
    // 引いた札を手札の端に足すと、次に引く人から場所が読めてしまうため混ぜる
    hands[turn] = pair ? hands[turn].filter((c) => c !== pair) : shuffle([...hands[turn], card], random);
    const next = settle({ ...state, hands });
    return { state: { ...next, turn: nextActive(hands, turn) }, card, pair, from };
}
