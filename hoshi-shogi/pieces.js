const STAR = 'M50 16 L59 39 L84 40 L64 56 L71 80 L50 66 L29 80 L36 56 L16 40 L41 39 Z';

const ART = {
    sun: `<g stroke="#e8590c" stroke-width="6" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => `<path d="M50 11 V19" transform="rotate(${i * 45} 50 50)"/>`).join('')}</g>
        <circle cx="50" cy="50" r="24" fill="#ff922b"/>
        <circle cx="42" cy="47" r="3.5" fill="#5c2b00"/><circle cx="58" cy="47" r="3.5" fill="#5c2b00"/>
        <path d="M41 57 Q50 65 59 57" fill="none" stroke="#5c2b00" stroke-width="3.5" stroke-linecap="round"/>`,
    moon: '<path d="M62 20 A32 32 0 1 0 78 66 A27 27 0 0 1 62 20 Z" fill="#7048e8"/><circle cx="36" cy="50" r="3.5" fill="#fff"/><path d="M36 62 Q43 67 49 62" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>',
    rocket: '<path d="M36 62 L24 78 L40 74 Z M64 62 L76 78 L60 74 Z" fill="#e03131"/><path d="M50 14 Q68 34 64 74 H36 Q32 34 50 14 Z" fill="#4c6ef5"/><circle cx="50" cy="44" r="8" fill="#e7f5ff"/><path d="M42 76 L50 90 L58 76 Z" fill="#ff922b"/>',
    comet: '<path d="M44 40 L24 86 L50 62 L76 86 L56 40 Z" fill="#66d9e8"/><circle cx="50" cy="34" r="19" fill="#1098ad"/><circle cx="43" cy="32" r="3.5" fill="#fff"/><circle cx="57" cy="32" r="3.5" fill="#fff"/>',
    star: `<path d="${STAR}" fill="#fab005"/>`,
    shooting: `<path d="M26 60 L22 90 M50 70 V92 M74 60 L78 90" stroke="#f06595" stroke-width="6" stroke-linecap="round"/><path d="${STAR}" fill="#e64980"/>`,
};

export function pieceSvg(type, steps) {
    const dots = steps.map(([dx, dy]) => `<circle cx="${50 + dx * 42}" cy="${50 + dy * 42}" r="4.5" fill="#d9480f"/>`).join('');
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${ART[type]}${dots}</svg>`;
}
