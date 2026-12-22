import { createArcade } from '../shared/arcade.js';
import { position } from '../shared/grid.js';
import { createSprites } from '../shared/pixel.js';
import { COLS, ROWS, createWorld, isWall, step } from './logic.js';
import { SPRITES } from './sprites.js';

const T = 20;
const THEMES = [
    ['#2a2350', '#6f5bd0'], ['#123b3a', '#2fae95'], ['#40203a', '#d1588f'], ['#3b2a14', '#cf8a38'],
];
const sprites = createSprites(SPRITES);
const mid = (e) => [(e.x + 0.5) * T, (e.y + 0.5) * T];

function draw(ctx, world, time) {
    const [floor, wall] = THEMES[world.stage % THEMES.length];
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, COLS * T, ROWS * T);
    ctx.fillStyle = world.status === 'clear' && Math.floor(time * 8) % 2 ? '#fff' : wall;
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (!isWall(world, x, y)) continue;
            ctx.beginPath();
            ctx.roundRect(x * T + 3, y * T + 3, T - 6, T - 6, 4);
            ctx.fill();
            if (x + 1 < COLS && isWall(world, x + 1, y)) ctx.fillRect(x * T + 10, y * T + 3, T, T - 6);
            if (y + 1 < ROWS && isWall(world, x, y + 1)) ctx.fillRect(x * T + 3, y * T + 10, T - 6, T);
        }
    }
    ctx.fillStyle = '#ffe28a';
    for (const cell of world.crumbs) ctx.fillRect((cell % COLS) * T + 8, Math.floor(cell / COLS) * T + 8, 4, 4);
    for (const cell of world.powers) sprites.leaf(ctx, (cell % COLS) * T + 2, Math.floor(cell / COLS) * T + 2 + Math.sin(time * 5), T - 4);
    if (world.fruit) sprites.cheese(ctx, world.fruit.x * T, world.fruit.y * T, T);
    for (const cat of world.cats) {
        const p = position(cat);
        const waking = cat.sleep > 0 && cat.sleep < 1.5 && Math.floor(time * 8) % 2;
        const name = cat.sleep > 0 && !waking ? 'sleep' : cat.kind;
        sprites[name](ctx, p.x * T - 1, p.y * T - 2, T + 2, { squash: 1 + Math.sin(time * 10 + cat.speed * 7) * 0.05 });
        if (cat.sleep > 0) {
            ctx.fillStyle = '#fff';
            ctx.font = '900 9px system-ui';
            ctx.fillText('z', p.x * T + 17, p.y * T + 2 + Math.sin(time * 4) * 2);
        }
    }
    if (world.status !== 'down') {
        const p = position(world.player);
        const blink = world.safe > 0 && Math.floor(time * 10) % 2 === 0;
        sprites.mouse(ctx, p.x * T, p.y * T - 1, T, { alpha: blink ? 0.45 : 1, squash: world.moving ? 1 + Math.sin(time * 24) * 0.1 : 1 });
    }
}

createArcade({
    key: 'chuta-meiro',
    title: 'ちゅうたの チーズめいろ',
    intro: `<p>めいろの <b>チーズの かけら</b>を ぜんぶ たべよう！<br>ねこに つかまったら アウト。<br><b>はっぱ</b>を たべると ねこが ねちゃうよ。<br>その あいだに さわって なでなで！</p>
        <p class="keys only-touch">すすみたい ほうへ スワイプ（とまらずに すすむよ）</p><p class="keys only-key">やじるしキーで むきを かえる ／ P ていし</p>`,
    width: COLS * T,
    height: ROWS * T,
    control: 'swipe',
    sticky: true,
    song: {
        tempo: 150,
        melody: [69, 0, 72, 76, 0, 72, 69, 0, 67, 0, 71, 74, 0, 71, 67, 0, 65, 0, 69, 72, 0, 69, 65, 0, 64, 68, 71, 76, 74, 71, 68, 0],
        bass: [45, 43, 41, 40],
    },
    createWorld,
    step,
    draw,
    drawHero(ctx) {
        sprites.cheese(ctx, 8, 34, 52);
        sprites.mouse(ctx, 74, 24, 64);
        sprites.chase(ctx, 154, 20, 68);
        sprites.sleep(ctx, 226, 32, 56);
    },
    onEvent(e, fx) {
        const [x, y] = 'x' in e ? mid(e) : [];
        const actions = {
            crumb: () => fx.sfx('crumb'),
            fruit: () => fx.toast('おおきな チーズが でた！'),
            cheese: () => { fx.sfx('score'); fx.text(x, y, e.score); },
            power: () => { fx.sfx('power'); fx.burst(x, y, '#7ed957', 12); fx.toast('ねこが ねむった！'); },
            pet: () => { fx.sfx('score'); fx.text(x, y, e.score); fx.burst(x, y, '#ff8fc0', 12); },
            die: () => { fx.halt(); fx.sfx('miss'); fx.burst(x, y, '#9aa3b8', 14); },
            retry: () => fx.toast('もういっかい！'),
            clear: () => { fx.halt(); fx.sfx('clear'); fx.toast('ごちそうさま！ +500'); },
            stage: () => fx.toast('つぎの めいろへ！'),
        };
        actions[e.type]();
    },
});
