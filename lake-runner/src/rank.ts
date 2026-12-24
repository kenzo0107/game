const GAP = 9;

const GLYPHS: Record<string, [width: number, path: string]> = {
    1: [55, 'M14 0H41V77H55V100H0V77H14V27H0V14Z'],
    2: [75, 'M0 0H61L75 14V48L61 62H27V77H75V100H0V53L14 39H48V23H0Z'],
    3: [76, 'M0 0H60L74 14V38L64 49L76 60V86L62 100H0V77H49V61H14V39H47V23H0Z'],
    s: [52, 'M10 36H52L47 54H20V59H42L52 69V90L42 100H0L5 82H32V77H10L0 67V46Z'],
    t: [42, 'M10 14H30V36H42V54H30V82H42V100H20L10 90V54H0V36H10Z'],
    n: [54, 'M0 36H44L54 46V100H34V54H20V100H0Z'],
    d: [54, 'M34 6H54V100H10L0 90V46L10 36H34ZM20 54V82H34V54Z'],
    r: [40, 'M0 36H40V54H20V100H0Z'],
    F: [70, 'M0 0H70L62 24H27V39H58V62H27V100H0Z'],
    I: [27, 'M0 0H27V100H0Z'],
    N: [78, 'M0 0H26L51 48V0H78V100H52L27 52V100H0Z'],
    A: [78, 'M14 0H64L78 14V100H51V72H27V100H0V14ZM27 23V49H51V23Z'],
    L: [66, 'M0 0H27V77H66L58 100H0Z'],
};

/** 「1st」などを タイトルロゴと おなじ 金属の 文字で 描く。色は logo.svg の グラデーションを 参照する */
export function rankSvg(rank: string) {
    let x = 0;
    const glyphs = [...rank].map((char) => {
        const glyph = GLYPHS[char];
        if (!glyph) throw new Error(`ロゴ文字が ない: ${char}`);
        const [width, path] = glyph;
        const placed = `<path transform="translate(${x})" d="${path}"/>`;
        x += width + GAP;
        return placed;
    }).join('');
    return `<svg viewBox="-28 -8 ${x + 36} 124" aria-hidden="true"><g transform="skewX(-12)" fill-rule="evenodd" stroke-miterlimit="3">
        <g transform="translate(-4 7)" fill="#5c0710" stroke="#5c0710" stroke-width="12">${glyphs}</g>
        <g stroke="#d3172a" stroke-width="12">${glyphs}</g>
        <g fill="url(#lg-face)">${glyphs}</g>
    </g></svg>`;
}
