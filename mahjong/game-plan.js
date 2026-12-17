import { standingOf } from './policy.js';

const BIG_LEAD = 8000;
const BIG_GAP = 8000;
const fmt = (n) => n.toLocaleString();

const SPEED_RULES = ['テンパイしたらリーチで先手を取る', 'リーチを受けたら、2シャンテン以上は迷わずオリ（1シャンテンは受け入れ8枚以上なら押す）'];

/* 押し引きと鳴きの言い方は先生の★とそろえる。点数状況で押し・鳴きを増やす案は sim で勝ちにつながらず（sim/RESULTS.md サイクル9・11）、★と方針が食い違うと迷わせるため */
export function kyokuPlan({ scores, seat, dealer, round, rounds }) {
    const s = standingOf({ scores, seat, round, rounds });
    const late = round >= rounds / 2;
    const order = [0, 1, 2, 3].sort((a, b) => scores[b] - scores[a] || a - b);
    const lead = s.rank === 1 ? scores[seat] - scores[order[1]] : 0;
    const dealerRule = seat === dealer ? ['親はアガリ点が1.5倍。アガるか流局でテンパイなら親が続く'] : [];
    if (s.allLast && s.rank === 1) {
        return { stance: 'defend', title: '逃げ切り', lead, rules: ['アガればトップで終わり。役があれば安くても早いアガリを最優先', `2位との差は ${fmt(lead)}点。2位への直撃は差が倍で縮むので、${fmt(lead / 2)}点を超える手には振らない`] };
    }
    if (s.allLast) {
        return { stance: 'condition', title: '条件を作る', lead, rules: [`上との差は ${fmt(s.toAbove)}点。順位と条件のパネルで必要な点数を確かめる`, '条件に届かない安いアガリは順位が変わらない。リーチや手役で打点を作る'] };
    }
    if (s.rank === 1 && late && lead >= BIG_LEAD) {
        return { stance: 'defend', title: '逃げ切り', lead, rules: ['打ち方は普段の★どおり。無理に鳴いて急がなくてよい', `2位との差は ${fmt(lead)}点。2位への直撃は差が倍で縮むので、${fmt(lead / 2)}点を超える手には振らない`, ...dealerRule] };
    }
    if (s.rank === 4 && late && s.toAbove >= BIG_GAP) {
        return { stance: 'value', title: '打点を作る', lead, rules: [`上との差は ${fmt(s.toAbove)}点。安い手を重ねても追いつけない`, 'ドラ・赤5を残し、テンパイしたらリーチで満貫を狙う', ...dealerRule] };
    }
    return { stance: 'speed', title: lead > 0 ? 'リードを広げる' : '先手を取る', lead, rules: [...SPEED_RULES, ...dealerRule] };
}

export function planCheck(plan, { me, end, dealIn, after }) {
    if (plan.stance !== 'defend') return null;
    if (end.type === 'win' && end.winner === me) return '方針「逃げ切り」の局で、自分でアガって局を進めました。トップ目の理想の終わらせ方です。';
    if (!dealIn) return null;
    if (dealIn.mine) return null;
    if (after[me] > Math.max(...after.filter((_, q) => q !== me))) return `方針「逃げ切り」の局での放銃（${fmt(dealIn.points)}点）。リード ${fmt(plan.lead)}点の内側に収まり、トップは守れています。`;
    return `方針「逃げ切り」の局で ${fmt(dealIn.points)}点を放銃し、リード ${fmt(plan.lead)}点を失ってトップが入れ替わりました。${dealIn.shanten >= 2 ? `このとき${dealIn.shanten}シャンテン。迷わず現物からオリる場面でした。` : dealIn.shanten === 1 ? 'このとき1シャンテン。先生の★がオリ（現物）を示していたら、それに従う局です。' : 'テンパイからの勝負でも、トップ目は高い手のリーチには押さない選択があります。'}`;
}
