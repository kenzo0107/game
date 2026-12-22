export const PALETTE = {
    k: '#1b1730', w: '#ffffff', g: '#9aa3b8', d: '#4c5470',
    r: '#e5484d', o: '#ff9a3d', y: '#ffd84a', l: '#7ed957', e: '#2f9e5b',
    b: '#3d8bff', c: '#6fe3ff', p: '#b06cff', m: '#ff8fc0',
    n: '#8a5a35', t: '#d9a36a', s: '#ffe0bd',
};

export const mirror = (rows) => rows.map((row) => row + [...row].reverse().join(''));

export function pixels(rows) {
    return rows.flatMap((row, y) => [...row].flatMap((key, x) => (key === '.' ? [] : [{ x, y, color: PALETTE[key] }])));
}

export function createSprites(source) {
    const cache = new Map();
    return Object.fromEntries(
        Object.entries(source).map(([name, rows]) => [
            name,
            (ctx, x, y, size, { flip = false, alpha = 1, squash = 1 } = {}) => {
                let image = cache.get(name);
                if (!image) {
                    image = document.createElement('canvas');
                    image.width = rows[0].length;
                    image.height = rows.length;
                    const c = image.getContext('2d');
                    for (const p of pixels(rows)) {
                        c.fillStyle = p.color;
                        c.fillRect(p.x, p.y, 1, 1);
                    }
                    cache.set(name, image);
                }
                ctx.save();
                ctx.imageSmoothingEnabled = false;
                ctx.globalAlpha *= alpha;
                ctx.translate(x + size / 2, y + size);
                ctx.scale(flip ? -1 : 1, squash);
                ctx.drawImage(image, -size / 2, -size, size, size);
                ctx.restore();
            },
        ]),
    );
}
