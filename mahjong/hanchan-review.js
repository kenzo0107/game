const ME = 0;
const fmt = (n) => n.toLocaleString();
const signed = (n) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : '±0');

const orderOf = (scores) => [0, 1, 2, 3].sort((a, b) => scores[b] - scores[a] || a - b);
const rankOf = (scores) => orderOf(scores).indexOf(ME) + 1;
/* 開始時の同点も席順で1位になるが、リードのない1位を守れなかったと言っても学びにならないので、2位より点数が上のときだけトップとみなす */
const isTop = (scores) => scores[ME] > Math.max(...scores.filter((_, q) => q !== ME));

function resultText(r, names) {
    const { end } = r;
    if (end.type === 'abort') return '途中流局';
    if (end.type === 'draw') return end.tenpai.includes(ME) ? '流局（テンパイ）' : '流局（ノーテン）';
    if (end.winner === ME) return end.from === null ? `ツモ ${fmt(end.points)}` : `ロン ${fmt(end.points)}（${names[end.from]}から）`;
    if (end.from === ME) return `放銃 ${fmt(end.points)}（${names[end.winner]}へ）`;
    return end.from === null ? `${names[end.winner]}のツモ` : `${names[end.winner]}のロン（${names[end.from]}から）`;
}

export function flowRows(records, names) {
    return records.map((r) => ({
        label: r.label,
        plan: r.plan.title,
        result: resultText(r, names),
        delta: r.after[ME] - r.before[ME],
        score: r.after[ME],
        rank: rankOf(r.after),
    }));
}

const isFoldMiss = (d) => d && !d.mine && d.riichi && d.shanten >= 2;

function lossCause(r, names) {
    const { end, dealIn } = r;
    if (dealIn) {
        if (dealIn.mine) return { what: '放銃', advice: 'リーチ後の放銃は避けられません。リーチをかける前に、待ちの広さと相手の気配を見て決めましょう。' };
        if (isFoldMiss(dealIn)) return { what: '放銃', advice: `${dealIn.shanten}シャンテンでリーチに押した放銃です。2シャンテン以上は迷わず現物からオリ。ここを守るだけで失点が大きく減ります。` };
        if (dealIn.riichi && dealIn.shanten === 1) return { what: '放銃', advice: '1シャンテンからの放銃。先生は受け入れ8枚未満ならオリを指示します。★に従えば迷わず判断できます。' };
        if (!dealIn.riichi && dealIn.shanten >= 1) return { what: '放銃', advice: 'リーチのない相手への放銃。河に真ん中の牌が続いた人はテンパイの気配です。' };
        return { what: '放銃', advice: 'テンパイからの勝負の結果。押したこと自体は悪くありませんが、点差に余裕があるなら高い手には押さない選択もあります。' };
    }
    if (end.type === 'draw' && end.tenpai.includes(ME)) return { what: 'リーチ棒', advice: 'テンパイで流局しましたが、リーチ棒の1,000点が罰符より多く出ていきました。流局間際のリーチは、アガれる見込みと供託の損を比べて決めましょう。' };
    if (end.type === 'draw') return { what: 'ノーテン罰符', advice: '流局のノーテン罰符です。終盤は役がなくてもテンパイ（形式テンパイ）を取れば払わずに済みます。' };
    if (end.type === 'win' && end.from === null) return { what: r.dealer === end.winner ? '親のツモ' : 'ツモの支払い', advice: '自分では防げない失点です。防げない失点がある分、取れる局で確実にアガりましょう。' };
    return { what: '失点', advice: '' };
}

function escapeLines(records, finalScores, names) {
    const final = rankOf(finalScores);
    if (final === 1) {
        let from = records.length;
        while (from > 0 && isTop(records[from - 1].before)) from--;
        if (from >= records.length - 1) return [];
        const kept = records.slice(from);
        const wins = kept.filter((r) => r.end.type === 'win' && r.end.winner === ME).length;
        const dealIns = kept.filter((r) => r.dealIn).length;
        const why = wins ? `その間に自分で ${wins} 回アガって局を進めたのが、逃げ切りの決め手です。` : dealIns ? `その間の放銃 ${dealIns} 回はリードの内側に収まりました。` : '放銃せずに局を進められたのが逃げ切りの決め手です。';
        return [`${records[from].label}からトップを守り切りました。${why}`];
    }
    const lost = records.findLastIndex((r) => isTop(r.before) && rankOf(r.after) > 1);
    if (lost < 0) return [];
    const r = records[lost];
    const { end, dealIn } = r;
    const head = `${r.label}はトップ目（2位と ${fmt(r.plan.lead)}点差）でしたが、`;
    if (dealIn) {
        const push = dealIn.mine ? 'リーチ後に' : dealIn.shanten > 0 ? `${dealIn.shanten}シャンテンで押して` : 'テンパイで押して';
        return [`${head}${push}${names[end.winner]}に ${fmt(end.points)}点を放銃してトップを失いました。`, 'トップ目で守るべきは「リードより高い手に放銃しないこと」。リーチを受けて2シャンテン以上なら、迷わず現物からオリるのが逃げ切りの基本です。'];
    }
    if (end.type === 'win') {
        return [`${head}${names[end.winner]}のアガリでまくられました。`, '他家のアガリは防げません。リードを守る一番の方法は、トップ目でも打ち方を変えずに★どおり打ち、大きな放銃をしないことです。'];
    }
    return [`${head}流局の罰符で順位が入れ替わりました。終盤はテンパイを取りにいきましょう。`];
}

/* 失点がなかった後の展開（親が流れる・点数状況で打ち方が変わる）まで再現すると、どの仮定も確かめられないため、失点を取り消した点数で比べるだけにする */
function rankUpLines(records, finalScores, names) {
    const order = orderOf(finalScores);
    const rank = order.indexOf(ME) + 1;
    if (rank === 1) return [];
    const above = order[rank - 2];
    const gap = finalScores[above] - finalScores[ME];
    const decisive = records
        .map((r) => {
            const loss = r.before[ME] - r.after[ME];
            const toAbove = r.end.type === 'win' && r.end.winner === above && (r.end.from === ME || r.end.from === null);
            return { r, loss, swing: toAbove ? loss * 2 : loss };
        })
        .filter((x) => x.loss > 0 && x.swing >= gap)
        .sort((a, b) => b.loss - a.loss);
    const lines = [`${names[above]}（${rank - 1}位）との差は ${fmt(gap)}点でした。`];
    if (decisive.length) {
        const { r, loss } = decisive[0];
        const cause = lossCause(r, names);
        lines.push(`${r.label}の${cause.what}（${fmt(loss)}点）がなければ、${rank - 1}位に上がれていました。`);
        if (cause.advice) lines.push(cause.advice);
        return lines;
    }
    lines.push(`どれか1局で、${names[above]}からの直撃なら ${fmt(Math.ceil(gap / 2 / 100) * 100)}点、ほかの人からのロンなら ${fmt(Math.ceil(gap / 100) * 100)}点のアガリを1回足せば逆転できた差です。`);
    return lines;
}

function counts(records) {
    const wins = records.filter((r) => r.end.type === 'win' && r.end.winner === ME).length;
    const dealIns = records.filter((r) => r.dealIn).length;
    const foldMisses = records.filter((r) => isFoldMiss(r.dealIn)).length;
    const noten = records.filter((r) => r.end.type === 'draw' && !r.end.tenpai.includes(ME)).length;
    return { wins, dealIns, foldMisses, noten };
}

function themeOf(records, c, final) {
    if (c.foldMisses) return '押し引き: リーチを受けて2シャンテン以上なら、迷わず現物からオリる';
    const topLost = records.some((r) => isTop(r.before) && rankOf(r.after) > 1) && final > 1;
    if (topLost) return '逃げ切り: トップ目でも打ち方を変えず★どおりに打ち、大きな放銃だけを避ける';
    if (!c.wins) return 'スピード: ★の牌を切ってテンパイを早くし、テンパイしたらリーチ';
    if (c.noten >= 2) return '終盤のテンパイ: 残り少ない局面はテンパイを優先してノーテン罰符を防ぐ';
    if (final === 1) return 'この打ち方を続ける: 局ごとの方針を決めてから打つ';
    return '打点: ドラ・赤5を残し、テンパイしたらリーチで打点を上げる';
}

export function hanchanReview(records, finalScores, names) {
    const final = rankOf(finalScores);
    const c = counts(records);
    const summary = `アガリ ${c.wins}回・放銃 ${c.dealIns}回${c.foldMisses ? `（うち2シャンテン以上でリーチに押した放銃 ${c.foldMisses}回）` : ''}・流局ノーテン ${c.noten}回`;
    return {
        rows: flowRows(records, names),
        summary,
        lessons: [...escapeLines(records, finalScores, names), ...rankUpLines(records, finalScores, names)],
        theme: themeOf(records, c, final),
    };
}

export const deltaText = signed;
