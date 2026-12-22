export const SUITS = ['♠', '♥', '♦', '♣'];
const FACES = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };

export const JOKER = { rank: 0, suit: null };
export const isRed = (card) => card.suit === '♥' || card.suit === '♦';
export const rankName = (rank) => FACES[rank] ?? String(rank);
export const cardName = (card) => (card.rank === 0 ? 'ババ' : `${card.suit}${rankName(card.rank)}`);

export const fullDeck = () => SUITS.flatMap((suit) => Array.from({ length: 13 }, (_, i) => ({ rank: i + 1, suit })));

export function shuffle(items, random = Math.random) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

export function cardFace(card) {
    if (card.rank === 0) return '<span class="face joker"><b>ババ</b><i>👻</i></span>';
    return `<span class="face${isRed(card) ? ' red' : ''}"><b>${rankName(card.rank)}</b><i>${card.suit}</i></span>`;
}
