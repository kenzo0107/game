import { createArcade } from '../shared/arcade.js';
import { cameraOf, draw, drawHero } from './art.js';
import { KEY_SEC, VIEW_H, VIEW_W, createWorld, step } from './logic.js';

const CONFETTI = ['#ffe14a', '#ff8fa3', '#7bdff2', '#b5e48c'];
const MISS_TEXT = { fall: 'ぽふっ！ おちちゃった', time: 'ぜんまいが きれた…' };

createArcade({
    key: 'neji-watari',
    title: 'ネジまるの からくり わたり',
    intro: `<p>ぜんまいロボの <b>ネジまる</b>が、よるの おもちゃこうぼうを ぼうけん！<br><b>ぜんまい</b>が きれる まえに <b>ゴールの ベル</b>へ いそごう。<br><small>わっかと あかい レールは ジャンプで つかまれるよ。もういちど ジャンプで はなす！</small></p>
        <p class="keys only-touch">レバーで いどう ／「ジャンプ」ながおしで たかく</p><p class="keys only-key">← → で いどう ／ スペースで ジャンプ（ながおしで たかく）／ P ていし</p>`,
    width: VIEW_W,
    height: VIEW_H,
    control: 'dpad',
    action: 'ジャンプ',
    song: {
        tempo: 152,
        melody: [72, 0, 76, 79, 0, 76, 81, 0, 79, 0, 76, 74, 0, 71, 74, 0, 69, 0, 72, 76, 0, 72, 77, 0, 76, 0, 74, 71, 72, 0, 0, 0],
        bass: [48, 43, 45, 43],
    },
    createWorld,
    step,
    draw,
    drawHero,
    onEvent(e, fx, world) {
        const x = Math.max(60, Math.min(VIEW_W - 60, (e.x ?? 0) - cameraOf(world)));
        const actions = {
            stage: () => fx.toast(e.name),
            jump: () => fx.sfx('bounce'),
            grab: () => fx.sfx('clink'),
            spring: () => { fx.sfx('shoot'); fx.burst(x, e.y, '#ff5d8f', 6); },
            crumble: () => { fx.sfx('dig'); fx.burst(x, e.y, '#d8a76a', 8); },
            knock: () => { fx.sfx('hit'); fx.shake(5); fx.burst(x, e.y, '#ffd166', 8); },
            bolt: () => { fx.sfx('pick'); fx.text(x, e.y, '50'); },
            key: () => { fx.sfx('power'); fx.text(x, e.y, `ぜんまい +${KEY_SEC}`, '#ff9de2'); },
            flag: () => { fx.sfx('score'); fx.text(x, e.y - 40, 'ここから さいかい OK'); },
            die: () => { fx.sfx('miss'); fx.toast(MISS_TEXT[e.reason]); for (const color of CONFETTI) fx.burst(x, e.y, color, 4); },
            goal: () => {
                fx.sfx('clear');
                fx.toast(e.last ? `ぜんぶ わたりきった！ +${e.bonus}` : `ゴール！ +${e.bonus}`);
                for (const color of CONFETTI) fx.burst(x, e.y, color, 10);
            },
        };
        actions[e.type]();
    },
});
