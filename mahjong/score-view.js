import { paymentSteps } from './quiz-gen.js';
import { tileHtml } from './tile-view.js';

const plus = (fu) => `<b class="fu-pt ${fu ? '' : 'zero'}">+${fu}符</b>`;

function blockHtml({ tiles, kind, fu, why, wait }) {
    const faces = tiles.map((t, i) => tileHtml(t, `mini ${wait && i === wait.winAt ? 'fu-win' : ''}`)).join('');
    const waitRow = wait ? `<div class="fu-wait"><span>アガリ牌は${wait.name}</span>${plus(wait.fu)}</div>` : '';
    return `<li class="fu-block ${fu || wait?.fu ? 'scored' : ''}">
        <div class="fu-tiles">${faces}</div>
        <div class="fu-what"><span>${kind}</span>${plus(fu)}</div>
        ${why ? `<small>${why}</small>` : ''}${waitRow}
    </li>`;
}

function fuSumHtml({ blocks, base }, fu) {
    const terms = [...base.map(([name, f]) => [name, f]), ...blocks.flatMap((b) => [[b.kind, b.fu], [b.wait?.name, b.wait?.fu ?? 0]])].filter(([, f]) => f);
    const raw = terms.reduce((s, [, f]) => s + f, 0);
    const round = raw === fu ? '' : raw < fu - 9 ? ` → 鳴いた手のロンで20符のときは<b>${fu}符</b>` : ` → 10符単位に切り上げて<b>${fu}符</b>`;
    return `<p class="fu-sum">${terms.map(([name, f]) => `${name}${f}`).join(' + ')} = ${raw}符${round}</p>`;
}

export function fuFormHtml(result) {
    if (!result.form) return '';
    const { blocks, base } = result.form;
    const baseRows = base.map(([name, fu, why]) => `<li class="fu-base"><span>${name}</span>${plus(fu)}<small>${why}</small></li>`).join('');
    return `<ol class="fu-base-list">${baseRows}</ol>
        <ol class="fu-blocks">${blocks.map(blockHtml).join('')}</ol>
        ${fuSumHtml(result.form, result.fu)}`;
}

function yakuHtml({ yaku, han }) {
    const rows = yaku.map(([n, h]) => `<li><span>${n}</span><b>${h >= 13 ? '役満' : `${h}翻`}</b></li>`).join('');
    return `<ol class="han-list">${rows}</ol><p class="fu-sum">合計 <b>${han >= 13 ? '役満' : `${han}翻`}</b></p>`;
}

export function scoreBreakdownHtml(result, ctx) {
    const limit = result.han >= 5;
    const fuPart = limit
        ? `<p class="small">${result.han >= 13 ? '役満' : '5翻以上'}は符に関係なく点数が決まります</p>`
        : `<p class="small">手牌を面子と雀頭に分け、形ごとに符を数えます。赤い枠がアガリ牌です</p>${fuFormHtml(result)}`;
    return `<div class="score-break">
        <h3>① 符を数える</h3>${fuPart}
        <h3>② 翻を数える</h3>${yakuHtml(result)}
        <h3>③ 点数にする</h3><ul class="q-steps">${paymentSteps(result, ctx).map((s) => `<li>${s}</li>`).join('')}</ul>
    </div>`;
}
