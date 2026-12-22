import { createArcade } from '../shared/arcade.js';
import { BALL_R, BRICK_H, BRICK_W, HEIGHT, PADDLE_Y, WIDTH, createWorld, step } from './logic.js';

const COLORS = ['#c3cbe0', '#ff6b7a', '#ffa94d', '#ffe066', '#69db7c', '#66b8ff'];
const ITEMS = {
    wide: { mark: 'W', color: '#66b8ff', name: 'バーが のびた！' },
    multi: { mark: '3', color: '#ff8fc0', name: 'たまが ふえた！' },
    slow: { mark: 'S', color: '#69db7c', name: 'ゆっくりに なった！' },
    life: { mark: '♥', color: '#ff6b7a', name: 'のこり +1' },
};
const STARS = Array.from({ length: 50 }, (_, i) => ({ x: (i * 97) % WIDTH, y: (i * 61) % HEIGHT, r: (i % 3) * 0.4 + 0.5 }));

function brickShape(ctx, { x, y, kind, hp, color }) {
    ctx.fillStyle = kind === 'steel' ? '#5a6280' : COLORS[color];
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, BRICK_W - 2, BRICK_H - 2, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.fillRect(x + 4, y + 2.5, BRICK_W - 8, 2);
    if (kind === 'hard') {
        ctx.fillStyle = '#5a6280';
        if (hp === 2) for (const dx of [5, BRICK_W - 7]) ctx.fillRect(x + dx, y + 5, 2, 2);
        else {
            ctx.fillRect(x + 9, y + 2, 1.5, 4);
            ctx.fillRect(x + 11, y + 5, 1.5, 5);
        }
    }
}

function ballShape(ctx, x, y, r) {
    ctx.fillStyle = '#fff7c2';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const d = i % 2 ? r * 0.65 : r * 1.35;
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.fill();
}

function paddleShape(ctx, x, y, w) {
    ctx.fillStyle = '#6a7cff';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y, w, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = '#ffd84a';
    ctx.fillRect(x - w / 2 + 6, y + 2, 4, 5);
    ctx.fillRect(x + w / 2 - 10, y + 2, 4, 5);
}

function draw(ctx, world, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, `hsl(${(245 + world.stage * 25) % 360} 45% 12%)`);
    sky.addColorStop(1, `hsl(${(275 + world.stage * 25) % 360} 45% 24%)`);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (const s of STARS) {
        ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.25 * Math.sin(time * 2 + s.x)})`;
        ctx.fillRect(s.x, s.y, s.r * 2, s.r * 2);
    }
    for (const brick of world.bricks) brickShape(ctx, brick);
    for (const { x, y, kind } of world.items) {
        ctx.fillStyle = ITEMS[kind].color;
        ctx.beginPath();
        ctx.roundRect(x - 8, y - 6, 16, 12, 6);
        ctx.fill();
        ctx.fillStyle = '#1b1730';
        ctx.font = '900 9px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(ITEMS[kind].mark, x, y + 3.5);
    }
    paddleShape(ctx, world.paddle.x, PADDLE_Y, world.paddle.w);
    for (const ball of world.balls) ballShape(ctx, ball.x, ball.y, BALL_R);
    if (world.balls.some((b) => b.stuck)) {
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('タップで はっしゃ！', WIDTH / 2, PADDLE_Y - 40);
    }
}

createArcade({
    key: 'hoshi-block',
    title: 'ほしぞら ブロックくずし',
    intro: `<p>ながれぼしを はねかえして <b>ブロック</b>を ぜんぶ こわそう！<br>バーの <b>はし</b>に あてると ななめに とぶよ。<br><small>おとさずに つづけて こわすと とくてん アップ。</small></p>
        <p class="keys only-touch">ゆびを よこに うごかす ／ タップで はっしゃ</p><p class="keys only-key">マウス か ←→ で いどう ／ クリック か スペースで はっしゃ ／ P ていし</p>`,
    width: WIDTH,
    height: HEIGHT,
    control: 'drag',
    song: {
        tempo: 132,
        melody: [76, 0, 74, 0, 71, 0, 67, 0, 69, 0, 71, 0, 74, 0, 0, 0, 72, 0, 71, 0, 69, 0, 64, 0, 67, 0, 66, 0, 62, 0, 0, 0],
        bass: [40, 45, 36, 38],
    },
    createWorld,
    step,
    draw,
    drawHero(ctx) {
        ctx.scale(2, 2);
        for (let i = 0; i < 12; i++) brickShape(ctx, { x: (i % 6) * BRICK_W, y: Math.floor(i / 6) * BRICK_H, kind: i === 8 ? 'hard' : 'plain', hp: 2, color: i === 8 ? 0 : (i % 5) + 1 });
        ballShape(ctx, 92, 31, 4);
        paddleShape(ctx, 72, 38, 46);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
    onEvent(e, fx) {
        const actions = {
            launch: () => fx.sfx('shoot'),
            wall: () => fx.sfx('crumb'),
            paddle: () => fx.sfx('bounce'),
            clink: () => { fx.sfx('clink'); fx.burst(e.x, e.y, '#fff', 3); },
            break: () => {
                fx.sfx('hit');
                fx.burst(e.x, e.y, COLORS[e.color], 7);
                if (e.combo % 5 === 0) fx.text(e.x, e.y, `${e.combo} れんぞく！`);
            },
            item: () => { fx.sfx('power'); fx.text(Math.max(60, Math.min(WIDTH - 60, e.x)), e.y, ITEMS[e.kind].name); },
            die: () => { fx.sfx('miss'); fx.shake(4); },
            clear: () => { fx.sfx('clear'); fx.toast('ステージ クリア！ +500'); },
            stage: () => fx.toast('つぎの ほしぞらへ！'),
        };
        actions[e.type]();
    },
});
