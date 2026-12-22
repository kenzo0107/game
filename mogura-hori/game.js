import { createArcade } from '../shared/arcade.js';
import { position } from '../shared/grid.js';
import { createSprites } from '../shared/pixel.js';
import { COLS, ROWS, createWorld, isOpen, step } from './logic.js';
import { SPRITES } from './sprites.js';

const T = 24;
const LAYERS = ['#c98a4b', '#b06f3a', '#935430', '#743f2b'];
const sprites = createSprites(SPRITES);
const mid = (e) => [(e.x + 0.5) * T, (e.y + 0.5) * T];

function draw(ctx, world, time) {
    ctx.fillStyle = '#8fd8ff';
    ctx.fillRect(0, 0, COLS * T, T);
    for (let y = 1; y < ROWS; y++) {
        const color = LAYERS[Math.floor(((y - 1) / (ROWS - 1)) * LAYERS.length)];
        for (let x = 0; x < COLS; x++) {
            ctx.fillStyle = isOpen(world, x, y) ? '#2a1720' : color;
            ctx.fillRect(x * T, y * T, T + 0.5, T + 0.5);
            if (isOpen(world, x, y)) continue;
            ctx.fillStyle = 'rgba(0,0,0,.16)';
            const k = (x * 7 + y * 13) % 5;
            ctx.fillRect(x * T + 4 + k * 2, y * T + 5, 3, 3);
            ctx.fillRect(x * T + 15 - k, y * T + 15, 3, 3);
            if (y === 1) {
                ctx.fillStyle = '#5fc24e';
                ctx.fillRect(x * T, y * T, T + 0.5, 5);
            }
        }
    }
    for (const gem of world.gems) sprites[`gem${gem.color}`](ctx, gem.x * T + 3, gem.y * T + 3 + Math.sin(time * 3 + gem.x), T - 6);
    for (const rock of world.rocks) {
        const sway = rock.state === 'wobble' ? Math.sin(time * 50) * 1.5 : 0;
        sprites.rock(ctx, rock.x * T + sway, rock.y * T, T);
    }
    for (const foe of world.foes) {
        const p = position(foe);
        sprites[foe.kind](ctx, p.x * T + 1, p.y * T + 1, T - 2, { squash: 1 + Math.sin(time * 9 + foe.speed * 9) * 0.06 });
    }
    if (world.status !== 'down') {
        const p = position(world.player);
        const blink = world.safe > 0 && Math.floor(time * 10) % 2 === 0;
        sprites.mole(ctx, p.x * T, p.y * T, T, { alpha: blink ? 0.4 : 1, squash: world.player.dir ? 1 + Math.sin(time * 22) * 0.08 : 1 });
    }
}

createArcade({
    key: 'mogura-hori',
    title: 'もぐらの たからほり',
    intro: `<p>つちを ほって <b>ほうせき</b>を ぜんぶ あつめよう！<br><b>いわ</b>の したを ほると ドスン。てきを つぶすと 大とくてん！<br><small>てきを ぜんぶ つぶしても クリア。</small></p>
        <p class="keys only-touch">がめんを ゆびで なぞった ほうへ すすむ ／ はなすと とまる</p><p class="keys only-key">やじるしキーで いどう ／ P ていし</p>`,
    width: COLS * T,
    height: ROWS * T,
    control: 'swipe',
    song: {
        tempo: 126,
        melody: [67, 0, 64, 67, 72, 0, 67, 0, 69, 0, 65, 69, 72, 0, 0, 0, 71, 0, 67, 71, 74, 0, 71, 0, 72, 71, 69, 67, 64, 0, 0, 0],
        bass: [48, 41, 43, 48],
    },
    createWorld,
    step,
    draw,
    drawHero(ctx) {
        sprites.mole(ctx, 20, 24, 64);
        sprites.gem0(ctx, 98, 40, 44);
        sprites.rock(ctx, 156, 0, 52);
        sprites.worm(ctx, 156, 48, 48, { squash: 0.7 });
        sprites.digger(ctx, 220, 28, 60);
    },
    onEvent(e, fx) {
        const [x, y] = 'x' in e ? mid(e) : [];
        const actions = {
            dig: () => fx.sfx('dig'),
            gem: () => { fx.sfx('pick'); fx.text(x, y, e.score, '#fff'); },
            land: () => { fx.sfx('hit'); fx.shake(3); fx.burst(x, y, '#9aa3b8', 8); },
            crush: () => {
                fx.sfx('boom');
                fx.burst(x, y, '#ff9a3d', 14);
                fx.text(x, y, e.score);
                if (e.count > 1) fx.toast(`${e.count}ひき まとめて！`);
            },
            die: () => { fx.sfx('miss'); fx.burst(x, y, '#ffd84a', 16); },
            clear: () => { fx.sfx('clear'); fx.toast(e.crushedAll ? `ぜんぶ たおした！ +${e.bonus}` : `ステージ クリア！ +${e.bonus}`); },
            stage: () => fx.toast('つぎの じめんへ！'),
        };
        actions[e.type]();
    },
});
