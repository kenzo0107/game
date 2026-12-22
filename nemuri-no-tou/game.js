import { createChiptune } from '../shared/chiptune.js';
import { DIRS } from '../shared/grid.js';
import { store } from '../shared/store.js';
import { ARMORS, ITEMS, MAPS, SPELLS, WEAPONS } from './data.js';
import { battleTurn, buy, canAct, castHeal, createBattle, createState, expFor, findPath, goHome, goodsInfo, knownSpells, MAX_LEVEL, openChest, rest, stats, useItem, walk } from './logic.js';
import { SIZE, T, VIEW, drawBattle, drawMap, sprites } from './render.js';

const SAVE_KEY = 'nemuri-no-tou:save';
const SOUND_KEY = 'nemuri-no-tou:sound';
const STEP_SEC = 0.17;
const LOG_MS = 720;
const KEY_DIRS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const SONGS = {
    village: { tempo: 96, melody: [72, 0, 76, 0, 79, 0, 76, 0, 77, 0, 74, 0, 72, 0, 0, 0, 69, 0, 72, 0, 76, 0, 74, 0, 72, 0, 71, 0, 67, 0, 0, 0], bass: [48, 53, 45, 43] },
    field: { tempo: 120, melody: [67, 0, 0, 72, 74, 0, 76, 0, 74, 0, 72, 0, 67, 0, 0, 0, 69, 0, 0, 72, 77, 0, 76, 0, 74, 0, 0, 0, 71, 0, 0, 0], bass: [48, 43, 41, 43] },
    dungeon: { tempo: 88, melody: [57, 0, 0, 60, 0, 0, 63, 0, 62, 0, 0, 0, 56, 0, 0, 0, 57, 0, 0, 60, 0, 0, 65, 0, 64, 0, 0, 0, 59, 0, 0, 0], bass: [33, 32, 33, 28] },
    battle: { tempo: 152, melody: [69, 69, 0, 72, 0, 69, 76, 0, 74, 72, 0, 71, 0, 68, 64, 0, 69, 69, 0, 72, 0, 76, 81, 0, 80, 76, 0, 74, 72, 71, 68, 0], bass: [45, 40, 45, 40] },
};

document.querySelector('.app').innerHTML = `
<div class="status">
    <b data-ui="lv"></b>
    <div data-ui="hpBox"><span data-ui="hp"></span><span class="gauge"><i data-ui="hpBar"></i></span></div>
    <div class="mp"><span data-ui="mp"></span><span class="gauge"><i data-ui="mpBar"></i></span></div>
    <span class="gold" data-ui="gold"></span>
    <button type="button" data-ui="sound" aria-label="おと">♪</button>
</div>
<div class="stage" data-ui="box"><canvas></canvas><div class="toast" data-ui="toast" aria-live="polite"></div></div>
<div class="talk" data-ui="talk"><p data-ui="message" aria-live="polite"></p><div class="choices" data-ui="choices"></div></div>
<div class="overlay" data-ui="overlay"><div class="panel">
    <h1>ねむりの とう</h1>
    <canvas class="hero" width="288" height="96" aria-hidden="true"></canvas>
    <p>まおう「ゆめくい」の せいで、<b>あさ</b>が こなくなった。<br>ちいさな ゆうしゃよ、むらの みんなを おこしてくれ！</p>
    <p class="keys only-touch">いきたい ばしょや はなしたい ひとを タップ</p>
    <p class="keys only-key">やじるしキー か クリックで いどう ／ Enter で つぎへ</p>
    <button type="button" class="start" data-ui="start">はじめる</button>
    <button type="button" class="start sub" data-ui="fresh">はじめから</button>
</div></div>`;

const ui = Object.fromEntries([...document.querySelectorAll('[data-ui]')].map((node) => [node.dataset.ui, node]));
const canvas = document.querySelector('.stage canvas');
const ctx = canvas.getContext('2d');

let state = load() ?? createState();
let battle = null;
let busy = true;
let moving = null;
let menuWanted = false;
let path = [];
let camera = { x: 0, y: 0 };
let clock = 0;
let advanceText = null;
let soundOn = store.get(SOUND_KEY, '1') === '1';
const heldKeys = [];
const fx = { hurt: 0, fade: 0, lunge: 0, flash: 0, flashColor: '#ffffff', texts: [] };
const sound = createChiptune({ on: soundOn, song: SONGS.village });

function load() {
    try {
        const saved = JSON.parse(store.get(SAVE_KEY, 'null'));
        const map = MAPS[saved?.map];
        if (!map || !map.rows[saved.y]?.[saved.x] || !WEAPONS[saved.weapon] || !ARMORS[saved.armor]) return null;
        return { ...createState(), ...saved };
    } catch {
        return null;
    }
}
const save = () => store.set(SAVE_KEY, JSON.stringify(state));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function showStatus() {
    const { maxHp, maxMp } = stats(state);
    ui.lv.textContent = `Lv ${state.lv}`;
    ui.hp.textContent = `HP ${state.hp}/${maxHp}`;
    ui.mp.textContent = `MP ${state.mp}/${maxMp}`;
    ui.gold.textContent = `${state.gold} G`;
    ui.hpBar.style.width = `${(state.hp / maxHp) * 100}%`;
    ui.mpBar.style.width = `${maxMp ? (state.mp / maxMp) * 100 : 0}%`;
    ui.hpBox.className = state.hp < maxHp * 0.3 ? 'low' : '';
}

function toast(text) {
    ui.toast.textContent = text;
    ui.toast.classList.remove('show');
    void ui.toast.offsetWidth;
    ui.toast.classList.add('show');
}

function show(text) {
    ui.message.textContent = text;
    ui.choices.replaceChildren();
}

async function say(...lines) {
    for (const line of lines) {
        show(line);
        ui.talk.classList.add('next');
        await new Promise((resolve) => { advanceText = resolve; });
        advanceText = null;
        ui.talk.classList.remove('next');
        sound.sfx('crumb');
    }
}

function choose(text, options) {
    show(text);
    return new Promise((resolve) => {
        for (const { id, label, note, disabled } of options) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            if (note) button.append(Object.assign(document.createElement('small'), { textContent: note }));
            button.disabled = Boolean(disabled);
            button.addEventListener('click', (e) => {
                // 親の .talk まで届くと、選んだ直後に出る次の文章まで同じタップで送られてしまう
                e.stopPropagation();
                sound.sfx('crumb');
                ui.choices.replaceChildren();
                resolve(id);
            }, { once: true });
            ui.choices.append(button);
        }
        if (matchMedia('(pointer: fine)').matches) ui.choices.querySelector('button:not(:disabled)')?.focus();
    });
}

const BACK = { id: 'back', label: 'もどる' };
const spellOptions = (filter = () => true) =>
    knownSpells(state).filter(filter).map((id) => ({ id, label: SPELLS[id].name, note: `MP ${SPELLS[id].mp}`, disabled: !canAct(state, { type: 'spell', id }) }));
const itemOptions = () =>
    Object.keys(ITEMS).map((id) => ({ id, label: `${ITEMS[id].name} ×${state.items[id]}`, note: ITEMS[id].note, disabled: !canAct(state, { type: 'item', id }) }));

function showField() {
    show(goalText());
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'つよさ・どうぐ';
    // 歩いている途中で開くと、着いたマスで始まるはずの戦闘が消える
    button.addEventListener('click', () => {
        path = [];
        menuWanted = true;
    });
    ui.choices.append(button);
}

function goalText() {
    if (state.flags.yumekui) return 'あさが もどった！ むらで みんなと はなそう。';
    if (state.flags.bell) return 'もくひょう：きたの「ねむりの とう」の てっぺんへ！';
    if (state.flags.elder) return 'もくひょう：はしの むこうの どうくつで「めざめの すず」を さがそう。';
    return 'もくひょう：そんちょうと はなそう。（みぎしたの いえ）';
}

async function run(scene) {
    if (busy) return;
    busy = true;
    path = [];
    await scene();
    busy = false;
    save();
    showStatus();
    showField();
}

async function menu() {
    for (;;) {
        const { atk, def } = stats(state);
        const next = state.lv < MAX_LEVEL ? `つぎの レベルまで ${expFor(state.lv + 1) - state.exp}` : 'さいこう レベル！';
        const text = `こうげき ${atk}（${WEAPONS[state.weapon].name}）\nまもり ${def}（${ARMORS[state.armor].name}）\n${next}`;
        const id = await choose(text, [...itemOptions(), ...spellOptions((s) => s === 'heal'), BACK]);
        if (id === 'back') return;
        if (id === 'heal') castHeal(state);
        else useItem(state, id);
        sound.sfx('power');
        showStatus();
    }
}

async function shop({ goods, hello }) {
    let text = hello;
    for (;;) {
        const options = goods.map((id) => {
            const { name, price, power, note, kind } = goodsInfo(id);
            const worn = state[kind] === id;
            return { id, label: `${name} ${price}G`, note: worn ? 'そうび している' : note ?? `${kind === 'weapon' ? 'こうげき' : 'まもり'} +${power}` };
        });
        const id = await choose(text, [...options, { ...BACK, label: 'やめる' }]);
        if (id === 'back') return;
        const result = buy(state, id);
        const { name, kind } = goodsInfo(id);
        text = {
            ok: kind === 'item' ? `${name}を かった！（いま ${state.items[id]}こ）` : `${name}を かって そうびした！`,
            poor: 'おかねが たりないようだよ。',
            full: 'もう もちきれないよ。',
            owned: 'いまの そうびの ほうが いいよ！',
        }[result];
        sound.sfx(result === 'ok' ? 'score' : 'hit');
        showStatus();
    }
}

async function inn({ price }) {
    if (state.gold < price && state.hp < stats(state).maxHp) {
        await say('おかねが ないの？ こどもだから とくべつに ただで いいよ。');
    } else {
        const id = await choose(`やどやへ ようこそ。ひとばん ${price}G だよ。`, [{ id: 'stay', label: 'とまる', disabled: state.gold < price }, { ...BACK, label: 'やめる' }]);
        if (id === 'back') return;
        state.gold -= price;
    }
    fx.flash = 1;
    fx.flashColor = '#0d0a20';
    rest(state);
    showStatus();
    sound.sfx('power');
    await say('ぐっすり ねむって げんきに なった！');
}

async function elder() {
    if (state.flags.yumekui) return say('おお ゆうしゃよ！ あさひが こんなに まぶしいとは。', 'ほんとうに ありがとう！');
    if (state.flags.bell) return say('それは めざめの すず！ それが あれば とうに はいれるぞ。', 'ゆめくいは ちからを ためて こうげきしてくる。\nためたら「まもる」のじゃ！');
    if (state.flags.elder) return say('はしを わたって ひがしの もりの おくに どうくつが ある。', 'ぶきと よろいを そろえてから いくのじゃぞ。');
    await say('ゆうしゃよ、よく きてくれた。', 'きたの とうに すむ「ゆめくい」が あさを たべてしまったのじゃ。', 'とうの とびらは「めざめの すず」で ひらく。\nすずは もりの おくの どうくつに ある。', 'これを したくに つかいなさい。');
    state.flags.elder = true;
    state.gold += 40;
    sound.sfx('score');
    showStatus();
    await say('40 ゴールドを もらった！\nぶきやと どうぐやに よっていこう。');
}

async function touch(object) {
    const { type } = object;
    if (type === 'npc') return say(...object.lines);
    if (type === 'shop') return shop(object);
    if (type === 'inn') return inn(object);
    if (type === 'elder') return elder();
    if (type === 'spring') {
        rest(state);
        showStatus();
        sound.sfx('power');
        return say('きよらかな いずみだ。\nHP と MP が ぜんぶ かいふくした！');
    }
    if (type === 'chest') {
        const prize = openChest(state, object);
        if (!prize) return say('からっぽだ。');
        sound.sfx('clear');
        showStatus();
        await say(`たからばこを あけた！\n${prize}を てにいれた！`);
        if (object.id === 'bell') await say('りーん… すずの ねが きたの とうへ ひびいていく。');
        return;
    }
    if (type === 'boss') {
        await say(...object.lines);
        await fight(object.monster);
    }
}

const popText = (text, color, y = SIZE * 0.45) => fx.texts.push({ x: SIZE / 2 + (Math.random() - 0.5) * 30, y, text, color, life: 1.2 });

async function play(entry) {
    const { name } = battle;
    const scenes = {
        guard: () => 'みを まもっている。',
        run: () => 'うまく にげきった！',
        runFail: () => 'にげられない！',
        item: () => { sound.sfx('power'); return `${ITEMS[entry.id].name}を つかった！\n${entry.gain} かいふくした。`; },
        heal: () => { sound.sfx('power'); return `いやしの まほう！\nHP が ${entry.gain} かいふくした。`; },
        spell: () => {
            sound.sfx('boom');
            Object.assign(fx, { hurt: 0.5, flash: 0.7, flashColor: entry.id === 'fire' ? '#ff9a3d' : '#ffe14a' });
            popText(entry.amount, '#ffd84a');
            return `${SPELLS[entry.id].name}！ ${entry.amount} の ダメージ！${entry.weak ? '\nよわてんに あたった！' : ''}`;
        },
        attack: () => {
            sound.sfx('hit');
            fx.hurt = 0.4;
            popText(entry.amount, entry.critical ? '#ff6b7a' : '#ffffff');
            return `${entry.critical ? 'かいしんの いちげき！\n' : 'こうげき！ '}${entry.amount} の ダメージ！`;
        },
        charge: () => { sound.sfx('dig'); return `${name}は ちからを ためている…！\n（つぎの こうげきに ちゅうい）`; },
        hurt: () => {
            sound.sfx(entry.big ? 'boom' : 'hit');
            Object.assign(fx, { lunge: 1, flash: entry.big ? 0.9 : 0.4, flashColor: '#e5484d' });
            return `${name}の ${entry.big ? 'おおわざ' : 'こうげき'}！\n${entry.amount} の ダメージを うけた。`;
        },
        win: () => {
            sound.sfx('clear');
            fx.fade = 1;
            return `${name}を たおした！${entry.exp ? `\nけいけんち ${entry.exp} と ${entry.gold}G を てにいれた。` : ''}`;
        },
        level: () => { sound.sfx('power'); return `レベル ${entry.lv} に あがった！${entry.spell ? `\n「${entry.spell}」を おぼえた！` : ''}`; },
        lose: () => { sound.sfx('over'); return 'めのまえが まっくらに なった…'; },
    };
    const text = scenes[entry.type]();
    showStatus();
    if (entry.type === 'win' || entry.type === 'level' || entry.type === 'lose') return say(text);
    show(text);
    await wait(LOG_MS);
}

async function command() {
    for (;;) {
        const type = await choose(battle.charged ? `${battle.name}は ちからを ためている！` : 'どうする？', [
            { id: 'attack', label: 'たたかう' },
            { id: 'guard', label: 'まもる' },
            { id: 'spell', label: 'まほう', disabled: !knownSpells(state).length },
            { id: 'item', label: 'どうぐ' },
            { id: 'run', label: 'にげる', disabled: battle.boss },
        ]);
        if (type !== 'spell' && type !== 'item') return { type };
        const id = await choose(type === 'spell' ? 'どの まほうを つかう？' : 'どれを つかう？', [...(type === 'spell' ? spellOptions() : itemOptions()), BACK]);
        if (id !== 'back') return { type, id };
    }
}

async function fight(id) {
    battle = createBattle(id);
    Object.assign(fx, { hurt: 0, fade: 0, lunge: 0, flash: 1, flashColor: '#ffffff', texts: [] });
    sound.play(SONGS.battle);
    show(`${battle.name}が あらわれた！`);
    await wait(LOG_MS);
    while (!battle.result) for (const entry of battleTurn(state, battle, await command())) await play(entry);
    const { result } = battle;
    battle = null;
    if (result === 'lose') {
        goHome(state);
        playMapSong();
        showStatus();
        await say('むらの ひとが たすけてくれた。\nおかねが はんぶんに なってしまった…');
    } else if (id === 'yumekui') await ending();
    else playMapSong();
}

async function ending() {
    goHome(Object.assign(state, { gold: state.gold * 2 }));
    save();
    fx.flash = 1;
    sound.play(SONGS.village);
    showStatus();
    await say('ゆめくいは きえ、とうに あさひが さしこんだ。', 'むらの みんなが つぎつぎに めを さます。\n「おはよう！」', `ちいさな ゆうしゃは レベル ${state.lv}。\nその なは ながく かたりつがれた…`);
    toast('おしまい');
    await say('あそんでくれて ありがとう！\nこのあとも ぼうけんを つづけられるよ。');
}

const playMapSong = () => sound.play(SONGS[MAPS[state.map].song]);

function tryStep(dir) {
    const result = walk(state, dir);
    if (result.type === 'moved' || result.type === 'battle') {
        moving = { dir, t: 0, battle: result.monster };
        return;
    }
    path = [];
    if (result.type === 'warp') {
        fx.flash = 1;
        fx.flashColor = '#0d0a20';
        sound.sfx('place');
        toast(MAPS[state.map].name);
        playMapSong();
        save();
    } else if (result.type === 'object') run(() => touch(result.object));
    else if (result.type === 'locked') run(() => say('とびらは かたく とざされている。\n「めざめの すず」が いるようだ。'));
}

function update(dt) {
    if (moving) {
        moving.t += dt / STEP_SEC;
        if (moving.t < 1) return;
        const { battle: monster } = moving;
        moving = null;
        if (monster) {
            heldKeys.length = 0;
            menuWanted = false;
            run(() => fight(monster));
            return;
        }
    }
    if (busy) return;
    if (menuWanted) {
        menuWanted = false;
        run(menu);
        return;
    }
    const dir = heldKeys.at(-1) ?? path.shift();
    if (dir) tryStep(dir);
}

function render() {
    const scale = canvas.width / SIZE;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (battle) return drawBattle(ctx, battle, battle.id === 'yumekui' ? 'top' : MAPS[state.map].zone(state.y), fx, clock);
    camera = drawMap(ctx, state, moving, clock);
    if (path.length) {
        let { x, y } = state;
        for (const dir of path) {
            x += DIRS[dir][0];
            y += DIRS[dir][1];
        }
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect((x - camera.x) * T + 3, (y - camera.y) * T + 3, T - 6, T - 6);
    }
    if (fx.flash > 0) {
        ctx.globalAlpha = Math.min(1, fx.flash);
        ctx.fillStyle = fx.flashColor;
        ctx.fillRect(0, 0, SIZE, SIZE);
        ctx.globalAlpha = 1;
    }
}

let last = performance.now();
function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    clock += dt;
    for (const key of ['hurt', 'fade', 'lunge', 'flash']) fx[key] = Math.max(0, fx[key] - dt * (key === 'hurt' ? 1 : 2.2));
    for (const text of fx.texts) text.life -= dt * 1.3;
    fx.texts = fx.texts.filter((text) => text.life > 0);
    update(dt);
    render();
    requestAnimationFrame(frame);
}

function resize() {
    const rect = ui.box.getBoundingClientRect();
    const size = Math.max(1, Math.min(rect.width, rect.height));
    canvas.style.width = canvas.style.height = `${size}px`;
    canvas.width = canvas.height = Math.round(size * Math.min(devicePixelRatio || 1, 2));
}

canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (advanceText) return advanceText();
    if (busy) return;
    const rect = canvas.getBoundingClientRect();
    const goal = { x: Math.floor(((e.clientX - rect.left) / rect.width) * VIEW + camera.x), y: Math.floor(((e.clientY - rect.top) / rect.height) * VIEW + camera.y) };
    path = findPath(state, goal);
});
ui.talk.addEventListener('click', () => advanceText?.());
addEventListener('keydown', (e) => {
    if (!ui.overlay.hidden) return;
    sound.unlock();
    if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) return e.preventDefault();
    if (advanceText && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        advanceText();
        return;
    }
    const dir = KEY_DIRS[e.code];
    if (!dir) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!busy) {
        path = [];
        heldKeys.push(dir);
        return;
    }
    const buttons = [...ui.choices.querySelectorAll('button:not(:disabled)')];
    const index = buttons.indexOf(document.activeElement);
    const move = dir === 'left' || dir === 'up' ? -1 : 1;
    buttons[(index + move + buttons.length) % buttons.length]?.focus();
});
addEventListener('keyup', (e) => {
    const index = heldKeys.lastIndexOf(KEY_DIRS[e.code]);
    if (index >= 0) heldKeys.splice(index, 1);
});
addEventListener('pointerdown', () => {
    if (ui.overlay.hidden) sound.unlock();
});
addEventListener('blur', () => { heldKeys.length = 0; });
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
    if (!ui.overlay.hidden) return;
    if (document.hidden) sound.stop();
    else sound.play();
});

const showSound = () => ui.sound.setAttribute('aria-pressed', String(soundOn));
ui.sound.addEventListener('click', () => {
    soundOn = !soundOn;
    store.set(SOUND_KEY, soundOn ? '1' : '0');
    sound.unlock();
    sound.setOn(soundOn);
    showSound();
});

function begin(fresh) {
    if (fresh) state = createState();
    sound.unlock();
    sound.sfx('start');
    ui.overlay.hidden = true;
    busy = false;
    playMapSong();
    showStatus();
    showField();
    toast(MAPS[state.map].name);
    save();
}

const hasSave = store.get(SAVE_KEY) !== null && load() !== null;
ui.start.textContent = hasSave ? 'つづきから' : 'はじめる';
ui.fresh.hidden = !hasSave;
ui.start.addEventListener('click', () => begin(!hasSave));
// 確認を挟まないと、「つづきから」の隣のボタンを押し間違えただけで記録が消える
ui.fresh.addEventListener('click', () => {
    if (ui.fresh.dataset.armed) return begin(true);
    ui.fresh.dataset.armed = '1';
    ui.fresh.textContent = 'きろくを けして はじめる？';
});

const hero = document.querySelector('.hero').getContext('2d');
sprites.hero(hero, 24, 20, 72);
sprites.puni(hero, 116, 48, 44);
sprites.yumekui(hero, 180, 0, 96);

showSound();
showStatus();
new ResizeObserver(resize).observe(ui.box);
resize();
requestAnimationFrame(frame);
