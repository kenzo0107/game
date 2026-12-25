import '../../shared/audio-session.js';
import '../../shared/no-zoom.js';
import { createChiptune } from '../../shared/chiptune.js';
import { store } from '../../shared/store.js';
import './style.css';
import { STAGES } from './course';
import logo from './logo.svg?raw';
import { rankSvg } from './rank';
import { playCutin } from './cutin';
import { createFlick } from './flick';
import { cancelCharge, createPractice, createWorld, promptOf, sectionOf, stageOf, step, usesGrip } from './logic';
import type { Button, GameEvent, World } from './logic';
import { createMusic } from './music';
import { PSYCH_SEC, SHOUT_AT, SLAPS, STRETCH_SEC } from './opening';
import { DEBUG_HASH, practiceHash, routeOf } from './route';
import { Runner } from './runner';
import { Scene } from './scene';
import { createSting } from './sting';
import { createVoice } from './voice';

const TICK = 1 / 60;
const SLOW = 0.4;
const SLOW_SEC = 0.6;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const number = (key: string) => Number(store.get(key, '0')) || 0;

let sound = store.get('lake-runner-sound', '1') === '1';
const audio = createChiptune({ on: sound, volume: 2.5 });
const music = createMusic(sound);
const voice = createVoice(sound);
const sting = createSting(sound);
let world: World = createWorld();
let mode: 'title' | 'opening' | 'cutin' | 'play' | 'pause' | 'end' = 'title';
let pressed: Button[] = [];
let flicked: Button[] = [];
let openUrl = () => {};
let unlocked = false;
let leftDuringCutin = false;
const held: Record<Button, Set<string>> = { A: new Set(), B: new Set() };
const pads: Record<Button, HTMLElement> = { A: $('a'), B: $('b') };

function press(button: Button, source: string) {
    if (mode !== 'play' || held[button].has(source)) return;
    held[button].add(source);
    pressed.push(button);
    pads[button].classList.add('down');
}

function release(button: Button, source: string) {
    held[button].delete(source);
    if (!held[button].size) pads[button].classList.remove('down');
}

function releaseAll() {
    for (const button of ['A', 'B'] as const) for (const source of [...held[button]]) release(button, source);
    pressed = [];
    flicked = [];
}

for (const button of ['A', 'B'] as const) {
    const pad = pads[button];
    const trails = new Map<number, ReturnType<typeof createFlick>>();
    const touch = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY, at: e.timeStamp });
    const trace = (e: PointerEvent) => { if (mode === 'play' && trails.get(e.pointerId)?.(touch(e))) flicked.push(button); };
    pad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        pad.setPointerCapture(e.pointerId);
        trails.set(e.pointerId, createFlick(touch(e)));
        press(button, `p${e.pointerId}`);
    });
    pad.addEventListener('pointermove', trace);
    // すばやい フリックは move が とどかず、はなした 位置だけで わかる ことが ある
    pad.addEventListener('pointerup', trace);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pad.addEventListener(type, (e) => {
        trails.delete(e.pointerId);
        release(button, `p${e.pointerId}`);
    });
}

const KEYS: Record<string, Button> = { KeyA: 'A', ArrowLeft: 'A', KeyB: 'B', ArrowRight: 'B' };
addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') return mode === 'play' ? pause() : mode === 'pause' ? resume() : undefined;
    if (e.code === 'ArrowUp' && mode === 'play') flicked.push(...(['A', 'B'] as const).filter((button) => held[button].size));
    if (KEYS[e.code]) press(KEYS[e.code], e.code);
});
addEventListener('keyup', (e) => { if (KEYS[e.code]) release(KEYS[e.code], e.code); });
addEventListener('blur', leave);
addEventListener('focus', () => { if (mode === 'opening') leftDuringCutin = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());

type Choice = [string | Node, () => void];

function metal(text: string) {
    const label = document.createElement('span');
    label.className = 'metal';
    label.textContent = text;
    return label;
}

function stageLabel(name: string) {
    const [rank, ...rest] = name.split(' ');
    const badge = document.createElement('span');
    badge.className = 'rank';
    badge.role = 'img';
    badge.ariaLabel = rank;
    badge.innerHTML = rankSvg(rank);
    const label = document.createDocumentFragment();
    label.append(badge, metal(rest.join(' ')));
    return label;
}

function choiceButton([label, run]: Choice) {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(label);
    button.onclick = () => {
        unlock();
        run();
    };
    return button;
}

function unlock() {
    unlocked = true;
    audio.unlock();
    music.unlock();
    voice.unlock();
    sting.unlock();
}

function navigate(hash: string) {
    // おなじ ハッシュを 入れなおしても hashchange は おきない
    if (location.hash === hash) openUrl();
    else location.hash = hash;
}

function route(scene: Scene) {
    // カットインは とちゅうで やめられず、おわると 本編が はじまって しまう
    if (mode === 'cutin') return location.reload();
    const next = routeOf(location.hash);
    if (next.to === 'practice') return practice(scene, next.stage, next.index);
    if (next.to === 'debug') return debug();
    music.stop();
    title(scene);
}

function panel(title: string, lead: string, choices: Choice[]) {
    releaseAll();
    $('choices').className = '';
    $('panel').className = '';
    $('title').textContent = title;
    $('lead').textContent = lead;
    $('choices').replaceChildren(...choices.map(choiceButton));
    const score = document.createElement('b');
    score.textContent = String(number('lake-runner-best'));
    $('best').replaceChildren('ハイスコア', score);
    $('panel').inert = false;
    $('panel').hidden = false;
}

function warmUp(scene: Scene) {
    mode = 'opening';
    leftDuringCutin = false;
    Object.assign(world.body, { pose: 'stretch', since: 0 });
    scene.setStage(world);
    $('panel').hidden = true;
}

function warming(scene: Scene, dt: number) {
    const { body } = world;
    const from = body.since;
    body.since += dt;
    if (mode !== 'opening') return;
    if (body.pose === 'stretch') {
        if (body.since >= STRETCH_SEC) Object.assign(body, { pose: 'psych', since: 0 });
        return;
    }
    const passed = (at: number) => from < at && body.since >= at;
    if (SLAPS.some(passed)) audio.sfx('place');
    if (passed(SHOUT_AT)) {
        $('shout').textContent = 'これから やるぞー！';
        voice.shout();
        sting.slam();
    }
    if (body.since >= PSYCH_SEC) void start(scene, 0);
}

async function start(scene: Scene, stage: number, score = 0) {
    if (mode === 'cutin') return;
    if (mode !== 'opening') leftDuringCutin = false;
    mode = 'cutin';
    releaseAll();
    $('panel').inert = true;
    const open = await playCutin($('cutin'), sting, STAGES[stage], () => load(scene, createWorld(stage, Math.random, score)));
    run();
    if (leftDuringCutin) pause();
    await open();
}

function practice(scene: Scene, stage: number, index: number) {
    load(scene, createPractice(stage, index));
    audio.sfx('start');
    run();
}

function load(scene: Scene, next: World) {
    world = next;
    scene.setStage(world);
    $('shout').textContent = '';
    $('panel').hidden = true;
    $('hud').hidden = true;
}

function run() {
    mode = 'play';
    releaseAll();
    $('hud').hidden = false;
    $('rate').className = '';
    drawHud();
    void music.play();
}

function pause() {
    if (mode !== 'play') return;
    mode = 'pause';
    cancelCharge(world);
    music.pause();
    panel('ひとやすみ', stageOf(world).name, [['つづける', resume], ...(world.practice ? [['しょうがいを えらぶ', () => navigate(DEBUG_HASH)] as Choice] : []), ['タイトルへ', () => navigate('')]]);
}

function leave() {
    if (mode !== 'cutin' && mode !== 'opening') return pause();
    leftDuringCutin = true;
    music.pause();
}

function resume() {
    mode = 'play';
    $('panel').hidden = true;
    void music.play();
}

function title(scene: Scene) {
    mode = 'title';
    world = createWorld();
    world.wait = 0;
    scene.setStage(world);
    $('hud').hidden = true;
    const open = Math.min(number('lake-runner-open'), STAGES.length - 1);
    panel('SHINOBI', '', [
        ...STAGES.slice(0, open + 1).map((s, i): Choice => [stageLabel(s.name), () => i === 0 ? warmUp(scene) : void start(scene, i)]),
        [metal('デバッグ モード'), () => navigate(DEBUG_HASH)],
    ]);
    $('panel').className = 'opening';
}

function debug() {
    mode = 'title';
    music.stop();
    $('hud').hidden = true;
    panel('デバッグ モード', 'えらんだ しょうがいだけを、なんどでも くりかえせる。\nライフと じかんは へらない。', [['タイトルへ', () => navigate('')]]);
    $('choices').append(...STAGES.map((stage, i) => {
        const group = document.createElement('section');
        const heading = document.createElement('h2');
        heading.append(stageLabel(stage.name));
        group.append(heading, ...stage.sections.map((sec, index) => choiceButton([sec.name, () => navigate(practiceHash(i, index))])));
        return group;
    }));
    $('choices').className = 'list';
}

function finish(scene: Scene, cleared: boolean) {
    mode = 'end';
    music.stop();
    audio.sfx(cleared ? 'clear' : 'over');
    if (world.score > number('lake-runner-best')) store.set('lake-runner-best', world.score);
    const { stage, score } = world;
    if (cleared) panel('ぜんぶ クリア！', `みずうみを わたりきった！\nスコア ${score}`, [['タイトルへ', () => title(scene)]]);
    else panel('ざんねん…', `${stageOf(world).name}\nスコア ${score}`, [['この ステージから もういちど', () => void start(scene, stage)], ['タイトルへ', () => title(scene)]]);
}

function flash(text: string, just = false) {
    const rate = $('rate');
    rate.textContent = text;
    rate.className = '';
    void rate.offsetWidth;
    rate.className = just ? 'show just' : 'show';
}

function react(scene: Scene, event: GameEvent) {
    switch (event.type) {
        case 'go': flash('スタート！'); return audio.sfx('power');
        case 'jump': voice.shout(); return audio.sfx('bounce');
        case 'land': return audio.sfx('place');
        case 'grab': return audio.sfx('clink');
        case 'latch': return sting.clang();
        case 'step': return audio.sfx('crumb');
        case 'slip': return audio.sfx('dig');
        case 'slide': flash('とどかない！'); return audio.sfx('miss');
        case 'ungripped': flash('つかめない！'); return audio.sfx('miss');
        case 'skid': flash('つるっ！'); return audio.sfx('miss');
        case 'bump': return audio.sfx('hit');
        case 'knock': flash('ドン！'); return audio.sfx('hit');
        case 'splash':
            scene.splash(world.body.x, world.body.z);
            flash('ドボン！');
            return audio.sfx('boom');
        case 'passed': flash('せいこう！', true); return audio.sfx('score');
        case 'timeup': flash('じかんぎれ'); return audio.sfx('miss');
        case 'rate':
            flash(event.just ? 'JUST!' : 'グッド', event.just);
            return audio.sfx(event.just ? 'score' : 'pick');
        case 'clear':
            flash(`クリア！ +${event.bonus}`, true);
            store.set('lake-runner-open', Math.max(number('lake-runner-open'), Math.min(world.stage + 1, STAGES.length - 1)));
            return audio.sfx('clear');
    }
}

function drawGuide(text: string) {
    const guide = $('text');
    if (guide.textContent === text) return;
    guide.replaceChildren(...text.split(/([AB])/).map((part) => {
        if (part !== 'A' && part !== 'B') return part;
        const key = document.createElement('b');
        key.className = part.toLowerCase();
        key.textContent = part;
        return key;
    }));
}

function drawArea(name: string) {
    // 毎フレーム 入れなおすと、文字が 同じでも 影の filter が 描きなおされて 重い
    if ($('area').textContent !== name) $('area').textContent = name;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let filled = { at: 0, heat: -1 };
function drawFill(at: number, from: number, heat = -1) {
    const gauge = $('gauge');
    const last = filled;
    filled = { at, heat };
    gauge.dataset.heat = String(heat);
    gauge.classList.toggle('full', heat >= 0 && at >= from);
    if (heat < 0 || calm.matches) return;
    const fill = gauge.querySelector<HTMLElement>('.fill')!;
    if (at - last.at > 0.03) fill.animate([{ boxShadow: 'inset 0 0 0 24px #ffffff73' }, { boxShadow: 'inset 0 0 0 24px #fff0' }], 160);
    if (heat > Math.max(0, last.heat)) gauge.animate([{ transform: 'scale(1.18, 2)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2, 1.6, .4, 1)' });
}

function drawHud() {
    const prompt = promptOf(world);
    $('time').textContent = world.practice ? '∞' : world.time.toFixed(1);
    $('time').parentElement!.classList.toggle('low', world.time < 10);
    drawArea(world.status === 'ready' ? stageOf(world).name : sectionOf(world)?.name ?? 'ゴールへ！');
    $('lives').textContent = world.practice ? 'デバッグ' : '♥'.repeat(world.lives);
    $('score').textContent = String(world.score);
    $('count').textContent = world.status === 'ready' && world.wait <= 3 ? String(Math.ceil(world.wait)) : '';
    $('grip').hidden = !usesGrip(world);
    $('grip').querySelector('small')!.textContent = sectionOf(world)?.kind === 'swim' ? 'いき' : 'あくりょく';
    $('grip').classList.toggle('low', world.grip < 0.35);
    $('grip').querySelector('b')!.style.transform = `scaleX(${Math.max(0, world.grip)})`;
    drawGuide(prompt?.text ?? '');
    for (const button of ['A', 'B'] as const) {
        const next = prompt?.button === button || prompt?.button === 'AB';
        pads[button].classList.toggle('next', next);
        pads[button].classList.toggle('mash', next && !!prompt?.mash);
        pads[button].classList.toggle('flick', next && !!prompt?.flick);
    }
    const percent = (v: number) => `${Math.max(0, Math.min(1, v)) * 100}%`;
    $('grips').hidden = !prompt?.grips;
    for (const { button, at, from, to, done } of prompt?.grips ?? []) {
        const row = $('grips').querySelector<HTMLElement>(`.${button.toLowerCase()}`)!;
        const [zone, mark] = [...row.children] as HTMLElement[];
        zone.style.left = percent(from);
        zone.style.right = percent(1 - to);
        mark.style.left = percent(at);
        row.classList.toggle('now', prompt?.button === button);
        row.classList.toggle('done', done);
    }
    const gauge = prompt?.gauge;
    $('gauge').hidden = !gauge;
    drawFill(gauge?.at ?? 0, gauge?.from ?? 0, gauge?.heat);
    if (!gauge) return;
    const [good, just, fill, mark] = [...$('gauge').children] as HTMLElement[];
    good.style.left = percent(gauge.from);
    good.style.right = percent(1 - gauge.to);
    just.hidden = gauge.just === undefined;
    just.style.left = percent(gauge.just ?? 1);
    just.style.right = percent(1 - (gauge.justTo ?? gauge.to));
    fill.style.width = percent(gauge.at);
    mark.style.left = percent(gauge.at);
}

function advance(scene: Scene) {
    const input = { a: held.A.size > 0, b: held.B.size > 0, pressed, flicked };
    pressed = [];
    flicked = [];
    for (const event of step(world, input, TICK)) react(scene, event);
    if (world.status === 'over') finish(scene, false);
    else if (world.status === 'done') {
        if (world.stage + 1 < STAGES.length) void start(scene, world.stage + 1, world.score);
        else finish(scene, true);
    }
}

function drawMute() {
    $('mute').textContent = `♪ ${sound ? 'ON' : 'OFF'}`;
    $('mute').setAttribute('aria-pressed', String(sound));
}
$('mute').onclick = () => {
    sound = !sound;
    store.set('lake-runner-sound', sound ? '1' : '0');
    audio.setOn(sound);
    music.setOn(sound);
    voice.setOn(sound);
    sting.setOn(sound);
    drawMute();
};
$('pause').onclick = pause;
$('logo').innerHTML = logo;
drawMute();

async function boot() {
    const scene = new Scene($<HTMLCanvasElement>('view'), await Runner.load(`${import.meta.env.BASE_URL}models/player.glb`));
    openUrl = () => route(scene);
    addEventListener('hashchange', openUrl);
    // URL から じかに れんしゅうが はじまると、音を 出す ゆるしを もらう ボタンを 通らない
    const wake = () => {
        if (unlocked || mode !== 'play') return;
        unlock();
        void music.play();
    };
    for (const type of ['pointerup', 'keydown'] as const) addEventListener(type, wake);
    const skip = () => { if (mode === 'opening') void start(scene, 0); };
    addEventListener('pointerdown', skip);
    addEventListener('keydown', (e) => { if (!e.repeat && !e.metaKey && !e.ctrlKey) skip(); });
    title(scene);
    if (location.hash) openUrl();
    let last = performance.now();
    let debt = 0;
    const frame = (now: number) => {
        requestAnimationFrame(frame);
        // さいしょの コマの now は performance.now() より 前の ことが あり、負の まま わたすと 姿勢の 計算が こわれる
        const real = Math.max(0, Math.min(0.1, (now - last) / 1000));
        last = now;
        const dt = world.phase === 'falling' && world.status === 'play' && world.pt < SLOW_SEC ? real * SLOW : real;
        if (mode === 'play') {
            debt += dt;
            while (debt >= TICK && mode === 'play') {
                debt -= TICK;
                advance(scene);
            }
            drawHud();
        }
        if (world.body.pose === 'stretch' || world.body.pose === 'psych') warming(scene, dt);
        if (mode !== 'pause') scene.render(world, dt);
    };
    requestAnimationFrame(frame);
    if (import.meta.env.DEV) Object.assign(window, { lab: { get world() { return world; }, step, scene, start: (stage: number) => start(scene, stage), practice: (stage: number, index: number) => practice(scene, stage, index), hold: () => { mode = 'end'; }, drawHud } });
}

boot().catch((error: unknown) => {
    console.error(error);
    $('lead').textContent = 'よみこめませんでした。でんぱの よい ところで ひらきなおしてね。';
});
