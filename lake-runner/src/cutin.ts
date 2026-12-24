import type { Stage } from './course';
import type { createSting } from './sting';

const HOLD_MS = 1350;
const SLAM_MS = 130;

const STAR = '<svg class="star" viewBox="284 -16 132 132"><path fill="#eaf1f8" stroke="#d3172a" stroke-width="5" fill-rule="evenodd" d="M339.1 -12.0Q360.0 3.0 367.4 17.3L412.0 39.1Q397.0 60.0 382.7 67.4L360.9 112.0Q340.0 97.0 332.6 82.7L288.0 60.9Q303.0 40.0 317.3 32.6L339.1 -12.0ZM333 50a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z"/></svg>';

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const painted = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
const ended = (els: Iterable<Element>) => Promise.all([...els].flatMap((el) => el.getAnimations()).map((a) => a.finished));

function faceOf(stage: Stage) {
    const [no, ...name] = stage.name.split(' ');
    return `<div class="face"><i class="rays"></i><span class="ghost">${no}</span><div class="caption">
        <b class="no${no.length > 3 ? ' long' : ''}">${no}<small>STAGE</small></b>
        <span class="name"><em>${name.join(' ')}</em></span>
        <span class="facts"><em>せいげん ${stage.time}びょう</em><em>しょうがい ${stage.sections.length}こ</em></span>
    </div></div>`;
}

/** 帯で 画面を おおい、ステージ名を 見せ、刀で 斬りひらく。covered は 画面が 完全に かくれた ときに 呼ばれる */
export async function playCutin(root: HTMLElement, sting: ReturnType<typeof createSting>, stage: Stage, covered: () => void) {
    const face = faceOf(stage);
    // 斬られた 上下が 別々に 動くので、同じ 絵を 2枚 重ねて それぞれ 半分だけ 見せる
    root.innerHTML = `<div class="bands"><i></i><i></i><i></i></div>${STAR}<div class="half top">${face}</div><div class="half bottom">${face}</div><i class="blade"></i>`;
    root.className = 'wipe';
    root.hidden = false;
    sting.whoosh();
    await ended(root.querySelectorAll('.bands, .bands i'));

    covered();
    // ステージの 組み立てで 描画が 止まる あいだに 題字の 動きが 始まると、途中から 見えてしまう
    await painted();
    root.className = 'show';

    const skip = new AbortController();
    const skipped = new Promise<void>((done) => {
        root.addEventListener('pointerdown', () => done(), { signal: skip.signal });
        addEventListener('keydown', (e) => { if (!e.repeat) done(); }, { signal: skip.signal });
    });
    const slam = setTimeout(() => sting.slam(), SLAM_MS);
    await Promise.race([sleep(HOLD_MS), skipped]);
    skip.abort();
    clearTimeout(slam);

    root.className = 'show cut';
    sting.slash();
    await ended(root.querySelectorAll('.blade'));
    return async () => {
        root.className = 'show cut open';
        await ended(root.querySelectorAll('.half'));
        root.hidden = true;
        root.replaceChildren();
    };
}
