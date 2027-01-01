import '../../shared/audio-session.js';
import '../../shared/no-zoom.js';
import './style.css';
import { Sfx } from './audio';
import { Bgm } from './bgm';
import { FOOT_NAME, footMarks, GOAL, GRADE_POINTS, actorOf, holdProgress, holdsDribble, passTarget, GUIDE_AFTER_FAILS, scoreOf, GUIDE_EXTRA_TIME, METERS_PER_POWER, aimReach, flickPower, gradeWithScan, guideFor, hasHidden, isDefending, matchOption, missReason, missesRun, passQuality, shotBlocker, shotOutcome, starsFor, startFacing } from './judge';
import { GRADE_STYLE, drawReview } from './review';
import { DemoPlayer } from './demo';
import { DUEL_LEAD_S, duelRate, judgeTap, strikeAt, tapOffset } from './duel';
import { arrowAvoid, ballAvoid, bubbleAvoid, duelPrompt, fingerAvoid, glancePrompt, placeBubble, promptFor, scanPrompt, type BubblePlace, type Prompt } from './prompt';
import { QUALITIES, qualityOf } from './quality';
import { ACTOR_RING_RADIUS, NOTICE_MARK, Pitch, SIDE_STEP_BALL_PULL_M, TAG_COLORS, TAG_HEIGHT_PX, THROW_BALL_HEIGHT_M, loadPlayerAsset, type PlayerAsset } from './scene';
import { advanceInGoal, enterGoal, netPush, shotHeight, type GoalBall } from './goalNet';
import { DIVE, KICKS, impactOf, kickDirection, passStyleFor, type KickStyle, type StrikeStyle } from './kick';
import { ARRIVAL_SPEED_RATIO, SHOULDER_CHECK, SIDE_ON, backRunDuration, backStepDuration, ballProgress, beforeReaction, bendDuration, bendRun, burstRun, curvePoint, cutPoint, fallHeight, keepClosing, meetsBall, lookBackYaw, motionDuration, receivePass, runOnProgress, shoulderCheckYaw, sideOnPose, sideStepDuration, sideStepTuck, smooth, type RunOn, type Trap, TRAP_S, TRAP_BALL_M, TRAP_CATCH_S, TRAP_CUSHION_S, trapFoot, trapFor, trapPose, trapRunProgress, turnsToRun, touchTurn } from './motion';
import { termsFor } from './glossary';
import { LESSONS, type Lesson } from './lessons';
import { FAR_FOOT, farFootNote, firstSentence, praiseFor } from './praise';
import { MENU_HASH, stageFromHash, stageHash } from './route';
import { AREAS, STAGES, areaOf, fieldDefenders, lessonPoints, shownPoints, openingPoints, shotOnly, shotPoints } from './stages';
import type { ActionOption, Beat, DecisionRecord, Flick, Grade, PlayerDef, Stage, Vec } from './types';

const STARS_KEY = 'judge-flick-stars';
const MUTED_KEY = 'judge-flick-muted';
const AREA_KEY = 'judge-flick-area';
const QUALITY_KEY = 'judge-flick-quality';
const SLOWMO = 2.4;
const SCAN_HOLD_AT = 0.6;
const GLANCE_HOLD_AT = 0.7;
const GLANCE_TURN_RATE = 9;
const GLANCE_KEEP_S = 0.6;
const DEFAULT_TIME_LIMIT = 8;
/** 残り 時間が この 割合を 切ると、急がせる */
const HURRY_RATIO = 0.35;
const CARRY_SPEED = 7;
/** 動かす 選手の 頭の 上に 浮く 三角の 高さ */
const POINTER_TOP_M = 5;
const OPENING_RUN_S = 1.6;
const PRESS_RUN_S = 1.1;
const KICKOFF_SPEED = 16;
const MIN_PASS_SPEED = 11;
const MAX_PASS_SPEED = 30;
/** トラップの 向きは ボールが 足元に 着く 前に 決めるので、届く 手前から ゆっくり 転がして 待つ */
const TRAP_WAIT_M = { from: 3, to: 1.2 };
const TRAP_WAIT_SPEED = 1.2;
const HEADER_WAIT_SPEED = 0.6;
const HEADER_ARC_M = 1.6;
/** 飛びこんでから 頭に 当たった 直後までは 1秒も なく、そのままの 速さでは 何が 起きたか 見えない */
const DIVE_SLOWMO = { rate: 0.4, untilS: 0.12 };
const SUPPORT_RUN_SPEED = 6;
const SUPPORT_PASS_SPEED = 14;
/** 走り続ける FW が 追いつける 中で、CB に 戻られない 速さ */
const THROUGH_PASS_SPEED = 16;
/** ひきつけた 相手を 見せて おく 時間と、そこから 次に 動かす 選手へ カメラが 移る 時間 */
const DRAWN_SHOW_S = 1.8;
const DRAWN_RETURN_S = 0.9;
/** トラップの 向きに 気づいた 相手が、「！」を 出してから 走り出すまで */
const NOTICE_S = 0.45;
/** 頭の 上の「！」が 画面 上の 見出しに かくれないよう、相手の 奥に 空ける 広さ */
const NOTICE_HEADROOM_M = 9;
/** 素材の Roll は踏み切りから 0.25 秒ほどで体が最も伸びる。ボールが届く瞬間に手が伸びるよう、その分だけ早く跳ばせる */
const KEEPER_DIVE_LEAD_S = 0.25;
const LOOK_SWIPE_PX = 30;
const TAP_PX = 15;
const RESULT_DELAY_MS = 1400;
const GOAL_RESULT_DELAY_MS = 2600;
const HIGHLIGHT_ROW_MS = 750;
const STAR_FIRST_MS = 650;
const STAR_STEP_MS = 420;
const STAR_POINTS = '50,5 62,37 96,38 69,59 79,93 50,73 21,93 31,59 4,38 38,37';
const HIGHLIGHT_STAMP_MS = 320;
const HIGHLIGHT_FINAL_MS = 2800;
/** 指は止めたつもりでも少し震えるため、この幅までの動きは止まっているとみなす */
const HOLD_SLOP_PX = 8;
/** 矢印の根元から先端までの長さ。ここを引いて、先端がボールの届く所に来るようにする */
const ARROW_TIP_EXTRA_M = 2.6;
/** ボールを 持つ 選手に 寄せた 相手が 体を 重ねずに 立つ きょり */
const PRESS_GAP_M = 0.9;
/** サイドライン（34m）を ボールが はっきり こえて 見える 所 */
const OUT_X = 36.5;
const OUT_PASS_SPEED = 16;
const OUT_RUN_SPEED = 4;
const LOST_EFFECT = { pressed: '受けたけど 寄せられた', offside: 'オフサイド', rule: 'きまり違反', escaped: '相手に つながれた', out: '外に 出た' } as const;
const SHOT_EFFECT = { goal: 'ゴール！', saved: 'キーパーに 止められた', wide: '外れた', weak: '弱くて 届かなかった', blocked: 'DF に 当たった' } as const;
const SHOT_ADVICE = { saved: 'キーパーの いない ほうの すみを ねらおう', wide: 'ゴールの 中へ なぞろう', weak: 'もう少し 長く なぞって 強く 蹴ろう', blocked: 'DF の いない コースを ねらおう' } as const;
const LOST_HEADLINE = { pressed: '寄せられた！', offside: 'オフサイド！', rule: 'きまり違反！', escaped: '相手に つながれた！', out: '相手の スローイン！' } as const;

type LookSide = 'left' | 'right';

type Phase = 'menu' | 'intro' | 'moving' | 'decide' | 'duel' | 'end';

interface Motion {
  duration: number;
  elapsed: number;
  from: Record<string, Vec>;
  to: Record<string, Vec>;
  ballFrom: Vec;
  ballTo: Vec;
  arc: number;
  heightFrom: number;
  heightTo: number;
  carrier?: string;
  /** carrier が ボールを 止めながら 体の 向きを 変える */
  trap?: Trap;
  /** パスを 足で 止める 選手 */
  receiver?: { id: string; foot: 'left' | 'right'; trapping: boolean; opensTo?: Vec; turn?: Trap };
  curves: Record<string, Vec>;
  onDone: () => void;
  /** 蹴る 足が 当たるまで。elapsed が 0 に なるまで、ボールも 選手も 動き出さない */
  strike?: { windup: number; /** 前の 場面で ボールが 止まった 所。ここから ballFrom へ 寄せる */ ballRest: Vec; restHeight: number; dive: boolean; onHit: () => void };
  /** 練習中は、する ことが 終わるまで この 進みぐあいで 止めて 待つ */
  hold?: { at: number; done: () => boolean };
  /** つぎの 場面へ つなぐ 動き。横へ 飛ぶ キーパーや ボールを 取られる 選手は、短い 動きでも 進む ほうを 向くので 含めない */
  passing?: boolean;
  shoulderChecks?: string[];
  /** ボールを 見たまま、両足で はねる ステップで 動く 選手 */
  backSteps?: string[];
  /** ボールを 見たまま、うしろ向きに 走る 選手 */
  backRuns?: string[];
  sideSteps?: Vec;
  runOn?: RunOn;
  /** 走りを 止めずに パスを 出せるよう、この 動きの 終わりに 足が ボールへ 当たるように 蹴り始める */
  windsUp?: { id: string; style: KickStyle; dir: Vec | null; started: boolean };
}

interface Shot {
  points: Vec[];
  overview: { actor: Vec; points: Vec[] };
}

/** ボールを 見たまま、フリックした 側へ 体を 開いて 下がる 選手 */
interface SideOn {
  id: string;
  /** 左右の それぞれで、目の はしに 入れる 相手 */
  watched: Record<LookSide, string[]>;
  seen: Set<LookSide>;
  turn: number;
  turnTo: number;
  sight: number;
  sightTo: number;
  /** 両側を 見終えて から、ボールへ まっすぐ 向き直るまでの 残り */
  squareIn: number;
  closing: boolean;
  waits: boolean;
}

interface Duel {
  option: ActionOption;
  rival: string;
  next: Beat;
  /** 仕かけた ときの 位置。動いた あとに 記録するので とっておく */
  origin: Record<string, Vec>;
  /** ねらう しゅん間の Motion.elapsed */
  strikeS: number;
  forgiving: boolean;
  lunged: boolean;
  called: boolean;
}

/** 通り道の 点の 間かく。足あとの ように 1歩ずつ 並ぶ */
const TRAIL_STEP_M = 0.9;

const COVERED_SETTLE_MS = 1000;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const lerp = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
/** 近い 足で 止めた ボールが こぼれる きょり。遠くまで 動かすと、足で 止めた ようには 見えない */
const FOOT_LOST_M = 1;
const traps = (beat: Beat) => beat.options.some((o) => o.kind === 'touch');
/** ボールが 届く 前に 判断する 場面で、ボールが 向かって くる 先 */
/** 選ぶ あいだ、ボールが まだ 足元に 着いて いない 場面 */
const incoming = (beat: Beat) => traps(beat) || beat.header === true || beat.oneTouch === true;
const meetingPoint = (beat: Beat, receiver: Vec): Vec => (beat.header ? { x: receiver.x, y: receiver.y + DIVE.reach } : receiver);
const norm = (v: Vec): Vec => {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
};
const voicePitch = (id: string) => 0.85 + ([...id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 31) / 100;

function loadStars(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STARS_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

class Game {
  private readonly pitch: Pitch;
  private readonly sfx = new Sfx();
  private readonly bgm = new Bgm(() => this.sfx.ctx(), {
    intro: `${import.meta.env.BASE_URL}music/battle-intro.mp3`,
    loop: `${import.meta.env.BASE_URL}music/battle-loop.mp3`,
  });
  private stage: Stage = STAGES[0];
  private beat: Beat = Object.values(STAGES[0].beats)[0];
  private positions: Record<string, Vec> = {};
  private facing: Record<string, Vec> = {};
  private phase: Phase = 'menu';
  private covered = false;
  private coveredAt = 0;
  private motion: Motion | null = null;
  private duel: Duel | null = null;
  private nextKick: { id: string; style: StrikeStyle; power: number } | null = null;
  private goalBall: GoalBall | null = null;
  private records: DecisionRecord[] = [];
  private trailFrom: Record<string, Vec> = {};
  /** 守りの 走りは ボールから 遠い ところで 起きるので、走り終わるまで 画面に 入れておく 位置 */
  private runFocus: Vec[] = [];
  /** 判断の 前に、カメラを 向けて おく ところ */
  private cameraShot: Shot | null = null;
  /** パスに 気づかず、蹴られた あとも ボールを 見ない 味方 */
  private unaware: string | null = null;
  private starTimers: number[] = [];
  private endTimers: number[] = [];
  private prompt: Prompt | null = null;
  private bubblePlace: BubblePlace | null = null;
  /** なぞっている 矢印。null の あいだは なぞっていない */
  private aiming: { dir: Vec; length: number } | null = null;
  private readonly demo = new DemoPlayer($<HTMLCanvasElement>('demo'), $('demoSay'));
  private sideOn: SideOn | null = null;
  /** 止めた あと、場面が 選ぶ 時間に 移っても つづく 向き直り */
  private turning: { trap: Trap; sinceTouch: number } | null = null;
  private looked = new Set<LookSide>();
  private timeLeft = 0;
  private closing: { from: Record<string, Vec>; elapsed: number; alerted: boolean } | null = null;
  /** まだ クリアしていない ステージ。説明を 読みながら 進められるよう 時間制限を つけない */
  private practice = false;
  private lastTickSecond = -1;
  private pointer: { x: number; y: number; id: number; lastX: number; lastY: number; stillSince: number; dribble: boolean } | null = null;
  private lastFrame = performance.now();
  private readonly fails = new Map<string, number>();

  constructor(playerAsset: PlayerAsset | null) {
    const canvas = $<HTMLCanvasElement>('pitch');
    this.pitch = new Pitch(canvas, playerAsset, qualityOf(localStorage.getItem(QUALITY_KEY)));
    this.renderQuality();
    this.sfx.muted = localStorage.getItem(MUTED_KEY) === '1';
    // 音は利用者の操作から始めないとブラウザに止められるため、最初に触れたときに流し始める
    addEventListener('pointerdown', () => {
      if (!this.sfx.muted) void this.bgm.start();
    });
    this.renderMute();
    addEventListener('resize', () => {
      this.pitch.resize();
      this.coveredAt = performance.now();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.coveredAt = performance.now();
    });
    this.pitch.resize();
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', () => this.cancelPointer());
    $('mute').addEventListener('click', () => {
      this.sfx.muted = !this.sfx.muted;
      localStorage.setItem(MUTED_KEY, this.sfx.muted ? '1' : '0');
      if (this.sfx.muted) this.bgm.stop();
      else void this.bgm.start();
      this.renderMute();
    });
    $('quit').addEventListener('click', () => this.navigate(MENU_HASH));
    $('intro').addEventListener('click', (e) => {
      if (this.phase !== 'intro' || (e.target as HTMLElement).closest('#introMore')) return;
      this.kickoff();
    });
    $('retry').addEventListener('click', () => this.startStage(this.stage));
    $('next').addEventListener('click', () => {
      const next = this.nextStage();
      if (next) this.navigate(stageHash(next));
    });
    $('menuBtn').addEventListener('click', () => this.navigate(MENU_HASH));
    addEventListener('hashchange', () => this.openFromUrl());
    this.startStage(STAGES[0], false);
    this.openFromUrl();
    requestAnimationFrame((t) => this.frame(t));
  }

  private navigate(hash: string): void {
    // 同じ ハッシュを 入れ直しても hashchange は 起きないので、自分で 開く
    if (location.hash === hash) this.openFromUrl();
    else location.hash = hash;
  }

  private openFromUrl(): void {
    this.stopEnding();
    const stage = stageFromHash(location.hash);
    if (!stage) return this.showMenu();
    localStorage.setItem(AREA_KEY, areaOf(stage).id);
    this.startStage(stage);
  }

  private stopEnding(): void {
    this.endTimers.forEach(clearTimeout);
    this.endTimers = [];
    $('highlight').onclick = null;
  }

  private nextStage(): Stage | undefined {
    const { stages } = areaOf(this.stage);
    return stages[stages.indexOf(this.stage) + 1];
  }

  private get guided(): boolean {
    return (this.fails.get(this.stage.id) ?? 0) >= GUIDE_AFTER_FAILS;
  }

  private timeLimit(): number {
    return (this.beat.timeLimit ?? DEFAULT_TIME_LIMIT) + (this.guided ? GUIDE_EXTRA_TIME : 0);
  }

  private renderMute(): void {
    $('mute').textContent = this.sfx.muted ? '🔇' : '🔊';
  }

  private renderQuality(): void {
    const current = qualityOf(localStorage.getItem(QUALITY_KEY));
    $('qualityChoices').replaceChildren(
      ...QUALITIES.map((quality) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'quality-choice';
        button.textContent = quality.name;
        button.setAttribute('aria-pressed', String(quality === current));
        button.addEventListener('click', () => {
          localStorage.setItem(QUALITY_KEY, quality.id);
          this.pitch.setQuality(quality);
          this.coveredAt = performance.now();
          this.renderQuality();
        });
        return button;
      }),
    );
    $('qualityNote').textContent = current.note;
  }

  private show(panel: 'menu' | 'intro' | 'highlight' | 'result' | null): void {
    for (const id of ['menu', 'intro', 'highlight', 'result']) $(id).hidden = id !== panel;
    this.covered = panel === 'menu' || panel === 'highlight' || panel === 'result';
    this.coveredAt = performance.now();
    $('hud').hidden = this.covered;
  }

  private showMenu(): void {
    this.phase = 'menu';
    this.pitch.showSight(null);
    this.setPrompt(null);
    this.motion = null;
    this.sideOn = null;
    this.endDuel();
    const stars = loadStars();
    const area = AREAS.find((a) => a.id === localStorage.getItem(AREA_KEY)) ?? AREAS[0];
    $('areaTabs').replaceChildren(
      ...AREAS.map((a) => {
        const tab = document.createElement('button');
        tab.className = 'area-tab';
        tab.classList.toggle('active', a === area);
        const cleared = a.stages.filter((stage) => (stars[stage.id] ?? 0) > 0).length;
        tab.innerHTML = '<strong></strong><small></small>';
        tab.querySelector('strong')!.textContent = a.name;
        tab.querySelector('small')!.textContent = `${cleared} / ${a.stages.length}`;
        tab.addEventListener('click', () => {
          localStorage.setItem(AREA_KEY, a.id);
          this.showMenu();
        });
        return tab;
      }),
    );
    $('areaNote').textContent = area.note;
    const list = $('stageList');
    list.replaceChildren(
      ...area.stages.map((stage, i) => {
        const button = document.createElement('button');
        button.className = 'stage-card';
        const best = stars[stage.id] ?? 0;
        button.innerHTML = `<span class="no">STAGE ${i + 1}</span><strong></strong><small></small><span class="stars">${'★'.repeat(best)}${'☆'.repeat(3 - best)}</span>`;
        button.querySelector('strong')!.textContent = stage.title;
        button.querySelector('small')!.textContent = stage.theme;
        button.addEventListener('click', () => this.navigate(stageHash(stage)));
        return button;
      }),
    );
    this.show('menu');
  }

  private startStage(stage: Stage, showIntro = true): void {
    $('effect').hidden = true;
    this.stage = stage;
    this.practice = (loadStars()[stage.id] ?? 0) === 0;
    this.beat = stage.beats[stage.start];
    this.records = [];
    this.trailFrom = {};
    this.runFocus = [];
    this.cameraShot = this.pressShot(stage);
    this.motion = null;
    this.sideOn = null;
    this.endDuel();
    this.goalBall = null;
    this.looked.clear();
    this.pitch.setStage(stage);
    this.pitch.framing = stage.cones ? 0.72 : 1;
    this.positions = { ...this.beat.positions, ...this.beat.from, ...stage.press?.from };
    this.facing = {};
    for (const p of stage.players) this.pitch.setVisible(p.id, true, true);
    const ballStart = this.positions[stage.kickFrom ?? this.beat.holder];
    this.pitch.ballPos = { ...ballStart };
    this.pitch.ballHeight = this.beat.throwIn ? THROW_BALL_HEIGHT_M : 0;
    this.pitch.setHolder(stage.kickFrom ?? this.beat.holder);
    this.pitch.raiseBall(this.beat.throwIn ? this.beat.holder : null);
    this.placeAll(0, new Set());
    this.pitch.snapCamera();
    this.pitch.showAim(null, null);
    this.pitch.showGuide(null, null);
    $('stageTitle').textContent = stage.title;
    $('caption').textContent = '';
    this.setPrompt(null);
    $('legend').hidden = true;
    this.setTimer(null);
    this.updateCount();
    if (!showIntro) return;
    this.phase = 'intro';
    $('introNo').textContent = `${areaOf(stage).name}  STAGE ${areaOf(stage).stages.indexOf(stage) + 1}`;
    $('introTitle').textContent = stage.title;
    $('missionGoal').textContent = stage.mission.goal;
    $('missionKey').textContent = stage.mission.key;
    $('introTip').textContent = stage.tip;
    $('introWords').replaceChildren(
      ...termsFor(stage).flatMap((term) => {
        const dt = document.createElement('dt');
        dt.textContent = term.word;
        const dd = document.createElement('dd');
        dd.textContent = term.text;
        return [dt, dd];
      }),
    );
    $('introBook').replaceChildren(
      ...stage.book.map((ref) => {
        const li = document.createElement('li');
        const head = document.createElement('b');
        head.textContent = `📖 p.${ref.pages}　${ref.title}`;
        const text = document.createElement('span');
        text.textContent = ref.text;
        li.append(head, text);
        return li;
      }),
    );
    $<HTMLDetailsElement>('introMore').open = false;
    $('introGuide').hidden = !this.guided;
    $('introPractice').hidden = !this.practice;
    this.show('intro');
    restartAnimations($('introCard'));
    this.sfx.shakin();
  }

  /** 出し手へ 寄せる 相手と、つぎに 受ける 選手を いっしょに 写す */
  private pressShot({ kickFrom, press, beats, start }: Stage): typeof this.cameraShot {
    if (!kickFrom || !press) return null;
    const { holder, positions } = beats[start];
    const [passer, receiver] = [positions[kickFrom], positions[holder]];
    const points = [passer, receiver, ...Object.values(press.from), ...Object.values(press.to)];
    return { points, overview: { actor: lerp(passer, receiver, 0.5), points } };
  }

  private kickoff(): void {
    this.show(null);
    this.sfx.whistle();
    const { kickFrom: from, press } = this.stage;
    if (from && press) {
      const [ball, receiver] = [from, this.beat.holder].map((id) => ({ ...this.positions[id] }));
      const style = passStyleFor(dist(ball, receiver));
      this.phase = 'moving';
      this.startMotion({ ...this.positions, ...press.to }, ball, ball, PRESS_RUN_S, 0, undefined, () => {
        this.sfx.kick(2);
        this.goTo(this.beat, ball, { speed: KICKOFF_SPEED });
      });
      // 寄せ終わってから 蹴る 動きを 始めると、相手が 目の前で 止まって 待って 見えるため、寄せて いる あいだに 足を 振る
      if (this.motion) this.motion.windsUp = { id: from, style, dir: kickDirection(ball, receiver), started: false };
      this.sfx.hey(voicePitch(this.beat.holder));
    } else if (from) {
      this.sfx.hey(voicePitch(this.beat.holder));
      this.kickNext(from, 2, passStyleFor(dist(this.positions[from], this.positions[this.beat.holder])));
      this.goTo(this.beat, this.positions[from], { speed: KICKOFF_SPEED });
    } else if (this.beat.from) {
      this.enterBeat(this.beat);
      this.phase = 'moving';
      this.startMotion(this.beat.positions, this.pitch.ballPos, this.pitch.ballPos, OPENING_RUN_S, 0, undefined, () => this.beginDecision());
    } else {
      this.enterBeat(this.beat);
      this.beginDecision();
    }
  }

  private updateCount(): void {
    $('count').textContent = `判断 ${this.records.length} ・ 得点 ${scoreOf(this.records)}`;
  }

  private enterBeat(beat: Beat): void {
    this.beat = beat;
    this.turning = null;
    this.unaware = null;
    this.looked.clear();
    for (const p of this.stage.players) this.pitch.setVisible(p.id, true);
    for (const id of [...(beat.hidden?.left ?? []), ...(beat.hidden?.right ?? [])]) this.pitch.setVisible(id, false);
    this.pitch.setHolder(beat.holder);
    this.pitch.raiseBall(beat.throwIn ? beat.holder : null);
    this.pitch.setRuns(
      (beat.free?.lit === false ? [] : beat.options).flatMap((o) => {
        const to = o.space ?? o.spot;
        if (!to) return [];
        const id = o.space ? o.to! : actorOf(beat);
        const next = o.space && o.result.type === 'next' ? this.stage.beats[o.result.beat] : undefined;
        const via = o.onRun?.via ?? next?.curves?.[id];
        return [{ id, to, bend: via && { from: beat.positions[id], via } }];
      }),
    );
    this.pitch.lightUp(beat.free?.lit ? beat.free.at : []);
    this.pitch.pointAt(actorOf(beat));
    if (beat.opening) this.pitch.setOpening(beat.opening);
    this.showLegend(beat);
    this.showMarks(beat, beat.shut ? beat.positions[beat.shut] : null);
    this.showCaption(beat.caption);
  }

  private showMarks(beat: Beat, shutTo: Vec | null): void {
    this.pitch.setMarks(
      { ...Object.fromEntries(Object.entries(beat.tags ?? {}).map(([id, tag]) => [id, tag.name])), ...beat.thoughts },
      [
        ...Object.entries(beat.from ?? {}).map(([id, from]) => ({ from, to: beat.positions[id] })),
        ...(shutTo ? [{ from: beat.positions[beat.holder], to: shutTo, shut: true }] : []),
      ],
    );
  }

  private showLegend(beat: Beat): void {
    const legend = $('legend');
    const tags = Object.entries(beat.tags ?? {}).filter(([, tag], i, all) => all.findIndex(([, t]) => t.name === tag.name) === i);
    legend.hidden = tags.length === 0;
    legend.replaceChildren(
      ...tags.map(([id, tag]) => {
        const li = document.createElement('li');
        const team = this.stage.players.find((p) => p.id === id)?.team ?? 'home';
        li.style.setProperty('--tag', `#${TAG_COLORS[team].toString(16).padStart(6, '0')}`);
        const name = document.createElement('b');
        name.textContent = tag.name;
        const role = document.createElement('span');
        role.textContent = tag.role;
        li.append(name, role);
        return li;
      }),
    );
  }

  private showCaption(text: string): void {
    const caption = $('caption');
    caption.textContent = text;
    caption.classList.remove('fresh');
    // 同じ要素にクラスを付け直すだけでは再生されないので、リフローを挟んでアニメーションを最初から流す
    void caption.offsetWidth;
    caption.classList.add('fresh');
  }

  private goTo(beat: Beat, ballFrom: Vec, opts: { speed: number; carrier?: string; arc?: number }): void {
    this.enterBeat(beat);
    const receiveAt = beat.positions[beat.holder];
    const meetAt = meetingPoint(beat, receiveAt);
    const ballTo = incoming(beat) ? lerp(meetAt, ballFrom, Math.min(1, TRAP_WAIT_M.from / dist(meetAt, ballFrom))) : receiveAt;
    const scan = hasHidden(beat);
    let duration = Math.max(0.7, dist(ballFrom, ballTo) / opts.speed);
    if (scan) duration = Math.max(duration, 1.3) * SLOWMO;
    const stops = !incoming(beat) && !beat.throwIn && dist(ballFrom, receiveAt) > TRAP_BALL_M.catch && meetsBall(ballFrom, this.positions[beat.holder], receiveAt);
    if (stops) duration += TRAP_CUSHION_S;
    document.body.classList.toggle('slowmo', scan);
    if (scan) this.pitch.showSight(beat.holder, beat.positions[beat.holder]);
    this.track(beat);
    this.setPrompt(scan ? scanPrompt(guideFor(beat, null)?.lookSides ?? [], this.guided, this.practice) : null);
    this.phase = 'moving';
    const reacts = beat.reacts ?? [];
    this.startMotion(
      beforeReaction(this.positions, beat.positions, reacts),
      ballFrom,
      ballTo,
      duration,
      beat.header ? HEADER_ARC_M : (opts.arc ?? 0),
      opts.carrier,
      () => {
        document.body.classList.remove('slowmo');
        if (reacts.length === 0) {
          this.beginDecision();
          return;
        }
        const seconds = Math.max(this.reactSeconds(reacts, beat), backRunDuration(beat.backRuns ?? [], this.positions, beat.positions));
        this.startMotion(beat.positions, ballTo, ballTo, seconds, 0, undefined, () => this.beginDecision());
        if (this.motion) this.motion.backRuns = beat.backRuns;
      },
      beat.curves,
    );
    if (this.motion) this.motion.passing = true;
    if (stops && this.motion) this.motion.receiver = { id: beat.holder, foot: trapFoot(trapFor(ballFrom, receiveAt, receiveAt, beat.opensTo), receiveAt, this.defendersAt(beat.positions)), trapping: false, opensTo: beat.opensTo, turn: beat.turnsTo && { from: trapFor(ballFrom, receiveAt, receiveAt).from, to: beat.turnsTo } };
    if (beat.header && this.motion) this.motion.heightTo = DIVE.ballHeight;
    if (scan && this.practice && this.motion) this.motion.hold = { at: SCAN_HOLD_AT, done: () => this.scannedEnough() };
  }

  private reactSeconds(ids: string[], next: Beat): number {
    return Math.max(0.6, Math.max(...ids.map((id) => dist(this.positions[id], next.positions[id]))) / SUPPORT_RUN_SPEED);
  }

  private trapWith(id: string, trap: Trap, foot: 'left' | 'right'): void {
    if (this.motion) this.motion.trap = trap;
    this.pitch.trap(id, foot);
  }

  private startMotion(to: Record<string, Vec>, ballFrom: Vec, ballTo: Vec, duration: number, arc: number, carrier: string | undefined, onDone: () => void, curves: Record<string, Vec> = {}): void {
    const restHeight = this.pitch.ballHeight;
    const kick = this.nextKick;
    this.nextKick = null;
    // 足で 蹴る ときは、ういている ボールも 地面に 下ろして から 蹴る
    const heightFrom = kick && kick.style !== 'header' ? 0 : restHeight;
    const heightTo = dist(ballFrom, ballTo) < 1e-3 ? heightFrom : 0;
    const dir = kickDirection(ballFrom, ballTo);
    if (kick?.style === 'header') {
      if (dir) this.pitch.diveHeader(kick.id, dir);
    } else if (kick) this.pitch.kick(kick.id, kick.style, dir);
    const windup = kick ? impactOf(kick.style) : 0;
    const strike = kick ? { windup, ballRest: { ...this.pitch.ballPos }, restHeight, dive: kick.style === 'header', onHit: () => this.sfx.kick(kick.power) } : undefined;
    this.motion = { strike, duration: motionDuration(duration, this.positions, to), elapsed: -windup, from: { ...this.positions }, to: { ...to }, ballFrom: { ...ballFrom }, ballTo: { ...ballTo }, arc, heightFrom, heightTo, carrier, curves, onDone };
  }

  /** つぎの startMotion で、id の 選手が ボールを 蹴り出す */
  private kickNext(id: string, power: number, style: StrikeStyle): void {
    this.nextKick = { id, power, style };
  }

  /** 下りてくる 走りが この 場面の 見どころなので、走る 前と 後の 位置を 画面に 入れる */
  private runPoints(beat: Beat): Vec[] {
    return Object.entries(beat.from ?? {}).flatMap(([id, from]) => [from, beat.positions[id]]);
  }

  private choicePoints(): Vec[] {
    if (shotOnly(this.beat)) return shotPoints(this.stage, { ...this.beat, positions: this.positions });
    const spots = this.beat.options.filter((o) => o.kind === 'support' && o.spot).map((o) => o.spot!);
    if (spots.length > 0 || this.stage.cones) return [...spots, ...Object.values(this.positions)];
    const passes = this.beat.options.filter((o) => o.kind === 'pass' && o.to);
    const authored = passes.filter((o) => !o.implicit);
    const shown = authored.length > 0 ? authored : passes.filter((o) => o.grade !== 'risky');
    return [...shown.flatMap((o) => (o.space ? [this.positions[o.to!], o.space] : [this.positions[o.to!]])), ...openingPoints(this.beat)];
  }

  private decisionShot(): Shot {
    return {
      points: this.choicePoints(),
      overview: { actor: this.positions[actorOf(this.beat)], points: lessonPoints(this.stage, this.beat, (id) => this.pitch.isVisible(id)) },
    };
  }

  private beginDecision(): void {
    this.pitch.showSight(null);
    this.phase = 'decide';
    // ボールが 宙で 待つのを、故障ではなく 決定的な しゅん間の スローに 見せる
    if (this.beat.header) document.body.classList.add('slowmo');
    this.runFocus = [];
    this.cameraShot = null;
    if (this.beat.opening) {
      this.pitch.growOpening(1);
      this.pitch.waveOpening();
      this.sfx.opened();
      this.popup('あいた！', '#8ff7ff');
    }
    this.timeLeft = this.timeLimit();
    this.closing = this.beat.closes || this.beat.drifts ? { from: { ...this.positions }, elapsed: 0, alerted: false } : null;
    this.lastTickSecond = -1;
    const guide = this.guided ? guideFor(this.beat, this.keeperPos(), fieldDefenders(this.stage, this.beat)) : null;
    if (guide) this.pitch.showGuide(this.positions[actorOf(this.beat)], guide.dir, guide.length);
    this.pitch.showFeet(footMarks(this.beat).map(({ at, foot, label }) => ({ at, label, text: FOOT_NAME[foot] })));
    this.setPrompt(promptFor(this.beat, guide));
  }

  private setPrompt(prompt: Prompt | null): void {
    this.prompt = prompt;
    this.bubblePlace = null;
    const bubble = $('bubble');
    bubble.hidden = true;
    if (!prompt) return;
    bubble.querySelector('strong')!.textContent = prompt.act;
    bubble.querySelector('small')!.textContent = prompt.how;
  }

  private updateBubble(): void {
    const bubble = $('bubble');
    const aiming = this.aiming;
    bubble.hidden = aiming !== null || this.prompt === null;
    const finger = aiming ? this.pointer : null;
    const box = aiming ? $('action') : bubble;
    if (box.hidden) return;
    const actor = actorOf(this.beat);
    const at = this.positions[actor];
    const feet = this.pitch.toScreen(at);
    const project = (p: Vec, height = 0) => this.pitch.toScreen(p, height);
    const ring = Math.abs(project({ x: at.x + ACTOR_RING_RADIUS, y: at.y }).x - feet.x);
    const place = placeBubble(
      {
        feet,
        head: project(at, POINTER_TOP_M),
        ring,
        tag: this.beat.tags?.[actor] ? TAG_HEIGHT_PX : 0,
        size: { w: box.offsetWidth, h: box.offsetHeight },
        area: { left: 0, top: $('messages').getBoundingClientRect().bottom, right: innerWidth, bottom: innerHeight },
        avoid: [...bubbleAvoid(this.beat, this.positions, actor, ring, project), ...(incoming(this.beat) ? [ballAvoid(this.pitch.ballPos, project)] : []), ...(aiming ? arrowAvoid(at, aiming.dir, aiming.length, project) : []), ...(finger ? fingerAvoid({ x: finger.x, y: finger.y }, { x: finger.lastX, y: finger.lastY }) : [])],
      },
      this.bubblePlace,
    );
    this.bubblePlace = place;
    box.style.transform = `translate(${place.x}px, ${place.y}px)`;
  }

  private isHome(id: string): boolean {
    return this.stage.players.some((p) => p.id === id && p.team === 'home');
  }

  private leaveTrail(id: string, at: Vec): void {
    const last = this.trailFrom[id];
    if (last && dist(last, at) < TRAIL_STEP_M) return;
    this.trailFrom[id] = { ...at };
    this.pitch.addTrail(at);
  }

  private tell(outcome: string, note: string, good: boolean): void {
    $('legend').hidden = true;
    const box = $('effect');
    box.hidden = false;
    box.classList.toggle('bad', !good);
    box.querySelector('strong')!.textContent = outcome;
    // 全文は 読みきる 前に 次の 場面へ 進むため、プレー中は 最初の 一文だけに し、残りは ふりかえりで 見せる
    box.querySelector('small')!.textContent = firstSentence(note);
  }

  private setTimer(ratio: number | null): void {
    const bar = $('timer');
    bar.hidden = ratio === null;
    if (ratio !== null) {
      bar.style.setProperty('--ratio', String(ratio));
      bar.classList.toggle('hurry', ratio < HURRY_RATIO);
    }
  }

  private frame(now: number): void {
    const diving = this.motion?.strike?.dive && this.motion.elapsed < DIVE_SLOWMO.untilS;
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000) * (diving ? DIVE_SLOWMO.rate : 1);
    this.lastFrame = now;
    let rolling = 0;
    const moving = new Set<string>();
    if (this.motion) {
      const m = this.motion;
      const windingUp = m.elapsed < 0;
      m.elapsed += dt * (this.duel ? duelRate(this.duel.strikeS - m.elapsed) : 1);
      if (windingUp && m.elapsed >= 0) m.strike?.onHit();
      if (m.hold && !m.hold.done()) m.elapsed = Math.min(m.elapsed, m.hold.at * m.duration);
      const t = Math.min(1, Math.max(0, m.elapsed / m.duration));
      if (m.windsUp && !m.windsUp.started && m.elapsed >= m.duration - impactOf(m.windsUp.style)) {
        m.windsUp.started = true;
        this.pitch.kick(m.windsUp.id, m.windsUp.style, m.windsUp.dir);
      }
      const prevBall = { ...this.pitch.ballPos };
      const received = m.receiver ? receivePass(m.ballFrom, m.ballTo, m.elapsed, m.duration) : null;
      const rolled = received?.travel ?? t;
      if (m.receiver && !m.receiver.trapping && m.elapsed >= m.duration - TRAP_CUSHION_S - TRAP_CATCH_S) {
        m.receiver.trapping = true;
        if (this.beat.fendsOff) this.pitch.fendOff(m.receiver.id, m.receiver.foot, this.beat.fendsOff);
        else this.pitch.trap(m.receiver.id, m.receiver.foot, TRAP_BALL_M.feet);
        if (m.receiver.opensTo) this.tell(FAR_FOOT, this.beat.opensNote ?? farFootNote(m.receiver.foot), true);
      }
      if (m.receiver?.turn && !this.turning && m.elapsed >= m.duration - TRAP_CUSHION_S) this.turning = { trap: m.receiver.turn, sinceTouch: 0 };
      for (const id of Object.keys(m.to)) {
        const via = m.curves[id];
        const k = m.runOn?.id === id ? runOnProgress(m.runOn, t) : smooth(m.trap && id === m.carrier ? trapRunProgress(m.elapsed, m.duration) : id === m.receiver?.id ? rolled : t);
        const next = via ? curvePoint(m.from[id], via, m.to[id], k) : lerp(m.from[id], m.to[id], k);
        const prev = this.positions[id];
        if (dist(prev, next) > 1e-3 && !m.backSteps?.includes(id) && !m.backRuns?.includes(id) && (!m.passing || id === m.carrier || turnsToRun(m.from[id], m.to[id]))) {
          moving.add(id);
          this.facing[id] = { x: next.x - prev.x, y: next.y - prev.y };
        }
        this.positions[id] = next;
        if (via && this.isHome(id)) this.leaveTrail(id, next);
      }
      if (m.receiver?.trapping) moving.delete(m.receiver.id);
      if (m.receiver?.opensTo) {
        this.facing[m.receiver.id] = m.receiver.opensTo;
        moving.add(m.receiver.id);
      }
      if (this.beat.opening) this.pitch.growOpening(smooth(t));
      for (const id of m.backSteps ?? []) this.pitch.standSideOn(id, 0, 0, t < 1 ? 'back' : null);
      for (const id of m.backRuns ?? []) this.pitch.standSideOn(id, 0, 0, t < 1 ? 'run' : null);
      if (m.sideSteps && m.carrier) {
        this.facing[m.carrier] = m.sideSteps;
        moving.add(m.carrier);
        this.pitch.standSideOn(m.carrier, 0, 0, t < 1 ? 'side' : null);
      }
      for (const id of m.shoulderChecks ?? []) this.pitch.turnHead(id, shoulderCheckYaw(t));
      if (m.runOn) {
        const me = this.positions[m.runOn.id];
        this.pitch.turnHead(m.runOn.id, lookBackYaw(m.runOn, t, this.facing[m.runOn.id], { x: prevBall.x - me.x, y: prevBall.y - me.y }));
      }
      if (m.carrier) {
        const pose = m.trap ? trapPose(m.trap, m.elapsed) : null;
        if (pose) {
          this.facing[m.carrier] = pose.dir;
          moving.add(m.carrier);
        }
        const f = norm(this.facing[m.carrier] ?? { x: 0, y: 1 });
        const c = this.positions[m.carrier];
        const reach = pose?.ballM ?? (m.sideSteps ? -SIDE_STEP_BALL_PULL_M * sideStepTuck(m.elapsed, m.duration) : TRAP_BALL_M.feet);
        const atFeet = { x: c.x + f.x * reach, y: c.y + f.y * reach };
        this.pitch.ballPos = pose ? lerp(m.ballFrom, atFeet, pose.caught) : atFeet;
        this.pitch.ballHeight = 0;
      } else if (m.strike && m.elapsed < 0) {
        const k = 1 + m.elapsed / m.strike.windup;
        this.pitch.ballPos = lerp(m.strike.ballRest, m.ballFrom, k);
        this.pitch.ballHeight = m.strike.restHeight + (m.heightFrom - m.strike.restHeight) * k;
      } else {
        this.pitch.ballPos = received?.ball ?? lerp(m.ballFrom, m.ballTo, Math.min(1, Math.max(0, ballProgress(t))));
        this.pitch.ballHeight = m.heightTo + fallHeight(m.heightFrom - m.heightTo, rolled) + m.arc * 4 * rolled * (1 - rolled);
      }
      rolling = dist(prevBall, this.pitch.ballPos);
      if (t >= 1) {
        this.motion = null;
        m.onDone();
      }
    } else if (this.goalBall) rolling = this.moveInGoal(this.goalBall, dt);
    if (this.duel) this.tickDuel(this.duel);
    if (this.sideOn) this.tickSideOn(this.sideOn, dt, moving);
    if (this.phase === 'decide' && incoming(this.beat)) rolling = this.rollToReceiver(dt);
    if (this.phase === 'decide') this.tickClosing(dt);
    if (this.turning) this.turning.sinceTouch += dt;
    this.placeAll(dt, moving);
    if (this.phase === 'decide') {
      this.tickDecision(dt);
      this.updateAim();
    }
    const shot = this.phase === 'decide' ? this.decisionShot() : this.cameraShot;
    if (shot) {
      this.pitch.setFocus(shot.points, shot.overview);
    } else if (this.beat.from && this.records.length === 0) {
      this.pitch.setFocus(this.runPoints(this.beat));
    } else if (this.runFocus.length > 0) {
      this.pitch.setFocus(this.runFocus);
    } else {
      this.pitch.setFocus(null);
    }
    // 画面を 開いた 直後に 止めると、カメラが 動いている 途中の 絵が 背景に 残るため、落ち着くまでは 描く
    if (!this.covered || performance.now() - this.coveredAt < COVERED_SETTLE_MS) this.pitch.render(dt, rolling);
    this.updateBubble();
    requestAnimationFrame((t) => this.frame(t));
  }

  private tickSideOn(s: SideOn, dt: number, moving: Set<string>): void {
    if (s.squareIn > 0 && (s.squareIn -= dt) <= 0) s.turnTo = 0;
    const k = Math.min(1, GLANCE_TURN_RATE * dt);
    s.turn += (s.turnTo - s.turn) * k;
    s.sight += (s.sightTo - s.sight) * k;
    const closed = s.closing && s.sight < 0.02 && Math.abs(s.turn) < 0.02;
    const pose = sideOnPose(this.positions[s.id], this.pitch.ballPos, closed ? 0 : s.turn);
    this.facing[s.id] = pose.body;
    moving.add(s.id);
    this.pitch.standSideOn(s.id, pose.look, closed ? 0 : s.sight, closed ? null : 'back');
    if (closed) this.sideOn = null;
  }

  private glance(s: SideOn, side: LookSide): void {
    this.sfx.look();
    s.seen.add(side);
    s.turnTo = side === 'left' ? -1 : 1;
    s.sightTo = 1;
    const unseen = this.unseenSides(s);
    s.squareIn = unseen.length === 0 ? GLANCE_KEEP_S : 0;
    const names = Object.entries(this.beat.tags ?? {}).map(([id, tag]) => [id, tag.name]);
    const found = [...s.seen].flatMap((seen) => s.watched[seen]).map((id) => [id, '見えた！']);
    this.pitch.setMarks(Object.fromEntries([...names, ...found]), []);
    this.setPrompt(unseen.length > 0 ? glancePrompt(unseen, s.waits) : null);
  }

  private unseenSides(s: SideOn): LookSide[] {
    return (['left', 'right'] as const).filter((side) => s.watched[side].length > 0 && !s.seen.has(side));
  }

  private moveInGoal(before: GoalBall, dt: number): number {
    const ball = advanceInGoal(before, dt);
    const push = netPush(ball);
    if ((push.x !== 0 || push.depth > 0) && this.pitch.pushNetIsFirstTouch(ball, push)) this.sfx.net();
    this.goalBall = ball;
    this.pitch.ballPos = { x: ball.x, y: GOAL.y + ball.depth };
    this.pitch.ballHeight = ball.height;
    return Math.hypot(ball.x - before.x, ball.depth - before.depth);
  }

  private rollToReceiver(dt: number): number {
    const ball = this.pitch.ballPos;
    const receiver = meetingPoint(this.beat, this.positions[this.beat.holder]);
    const gap = dist(ball, receiver);
    const step = Math.min((this.beat.header ? HEADER_WAIT_SPEED : TRAP_WAIT_SPEED) * dt, gap - TRAP_WAIT_M.to);
    if (step <= 0) return 0;
    this.pitch.ballPos = lerp(ball, receiver, step / gap);
    return step;
  }

  /** ボールは 投げる 選手の 真上に あり、ボールの ほうを 向かせると 向きが 決まらない */
  private throwTarget(id: string): Vec | null {
    if (!this.beat.throwIn || id !== this.beat.holder) return null;
    const receiver = this.beat.mover ?? this.beat.options.find((o) => o.kind === 'pass')?.to;
    return receiver ? this.positions[receiver] : null;
  }

  private turnedDir(id: string): Vec | null {
    if (!this.turning || id !== this.beat.holder || (this.phase !== 'decide' && !this.motion?.receiver)) return null;
    return touchTurn(this.turning.trap, this.turning.sinceTouch);
  }

  private placeAll(dt: number, moving: Set<string>): void {
    for (const p of this.stage.players) {
      const pos = this.positions[p.id];
      const target = this.throwTarget(p.id) ?? this.pitch.ballPos;
      const starts = p.id === this.beat.holder && this.beat.id === this.stage.start && !moving.has(p.id) && dist(target, pos) < 1e-3;
      const face = (starts && startFacing(this.stage)) || (p.id === this.beat.holder && traps(this.beat) && this.beat.opensTo) || (moving.has(p.id) ? this.facing[p.id] : { x: target.x - pos.x, y: target.y - pos.y });
      this.pitch.placePlayer(p.id, pos, this.driftDir(p.id) ?? this.turnedDir(p.id) ?? face, dt);
    }
  }

  /** 走りつづける 味方は、場面の はじめの 位置では なく 見えて いる 位置で ねらわせる */
  private aimedBeat(): Beat {
    const { beat } = this;
    if (!beat.drifts) return beat;
    const drifted = Object.fromEntries(Object.keys(beat.drifts).map((id) => [id, this.positions[id]]));
    return { ...beat, positions: { ...beat.positions, ...drifted } };
  }

  private driftDir(id: string): Vec | null {
    const to = this.phase === 'decide' || this.unaware === id ? this.beat.drifts?.[id] : undefined;
    const from = this.beat.positions[id];
    return to ? { x: to.x - from.x, y: to.y - from.y } : null;
  }

  private tickClosing(dt: number): void {
    const { closing } = this;
    if (!closing) return;
    closing.elapsed += dt;
    const k = Math.min(1, closing.elapsed / this.timeLimit());
    const ids = Object.entries(this.beat.closes ?? {});
    for (const [id, to] of [...ids, ...Object.entries(this.beat.drifts ?? {})]) this.positions[id] = lerp(closing.from[id], to, k);
    // 練習中は 時間切れで とられる ことが ないため、あぶない 合図は 出さない
    if (this.practice || closing.alerted || k < 1 - HURRY_RATIO) return;
    closing.alerted = true;
    for (const [id] of ids) this.pitch.alert(id);
  }

  private tickDecision(dt: number): void {
    if (this.practice) return;
    const limit = this.timeLimit();
    this.timeLeft -= dt;
    this.setTimer(Math.max(0, this.timeLeft / limit));
    const sec = Math.ceil(this.timeLeft);
    if (sec <= 2 && sec !== this.lastTickSecond && sec > 0) {
      this.lastTickSecond = sec;
      this.sfx.tick();
    }
    if (this.timeLeft <= 0) this.timeout();
  }

  private nearestDefender(p: Vec): string {
    const defenders = this.stage.players.filter((d) => d.team === 'away' && !d.keeper && this.pitch.isVisible(d.id));
    const pool = defenders.length > 0 ? defenders : this.stage.players.filter((d) => d.team === 'away');
    return pool.reduce((best, d) => (dist(this.positions[d.id], p) < dist(this.positions[best.id], p) ? d : best)).id;
  }

  private opposingKeeper(): PlayerDef | undefined {
    return this.stage.players.find((p) => p.keeper && p.team === 'away');
  }

  private keeperPos(): Vec | null {
    const keeper = this.opposingKeeper();
    return keeper ? this.positions[keeper.id] : null;
  }

  private onDown(e: PointerEvent): void {
    // 指を はなすまでの 時間が タイミングの ずれに ならないよう、ふれた しゅん間で 判定する
    if (this.duel) {
      this.tapDuel(this.duel);
      return;
    }
    if (this.phase !== 'decide' && this.phase !== 'moving') return;
    this.pointer = { x: e.clientX, y: e.clientY, id: e.pointerId, lastX: e.clientX, lastY: e.clientY, stillSince: performance.now(), dribble: false };
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // 捕捉できなくても 指を離した位置は pointerup で受け取れるため、操作を止めない
    }
  }

  private flickDir(x0: number, y0: number, x1: number, y1: number): Vec {
    const a = this.pitch.screenToField(x0, y0);
    const b = this.pitch.screenToField(x1, y1);
    if (a && b && dist(a, b) > 1e-3) return { x: b.x - a.x, y: b.y - a.y };
    return { x: x1 - x0, y: y0 - y1 };
  }

  private onMove(e: PointerEvent): void {
    const p = this.pointer;
    if (!p || p.id !== e.pointerId || this.phase !== 'decide') return;
    this.trackStill(p, e.clientX, e.clientY);
    this.updateAim();
  }

  private trackStill(p: NonNullable<Game['pointer']>, x: number, y: number): void {
    if (Math.hypot(x - p.lastX, y - p.lastY) <= HOLD_SLOP_PX) return;
    p.lastX = x;
    p.lastY = y;
    p.stillSince = performance.now();
  }

  private holding(p: NonNullable<Game['pointer']>, dir: Vec): boolean {
    const dribble = holdsDribble(this.aimedBeat(), dir, performance.now() - p.stillSince, p.dribble);
    if (dribble && !p.dribble) this.sfx.tick();
    p.dribble = dribble;
    return dribble;
  }

  // 指を止めているあいだは pointermove が来ないため、ドリブルへの切り替わり（矢印の色）は毎フレーム描き直して見せる
  private updateAim(): void {
    const p = this.pointer;
    if (!p || this.phase !== 'decide') {
      this.showAction(null);
      return;
    }
    const len = Math.hypot(p.lastX - p.x, p.lastY - p.y);
    if (len < TAP_PX) {
      p.dribble = false;
      this.pitch.showAim(null, null);
      this.showAction(null);
      return;
    }
    const size = Math.min(innerWidth, innerHeight);
    const dir = this.flickDir(p.x, p.y, p.lastX, p.lastY);
    const flick: Flick = { dir, power: flickPower(len, size), dribble: this.holding(p, dir) };
    const option = matchOption(this.aimedBeat(), flick);
    const carry = option?.kind === 'dribble';
    const length = aimReach(len, size);
    this.pitch.showAim(this.positions[actorOf(this.beat)], dir, length - ARROW_TIP_EXTRA_M, carry ? 0xffd23f : 0xffffff, carry);
    this.showAction(flick, option, carry ? null : holdProgress(this.aimedBeat(), dir, performance.now() - p.stillSince));
    this.aiming = { dir, length };
  }

  private showAction(flick: Flick | null, option: ActionOption | null = null, hold: number | null = null): void {
    const box = $('action');
    box.hidden = flick === null;
    if (!flick) {
      this.aiming = null;
      return;
    }
    if (!$('effect').hidden) {
      $('effect').hidden = true;
      this.showLegend(this.beat);
    }
    let label = 'ねらいが ずれてる';
    let note = '';
    let tone = '#b9c4bb';
    if (option?.kind === 'pass') {
      const through = this.beat.options.some((o) => o.space && o.to === option.to);
      label = option.space ? (option.space.y > this.positions[this.beat.holder].y ? 'スペースへ スルーパス' : 'スペースへ パス') : through ? '足元へ パス' : 'パス';
      tone = '#ffffff';
      const target = passTarget(option, this.positions);
      note = { ok: '強さ ちょうどいい', weak: '強さ 弱い', strong: '強さ 強すぎ' }[passQuality(dist(this.positions[this.beat.holder], target), flick.power)];
    } else if (option?.kind === 'shoot') {
      label = 'シュート';
      tone = '#ff8a5c';
    } else if (option?.kind === 'dribble') {
      label = 'ドリブル';
      tone = '#ffd23f';
    } else if (option?.kind === 'touch') {
      label = option.foot ? FOOT_NAME[option.foot] : 'トラップ';
      tone = '#3ee08f';
    } else if (option?.kind === 'support' && option.spot) {
      const holder = this.positions[this.beat.holder];
      const closer = dist(option.spot, holder) < dist(this.positions[actorOf(this.beat)], holder);
      label = isDefending(this.stage, this.beat) ? 'ここへ 動く' : closer ? '手前で 受ける' : '奥で 受ける';
      tone = '#3ee08f';
    }
    if (option?.kind === 'dribble') note = 'このまま はなす';
    const gauge = box.querySelector<HTMLElement>('.hold')!;
    gauge.hidden = hold === null;
    gauge.style.setProperty('--hold', String(hold ?? 0));
    box.style.setProperty('--tone', tone);
    box.querySelector('strong')!.textContent = label;
    box.querySelector('small')!.textContent = note;
  }

  private cancelPointer(): void {
    this.pointer = null;
    this.pitch.showAim(null, null);
    this.showAction(null);
  }

  private onUp(e: PointerEvent): void {
    const p = this.pointer;
    this.cancelPointer();
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    const len = Math.hypot(dx, dy);
    if (this.phase === 'moving') {
      if (Math.abs(dx) > LOOK_SWIPE_PX && Math.abs(dx) > Math.abs(dy)) this.look(dx < 0 ? 'left' : 'right');
      return;
    }
    if (this.phase !== 'decide' || len < TAP_PX) return;
    this.trackStill(p, e.clientX, e.clientY);
    const power = flickPower(len, Math.min(innerWidth, innerHeight));
    const dir = this.flickDir(p.x, p.y, e.clientX, e.clientY);
    const flick: Flick = { dir, power, dribble: this.holding(p, dir) };
    if (missesRun(this.aimedBeat(), flick)) {
      this.tell('ねらいが ずれた', missReason(this.aimedBeat(), dir), false);
      return;
    }
    this.act(flick);
  }

  private look(side: LookSide): void {
    if (this.sideOn) {
      if (this.unseenSides(this.sideOn).length > 0) this.glance(this.sideOn, side);
      return;
    }
    this.pitch.look(side);
    this.sfx.look();
    this.looked.add(side);
    const found = this.stage.players.filter((p) => this.beat.hidden?.[side]?.includes(p.id));
    for (const p of found) {
      this.pitch.setVisible(p.id, true);
      if (p.team === 'away') this.pitch.alert(p.id);
    }
    if (found.length > 0) this.popup(...foundMessage(found));
  }

  private scannedEnough(): boolean {
    const sides = (['left', 'right'] as const).filter((s) => (this.beat.hidden?.[s]?.length ?? 0) > 0);
    return sides.every((s) => this.looked.has(s));
  }

  private revealAll(): void {
    for (const p of this.stage.players) this.pitch.setVisible(p.id, true);
  }

  private popup(content: string | HTMLElement, color: string): void {
    const el = $('popup');
    el.replaceChildren(content);
    el.style.color = color;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  private record(option: ActionOption | null, to: Vec, note: string, origin = this.positions): DecisionRecord {
    const scanned = hasHidden(this.beat) ? this.scannedEnough() : null;
    const base = option?.grade ?? 'risky';
    const grade = option ? gradeWithScan(base, this.beat, scanned ?? true) : 'risky';
    const fullNote = grade !== base ? `${note}（でも 見ないで 選んだね。受ける前に 首を振ろう）` : note;
    const record: DecisionRecord = { beat: this.beat.id, from: { ...origin[actorOf(this.beat)] }, to, grade, note: fullNote, scanned, ...this.curvedRuns(option, origin) };
    this.records.push(record);
    this.updateCount();
    const style = GRADE_STYLE[grade];
    this.popup(gradeTag(grade, true), style.color);
    if (grade !== 'risky') this.gradeSound(grade);
    return record;
  }

  private curvedRuns(option: ActionOption | null, origin: Record<string, Vec>): Pick<DecisionRecord, 'via' | 'runs'> {
    if (option?.result.type !== 'next') return {};
    if (option.onRun?.via) return { via: option.onRun.via };
    const next = this.stage.beats[option.result.beat];
    const actor = actorOf(this.beat);
    const runs = Object.entries(next.curves ?? {}).filter(([id]) => this.isHome(id)).map(([id, via]) => ({ id, from: { ...origin[id] }, via, to: next.positions[id] }));
    const own = runs.find((r) => r.id === actor);
    const others = runs.filter((r) => r !== own).map(({ from, via, to }) => ({ from, via, to }));
    return { ...(own ? { via: own.via } : {}), ...(others.length > 0 ? { runs: others } : {}) };
  }

  private act(flick: Flick): void {
    this.phase = 'moving';
    document.body.classList.remove('slowmo');
    this.pitch.showGuide(null, null);
    this.pitch.showFeet([]);
    this.setTimer(null);
    this.setPrompt(null);
    const holder = this.beat.holder;
    const from = this.positions[holder];
    const dir = norm(flick.dir);
    const option = matchOption(this.aimedBeat(), flick);
    this.revealAll();
    this.pitch.closeOpening();
    this.pitch.setRuns([]);
    this.pitch.lightUp([]);
    this.pitch.pointAt(null);
    if (option?.kind === 'support') {
      this.doSupport(option);
      return;
    }
    if (!option) {
      const to = { x: from.x + dir.x * Math.min(24, Math.max(6, flick.power * METERS_PER_POWER)), y: from.y + dir.y * Math.min(24, Math.max(6, flick.power * METERS_PER_POWER)) };
      const reason = missReason(this.aimedBeat(), dir);
      this.record(null, to, `${reason}。味方の いない 所へ 行ってしまった`);
      this.tell('ねらいが ずれた', reason, false);
      this.sendBall(flick.power, dist(from, to));
      this.loseBall(from, to, this.nearestDefender(to), 'ねらいが ずれた！');
      return;
    }
    switch (option.kind) {
      case 'pass':
        this.doPass(option, flick, from);
        break;
      case 'shoot':
        this.doShoot(option, flick, from);
        break;
      default:
        this.doCarry(option, from);
    }
  }

  private sendBall(power: number, distance: number): void {
    if (this.beat.throwIn) {
      this.sfx.toss();
      this.pitch.throwBall(this.beat.holder);
    } else {
      this.kickNext(this.beat.holder, power, passStyleFor(distance));
    }
  }

  private doPass(option: ActionOption, flick: Flick, from: Vec): void {
    const result = option.result;
    const target = result.type === 'next' ? this.stage.beats[result.beat].positions[option.to!] : passTarget(option, this.positions);
    this.sendBall(flick.power, dist(from, target));
    this.sfx.hey(voicePitch(option.to!));
    if (result.type === 'lost') {
      this.tell(result.how ? LOST_EFFECT[result.how] : 'カットされた', option.note, false);
      if (result.how === 'out') {
        this.kickOut(option, from, target);
        return;
      }
      if (result.how) {
        this.record(option, target, option.note);
        this.loseBall(from, target, result.by, LOST_HEADLINE[result.how], option.to);
        return;
      }
      const cut = cutPoint(this.positions[result.by], from, target);
      this.record(option, cut, option.note);
      this.loseBall(from, cut, result.by, 'カットされた！');
      return;
    }
    const record = this.record(option, target, option.note);
    const quality = passQuality(dist(from, target), flick.power);
    if (quality === 'weak') {
      this.tell('弱くて 届かなかった', 'もう少し 長く なぞろう', false);
      const short = lerp(from, target, 0.5);
      record.to = short;
      this.loseBall(from, short, this.nearestDefender(short), 'パスが 弱すぎた！');
      return;
    }
    if (quality === 'strong') {
      this.tell('強すぎて 受けられなかった', 'もう少し 短く なぞろう', false);
      const d = norm({ x: target.x - from.x, y: target.y - from.y });
      const over = { x: target.x + d.x * 9, y: target.y + d.y * 9 };
      record.to = over;
      this.loseBall(from, over, this.nearestDefender(over), 'パスが 強すぎて 受けられない！');
      return;
    }
    this.tell('つながった！', option.note, true);
    const opening = this.beat.opening;
    if (opening && dist(target, opening.at) < opening.radius) {
      this.pitch.armOpening(() => this.sfx.burst());
    }
    const speed = Math.min(MAX_PASS_SPEED, Math.max(MIN_PASS_SPEED, flick.power * 7));
    const arc = dist(from, target) > 25 ? 2.5 : 0;
    if (result.type === 'next') {
      this.goTo(this.stage.beats[result.beat], from, { speed, arc });
    } else {
      this.startMotion({ ...this.positions, [option.to!]: target }, from, target, Math.max(0.6, dist(from, target) / speed), arc, undefined, () => this.clearWith(option.to!));
    }
  }

  private clearWith(receiver: string): void {
    this.pitch.setHolder(receiver);
    this.pitch.celebrate(receiver);
    this.finish(true, this.stage.clearHeadline ?? 'クリア！');
  }

  private doSupport(option: ActionOption): void {
    const mover = option.to!;
    const spot = option.spot!;
    const holder = this.beat.holder;
    const ballAt = { ...this.positions[holder] };
    // 左右を 見終わるまで うまく いったか 決まらないので、sideOn の 記録は 着いてから 付ける
    if (!option.draws?.sideOn) this.record(option, spot, option.note);
    const moved = isDefending(this.stage, this.beat) || (option.result.type === 'next' && isDefending(this.stage, this.stage.beats[option.result.beat]));
    const escapedTo = option.result.type === 'lost' && option.result.how === 'escaped' ? [option.result.by, option.result.via].flatMap((id) => (id ? [this.positions[id]] : [])) : [];
    if (moved || escapedTo.length > 0) this.runFocus = [{ ...this.positions[mover] }, spot, ...escapedTo];
    const movesAgain = option.result.type === 'next' && this.stage.beats[option.result.beat].mover === mover;
    const trapped = option.result.type === 'next' && this.stage.beats[option.result.beat].options.every((o) => o.result.type === 'lost');
    const supportOutcome = trapped ? '出す 先が なくなる！' : option.through ? 'つながった！' : option.result.type !== 'lost' ? (moved || movesAgain ? 'いい 動き！' : 'いい 位置で 受けられる！') : option.result.how ? LOST_EFFECT[option.result.how] : 'パスを カットされた';
    if (!option.draws) this.tell(supportOutcome, option.note, option.result.type !== 'lost' && !trapped);
    this.sfx.hey(voicePitch(mover));
    if (option.through) {
      this.runFocus = [ballAt, { ...this.positions[mover] }, spot];
      this.sendBall(2, dist(ballAt, spot));
      this.startMotion({ ...this.positions, ...option.through, [mover]: spot }, ballAt, spot, dist(ballAt, spot) / SUPPORT_PASS_SPEED, 0, undefined, () => this.clearWith(mover));
      return;
    }
    const run = Math.max(0.6, dist(this.positions[mover], spot) / SUPPORT_RUN_SPEED);
    const result = option.result;
    if (result.type === 'next' && this.stage.beats[result.beat].holder === holder) {
      const next = this.stage.beats[result.beat];
      if (option.draws) {
        this.showDrawn(option, option.draws, next, run);
        return;
      }
      const settled = keepClosing(this.positions, next.positions, Object.keys(this.beat.closes ?? {}), ballAt);
      this.enterBeat(next);
      const seconds = this.frameLookBack(mover, spot, next.shoulderChecks, run);
      const reacts = next.reacts ?? [];
      if (reacts.length > 0) {
        const points = [...Object.values(this.positions).map((p) => ({ ...p })), ...Object.values(next.positions)];
        this.cameraShot = { points, overview: { actor: spot, points } };
      }
      const react = () => {
        this.startMotion(settled, ballAt, ballAt, this.reactSeconds(reacts, next), 0, undefined, () => this.beginDecision());
      };
      this.startMotion(beforeReaction(this.positions, settled, reacts), ballAt, ballAt, seconds, 0, undefined, reacts.length > 0 ? react : () => this.beginDecision(), next.curves);
      if (this.motion) this.motion.shoulderChecks = next.shoulderChecks;
      return;
    }
    if (option.onRun?.via && result.type === 'next') {
      this.runOnToPass(mover, spot, { ...option.onRun, via: option.onRun.via }, this.stage.beats[result.beat], ballAt);
      return;
    }
    const seconds = this.frameLookBack(mover, spot, option.onRun?.shoulderChecks, run);
    // ボールを 追うと、遠くの マーカーへ 走る 選手も、そこへ 通る 長い パスの 道も 画面の 外に なるため、全体を 写したままに する。
    // 走りに ついてくる 相手の せいで 失敗する ときも、その 相手が 画面の 外だと わけが 見えないため、同じに する
    const followed = result.type === 'lost' && option.onRun !== undefined;
    const wide = this.beat.free || followed ? this.decisionShot() : null;
    if (wide) this.cameraShot = wide;
    if (this.beat.shut === mover) this.showMarks(this.beat, spot);
    this.startMotion({ ...this.positions, ...option.onRun?.positions, [mover]: spot }, ballAt, ballAt, seconds, 0, undefined, () => {
      this.cameraShot = wide;
      this.sendBall(1.5, dist(ballAt, spot));
      if (result.type === 'lost' && result.how === 'escaped') {
        this.escape(result, LOST_HEADLINE.escaped);
      } else if (result.type === 'lost' && result.how) {
        this.loseBall(ballAt, spot, result.by, LOST_HEADLINE[result.how], mover);
      } else if (result.type === 'lost') {
        this.loseBall(ballAt, cutPoint(this.positions[result.by], ballAt, spot), result.by, 'カットされた！');
      } else if (result.type === 'next') {
        this.goTo(this.stage.beats[result.beat], ballAt, { speed: SUPPORT_PASS_SPEED });
      } else {
        this.startMotion(this.positions, ballAt, spot, Math.max(0.6, dist(ballAt, spot) / SUPPORT_PASS_SPEED), 0, undefined, () => {
          this.cameraShot = null;
          this.clearWith(mover);
        });
      }
    });
    if (this.motion) this.motion.shoulderChecks = option.onRun?.shoulderChecks;
  }

  private runOnToPass(mover: string, spot: Vec, { via, positions }: { via: Vec; positions: Record<string, Vec> }, next: Beat, ballAt: Vec): void {
    const receiveAt = next.positions[mover];
    const style = passStyleFor(dist(ballAt, receiveAt));
    const holder = this.beat.holder;
    const bendS = bendDuration(this.positions[mover], via, spot);
    const points = [{ ...this.positions[mover] }, receiveAt, ballAt, ...shownPoints(this.beat)];
    this.cameraShot = { points, overview: { actor: lerp(points[0], receiveAt, 0.5), points } };
    this.startMotion({ ...this.positions, ...positions, [mover]: spot }, ballAt, ballAt, bendS, 0, undefined, () => {
      this.sfx.kick(2);
      this.goTo(next, ballAt, { speed: THROUGH_PASS_SPEED });
      if (this.motion) this.motion.runOn = burstRun(mover, via, spot, bendS, receiveAt, this.motion.duration);
    }, { [mover]: via });
    if (!this.motion) return;
    this.motion.runOn = bendRun(mover);
    this.motion.windsUp = { id: holder, style, dir: kickDirection(ballAt, receiveAt), started: false };
  }

  /** 首を 振る 走りなら、その 走りを 大きく 写し、振り終えられる 長さに のばす */
  private stepBack(ids: string[], holder: string, next: Beat): void {
    const points = [holder, ...ids].flatMap((id) => [{ ...this.positions[id] }, next.positions[id]]);
    this.cameraShot = { points, overview: { actor: lerp(next.positions[holder], next.positions[ids[0]], 0.5), points } };
    if (this.motion) this.motion.backSteps = ids;
  }

  private track(next: Beat): void {
    if (!next.tracks) return;
    const points = [next.holder, ...next.tracks].flatMap((id) => [{ ...this.positions[id] }, next.positions[id]]);
    this.cameraShot = { points, overview: { actor: next.positions[next.holder], points } };
  }

  private stepAside(facing: Vec, holder: string, next: Beat): void {
    const receivers = next.options.flatMap((o) => (o.kind === 'pass' && o.to ? [o.to] : []));
    const points = [holder, ...receivers, ...(next.backSteps ?? [])].flatMap((id) => [{ ...this.positions[id] }, next.positions[id]]);
    this.cameraShot = { points, overview: { actor: next.positions[holder], points } };
    if (this.motion) this.motion.sideSteps = facing;
  }

  private frameLookBack(mover: string, spot: Vec, shoulderChecks: string[] | undefined, run: number): number {
    if (!shoulderChecks?.includes(mover)) return run;
    const points = [{ ...this.positions[mover] }, spot];
    this.cameraShot = { points, overview: { actor: lerp(points[0], spot, 0.5), points } };
    return Math.max(run, SHOULDER_CHECK.runS);
  }

  private showDrawn(option: ActionOption, { ids, headline, sideOn }: NonNullable<ActionOption['draws']>, next: Beat, run: number): void {
    const mover = option.to!;
    const pulls = ids.map((id) => ({ from: { ...this.positions[id] }, to: next.positions[id] }));
    const spot = next.positions[mover];
    const points = [spot, ...pulls.flatMap(({ from, to }) => [to, from])];
    const drawnCenter = { x: pulls.reduce((sum, { to }) => sum + to.x, 0) / pulls.length, y: pulls.reduce((sum, { to }) => sum + to.y, 0) / pulls.length };
    this.cameraShot = { points, overview: { actor: lerp(spot, drawnCenter, 0.5), points } };
    const ball = next.positions[next.holder];
    const origin = { ...this.positions };
    const watching = sideOn ? this.watchBothSides(mover, spot, ids, sideOn) : null;
    const wait = (seconds: number, onDone: () => void) => this.startMotion(next.positions, ball, ball, seconds, 0, undefined, onDone);
    this.startMotion(next.positions, this.positions[next.holder], ball, watching ? Math.max(run, SIDE_ON.runS) : run, 0, undefined, () => {
      const missed = watching ? this.unseenSides(watching) : [];
      if (watching && missed.length > 0) {
        this.loseUnseen(watching, watching.watched[missed[0]][0], spot, origin);
        return;
      }
      if (watching) this.record(option, spot, option.note, origin);
      this.showCaption('');
      this.pitch.setMarks(Object.fromEntries(ids.map((id) => [id, 'ひきつけた！'])), pulls);
      for (const id of ids) this.pitch.alert(id);
      this.sfx.opened();
      this.tell(headline, option.note, true);
      wait(DRAWN_SHOW_S, () => {
        this.enterBeat(next);
        this.cameraShot = this.decisionShot();
        if (watching) this.lowerSight(watching);
        wait(DRAWN_RETURN_S, () => this.beginDecision());
      });
    }, next.curves);
    if (watching?.waits && this.motion) this.motion.hold = { at: GLANCE_HOLD_AT, done: () => this.unseenSides(watching).length === 0 };
  }

  private watchBothSides(id: string, spot: Vec, ids: string[], caption: string): SideOn {
    const isLeft = (rival: string) => this.positions[rival].x < spot.x;
    const watched = { left: ids.filter(isLeft), right: ids.filter((rival) => !isLeft(rival)) };
    const sideOn: SideOn = { id, watched, seen: new Set(), turn: 0, turnTo: 0, sight: 0, sightTo: 0, squareIn: 0, closing: false, waits: this.practice || this.guided };
    this.sideOn = sideOn;
    this.showCaption(caption);
    this.setPrompt(glancePrompt(this.unseenSides(sideOn), sideOn.waits));
    return sideOn;
  }

  private lowerSight(s: SideOn): void {
    s.squareIn = 0;
    s.turnTo = 0;
    s.sightTo = 0;
    s.closing = true;
  }

  private loseUnseen(s: SideOn, by: string, spot: Vec, origin: Record<string, Vec>): void {
    const note = '左右を たしかめないで 下がったので、見えていない FW に 寄せられた。着く 前に 左右へ フリックしよう';
    this.setPrompt(null);
    this.lowerSight(s);
    this.record(null, spot, note, origin);
    this.tell('見えていない 相手に 寄せられた', note, false);
    const ballAt = { ...this.positions[this.beat.holder] };
    this.sendBall(1.5, dist(ballAt, spot));
    this.loseBall(ballAt, spot, by, '見えていなかった！', s.id);
  }

  private defendersAt(positions: Record<string, Vec>): Vec[] {
    return this.stage.players.filter((p) => p.team === 'away' && !p.keeper).map((p) => positions[p.id]);
  }

  private doCarry(option: ActionOption, from: Vec): void {
    const result = option.result;
    const { holder, opensTo } = this.beat;
    if (result.type === 'next') {
      const next = this.stage.beats[result.beat];
      if (option.duel) {
        this.startDuel(option, option.duel, next);
        return;
      }
      this.record(option, next.positions[holder], option.note);
      this.tell(option.kind === 'touch' ? (opensTo ? FAR_FOOT : 'うまく 止めた！') : '運べた！', option.note, true);
      this.enterBeat(next);
      this.phase = 'moving';
      const duration = Math.max(0.9, dist(from, next.positions[holder]) / CARRY_SPEED, backStepDuration(next.backSteps ?? [], this.positions, next.positions), next.sideSteps ? sideStepDuration(from, next.positions[holder]) : 0);
      const trap = option.kind === 'touch' ? trapFor(this.pitch.ballPos, from, next.positions[holder], opensTo) : undefined;
      const reacts = option.kind === 'touch' ? (next.reacts ?? []) : [];
      if (reacts.length > 0) {
        const points = [holder, ...reacts].flatMap((id) => [{ ...this.positions[id] }, next.positions[id]]);
        for (const id of reacts) points.push({ x: this.positions[id].x, y: this.positions[id].y + NOTICE_HEADROOM_M });
        this.cameraShot = { points, overview: { actor: next.positions[holder], points } };
        this.showCaption('');
      }
      this.startMotion(beforeReaction(this.positions, next.positions, reacts), trap ? this.pitch.ballPos : from, next.positions[holder], duration + (trap ? TRAP_S / 2 : 0), 0, holder, reacts.length > 0 ? () => this.lure(reacts, next) : () => this.beginDecision(), next.curves);
      if (next.backSteps) this.stepBack(next.backSteps, holder, next);
      if (next.sideSteps) this.stepAside(next.sideSteps, holder, next);
      this.track(next);
      if (trap) this.trapWith(holder, trap, option.foot ?? trapFoot(trap, from, this.defendersAt(this.positions)));
      return;
    }
    const d = norm(option.dir ?? { x: 0, y: 1 });
    const reach = option.foot ? FOOT_LOST_M : 3;
    const to = { x: from.x + d.x * reach, y: from.y + d.y * reach };
    this.record(option, to, option.note);
    this.tell('とられた', option.note, false);
    if (result.type === 'lost') this.loseBall(incoming(this.beat) ? this.pitch.ballPos : from, to, result.by, '取られた！', holder);
    if (option.foot) this.pitch.trap(holder, option.foot);
  }

  private lure(ids: string[], next: Beat): void {
    const ball = { ...this.pitch.ballPos };
    const run = this.reactSeconds(ids, next);
    this.pitch.setMarks(Object.fromEntries(ids.map((id) => [id, NOTICE_MARK])), []);
    for (const id of ids) this.pitch.alert(id);
    this.sfx.opened();
    this.startMotion(this.positions, ball, ball, NOTICE_S, 0, undefined, () => {
      this.showCaption(next.caption);
      this.startMotion(next.positions, ball, ball, run, 0, undefined, () => {
        this.pitch.setMarks({}, []);
        this.beginDecision();
      });
    });
  }

  private startDuel(option: ActionOption, rival: string, next: Beat): void {
    const holder = this.beat.holder;
    const origin = { ...this.positions };
    const path = (id: string) => ({ from: origin[id], via: next.curves?.[id], to: next.positions[id] });
    const at = strikeAt(path(holder), path(rival));
    const forgiving = this.practice || this.guided;
    this.startMotion(next.positions, origin[holder], next.positions[holder], Math.max(0.9, dist(origin[holder], next.positions[holder]) / CARRY_SPEED), 0, holder, () => this.beginDecision(), next.curves);
    if (!this.motion) return;
    if (forgiving) this.motion.hold = { at, done: () => this.duel === null };
    this.duel = { option, rival, next, origin, strikeS: at * this.motion.duration, forgiving, lunged: false, called: false };
    this.phase = 'duel';
    document.body.classList.add('slowmo');
    this.setPrompt(duelPrompt(false));
  }

  private duelOffset(duel: Duel): number {
    return tapOffset(duel.strikeS - (this.motion?.elapsed ?? 0));
  }

  private tickDuel(duel: Duel): void {
    const offset = this.duelOffset(duel);
    const timing = judgeTap(offset);
    if (timing === 'late') {
      this.loseDuel(duel, 'タップが おそかった。相手が 足を 出した しゅん間を ねらおう');
      return;
    }
    const at = this.positions[duel.rival];
    if (offset >= -DUEL_LEAD_S) this.pitch.showTiming(at, Math.max(0, -offset / DUEL_LEAD_S), timing === 'just');
    if (!duel.lunged && offset >= -KICKS.short.impact) {
      duel.lunged = true;
      const ball = this.pitch.ballPos;
      this.pitch.kick(duel.rival, 'short', { x: ball.x - at.x, y: ball.y - at.y });
    }
    if (!duel.called && timing === 'just') {
      duel.called = true;
      this.sfx.tick();
      this.setPrompt(duelPrompt(true));
    }
  }

  private tapDuel(duel: Duel): void {
    const timing = judgeTap(this.duelOffset(duel));
    if (timing === 'just') this.winDuel(duel);
    else if (duel.forgiving) this.popup('まだ まだ…', '#ffffff');
    else this.loseDuel(duel, timing === 'early' ? 'タップが 早かった。相手が 足を 出すまで ひきつけよう' : 'タップが おそかった。相手が 足を 出した しゅん間を ねらおう');
  }

  private winDuel({ option, next, origin }: Duel): void {
    this.endDuel();
    this.sfx.swoosh();
    this.record(option, next.positions[this.beat.holder], option.note, origin);
    this.tell('ぬいた！', option.note, true);
    this.enterBeat(next);
    this.phase = 'moving';
  }

  private loseDuel({ rival, origin }: Duel, note: string): void {
    this.endDuel();
    this.phase = 'moving';
    const holder = this.beat.holder;
    const at = this.positions[holder];
    const ahead = norm(this.facing[holder] ?? { x: 0, y: 1 });
    const to = { x: at.x + ahead.x, y: at.y + ahead.y };
    this.record(null, to, note, origin);
    this.tell('とられた', note, false);
    this.loseBall({ ...this.pitch.ballPos }, to, rival, '取られた！', holder);
  }

  private endDuel(): void {
    this.duel = null;
    this.setPrompt(null);
    this.pitch.showTiming(null);
    document.body.classList.remove('slowmo');
  }

  private doShoot(option: ActionOption, flick: Flick, feet: Vec): void {
    const dir = norm(flick.dir);
    const header = this.beat.header === true;
    const from = header ? { x: feet.x + dir.x * DIVE.reach, y: feet.y + dir.y * DIVE.reach } : feet;
    this.record(option, { x: 0, y: GOAL.y }, option.note);
    this.kickNext(this.beat.holder, flick.power + 1, header ? 'header' : 'shot');
    const keeper = this.opposingKeeper();
    const keeperPos = this.keeperPos() ?? { x: 0, y: GOAL.y };
    const defenders = fieldDefenders(this.stage, this.beat);
    const shot = shotOutcome(from, flick.dir, flick.power, keeperPos, defenders);
    const rebound = option.result.type === 'next' && (shot === 'goal' || shot === 'saved') ? this.stage.beats[option.result.beat] : null;
    const outcome = rebound ? 'saved' : shot;
    const blocker = shotBlocker(from, flick.dir, defenders);
    const t = dir.y > 0 ? (GOAL.y - from.y) / dir.y : 20;
    const lineX = from.x + dir.x * t;
    const to = { ...this.positions };
    let ballTo: Vec;
    if (outcome === 'goal') ballTo = { x: lineX, y: GOAL.y };
    else if (outcome === 'wide') ballTo = { x: from.x + dir.x * (t + 4), y: from.y + dir.y * (t + 4) };
    else if (outcome === 'blocked' && blocker) ballTo = cutPoint(blocker, from, { x: lineX, y: GOAL.y });
    else {
      ballTo = { x: (lineX + keeperPos.x) / 2, y: GOAL.y - 1 };
      if (keeper) to[keeper.id] = { x: ballTo.x, y: ballTo.y - 0.3 };
    }
    if (header) this.runFocus = [feet, ballTo];
    const speed = Math.max(14, flick.power * 9);
    const duration = Math.max(0.45, dist(from, ballTo) / speed);
    if (outcome === 'saved' && keeper) this.pitch.react(keeper.id, 'Roll', impactOf(header ? 'header' : 'shot') + Math.max(0, duration - KEEPER_DIVE_LEAD_S));
    const shooter = this.beat.holder;
    const height = outcome === 'goal' ? shotHeight(flick.power) : 0;
    // 弧の 高さを 半分に すると、ラインの 上が 頂点に なり、網へ まっすぐ 刺さる
    this.startMotion(to, from, ballTo, duration, outcome === 'goal' ? height / 2 : 0.6, undefined, () => {
      if (rebound) {
        this.tell('キーパーが はじいた！', option.note, true);
        this.goTo(rebound, ballTo, { speed: MIN_PASS_SPEED });
        return;
      }
      this.tell(header && outcome === 'goal' ? 'ダイビングヘッド！' : SHOT_EFFECT[outcome], outcome === 'goal' ? option.note : SHOT_ADVICE[outcome], outcome === 'goal');
      if (outcome === 'goal') {
        const arrival = (dist(from, ballTo) / duration) * ARRIVAL_SPEED_RATIO;
        this.goalBall = enterGoal(lineX, height, dir, arrival);
        this.pitch.celebrate(shooter);
        this.sfx.cheer();
        this.popup('GOAL!!', '#ffd23f');
        this.finish(true, 'ゴール！', GOAL_RESULT_DELAY_MS);
        return;
      }
      this.sfx.bad();
      const message = { saved: 'キーパーに 止められた！', wide: 'シュートが 外れた！', weak: 'シュートが 弱かった！', blocked: 'DF に ブロックされた！' }[outcome];
      this.popup(message, '#ff8a8a');
      this.finish(false, message);
    });
    if (this.motion) this.motion.heightTo = height;
  }

  private loseBall(from: Vec, to: Vec, by: string, headline: string, carrier?: string): void {
    const target = { ...this.positions, [by]: to };
    if (carrier) {
      this.pitch.stopFending(carrier);
      target[carrier] = to;
      const toward = norm({ x: this.positions[by].x - to.x, y: this.positions[by].y - to.y });
      target[by] = { x: to.x + toward.x * PRESS_GAP_M, y: to.y + toward.y * PRESS_GAP_M };
    }
    this.pitch.alert(by);
    this.startMotion(target, from, to, Math.max(0.6, dist(from, to) / 14), 0, undefined, () => {
      this.pitch.setHolder(by);
      if (carrier) this.pitch.react(carrier, 'Hit');
      this.sfx.bad();
      this.popup(headline, '#ff8a8a');
      this.finish(false, headline);
    });
  }

  /** 受け手が 気づかずに 走りつづけ、パスが そのまま サイドラインを こえる */
  private kickOut(option: ActionOption, from: Vec, target: Vec): void {
    const receiver = option.to!;
    this.unaware = receiver;
    const k = (Math.sign(target.x - from.x) * OUT_X - from.x) / (target.x - from.x);
    const out = lerp(from, target, k);
    this.record(option, out, option.note);
    const duration = Math.max(0.6, dist(from, out) / OUT_PASS_SPEED);
    const heading = norm(this.driftDir(receiver) ?? { x: 0, y: -1 });
    const run = OUT_RUN_SPEED * duration;
    const ranOn = { x: target.x + heading.x * run, y: target.y + heading.y * run };
    const points = [from, target, ranOn, out];
    this.cameraShot = { points, overview: { actor: lerp(from, out, 0.5), points } };
    this.startMotion({ ...this.positions, [receiver]: ranOn }, from, out, duration, 0, undefined, () => {
      this.pitch.setHolder(null);
      this.sfx.whistle();
      this.popup(LOST_HEADLINE.out, '#ff8a8a');
      this.finish(false, LOST_HEADLINE.out);
    });
  }

  /** 相手に ボールが 渡り、フリーの 相手 by へ つながれる */
  private escape({ by, via }: { by: string; via?: string }, headline: string): void {
    if (!via) {
      this.passToRival(this.beat.holder, by, headline);
      return;
    }
    const from = { ...this.positions[this.beat.holder] };
    const stolenAt = this.positions[via];
    this.startMotion(this.positions, from, stolenAt, Math.max(0.6, dist(from, stolenAt) / SUPPORT_PASS_SPEED), 0, undefined, () => {
      this.pitch.setHolder(via);
      this.kickNext(via, 2, passStyleFor(dist(stolenAt, this.positions[by])));
      this.passToRival(via, by, headline);
    });
  }

  private passToRival(passer: string, by: string, headline: string): void {
    const from = { ...this.positions[passer] };
    const to = this.positions[by];
    const d = dist(from, to);
    this.pitch.alert(by);
    this.startMotion(this.positions, from, to, Math.max(0.6, d / MAX_PASS_SPEED), d > 25 ? 2.5 : 0, undefined, () => {
      this.pitch.setHolder(by);
      this.sfx.bad();
      this.popup(headline, '#ff8a8a');
      this.finish(false, headline);
    });
  }

  private timeout(): void {
    this.phase = 'moving';
    document.body.classList.remove('slowmo');
    this.pitch.showGuide(null, null);
    this.pitch.showFeet([]);
    this.setTimer(null);
    this.setPrompt(null);
    this.revealAll();
    const holder = this.positions[this.beat.holder];
    const by = this.nearestDefender(holder);
    this.pitch.setRuns([]);
    this.pitch.lightUp([]);
    this.pitch.pointAt(null);
    if (this.beat.throwIn) {
      const late = '投げるのに 時間を かけすぎて、相手の ボールに なった。受ける 味方と 早めに 合わせよう';
      this.record(null, holder, late);
      this.tell('相手の ボールに', late, false);
      this.sfx.whistle();
      this.popup('時間切れ！', '#ff8a8a');
      this.finish(false, '時間切れ！');
      return;
    }
    const escaped = this.beat.options.find((o) => o.result.type === 'lost' && o.result.how === 'escaped')?.result;
    if (escaped?.type === 'lost') {
      const late = '動くのが おそくて、相手に つながれた。とられる 前から 次を 考えておこう';
      this.record(null, this.positions[actorOf(this.beat)], late);
      this.tell(LOST_EFFECT.escaped, late, false);
      this.kickNext(this.beat.holder, 2, passStyleFor(dist(holder, this.positions[escaped.via ?? escaped.by])));
      this.escape(escaped, '時間切れ！');
      return;
    }
    const note = this.beat.mover ? '受ける 味方が 動かないので、ボールを持つ 味方は 出す 先が なくなった。早めに 行き先を 決めよう' : '考えすぎて 相手に つめられた。受ける前に 次を決めておこう';
    this.record(null, this.beat.mover ? this.positions[this.beat.mover] : holder, note);
    this.tell('相手に つめられた', note, false);
    this.loseBall(incoming(this.beat) ? this.pitch.ballPos : holder, holder, by, '時間切れ！', this.beat.holder);
  }

  private finish(success: boolean, headline: string, delay = RESULT_DELAY_MS): void {
    $('legend').hidden = true;
    this.phase = 'end';
    const failsBefore = this.fails.get(this.stage.id) ?? 0;
    this.fails.set(this.stage.id, success ? 0 : failsBefore + 1);
    const guideNow = !success && failsBefore + 1 === GUIDE_AFTER_FAILS;
    this.setTimer(null);
    this.setPrompt(null);
    const stars = starsFor(this.records, success);
    const saved = loadStars();
    if (stars > (saved[this.stage.id] ?? 0)) {
      saved[this.stage.id] = stars;
      localStorage.setItem(STARS_KEY, JSON.stringify(saved));
    }
    this.endTimers.push(window.setTimeout(() => {
      if (this.phase !== 'end') return;
      const showResult = () => this.showResult(success, headline, stars, guideNow);
      if (success && this.records.length > 0) this.playHighlights(headline, showResult);
      else showResult();
    }, delay));
  }

  /** クリアの手応えが伝わるよう、結果の一覧より先に 判断を 1 つずつ 積み上げて見せる */
  private playHighlights(headline: string, done: () => void): void {
    const list = $('hlList');
    const final = $('hlFinal');
    list.replaceChildren();
    final.hidden = true;
    $('hlHeadline').textContent = headline;
    $('hlHow').textContent = 'タップで スキップ';
    $('hlScore').textContent = `得点 ${scoreOf(this.records)}`;
    this.stopEnding();
    let shown = 0;
    const finished = () => !final.hidden;
    const showFinal = () => {
      final.hidden = false;
      $('hlHow').textContent = 'タップで つぎへ';
      this.sfx.cheer();
      this.endTimers.push(window.setTimeout(close, HIGHLIGHT_FINAL_MS));
    };
    const close = () => {
      this.stopEnding();
      if (this.phase === 'end') done();
    };
    const addRow = (quiet: boolean) => {
      const index = shown++;
      list.append(this.highlightRow(index));
      if (quiet) return;
      this.sfx.swoosh();
      const grade = this.records[index].grade;
      this.endTimers.push(window.setTimeout(() => this.gradeSound(grade), HIGHLIGHT_STAMP_MS));
    };
    this.records.forEach((_, i) => {
      this.endTimers.push(window.setTimeout(() => addRow(false), i * HIGHLIGHT_ROW_MS));
    });
    this.endTimers.push(window.setTimeout(showFinal, this.records.length * HIGHLIGHT_ROW_MS + HIGHLIGHT_STAMP_MS));
    $('highlight').onclick = () => {
      if (finished()) return close();
      this.endTimers.forEach(clearTimeout);
      this.endTimers = [];
      while (shown < this.records.length) addRow(true);
      showFinal();
    };
    this.show('highlight');
  }

  private highlightRow(index: number): HTMLLIElement {
    const record = this.records[index];
    const style = GRADE_STYLE[record.grade];
    const li = document.createElement('li');
    li.className = style.label.toLowerCase();
    li.style.setProperty('--c', style.color);
    const no = document.createElement('span');
    no.className = 'hl-no';
    no.textContent = String(index + 1);
    const map = document.createElement('canvas');
    const grade = gradeTag(record.grade);
    grade.classList.add('hl-grade');
    li.append(no, map, grade);
    requestAnimationFrame(() => drawReview(map, this.records, index));
    return li;
  }

  private gradeSound(grade: Grade): void {
    if (grade === 'cool') this.sfx.cool();
    else if (grade === 'good') this.sfx.good();
    else if (grade === 'ok') this.sfx.ok();
    else this.sfx.bad();
  }

  private showResult(success: boolean, headline: string, stars: number, guideNow: boolean): void {
    $('resultTitle').textContent = headline;
    $('resultTitle').className = `slash-title ${success ? 'gold' : 'red'}`;
    this.renderStars(success, stars);
    $('resultPraise').hidden = !success;
    $('resultPraise').textContent = success ? praiseFor(this.stage, this.records) : '';
    $('resultLesson').hidden = !success;
    this.renderLesson(LESSONS[this.stage.id]);
    const more = $<HTMLDetailsElement>('resultMore');
    // 閉じている あいだは canvas の 大きさが 0 なので、開いた ときに 描く
    more.ontoggle = () => {
      if (more.open) drawReview($<HTMLCanvasElement>('review'), this.records);
    };
    more.open = !success;
    $('resultScore').textContent = `得点 ${scoreOf(this.records)}`;
    const list = $('resultList');
    list.replaceChildren(
      ...this.records.map((r, i) => {
        const li = document.createElement('li');
        const style = GRADE_STYLE[r.grade];
        li.className = style.label.toLowerCase();
        li.style.setProperty('--c', style.color);
        const no = document.createElement('span');
        no.className = 'mark';
        no.textContent = String(i + 1);
        const note = document.createElement('p');
        note.textContent = r.note;
        li.append(no, gradeTag(r.grade, true), note);
        return li;
      }),
    );
    const hasNext = success && this.nextStage() !== undefined;
    $('next').hidden = !hasNext;
    $('guideNotice').hidden = !guideNow;
    $('timedNotice').hidden = !(success && this.practice);
    this.show('result');
    $('result').scrollTop = 0;
    if (more.open) drawReview($<HTMLCanvasElement>('review'), this.records);
    if (success) this.demo.play(this.stage, LESSONS[this.stage.id].act);
    else this.demo.stop();
  }

  private renderLesson({ when, act, why, wrong }: Lesson): void {
    $('lessonWhen').textContent = when;
    $('lessonAct').textContent = act;
    const ask = $('lessonAsk');
    ask.className = '';
    ask.textContent = 'なぜ？ えらんでみよう';
    const choices = (Math.random() < 0.5 ? [why, wrong] : [wrong, why]).map((text) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.addEventListener('click', () => {
        const correct = text === why;
        for (const choice of choices) {
          choice.disabled = true;
          choice.classList.add(choice.textContent === why ? 'right' : 'wrong');
        }
        ask.className = correct ? 'correct' : 'missed';
        ask.textContent = correct ? 'せいかい！' : 'おしい！ 答えは ○の ほう';
        if (correct) this.sfx.good();
        else this.sfx.ok();
      });
      return button;
    });
    $('lessonChoices').replaceChildren(...choices);
  }

  private renderStars(success: boolean, stars: number): void {
    const box = $('resultStars');
    this.starTimers.forEach(clearTimeout);
    this.starTimers = [];
    box.className = success ? '' : 'retry';
    if (!success) {
      box.textContent = 'もう一度 チャレンジ！';
      return;
    }
    const slots = Array.from({ length: 3 }, () => {
      const star = document.createElement('span');
      star.className = 'star';
      star.innerHTML = `<svg viewBox="0 0 100 100"><polygon class="shell" points="${STAR_POINTS}"/><polygon class="core" points="${STAR_POINTS}"/></svg>`;
      return star;
    });
    box.replaceChildren(...slots);
    slots.slice(0, stars).forEach((star, i) => {
      this.starTimers.push(
        window.setTimeout(() => {
          if ($('result').hidden) return;
          star.classList.add('on');
          box.classList.remove('hit');
          void box.offsetWidth;
          box.classList.add('hit');
          this.sfx.slam(i);
        }, STAR_FIRST_MS + i * STAR_STEP_MS),
      );
    });
  }
}

new Game(await loadPlayerAsset(`${import.meta.env.BASE_URL}models/player.glb`));

function gradeTag(grade: Grade, still = false): HTMLElement {
  const style = GRADE_STYLE[grade];
  const tag = document.createElement('span');
  tag.className = `grade-tag${still ? ' still' : ''}`;
  tag.style.setProperty('--c', style.color);
  const badge = document.createElement('b');
  badge.className = `badge ${style.label.toLowerCase()}`;
  badge.textContent = style.label;
  const pts = document.createElement('span');
  pts.className = 'pts';
  pts.textContent = `+${GRADE_POINTS[grade]}`;
  tag.append(badge, pts);
  return tag;
}

function foundMessage(found: PlayerDef[]): [string, string] {
  const rival = found.some((p) => p.team === 'away');
  const mate = found.some((p) => p.team === 'home');
  if (rival && mate) return ['味方と 相手が 見えた！', '#ffe08a'];
  return mate ? ['味方が いた！', '#8affb0'] : ['相手が いた！', '#ff8a8a'];
}

/** パネルを出し直しても 同じ演出が もう一度 走るように、アニメーションを 最初から やり直す */
function restartAnimations(root: HTMLElement): void {
  for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }
}
