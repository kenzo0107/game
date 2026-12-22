import { createArcade } from '../shared/arcade.js';
import { DIRS, position } from '../shared/grid.js';
import { BASE, BASE_HP, BRICK, BUSH, SIZE, STEEL, WATER, createWorld, remaining, step, tile } from './logic.js';

const T = 22;
const HEIGHT = SIZE * T + 18;
const ANGLE = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
const COLORS = { player: ['#ffd84a', '#c98a12'], normal: ['#cfd6e6', '#6d7896'], fast: ['#6fe3ff', '#2079b8'], heavy: ['#ff8a7a', '#a83240'] };
const ITEM = {
    star: ['★', '#ffd84a', 'たまを たくさん うてる！'],
    freeze: ['❄', '#6fe3ff', 'てきが こおった！'],
    repair: ['＋', '#7ed957', 'きちを なおした！'],
    heart: ['♥', '#ff6b7a', 'のこり +1'],
};
const mid = (e) => [(e.x + 0.5) * T, (e.y + 0.5) * T];

function drawTank(ctx, x, y, size, face, [body, shade], roll = 0) {
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.rotate(ANGLE[face]);
    ctx.scale(size / 20, size / 20);
    ctx.fillStyle = '#1b1730';
    ctx.beginPath();
    ctx.roundRect(-9.5, -8, 19, 17, 3);
    ctx.fill();
    ctx.fillStyle = shade;
    for (const side of [-8.5, 4.5]) for (let i = 0; i < 4; i++) ctx.fillRect(side, -7 + ((i * 4 + roll) % 15), 4, 2.4);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(-5.5, -7, 11, 15, 2.5);
    ctx.fill();
    ctx.fillStyle = '#1b1730';
    ctx.fillRect(-2.5, -10, 5, 9);
    ctx.fillStyle = body;
    ctx.fillRect(-1.3, -9, 2.6, 8);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 1, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-2.8, -1, 2.2, 3);
    ctx.fillRect(0.6, -1, 2.2, 3);
    ctx.fillStyle = '#1b1730';
    ctx.fillRect(-2, -1, 1.2, 1.7);
    ctx.fillRect(0.8, -1, 1.2, 1.7);
    ctx.restore();
}

function drawBase(ctx, x, y, size, hp) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    ctx.fillStyle = hp > 0 ? '#ffb45c' : '#4c5470';
    ctx.fillRect(3, 9, 14, 10);
    ctx.fillStyle = hp > 0 ? '#e5484d' : '#2d3350';
    ctx.beginPath();
    ctx.moveTo(0.5, 10);
    ctx.lineTo(10, 1);
    ctx.lineTo(19.5, 10);
    ctx.fill();
    ctx.fillStyle = '#1b1730';
    ctx.fillRect(8, 12.5, 4, 6.5);
    for (let i = 0; i < BASE_HP; i++) {
        ctx.fillStyle = i < hp ? '#ff6b7a' : 'rgba(0,0,0,.5)';
        ctx.fillRect(4 + i * 4.5, 6.5, 3, 2.5);
    }
    ctx.restore();
}

function drawTile(ctx, kind, x, y, time) {
    if (kind === BRICK) {
        ctx.fillStyle = '#7a3524';
        ctx.fillRect(x, y, T, T);
        ctx.fillStyle = '#d0714a';
        for (let r = 0; r < 4; r++) for (let c = -1; c < 2; c++) {
            const left = Math.max(0, c * 11 + (r % 2) * 5.5 + 1);
            const right = Math.min(T, c * 11 + (r % 2) * 5.5 + 10.5);
            if (right > left) ctx.fillRect(x + left, y + r * 5.5 + 0.7, right - left, 4.2);
        }
    } else if (kind === STEEL) {
        ctx.fillStyle = '#8b95ad';
        ctx.fillRect(x, y, T, T);
        ctx.fillStyle = '#e4eaf6';
        ctx.fillRect(x + 4, y + 4, T - 8, T - 8);
        ctx.fillStyle = '#b8c1d6';
        ctx.fillRect(x + 7, y + 7, T - 11, T - 11);
    } else if (kind === WATER) {
        ctx.fillStyle = '#2f73d9';
        ctx.fillRect(x, y, T + 0.5, T + 0.5);
        ctx.fillStyle = '#8fc4ff';
        const wave = Math.sin(time * 2 + x) * 2;
        ctx.fillRect(x + 4 + wave, y + 6, 7, 1.6);
        ctx.fillRect(x + 11 - wave, y + 14, 7, 1.6);
    } else if (kind === BUSH) {
        ctx.fillStyle = 'rgba(62,168,84,.88)';
        for (const [dx, dy] of [[6, 6], [16, 6], [6, 16], [16, 16], [11, 11]]) {
            ctx.beginPath();
            ctx.arc(x + dx, y + dy, 6, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = '#8be08f';
        ctx.fillRect(x + 6, y + 5, 2, 2);
        ctx.fillRect(x + 14, y + 13, 2, 2);
    }
}

function eachTile(world, run) {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) run(tile(world, x, y), x * T, y * T);
}

function draw(ctx, world, time) {
    ctx.fillStyle = '#2b2a3f';
    ctx.fillRect(0, 0, SIZE * T, HEIGHT);
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    eachTile(world, (_, x, y) => ctx.fillRect(x + 10, y + 10, 2, 2));
    eachTile(world, (kind, x, y) => kind !== BUSH && drawTile(ctx, kind, x, y, time));
    drawBase(ctx, BASE.x * T, BASE.y * T, T, world.baseHp);
    for (const foe of world.foes) {
        const p = position(foe);
        const flash = foe.carries && Math.floor(time * 5) % 2;
        const colors = world.freeze > 0 ? ['#d8f6ff', '#8fc4e8'] : flash ? ['#ffb3e0', '#d1588f'] : COLORS[foe.kind];
        drawTank(ctx, p.x * T + 1, p.y * T + 1, T - 2, foe.face, colors, foe.dir ? (time * 30) % 4 : 0);
    }
    if (world.respawn <= 0) {
        const p = position(world.player);
        drawTank(ctx, p.x * T + 1, p.y * T + 1, T - 2, world.player.face, COLORS.player, world.player.dir ? (time * 40) % 4 : 0);
        if (world.safe > 0) {
            ctx.strokeStyle = `rgba(140,230,255,${0.6 + 0.4 * Math.sin(time * 14)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc((p.x + 0.5) * T, (p.y + 0.5) * T, T * 0.62, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    for (const shot of world.shots) {
        const [x, y] = mid(shot);
        const [dx, dy] = DIRS[shot.dir];
        ctx.fillStyle = shot.mine ? '#fff3a8' : '#ff9a9a';
        ctx.beginPath();
        ctx.arc(x + dx * 3, y + dy * 3, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    eachTile(world, (kind, x, y) => kind === BUSH && drawTile(ctx, kind, x, y, time));
    ctx.textAlign = 'center';
    for (const item of world.items) {
        const [x, y] = mid(item);
        const [mark, color] = ITEM[item.kind];
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x - 9, y - 9 + Math.sin(time * 5), 18, 18, 5);
        ctx.fill();
        ctx.fillStyle = '#1b1730';
        ctx.font = '900 13px system-ui';
        ctx.fillText(mark, x, y + 5 + Math.sin(time * 5));
    }
    ctx.fillStyle = '#15132a';
    ctx.fillRect(0, SIZE * T, SIZE * T, 18);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fffdf5';
    ctx.font = '700 11px system-ui';
    ctx.fillText(`のこりの てき ${remaining(world)}`, 6, SIZE * T + 13);
}

createArcade({
    key: 'mamore-kichi',
    title: 'まもれ！ ひみつきち',
    intro: `<p>おもちゃの せんしゃで <b>ひみつきち</b>を まもろう！<br>てきを ぜんぶ たおせば クリア。<br>きちに 3かい あたると おしまい。<br><small>ぴかぴか ひかる てきは アイテムを おとすよ。</small></p>
        <p class="keys only-touch">レバーで いどう ／「うつ」で こうげき（おしっぱなしOK）</p><p class="keys only-key">やじるしキーで いどう ／ スペースで こうげき ／ P ていし</p>`,
    width: SIZE * T,
    height: HEIGHT,
    control: 'dpad',
    action: 'うつ',
    song: {
        tempo: 128,
        melody: [60, 0, 60, 62, 64, 0, 60, 0, 65, 0, 64, 62, 60, 0, 55, 0, 60, 0, 64, 67, 69, 0, 67, 0, 65, 64, 62, 59, 60, 0, 0, 0],
        bass: [36, 41, 43, 36],
    },
    createWorld,
    step,
    draw,
    drawHero(ctx) {
        for (let i = 0; i < 2; i++) {
            ctx.save();
            ctx.translate(112, i * 48);
            ctx.scale(48 / T, 48 / T);
            drawTile(ctx, BRICK, 0, 0, 0);
            ctx.restore();
        }
        drawTank(ctx, 18, 24, 64, 'right', COLORS.player);
        drawBase(ctx, 188, 12, 76, BASE_HP);
    },
    onEvent(e, fx) {
        const [x, y] = 'x' in e ? mid(e) : [];
        const actions = {
            shoot: () => fx.sfx('shoot'),
            brick: () => { fx.sfx('hit'); fx.burst(x, y, '#d0714a', 6); },
            clink: () => { fx.sfx('clink'); fx.burst(x, y, '#fff', 3); },
            cancel: () => { fx.sfx('clink'); fx.burst(x, y, '#ffe14a', 6); },
            defeat: () => { fx.sfx('boom'); fx.shake(3); fx.burst(x, y, '#ff9a3d', 16); fx.text(x, y, e.score); },
            drop: () => fx.toast('アイテムが でた！'),
            item: () => { fx.sfx('power'); fx.text(Math.max(80, Math.min(SIZE * T - 80, x)), y, ITEM[e.kind][2]); },
            base: () => { fx.sfx('boom'); fx.shake(6); fx.burst(x, y, '#e5484d', 16); fx.toast(e.hp > 0 ? `きちが あぶない！ あと ${e.hp}` : ''); },
            die: () => { fx.sfx('miss'); fx.shake(5); fx.burst(x, y, '#ffd84a', 18); },
            lost: () => fx.toast(e.base ? 'きちが こわれた…' : 'やられた…'),
            clear: () => { fx.sfx('clear'); fx.toast(`まもりきった！ +${e.bonus}`); },
            stage: () => fx.toast('つぎの ばしょへ！'),
        };
        actions[e.type]();
    },
});
