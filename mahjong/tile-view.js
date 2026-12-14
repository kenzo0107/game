import { isAka, tileName } from './tiles.js';
import { tileSvg } from './tile-art.js';

export function tileHtml(t, cls = '') {
    return `<span class="tile ${cls}" role="img" aria-label="${tileName(t)}">${tileSvg(t)}</span>`;
}

export const tilesHtml = (tiles, cls = 'mini') => tiles.map((t) => tileHtml(t, cls)).join('');

const MELD_NAMES = { chi: 'チー', pon: 'ポン', minkan: '明槓', ankan: '暗槓', kakan: '加槓' };

/* 鳴いた牌は、どこから鳴いたかがわかるよう横向きにする。上家なら左端・対面なら中央・下家なら右端（自分の席から見た向き） */
function meldHtml(meld, seat, cls) {
    const faces = meld.faces ?? meld.tiles;
    const tiles = faces.map((t) => tileHtml(t, cls));
    if (meld.kind === 'ankan') {
        /* 赤ドラが伏せた端に隠れないよう、表に向ける2枚へ寄せる */
        const shown = [...faces].sort((a, b) => Number(isAka(b)) - Number(isAka(a)));
        tiles.splice(0, 4, `<span class="tile ${cls} facedown" role="img" aria-label="伏せた牌"></span>`, tileHtml(shown[0], cls), tileHtml(shown[1], cls), `<span class="tile ${cls} facedown" role="img" aria-label="伏せた牌"></span>`);
    } else {
        const rel = (meld.from - seat + 4) % 4;
        const at = rel === 3 ? 0 : rel === 2 ? 1 : tiles.length - 1;
        const called = meld.calledFace ?? meld.called;
        const own = [...faces];
        own.splice(own.indexOf(called), 1);
        tiles.splice(0, tiles.length, ...own.map((t) => tileHtml(t, cls)));
        tiles.splice(at, 0, tileHtml(called, `${cls} sideways`));
    }
    return `<span class="meld" aria-label="${MELD_NAMES[meld.kind]}">${tiles.join('')}</span>`;
}

export const meldsHtml = (melds, seat, cls = 'mini') => (melds?.length ? `<span class="melds">${melds.map((m) => meldHtml(m, seat, cls)).join('')}</span>` : '');
