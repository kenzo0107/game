const WIN = 1_000_000;

const pick = (items, random) => items[Math.floor(random() * items.length)];

function endScore(rules, state, depth) {
    const winner = rules.winner(state);
    if (winner === null) return null;
    if (winner === 'draw') return 0;
    // 勝敗だけで評価すると勝ちを先延ばしにする手も同点になるため、早く決まるほど大きな差をつける
    return winner === state.turn ? WIN + depth : -WIN - depth;
}

function negamax(rules, state, depth, alpha, beta) {
    const end = endScore(rules, state, depth);
    if (end !== null) return end;
    if (depth === 0) return rules.evaluate(state);
    let best = -Infinity;
    for (const move of rules.moves(state)) {
        const score = -negamax(rules, rules.apply(state, move), depth - 1, -beta, -Math.max(alpha, best));
        if (score > best) best = score;
        if (best >= beta) break;
    }
    return best;
}

// rules: moves(state) / apply(state, move) / winner(state) / evaluate(state)。winner は勝った側か 'draw' か null、evaluate は手番側から見た整数
// apply は必ず手番を入れ替えること（続けて打てるゲームではパスを 1 手として返す）
export function searchMove(rules, state, depth, random = Math.random) {
    let best = -Infinity;
    let moves = [];
    for (const move of rules.moves(state)) {
        // 同点の手も正確な点が要るので、窓を 1 点広げて枝刈りの打ち切り値と区別する
        const score = -negamax(rules, rules.apply(state, move), depth - 1, -Infinity, 1 - best);
        if (score > best) {
            best = score;
            moves = [move];
        } else if (score === best) {
            moves.push(move);
        }
    }
    return pick(moves, random);
}
