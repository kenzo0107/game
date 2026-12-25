import { DEMO_INTROS, DEMO_WORDS } from './demoWords';
import { GOAL, GRADE_POINTS, actorOf, cornerShot, playersAt } from './judge';
import { strikeAt } from './duel';
import { beforeReaction, SHOULDER_CHECK, SIDE_ON, backStepDuration, sideStepDuration, ballProgress, bendDuration, bendRun, burstRun, curvePoint, lerpVec, lookBackYaw, motionDuration, runOnProgress, shoulderCheckYaw, demoGlance, sideOnPose, smooth, trapFor, trapPose, trapRunProgress, turnVec, TRAP_BALL_M, V_TURN, type RunOn, type Trap } from './motion';
import { fieldDefenders, lessonPoints } from './stages';
import type { ActionOption, Beat, PlayerDef, Stage, Vec } from './types';

type Positions = Record<string, Vec>;

export interface DemoCut {
  step: number;
  say: string;
  players: PlayerDef[];
  from: Positions;
  to: Positions;
  curves: Record<string, Vec>;
  ballFrom: Vec;
  ballTo: Vec;
  /** ボールを 足元に つけて 運ぶ 選手 */
  carrier?: string;
  hero: string;
  /** トラップの 前後だけ、id の 選手に 体の 向きを 出す */
  body?: { id: string; trap: Trap };
  opening?: Beat['opening'];
  /** 走りながら 首を 振って うしろを 確かめる 選手 */
  shoulderChecks?: string[];
  /** ボールを 見ながら 左右へ 体を 開いて 下がる 選手 */
  sideOn?: string;
  backSteps?: string[];
  /** ボールを 運ぶ 選手が、体の 向きを 保ったまま 横へ ステップする ときの その 向き */
  sideSteps?: Vec;
  runOn?: RunOn;
  /** タップで ぬく 相手と、ぬく しゅん間の 進みぐあい */
  duel?: { id: string; at: number };
  /** 頭の 上に「！」を 出して、つられる 選手 */
  lured?: string[];
  duration: number;
}

export interface Demo {
  cuts: DemoCut[];
  focus: Vec[];
}

const BALL_MPS = 16;
const RUN_MPS = 6;
const MIN_CUT_S = 0.8;
const READ_S = 0.7;
const END_S = 2;
/** 「タップ！」を 出しておく 長さ。動きの 進みぐあいで 数える */
const TAP_SIGN_SPAN = 0.4;

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

/** それぞれの 場面で いちばん 良い 選択肢を たどった、始まりから クリアまでの 道すじ */
export function modelPath(stage: Stage): { beat: Beat; option: ActionOption }[] {
  const path: { beat: Beat; option: ActionOption }[] = [];
  const seen = new Set<string>();
  let beat: Beat | null = stage.beats[stage.start];
  while (beat) {
    if (seen.has(beat.id)) throw new Error(`${stage.id}: お手本が ${beat.id} へ 戻ってしまう`);
    seen.add(beat.id);
    const option: ActionOption = beat.options.reduce((a, b) => (GRADE_POINTS[b.grade] > GRADE_POINTS[a.grade] ? b : a));
    path.push({ beat, option });
    beat = option.result.type === 'next' ? stage.beats[option.result.beat] : null;
  }
  return path;
}

export function buildDemo(stage: Stage): Demo {
  const path = modelPath(stage);
  const cuts: DemoCut[] = [];
  const cut = (c: Omit<DemoCut, 'duration' | 'curves'> & { curves?: Record<string, Vec> }) => {
    const farthest = Math.max(...Object.keys(c.to).map((id) => dist(c.from[id], c.to[id])));
    const base = Math.max(MIN_CUT_S, dist(c.ballFrom, c.ballTo) / BALL_MPS, farthest / RUN_MPS);
    cuts.push({ ...c, curves: c.curves ?? {}, duration: motionDuration(Math.max(base, c.shoulderChecks ? SHOULDER_CHECK.runS : 0, c.sideOn ? SIDE_ON.runS : 0, backStepDuration(c.backSteps ?? [], c.from, c.to), c.sideSteps && c.carrier ? sideStepDuration(c.from[c.carrier], c.to[c.carrier]) : 0), c.from, c.to) });
  };

  const showTrap = (id: string, at: Vec, next: Vec, opensTo?: Vec) => {
    const pass = cuts.at(-1);
    const received = pass && !pass.carrier && dist(pass.ballFrom, pass.ballTo) > 1;
    const trap = trapFor(received ? pass.ballFrom : at, at, next, opensTo);
    if (received) pass.body = { id, trap: { from: trap.from, to: trap.from } };
    return { id, trap };
  };

  path.forEach(({ beat, option }, step) => {
    const now = beat.positions;
    const ball = now[beat.holder];
    const hero = actorOf(beat);
    const next = option.result.type === 'next' ? stage.beats[option.result.beat] : null;
    const shared = { step, say: DEMO_WORDS[stage.id][step], players: playersAt(stage, beat), hero, opening: beat.opening };
    if (step === 0 && beat.from) {
      cut({ ...shared, say: DEMO_INTROS[stage.id], hero: Object.keys(beat.from)[0], from: { ...now, ...beat.from }, to: now, ballFrom: ball, ballTo: ball });
    }
    if (step === 0 && option.kind === 'touch' && stage.kickFrom) {
      const passer = now[stage.kickFrom];
      const pressed = { ...now, ...stage.press?.to };
      if (stage.press) cut({ ...shared, from: { ...now, ...stage.press.from }, to: pressed, ballFrom: passer, ballTo: passer });
      cut({ ...shared, from: pressed, to: now, ballFrom: passer, ballTo: ball });
    }
    if (option.kind === 'support') {
      if (next?.holder === beat.holder) {
        const arrived = beforeReaction(now, next.positions, next.reacts ?? []);
        cut({ ...shared, from: now, to: arrived, curves: next.curves, ballFrom: ball, ballTo: next.positions[beat.holder], carrier: beat.holder, shoulderChecks: next.shoulderChecks, sideOn: option.draws?.sideOn && hero });
        if (next.reacts) cut({ ...shared, from: arrived, to: next.positions, ballFrom: next.positions[beat.holder], ballTo: next.positions[beat.holder], carrier: beat.holder });
        return;
      }
      if (option.through) {
        cut({ ...shared, from: now, to: { ...now, ...option.through, [hero]: option.spot! }, ballFrom: ball, ballTo: option.spot! });
        return;
      }
      const via = option.onRun?.via;
      const moved = { ...now, ...option.onRun?.positions, [hero]: option.spot! };
      cut({ ...shared, from: now, to: moved, ballFrom: ball, ballTo: ball, shoulderChecks: option.onRun?.shoulderChecks, curves: via && { [hero]: via }, runOn: via && bendRun(hero) });
      const run = cuts.at(-1)!;
      if (via) run.duration = bendDuration(now[hero], via, option.spot!);
      const after = next?.positions ?? moved;
      cut({ ...shared, from: moved, to: after, curves: next?.curves, ballFrom: ball, ballTo: after[next?.holder ?? hero] });
      const pass = cuts.at(-1)!;
      if (via) pass.runOn = burstRun(hero, via, option.spot!, run.duration, after[hero], pass.duration);
      return;
    }
    if (option.kind === 'shoot') {
      const keeper = stage.players.find((p) => p.keeper && p.team === 'away');
      const defenders = fieldDefenders(stage, beat);
      const aim = cornerShot(ball, keeper ? now[keeper.id] : null, defenders);
      const k = (GOAL.y - ball.y) / aim.y;
      cut({ ...shared, from: now, to: now, ballFrom: ball, ballTo: { x: ball.x + aim.x * k, y: GOAL.y } });
      return;
    }
    if (next?.stolen) {
      const { from, positions } = next.stolen;
      cut({ ...shared, from: now, to: positions, ballFrom: ball, ballTo: positions[from] });
      cut({ ...shared, hero: from, from: positions, to: next.positions, ballFrom: positions[from], ballTo: next.positions[next.holder] });
      return;
    }
    const to = next?.positions ?? (option.space ? { ...now, [option.to!]: option.space } : now);
    const carrier = option.kind === 'pass' ? undefined : beat.holder;
    const turned = cuts.at(-1);
    const body =
      option.kind === 'touch'
        ? showTrap(beat.holder, ball, to[beat.holder], beat.opensTo)
        : turned?.carrier === beat.holder && turned.body
          ? { id: beat.holder, trap: { from: turned.body.trap.to, to: turned.body.trap.to } }
          : undefined;
    const path = (id: string) => ({ from: now[id], via: next?.curves?.[id], to: to[id] });
    const duel = option.duel ? { id: option.duel, at: strikeAt(path(beat.holder), path(option.duel)) } : undefined;
    const reacts = option.kind === 'touch' || option.kind === 'pass' ? next?.reacts : undefined;
    const settled = beforeReaction(now, to, reacts ?? []);
    if (option.vTurn && body) body.trap.vTurn = true;
    cut({ ...shared, from: now, to: settled, curves: next?.curves, ballFrom: ball, ballTo: to[next?.holder ?? option.to ?? beat.holder], carrier, body, duel, backSteps: next?.backSteps, sideSteps: next?.sideSteps });
    if (option.vTurn) cuts.at(-1)!.duration += V_TURN.pulledS;
    if (option.kind === 'touch' && reacts && body) cut({ ...shared, from: settled, to, ballFrom: to[beat.holder], ballTo: to[beat.holder], carrier, body: { id: body.id, trap: { from: body.trap.to, to: body.trap.to } }, lured: reacts });
    if (option.kind === 'pass' && next && reacts) cut({ ...shared, from: settled, to, ballFrom: to[next.holder], ballTo: to[next.holder], carrier: next.holder });
  });

  const focus = [...path.flatMap(({ beat }) => lessonPoints(stage, beat, () => true)), ...cuts.flatMap((c) => [c.ballFrom, c.ballTo, c.from[c.hero], c.to[c.hero]])];
  return { cuts, focus };
}

const COLORS = { home: '#1e63d6', away: '#f5b400', keeper: '#a06bff' };
const MARKER_COLOR = '#ffffff';
const MARGIN_M = 3;

/** お手本を くり返し 再生する。canvas が 隠れたら 止まる */
export class DemoPlayer {
  private frameId = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly say: HTMLElement,
  ) {}

  stop(): void {
    cancelAnimationFrame(this.frameId);
  }

  play(stage: Stage, ending: string): void {
    this.stop();
    const demo = buildDemo(stage);
    let index = 0;
    let time = 0;
    let last = performance.now();
    this.speak(demo.cuts[0].say, false);
    const tick = (now: number) => {
      if (this.canvas.clientWidth === 0) return;
      time += Math.min(0.05, (now - last) / 1000);
      last = now;
      const cut = demo.cuts[index];
      // 同じ ことばの 続きでは 読む 間を おかない。間を おくと、走りと パスが べつべつの 手に 見える
      const wait = index > 0 && demo.cuts[index - 1].say === cut.say ? 0 : READ_S;
      const finale = index === demo.cuts.length - 1;
      const t = Math.min(1, Math.max(0, (time - wait) / cut.duration));
      this.draw(stage, demo, cut, t);
      if (finale && t >= 1) this.speak(ending, true);
      if (time >= wait + cut.duration + (finale ? END_S : 0)) {
        index = finale ? 0 : index + 1;
        time = 0;
        this.speak(demo.cuts[index].say, false);
      }
      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private speak(text: string, ending: boolean): void {
    if (this.say.textContent !== text) this.say.textContent = text;
    this.say.classList.toggle('ending', ending);
  }

  private draw(stage: Stage, demo: Demo, cut: DemoCut, t: number): void {
    const { canvas } = this;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const xs = demo.focus.map((p) => p.x);
    const ys = demo.focus.map((p) => p.y);
    const [minX, maxX, minY, maxY] = [Math.min(...xs) - MARGIN_M, Math.max(...xs) + MARGIN_M, Math.min(...ys) - MARGIN_M, Math.max(...ys) + MARGIN_M];
    const scale = Math.min(w / (maxX - minX), h / (maxY - minY));
    const at = (p: Vec): Vec => ({ x: w / 2 + (p.x - (minX + maxX) / 2) * scale, y: h / 2 - (p.y - (minY + maxY) / 2) * scale });
    const radius = Math.min(13, Math.max(7, scale * 0.9));

    this.drawPitch(ctx, w, h, at, scale, stage);

    const place = (id: string, time = t): Vec => {
      const turning = cut.body?.id === id && cut.body.trap.vTurn;
      const k = cut.runOn?.id === id ? runOnProgress(cut.runOn, time) : smooth(turning ? trapRunProgress(time * cut.duration, cut.duration, true) : time);
      return cut.curves[id] ? curvePoint(cut.from[id], cut.curves[id], cut.to[id], k) : lerpVec(cut.from[id], cut.to[id], k);
    };
    const circle = (p: Vec, r: number) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    };

    if (cut.opening) {
      circle(at(cut.opening.at), cut.opening.radius * scale);
      ctx.fillStyle = 'rgba(143,247,255,0.4)';
      ctx.fill();
    }
    const runs = cut.curves[cut.hero] !== undefined || dist(cut.from[cut.hero], cut.to[cut.hero]) > 1;
    if (runs) this.drawRoute(ctx, at(cut.from[cut.hero]), at(cut.curves[cut.hero] ?? lerpVec(cut.from[cut.hero], cut.to[cut.hero], 0.5)), at(cut.to[cut.hero]), '#ffffff');
    if (!cut.carrier && dist(cut.ballFrom, cut.ballTo) > 1) this.drawRoute(ctx, at(cut.ballFrom), at(lerpVec(cut.ballFrom, cut.ballTo, 0.5)), at(cut.ballTo), '#ffd23f');

    const pose = cut.body && trapPose(cut.body.trap, t * cut.duration);
    const facing = pose?.dir;
    if (cut.body && facing) this.drawNose(ctx, at(place(cut.body.id)), facing, radius);

    for (const id of cut.shoulderChecks ?? []) {
      const run = { x: cut.to[id].x - cut.from[id].x, y: cut.to[id].y - cut.from[id].y };
      this.drawNose(ctx, at(place(id)), turnVec(run, shoulderCheckYaw(t)), radius);
    }

    for (const id of cut.backSteps ?? []) {
      const p = place(id);
      const ball = cut.carrier ? place(cut.carrier) : lerpVec(cut.ballFrom, cut.ballTo, ballProgress(t));
      this.drawNose(ctx, at(p), { x: ball.x - p.x, y: ball.y - p.y }, radius);
    }

    if (cut.sideSteps && cut.carrier) this.drawNose(ctx, at(place(cut.carrier)), cut.sideSteps, radius);

    if (cut.sideOn) {
      const p = place(cut.sideOn);
      const { body, look } = sideOnPose(p, cut.ballFrom, demoGlance(t));
      const center = Math.atan2(-body.y, body.x);
      ctx.beginPath();
      ctx.moveTo(at(p).x, at(p).y);
      ctx.arc(at(p).x, at(p).y, radius * 4, center - SIDE_ON.sightRad, center + SIDE_ON.sightRad);
      ctx.fillStyle = 'rgba(143,247,255,0.35)';
      ctx.fill();
      this.drawNose(ctx, at(p), turnVec(body, look), radius);
    }

    if (cut.runOn) {
      const { id } = cut.runOn;
      const [before, me, after] = [Math.max(0, t - 0.01), t, Math.min(1, t + 0.01)].map((time) => place(id, time));
      const facing = { x: after.x - before.x, y: after.y - before.y };
      const ball = lerpVec(cut.ballFrom, cut.ballTo, ballProgress(t));
      this.drawNose(ctx, at(me), turnVec(facing, lookBackYaw(cut.runOn, t, facing, { x: ball.x - me.x, y: ball.y - me.y })), radius);
    }

    for (const player of [...cut.players].sort((a, b) => Number(a.id === cut.hero) - Number(b.id === cut.hero))) {
      const p = at(place(player.id));
      circle(p, radius);
      ctx.fillStyle = player.keeper ? COLORS.keeper : COLORS[player.team];
      ctx.fill();
      ctx.lineWidth = player.id === cut.hero ? 3 : 1.5;
      ctx.strokeStyle = player.id === cut.hero ? '#ffffff' : 'rgba(0,0,0,0.45)';
      ctx.stroke();
    }

    if (cut.duel && t >= cut.duel.at && t < cut.duel.at + TAP_SIGN_SPAN) {
      const p = at(place(cut.duel.id));
      circle(p, radius * 1.9);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffd23f';
      ctx.stroke();
      this.drawSign(ctx, 'タップ！', p, radius);
    }

    for (const id of cut.lured ?? []) this.drawSign(ctx, '！', at(place(id)), radius);

    const glance = cut.sideOn ? demoGlance(t) : 0;
    if (glance !== 0) this.drawSign(ctx, glance < 0 ? '◀ フリック' : 'フリック ▶', at(place(cut.sideOn!)), radius);

    const ball = at(cut.carrier ? place(cut.carrier) : lerpVec(cut.ballFrom, cut.ballTo, ballProgress(t)));
    // 持っている 選手の 丸に かくれないよう、体の 向きが わかる ときは その 前へ、ほかは 右下へ ずらす
    const beside: Vec = { x: 0.75, y: 0.75 };
    const turning = cut.body?.trap.vTurn ? cut.body.trap : undefined;
    // V ターンの ボールは 足元より 遠くで ふれるので、前の パスの 終わりの 位置から つなげないと 飛んで 見える
    const held = pose && turning ? lerpVec(turning.from, { x: pose.ball.x / TRAP_BALL_M.feet, y: pose.ball.y / TRAP_BALL_M.feet }, pose.caught) : facing;
    const front = cut.sideSteps ? { x: cut.sideSteps.x * 0.9, y: -cut.sideSteps.y * 0.9 } : held ? { x: held.x * 1.7, y: -held.y * 1.7 } : beside;
    const holds = (p: Vec, spots: Positions) => cut.body !== undefined && dist(p, spots[cut.body.id]) < 0.01;
    const offset = cut.carrier ? front : lerpVec(holds(cut.ballFrom, cut.from) ? front : beside, holds(cut.ballTo, cut.to) ? front : beside, t);
    circle({ x: ball.x + radius * offset.x, y: ball.y + radius * offset.y }, radius * 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#111111';
    ctx.stroke();
  }

  private drawSign(ctx: CanvasRenderingContext2D, text: string, p: Vec, radius: number): void {
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#111111';
    ctx.strokeText(text, p.x, p.y - radius * 2.4);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(text, p.x, p.y - radius * 2.4);
  }

  private drawNose(ctx: CanvasRenderingContext2D, p: Vec, facing: Vec, radius: number): void {
    const angle = Math.atan2(-facing.y, facing.x);
    const point = (r: number, turn: number) => [p.x + Math.cos(angle + turn) * r, p.y + Math.sin(angle + turn) * r] as const;
    ctx.beginPath();
    ctx.moveTo(...point(radius * 1.75, 0));
    ctx.lineTo(...point(radius, 0.8));
    ctx.lineTo(...point(radius, -0.8));
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  private drawPitch(ctx: CanvasRenderingContext2D, w: number, h: number, at: (p: Vec) => Vec, scale: number, stage: Stage): void {
    ctx.fillStyle = '#2f8f3a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#37a043';
    for (let y = -60; y < 60; y += 10) ctx.fillRect(0, at({ x: 0, y: y + 5 }).y, w, 5 * scale);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    if (stage.cones) {
      ctx.beginPath();
      for (const cone of stage.cones) {
        const p = at(cone);
        ctx.rect(p.x - 2, p.y - 2, 4, 4);
      }
      ctx.fillStyle = '#ff7a1a';
      ctx.fill();
      ctx.fillStyle = MARKER_COLOR;
      for (const marker of stage.markers ?? []) {
        const p = at(marker);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    const box = (x: number, y: number, width: number, height: number) => {
      const p = at({ x, y });
      ctx.strokeRect(p.x, p.y, width * scale, height * scale);
    };
    box(-34, GOAL.y, 68, GOAL.y * 2);
    box(-34, GOAL.y, 68, GOAL.y);
    box(-20.16, GOAL.y, 40.32, 16.5);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    box(-GOAL.halfWidth, GOAL.y + 1, GOAL.halfWidth * 2, 1);
  }

  private drawRoute(ctx: CanvasRenderingContext2D, a: Vec, via: Vec, b: Vec, color: string): void {
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(via.x, via.y, b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
}
