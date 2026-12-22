import { createArcade } from '../shared/arcade.js';
import { position } from '../shared/grid.js';
import { createSprites } from '../shared/pixel.js';
import { COLS, CRATE, PILLAR, ROWS, createWorld, step, tile } from './logic.js';
import { SPRITES } from './sprites.js';

const T = 24;
const FLOORS = [['#7cc46a', '#74bb62', '#5b6b7a'], ['#e3cf95', '#dbc68a', '#8c6d4e'], ['#a9c8e8', '#9fbfe0', '#5a6fa8'], ['#8a7bb5', '#8172ab', '#4b3f72']];
const SPARKS = ['#ffe14a', '#ff6fa8', '#6fe3ff', '#ffffff'];
const ITEM_SPRITE = { fire: 'fire', bomb: 'more', speed: 'speed' };
const ITEM_TEXT = { fire: 'はなび おおきく！', bomb: 'はなび +1', speed: 'あし はやく！' };
const sprites = createSprites(SPRITES);
const mid = (e) => [(e.x + 0.5) * T, (e.y + 0.5) * T];

function drawFire(ctx, fire, time) {
    const [cx, cy] = mid(fire);
    const life = fire.time / 0.5;
    ctx.fillStyle = `rgba(255,160,60,${0.55 * life})`;
    ctx.fillRect(fire.x * T, fire.y * T, T, T);
    for (let i = 0; i < 10; i++) {
        const angle = (i * Math.PI) / 5 + time * 2;
        const r = (1 - life * 0.5) * T * 0.55 * (i % 2 ? 1 : 0.55);
        ctx.fillStyle = SPARKS[i % SPARKS.length];
        ctx.fillRect(cx + Math.cos(angle) * r - 1.5, cy + Math.sin(angle) * r - 1.5, 3.5, 3.5);
    }
}

function draw(ctx, world, time) {
    const [light, dark, stone] = FLOORS[world.stage % FLOORS.length];
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const t = tile(world, x, y);
            ctx.fillStyle = t === PILLAR ? stone : (x + y) % 2 ? light : dark;
            ctx.fillRect(x * T, y * T, T + 0.5, T + 0.5);
            if (t === PILLAR) {
                ctx.fillStyle = 'rgba(255,255,255,.22)';
                ctx.fillRect(x * T + 2, y * T + 2, T - 4, 4);
                ctx.fillStyle = 'rgba(0,0,0,.25)';
                ctx.fillRect(x * T, y * T + T - 4, T, 4);
            }
        }
    }
    sprites.exit(ctx, world.exit.x * T, world.exit.y * T, T, { alpha: world.exit.open ? 1 : 0.55 });
    if (world.exit.open) {
        ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(time * 6)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(world.exit.x * T + 1, world.exit.y * T + 1, T - 2, T - 2);
    }
    for (const item of world.items) sprites[ITEM_SPRITE[item.kind]](ctx, item.x * T + 2, item.y * T + 2 + Math.sin(time * 4), T - 4);
    for (let i = 0; i < world.tiles.length; i++) if (world.tiles[i] === CRATE) sprites.crate(ctx, (i % COLS) * T, Math.floor(i / COLS) * T, T);
    for (const bomb of world.bombs) sprites.bomb(ctx, bomb.x * T + 1, bomb.y * T, T, { squash: 1 + Math.sin(time * (bomb.fuse < 0.8 ? 30 : 12)) * 0.08 });
    for (const fire of world.fires) drawFire(ctx, fire, time);
    for (const foe of world.foes) {
        const p = position(foe);
        sprites[foe.kind](ctx, p.x * T, p.y * T, T, { squash: 1 + Math.sin(time * 9 + foe.speed * 9) * 0.07 });
    }
    if (world.status !== 'down') {
        const p = position(world.player);
        const blink = world.safe > 0 && Math.floor(time * 10) % 2 === 0;
        sprites.pon(ctx, p.x * T, p.y * T - 2, T, { alpha: blink ? 0.4 : 1, squash: world.player.dir ? 1 + Math.sin(time * 22) * 0.08 : 1 });
    }
}

createArcade({
    key: 'hanabi-tanken',
    title: 'ポンの はなび たんけん',
    intro: `<p>たぬきの ポンが <b>はなび</b>を おいて <b>はこ</b>を こわすよ。<br>おばけを ぜんぶ やっつけたら、はこに かくれた <b>とびら</b>へ！<br><small>じぶんの はなびにも ちゅうい。おいたら すぐ かくれよう。</small></p>
        <p class="keys only-touch">レバーで いどう ／「はなび」で おく</p><p class="keys only-key">やじるしキーで いどう ／ スペースで はなび ／ P ていし</p>`,
    width: COLS * T,
    height: ROWS * T,
    control: 'dpad',
    action: 'はなび',
    song: {
        tempo: 138,
        melody: [69, 69, 0, 72, 74, 0, 76, 0, 74, 72, 0, 69, 67, 0, 0, 0, 69, 69, 0, 72, 74, 0, 79, 0, 76, 74, 0, 72, 69, 0, 0, 0],
        bass: [45, 41, 45, 43],
    },
    createWorld,
    step,
    draw,
    drawHero(ctx) {
        sprites.crate(ctx, 12, 40, 48);
        sprites.pon(ctx, 76, 24, 64);
        sprites.bomb(ctx, 148, 36, 52);
        sprites.oni(ctx, 216, 28, 60);
    },
    onEvent(e, fx) {
        const [x, y] = 'x' in e ? mid(e) : [];
        const actions = {
            place: () => fx.sfx('place'),
            boom: () => { fx.sfx('boom'); fx.shake(4); for (const color of SPARKS) fx.burst(x, y, color, 5); },
            crate: () => fx.burst(x, y, '#d9a36a', 6),
            item: () => { fx.sfx('power'); fx.text(Math.max(70, Math.min(COLS * T - 70, x)), y, ITEM_TEXT[e.kind]); },
            defeat: () => { fx.sfx('score'); fx.text(x, y, e.score); },
            open: () => { fx.sfx('power'); fx.toast(e.hidden ? 'はこの なかの とびらを さがそう！' : 'とびらが ひらいた！'); },
            die: () => { fx.sfx('miss'); fx.burst(x, y, '#d9a36a', 16); },
            clear: () => { fx.sfx('clear'); fx.toast('ステージ クリア！ +500'); },
            stage: () => fx.toast('つぎの へやへ！'),
        };
        actions[e.type]();
    },
});
