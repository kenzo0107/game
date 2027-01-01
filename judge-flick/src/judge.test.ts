import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ACTOR_CENTER_BOX, FOCUS_EDGE, framingFor, overviewFor, placeCamera, toWorld } from './framing';
import { buildDemo, modelPath } from './demo';
import { BALL_RADIUS, NET_DEPTH_M, advanceInGoal, enterGoal, netPush, shotHeight, type GoalBall } from './goalNet';
import { DUEL_LEAD_S, DUEL_SLOW, TAP_WINDOW_S, duelRate, judgeTap, strikeAt, tapOffset } from './duel';
import { DEMO_INTROS, DEMO_WORDS } from './demoWords';
import { ballAvoid, bubbleAvoid, fingerAvoid, placeBubble, promptFor, type BubbleScene, glancePrompt } from './prompt';
import { termsFor } from './glossary';
import { LESSONS } from './lessons';
import { PRAISE, farFootNote, firstSentence, praiseFor } from './praise';
import { beforeReaction, BACK_RUN, BACK_STEP, backRunBounce, backRunFeet, DASH, SIDE_ON, backStepBounce, backStepFeet, SIDE_STEP, sideStepFeet, sideStepTuck, demoGlance, sideOnPose, bendDuration, bendRun, burstRun, curveDashes, lookBackYaw, runOnProgress, SHOULDER_CHECK, dashCenters, PASS_CLEARANCE_M, PLAYER_MAX_SPEED_MPS, canCut, shoulderCheckYaw, closestApproach, curvePoint, fallHeight, keepClosing, lerpVec, meetsBall, motionDuration, receivePass, smooth, TRAP_BALL_M, TRAP_CATCH_S, TRAP_CUSHION_S, TRAP_S, trapFoot, trapFor, trapMotion, trapPose, trapRunProgress, turnVec, turnsToRun, touchTurn } from './motion';
import kickLongLeft from './clips/kick-long-left.json';
import kickLongRight from './clips/kick-long-right.json';
import kickShortLeft from './clips/kick-short-left.json';
import kickShortRight from './clips/kick-short-right.json';
import kickShotLeft from './clips/kick-shot-left.json';
import kickShotRight from './clips/kick-shot-right.json';
import { DIVE, FOLLOW_THROUGH_S, KICKS, LONG_KICK_M, RECOVER_S, divePose, kickEnded, nearFoot, passStyleFor, type KickStyle } from './kick';
import { MENU_HASH, stageFromHash, stageHash } from './route';
import { AREAS, CUT_REACTION_S, STAGES, RONDO_PASSES, SUPPORT_HEIGHT_M, distanceToSegment, fieldDefenders, isOffside, lessonPoints, choiceTargets, shotOnly, shotPoints } from './stages';
import { GOAL, SHOT_BLOCK_M, SHOT_MIN_POWER, actorOf, cornerShot, flickPower, scoreOf, guideFor, gradeWithScan, holdProgress, holdsDribble, isDefending, matchOption, missReason, missesRun, passTarget, passQuality, shotOutcome, starsFor, startFacing } from './judge';
import type { ActionOption, Beat, DecisionRecord, Grade, Vec } from './types';

const stage = (id: string) => STAGES.find((s) => s.id === id)!;
const beat = (stageId: string, beatId: string): Beat => stage(stageId).beats[beatId];
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
// 近くで 受けると 出す 先が なくなる ことを 教える 場面。逃げ道を 残すと 同じ 場面を くり返せて しまう
const DEAD_ENDS = new Set(['lb-1b']);

describe('フリックから選択肢を決める', () => {
  it('走る 選手を 動かす 場面では、どの むきに なぞっても 走りか やり直しに なり、ボールの 選手は パスを 出さない', () => {
    const beats = STAGES.flatMap((s) => Object.values(s.beats)).filter((b) => b.mover);
    expect(beats.map((b) => b.id)).toContain('rn-1');
    for (const b of beats) {
      for (let deg = 0; deg < 360; deg += 5) {
        const rad = (deg * Math.PI) / 180;
        const flick = { dir: { x: Math.cos(rad), y: Math.sin(rad) }, power: 2, dribble: false };
        expect(missesRun(b, flick) || matchOption(b, flick)?.kind === 'support', `${b.id} ${deg}度`).toBe(true);
      }
    }
  });

  it('裏へ 抜けるの 最初の 場面で、輪の ない むきへ なぞると やり直しに なる', () => {
    expect(missesRun(beat('run', 'rn-1'), { dir: { x: 1, y: 0 }, power: 2, dribble: false })).toBe(true);
  });

  it('ねらいが ずれたら、いちばん 近い 行き先から どちらへ ずれたかを 伝える', () => {
    const b = beat('ro-feint', 'ro7-1');
    const from = b.positions[b.mover!];
    const spot = b.options[0].spot!;
    const turned = (deg: number) => {
      const a = Math.atan2(spot.y - from.y, spot.x - from.x) + (deg * Math.PI) / 180;
      return { x: Math.cos(a), y: Math.sin(a) };
    };
    const ahead = { ...b, options: [{ ...b.options[0], spot: { x: from.x, y: from.y + 5 } }] };
    expect(missReason(ahead, { x: 1, y: 1 })).toBe('なぞった 向きが 動く 先より 右に ずれた');
    expect(missReason(ahead, { x: -1, y: 1 })).toBe('なぞった 向きが 動く 先より 左に ずれた');
    expect(missReason(b, turned(180))).toBe('動く 先と ちがう ほうへ なぞった');
    const across = { ...b, options: [{ ...b.options[0], spot: { x: from.x + 5, y: from.y } }] };
    expect(missReason(across, { x: 1, y: 1 })).toBe('なぞった 向きが 動く 先より 上に ずれた');
    expect(missReason(across, { x: 1, y: -1 })).toBe('なぞった 向きが 動く 先より 下に ずれた');
  });

  it('パスを 出す 場面で ずれた ねらいは、やり直しに しない', () => {
    expect(missesRun(beat('scan', 's2-1'), { dir: { x: -1, y: -0.2 }, power: 2, dribble: false })).toBe(false);
  });

  it('高さを 決める 場面では、受ける 味方から マーカーへの むきで 選ぶ', () => {
    for (const b of Object.values(stage('rondo').beats).filter((x) => x.mover)) {
      const mover = b.positions[b.mover!];
      for (const o of b.options) {
        const dir = { x: o.spot!.x - mover.x, y: o.spot!.y - mover.y };
        expect(matchOption(b, { dir, power: 1, dribble: false }), b.id).toBe(o);
        expect(matchOption(b, { dir, power: 1, dribble: true }), b.id).toBe(o);
      }
      const cool = b.options.find((o) => o.grade === 'cool')!;
      const guide = guideFor(b, null)!;
      expect(matchOption(b, { dir: guide.dir, power: 1, dribble: false }), b.id).toBe(cool);
    }
  });

  it('止めて待ってから離すと ドリブルになる', () => {
    const option = matchOption(beat('scan', 's2-1'), { dir: { x: 0.7, y: 1 }, power: 0.8, dribble: true });
    expect(option?.kind).toBe('dribble');
    expect(option?.grade).toBe('good');
  });

  it('止めずに離すと 向けた方向の味方へのパスになる', () => {
    const option = matchOption(beat('scan', 's2-1'), { dir: { x: 17, y: -6 }, power: 2, dribble: false });
    expect(option?.to).toBe('h2');
  });

  it('どの選択肢とも 向きが合わなければ 選ばれない', () => {
    expect(matchOption(beat('scan', 's2-1'), { dir: { x: -1, y: -0.2 }, power: 2, dribble: false })).toBeNull();
  });

  it('ドリブルの選択肢が無い向きで 止めて待っても パスとして扱う', () => {
    const option = matchOption(beat('scan', 's2-1'), { dir: { x: 17, y: -6 }, power: 1, dribble: true });
    expect(option?.to).toBe('h2');
  });

  it('トラップの場面では 速さに関係なく トラップの向きで選ぶ', () => {
    const option = matchOption(beat('body', 's3-1'), { dir: { x: 0, y: -1 }, power: 3, dribble: false });
    expect(option?.kind).toBe('touch');
    expect(option?.grade).toBe('ok');
  });

  it('ゴールから少し外れた向きでも シュートとして蹴る', () => {
    const option = matchOption(beat('body', 's3-3'), { dir: { x: -0.8, y: 1 }, power: 3, dribble: false });
    expect(option?.kind).toBe('shoot');
  });

  it('ゴールの方向へ なぞると シュートになる', () => {
    const option = matchOption(beat('scan', 's2-4'), { dir: { x: -11, y: 18 }, power: 3, dribble: false });
    expect(option?.kind).toBe('shoot');
  });
});

describe('スルーパス', () => {
  const b = () => beat('scan', 's2-3');
  const through = () => b().options.find((o) => o.space)!;
  const aimAt = (p: Vec) => ({ x: p.x - b().positions.h7.x, y: p.y - b().positions.h7.y });

  it('スペースを ねらうと 通り、受け手の 今の 足元を ねらうと カットされる', () => {
    expect(matchOption(b(), { dir: aimAt(through().space!), power: 2.5, dribble: false })).toBe(through());
    expect(matchOption(b(), { dir: aimAt(b().positions.h9), power: 2.5, dribble: false })?.result).toEqual({ type: 'lost', by: 'a5' });
  });

  it('お手本の 矢印は 2人の DF の 間を 通って スペースへ 向く', () => {
    const from = b().positions.h7;
    const space = through().space!;
    const { dir } = guideFor(b(), null)!;
    expect(dir).toEqual(aimAt(space));
    const side = (p: Vec) => Math.sign(dir.x * (p.y - from.y) - dir.y * (p.x - from.x));
    expect(side(b().positions.a5) * side(b().positions.a2)).toBe(-1);
    for (const d of ['a5', 'a2']) expect(distanceToSegment(b().positions[d], from, space)).toBeGreaterThan(1.6);
  });

  const spaces = () => STAGES.flatMap((s) => Object.values(s.beats).flatMap((x) => x.options.filter((o) => o.space).map((o) => ({ s, x, o }))));

  it('「スルーパス」と 教える パスは、すべて スペースを ねらう', () => {
    const feet = STAGES.flatMap((s) => Object.values(s.beats).flatMap((x) => x.options.filter((o) => o.kind === 'pass' && o.note.includes('スルーパス') && !o.space).map((o) => `${x.id} → ${o.to}`)));
    expect(feet).toEqual([]);
  });

  it('スペースへの コースは、どの DF にも ふさがれていない', () => {
    const blocked = spaces().flatMap(({ s, x, o }) =>
      s.players.filter((p) => p.team === 'away' && !p.keeper && distanceToSegment(x.positions[p.id], x.positions[x.holder], o.space!) <= PASS_CLEARANCE_M).map((p) => `${x.id} → ${o.to}：${p.id}`),
    );
    expect(blocked).toEqual([]);
  });

  it('「裏へ 抜け出す」の 折り返しは、走りこむ 先へ 出すと いちばん 良く、足元へ 出すと 走りが 止まる', () => {
    const x = beat('behind', 'bh-2');
    const from = x.positions.h11;
    const pick = (p: Vec) => matchOption(x, { dir: { x: p.x - from.x, y: p.y - from.y }, power: 2, dribble: false });
    for (const ahead of [{ x: -3, y: 31 }, { x: -2, y: 34 }, { x: 0, y: 35 }]) expect(pick(ahead)).toMatchObject({ to: 'h8', grade: 'cool' });
    expect(pick(x.positions.h8)).toMatchObject({ to: 'h8', grade: 'ok' });
  });

  it('光る スペースの 中心は、ねらう 輪と 同じ', () => {
    for (const { x, o } of spaces()) if (x.opening) expect(x.opening.at, x.id).toEqual(o.space);
  });

  it('スペースと 受け手の 足元の、どちらへ なぞっても「ねらいが ずれた」に ならない', () => {
    for (const { x, o } of spaces()) {
      const from = x.positions[x.holder];
      const pick = (p: Vec) => matchOption(x, { dir: { x: p.x - from.x, y: p.y - from.y }, power: 2, dribble: false });
      expect(pick(o.space!), x.id).toBe(o);
      expect(pick(x.positions[o.to!]), `${x.id} 足元`).not.toBeNull();
    }
  });

  it('スペースは、つぎの 場面で 受け手が 走りこんでいる 場所と 同じ', () => {
    for (const s of STAGES) for (const x of Object.values(s.beats)) for (const o of x.options) {
      if (o.space && o.result.type === 'next') expect(s.beats[o.result.beat].positions[o.to!], x.id).toEqual(o.space);
    }
  });
});

describe('止めて ドリブルに 変わるまで', () => {
  const b = () => beat('scan', 's2-1');
  it('ドリブルできる 向きで 止めている あいだ 進み、450ミリ秒で 変わる', () => {
    expect([0, 225, 450, 900].map((ms) => holdProgress(b(), { x: 0.7, y: 1 }, ms))).toEqual([0, 0.5, 1, 1]);
  });
  it('止めて ドリブルに なったら、ねらいを 少し 動かしても 続き、ドリブルの ない 向きへ 動かすと 終わる', () => {
    expect(holdsDribble(b(), { x: 0.7, y: 1 }, 450, false)).toBe(true);
    expect(holdsDribble(b(), { x: 0.6, y: 1 }, 0, true)).toBe(true);
    expect(holdsDribble(b(), { x: 17, y: -6 }, 0, true)).toBe(false);
  });
  it('ドリブルしか ない 向きを 止めずに 通ってから 味方へ 向けると、パスに なる', () => {
    const s3 = beat('body', 's3-2');
    const rad = (deg: number) => ({ x: Math.sin((deg * Math.PI) / 180), y: Math.cos((deg * Math.PI) / 180) });
    expect(holdProgress(s3, rad(-20), 0)).toBe(1);
    let dribble = false;
    for (let deg = -20; deg <= 17; deg++) dribble = holdsDribble(s3, rad(deg), 0, dribble);
    expect(matchOption(s3, { dir: rad(17), power: 2, dribble })?.to).toBe('h9');
  });
  it('ドリブルの ない 向きでは、止めても 変わらない', () => {
    expect(holdProgress(b(), { x: 17, y: -6 }, 900)).toBeNull();
  });
});

describe('パスの強さ', () => {
  it.each([
    [10, 1.2, 'ok'],
    [10, 0.4, 'weak'],
    [10, 4, 'strong'],
    [25, 2.5, 'ok'],
    [5, 2, 'ok'],
    [5, 3.5, 'strong'],
  ] as const)('%dm に 強さ %d は %s', (distance, power, expected) => {
    expect(passQuality(distance, power)).toBe(expected);
  });
});

describe('スマホ（幅 390px）での 矢印の長さと 強さ', () => {
  const phone = (px: number) => flickPower(px, 390);
  it('長く なぞるほど 強くなる', () => {
    expect(phone(200)).toBeGreaterThan(phone(100));
  });
  it('ふつうの長さなら 短いパスも 長いパスも 届いて 強すぎない', () => {
    expect(passQuality(7, phone(100))).toBe('ok');
    expect(passQuality(10, phone(100))).toBe('ok');
    expect(passQuality(25, phone(100))).toBe('ok');
  });
  it('画面いっぱいまで 引くと 短いパスは 強すぎに なる', () => {
    expect(passQuality(10, phone(330))).toBe('strong');
  });
  it('ちょっとだけ 引いても 長いパスは 届かない', () => {
    expect(passQuality(25, phone(40))).toBe('weak');
  });
  it('ふつうの長さなら シュートは 弱すぎに ならない', () => {
    expect(phone(100)).toBeGreaterThanOrEqual(SHOT_MIN_POWER);
  });
});

describe('シュート', () => {
  const from = { x: 9, y: 34 };
  const keeper = { x: 1.8, y: 50.5 };
  it('キーパーの逆を 強く ねらえば 入る', () => {
    expect(shotOutcome(from, { x: -11.5, y: 18.5 }, 2.5, keeper)).toBe('goal');
  });
  it('キーパーの正面は 止められる', () => {
    expect(shotOutcome(from, { x: 1.8 - 9, y: 18.5 }, 2.5, keeper)).toBe('saved');
  });
  it('ゴールの外へ 向けると 外れる', () => {
    expect(shotOutcome(from, { x: -20, y: 18.5 }, 2.5, keeper)).toBe('wide');
  });
  it('弱いシュートは 入らない', () => {
    expect(shotOutcome(from, { x: -11.5, y: 18.5 }, 0.8, keeper)).toBe('weak');
  });
  it('コースに DF が いると ブロックされる', () => {
    expect(shotOutcome(from, { x: -11.5, y: 18.5 }, 2.5, keeper, [{ x: 3, y: 44 }])).toBe('blocked');
  });
  it('キーパーの 逆の すみを DF が ふさいでいると、もう一方の すみを ねらう', () => {
    const blocker = { x: 3, y: 44 };
    expect(shotOutcome(from, cornerShot(from, keeper, [blocker]), 2.5, { x: -3, y: 50.5 }, [blocker])).toBe('goal');
  });
});

describe('評価', () => {
  const records = (grades: Grade[]): DecisionRecord[] =>
    grades.map((grade) => ({ beat: 'x', from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, grade, note: '', scanned: null }));

  it('全部 良い判断で ゴールすれば 星3つ', () => {
    expect(starsFor(records(['good', 'good', 'good']), true)).toBe(3);
  });
  it('GOOD が混ざると 星が減る', () => {
    expect(starsFor(records(['good', 'ok', 'good']), true)).toBe(2);
    expect(starsFor(records(['ok', 'ok', 'good']), true)).toBe(1);
  });
  it('失敗したら 星は つかない', () => {
    expect(starsFor(records(['good']), false)).toBe(0);
  });
  it('見えない相手がいる場面で 見ずに選んだ NICE は GOOD になる', () => {
    expect(gradeWithScan('good', beat('scan', 's2-1'), false)).toBe('ok');
    expect(gradeWithScan('good', beat('scan', 's2-1'), true)).toBe('good');
    expect(gradeWithScan('good', beat('scan', 's2-2'), false)).toBe('good');
  });
  it('影で 受ける 場面では、受ける 前に 逆サイドを 見ないと 評価が 下がる', () => {
    const b = beat('shadow', 'sg-4');
    expect(guideFor(b, null)?.lookSides).toEqual(['left']);
    expect(gradeWithScan('good', b, false)).toBe('ok');
    expect(gradeWithScan('good', b, true)).toBe('good');
  });
});

describe('ステージのデータ', () => {
  for (const s of STAGES) {
    describe(s.title, () => {
      const ids = s.players.map((p) => p.id);
      it('すべての場面に 全員の位置があり、参照する選手と場面が存在する', () => {
        for (const b of Object.values(s.beats)) {
          expect(Object.keys(b.positions).sort()).toEqual([...ids].sort());
          expect(ids).toContain(b.holder);
          for (const o of b.options) {
            if (o.to) expect(ids).toContain(o.to);
            if (o.result.type === 'lost') expect(ids).toContain(o.result.by);
            if (o.result.type === 'next') expect(s.beats[o.result.beat]).toBeDefined();
          }
        }
      });

      it('走ってきた 位置と 名札は、いる 選手に つけ、走ってきた 位置は 最初の 場面だけに 置く', () => {
        for (const b of Object.values(s.beats)) {
          for (const id of [...Object.keys(b.from ?? {}), ...Object.keys(b.tags ?? {}), ...Object.keys(b.thoughts ?? {})]) expect(ids, b.id).toContain(id);
          if (b.id !== s.start) expect(b.from, b.id).toBeUndefined();
        }
      });

      it('光る スペースには 相手が おらず、良い パスの 受け手は そこで 受ける', () => {
        for (const b of Object.values(s.beats)) {
          const o = b.opening;
          if (!o) continue;
          const inside = (p: Vec) => Math.hypot(p.x - o.at.x, p.y - o.at.y) < o.radius;
          const away = s.players.filter((p) => p.team === 'away').map((p) => p.id);
          expect(away.filter((id) => inside(b.positions[id])), b.id).toEqual([]);
          const through = b.options.filter((x) => x.kind === 'pass' && x.grade !== 'risky' && x.result.type === 'next' && inside(s.beats[x.result.beat].positions[x.to!]));
          expect(through.length, b.id).toBeGreaterThan(0);
        }
      });

      it('パスを選ぶ場面では、どの 味方へ 出しても 結果が 決まっている', () => {
        if (s.id.startsWith('rondo')) return;
        for (const b of Object.values(s.beats)) {
          if (!b.options.some((o) => o.kind === 'pass')) continue;
          const home = s.players.filter((p) => p.team === 'home').map((p) => p.id);
          const reachable = new Set(b.options.map((o) => o.to));
          expect(home.filter((id) => id !== b.holder && !reachable.has(id)), b.id).toEqual([]);
        }
      });

      it('どの場面にも 失敗しない選択肢がある', () => {
        for (const b of Object.values(s.beats)) {
          if (DEAD_ENDS.has(b.id)) continue;
          expect(b.options.some((o) => o.grade !== 'risky'), b.id).toBe(true);
        }
      });

      it('スタートから 良い判断だけで ゴールか クリアに たどり着ける', () => {
        const seen = new Set<string>();
        const visit = (id: string): boolean => {
          if (seen.has(id)) return false;
          seen.add(id);
          return s.beats[id].options
            .filter((o) => o.grade === 'cool' || o.grade === 'good')
            .some((o) => o.result.type === 'shot' || o.result.type === 'clear' || (o.result.type === 'next' && visit(o.result.beat)));
        };
        expect(visit(s.start)).toBe(true);
      });
    });
  }

  it(`ロンドは ${RONDO_PASSES} 本つなぐと クリアになる`, () => {
    const rondo = stage('rondo');
    const last = Object.values(rondo.beats).filter((b) => b.id.startsWith(`r${RONDO_PASSES - 1}-`));
    expect(last.every((b) => b.options.filter((o) => o.grade !== 'risky').every((o) => o.result.type === 'clear'))).toBe(true);
  });
});

describe('間を通すパス', () => {
  const across = (p: Vec, a: Vec, b: Vec) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
  it.each([
    ['sp-1', 'h10', 'a8', 'a6'],
    ['sp-2', 'h7', 'a5', 'a3'],
    ['sp-2', 'h9', 'a4', 'a5'],
  ])('%s の %s への 良いパスは %s と %s の 間を通り、どちらにも ふさがれない', (id, receiver, left, right) => {
    const b = beat('split', id);
    const option = b.options.find((o) => o.grade === 'cool' && o.to === receiver)!;
    const from = b.positions[b.holder];
    const to = passTarget(option, b.positions);
    expect(across(b.positions[left], from, to) * across(b.positions[right], from, to)).toBe(-1);
    for (const d of [left, right]) expect(distanceToSegment(b.positions[d], from, to)).toBeGreaterThan(1.4);
  });
});

describe('同じ 人数を 壁パスで くずす', () => {
  it('FW に 出した 選手が、つぎに 走るか 残るかを 選び、走った ときだけ 先へ 進む', () => {
    const first = beat('bd-wall3', 'bd1-1');
    const after = beat('bd-wall3', 'bd1-2');
    expect(after.mover).toBe(first.holder);
    const forward = (o: ActionOption) => o.spot!.y > after.positions[after.mover!].y;
    expect(after.options.map((o) => [forward(o), o.result.type])).toEqual([[true, 'next'], [false, 'lost']]);
  });
});

describe('サイドラインの 近くで ちょっと 待つ', () => {
  it('相手は 左への コースを 切りながら 寄ってきて、運んで 待つと 相手より 奥の 左へ 通る', () => {
    const [before, after] = [beat('ro-wait', 'ro4-1'), beat('ro-wait', 'ro4-2')].map((b) => b.positions);
    const gap = (p: Record<string, Vec>) => distanceToSegment(p.a1, p.h1, p.h2);
    const reach = (p: Record<string, Vec>) => Math.hypot(p.a1.x - p.h1.x, p.a1.y - p.h1.y);
    expect(gap(before)).toBeLessThan(1.4);
    expect(gap(after)).toBeGreaterThan(1.4);
    expect(reach(after)).toBeLessThan(reach(before));
    expect(before.h2.y).toBeLessThan(Math.min(before.h1.y, before.a1.y) - 3);
    expect(after.h2.y).toBeGreaterThan(after.a1.y);
  });
});

describe('うばって キープ', () => {
  const { beats } = STAGES.find((s) => s.id === 'keep')!;
  const toSide = (id: string) => beats[id].options.find((o) => o.kind === 'pass' && o.to === 'h7')!;

  it('右の 味方が 走りつづけて いる あいだに 出すと、相手の スローインに なる', () => {
    for (const id of ['ke-1', 'ke-2']) {
      expect(beats[id].drifts?.h7, id).toBeDefined();
      expect(toSide(id).result, id).toMatchObject({ type: 'lost', how: 'out' });
    }
  });

  it('こっちを 向いてから 出すと、クリアに なる', () => {
    for (const id of ['ke-3', 'ke-3b']) {
      expect(beats[id].drifts, id).toBeUndefined();
      expect(toSide(id), id).toMatchObject({ grade: 'cool', result: { type: 'clear' } });
    }
  });

  it('走った 先の 味方を ねらっても、パスに なる', () => {
    for (const id of ['ke-1', 'ke-2']) {
      const b = beats[id];
      const positions = { ...b.positions, ...b.drifts };
      const [from, to] = [positions[b.holder], positions.h7];
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      for (const error of [-10, 0, 10]) {
        const a = angle + (error * Math.PI) / 180;
        expect(matchOption({ ...b, positions }, { dir: { x: Math.cos(a), y: Math.sin(a) }, power: 1, dribble: false })?.to, `${id} ${error}度`).toBe('h7');
      }
    }
  });

  it('うしろへ あずけた あと 真ん中へ 戻しても、右へ 出せば クリアに なる', () => {
    expect(beats['ke-3b'].options.find((o) => o.to === 'h6')?.result).toEqual({ type: 'next', beat: 'ke-3' });
  });

  it('外に 出る パスは、サイドの 味方へ 横に 出した ときだけ', () => {
    for (const s of STAGES) for (const b of Object.values(s.beats)) for (const o of b.options) {
      if (o.result.type !== 'lost' || o.result.how !== 'out') continue;
      expect(o.kind, b.id).toBe('pass');
      const [from, to] = [b.positions[b.holder], b.positions[o.to!]];
      expect(Math.abs(to.x), b.id).toBeGreaterThan(25);
      expect(Math.abs(to.x - from.x), b.id).toBeGreaterThan(Math.abs(to.y - from.y));
    }
  });
});

describe('壁パスの 返し', () => {
  it.each([
    ['bd-wall3', 'bd1-3', 'h8'],
    ['pass-and-go', 'pg-3', 'h4'],
    ['ro-wall', 'ro13-2', 'h1'],
    ['fn-wall-pass', 'fn5-2', 'h11'],
  ])('%s：走る 選手の 前の スペースへ 出し、足元へ 出すより 良い', (id, beatId, runner) => {
    const b = beat(id, beatId);
    const returns = b.options.filter((o) => o.kind === 'pass' && o.to === runner);
    const cool = returns.find((o) => o.grade === 'cool')!;
    expect(cool.space!.y).toBeGreaterThan(b.positions[runner].y + 4);
    const feet = returns.filter((o) => !o.space);
    expect(feet).toHaveLength(1);
    expect(['ok', 'risky']).toContain(feet[0].grade);
  });
});

describe('壁パスを 返す フリーマンの 止め方', () => {
  const s = stage('ro-wall');
  const b = beat('ro-wall', 'ro13-2');
  const me = b.positions.h2;
  const from = beat('ro-wall', 'ro13-1').positions.h1;
  const angle = (p: Vec) => Math.atan2(b.opensTo!.x * (p.y - me.y) - b.opensTo!.y * (p.x - me.x), b.opensTo!.x * (p.x - me.x) + b.opensTo!.y * (p.y - me.y));

  it('ボールから 遠い 右足で 止める', () => {
    expect(angle(from), 'ボールは 左から 来る').toBeGreaterThan(0);
    expect(trapFoot(trapFor(from, me, me, b.opensTo), me, fieldDefenders(s, b))).toBe('right');
    expect(b.opensNote).toContain('右足');
  });

  it('前を 向き、相手 2人の 間を 正面に 見て、その 間へ 返す', () => {
    expect(b.opensTo!.y).toBeGreaterThan(0);
    const space = b.options.find((o) => o.space)!.space!;
    for (const dir of [0, angle(space)]) {
      expect(angle(b.positions.a1) - dir).toBeGreaterThan(Math.PI / 9);
      expect(dir - angle(b.positions.a2)).toBeGreaterThan(Math.PI / 9);
    }
  });

  it('止める あいだ、走る 味方と 相手 2人を 画面に 入れて おく', () => {
    expect(b.tracks).toEqual(expect.arrayContaining(['h1', 'a1', 'a2']));
  });

  it('お手本でも、受ける ときに 前を 向く', () => {
    expect(buildDemo(s).cuts[0].body).toEqual({ id: 'h2', trap: { from: b.opensTo, to: b.opensTo } });
  });
});

describe('引きつけて 落とす', () => {
  const [first, second, third] = ['ro15-1', 'ro15-2', 'ro15-3'].map((id) => beat('ro-draw', id));
  const pass = (b: Beat, to: string) => b.options.find((o) => o.kind === 'pass' && o.to === to)!;
  const gap = (b: Beat, to: string) => Math.min(...['a1', 'a2', 'a3'].map((id) => distanceToSegment(b.positions[id], b.positions[b.holder], b.positions[to])));

  it('すぐ 落とすと SB が 寄せられ、引きつけてから 落とすと つながる', () => {
    expect(pass(first, 'h4').result).toEqual({ type: 'lost', by: 'a2', how: 'pressed' });
    expect(first.options.filter((o) => o.grade !== 'risky').map((o) => o.kind)).toEqual(['dribble']);
    expect(pass(second, 'h4')).toMatchObject({ grade: 'cool', result: { type: 'next', beat: 'ro15-3' } });
  });

  it('引きつけると、SB の そばに いた 相手が MF の そばへ 移る', () => {
    expect(dist(first.positions.a2, first.positions.h4)).toBeLessThan(dist(first.positions.a2, first.positions.h3));
    expect(dist(second.positions.a2, second.positions.h3)).toBeLessThan(4);
    expect(dist(second.positions.a2, second.positions.h4)).toBeGreaterThan(7);
    expect(gap(second, 'h4')).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('FW への 道は、MF からは 切られ、SB からは あいている', () => {
    for (const b of [first, second]) expect(gap(b, 'h6'), b.id).toBeLessThanOrEqual(PASS_CLEARANCE_M);
    expect(gap(third, 'h6')).toBeGreaterThan(PASS_CLEARANCE_M);
  });
});

describe('もう一度 もらう', () => {
  const s = stage('ro-again');
  const [first, second, third] = ['ro14-1', 'ro14-2', 'ro14-3'].map((id) => beat('ro-again', id));
  const laneGap = (b: Beat, to: string) => Math.min(...['a1', 'a2'].map((id) => distanceToSegment(b.positions[id], b.positions[b.holder], b.positions[to])));

  it('どの 場面でも、だれが 1人目・2人目・3人目か 名札で わかる', () => {
    for (const b of [first, second, third]) {
      expect([b.tags!.h1.name, b.tags!.h3.name, b.tags!.h2.name], b.id).toEqual(['1人目', '2人目', '3人目']);
    }
  });

  it('最初は 2人目へ しか 通らず、3人目と 向こうへの 道は 相手が 切っている', () => {
    expect(first.options.filter((o) => o.grade !== 'risky').map((o) => o.to)).toEqual(['h3']);
    expect(laneGap(first, 'h3')).toBeGreaterThan(PASS_CLEARANCE_M);
    for (const id of ['h2', 'h5']) expect(laneGap(first, id), id).toBeLessThanOrEqual(PASS_CLEARANCE_M);
  });

  it('2人目が 受けると 3人目への 道が 切られ、1人目への 道は あいている', () => {
    expect(laneGap(second, 'h2')).toBeLessThanOrEqual(PASS_CLEARANCE_M);
    expect(laneGap(second, 'h1')).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('1人目が もう一度 もらうと、向こうへの 道が あく', () => {
    expect(laneGap(third, 'h5')).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('つながっても 何も 進まない パスが ない', () => {
    expect(Object.keys(s.beats)).toEqual(['ro14-1', 'ro14-2', 'ro14-3']);
    for (const b of Object.values(s.beats)) expect(b.options.filter((o) => o.implicit), b.id).toEqual([]);
  });
});

describe('壁パスで ぬけた あとの 向こうの フリーマン', () => {
  const [before, after] = ['ro13-2', 'ro13-3'].map((id) => beat('ro-wall', id));

  it('壁パスが 届いてから、右の、ボールと 反対の 背中側へ 下がって 距離を とる', () => {
    expect(after.reacts).toEqual(['h3']);
    expect(after.backRuns).toEqual(['h3']);
    expect(after.tracks, '下がる 動きを 画面に 入れて おく').toEqual(['h3']);
    const [from, to, ball] = [before.positions.h3, after.positions.h3, after.positions.h1];
    expect(to.x).toBeGreaterThan(from.x);
    expect(dist(to, ball)).toBeGreaterThan(dist(from, ball) + 2);
    const run = { x: to.x - from.x, y: to.y - from.y };
    const away = { x: from.x - ball.x, y: from.y - ball.y };
    const cos = (run.x * away.x + run.y * away.y) / (dist(from, to) * dist(from, ball));
    expect(cos, 'ほぼ まうしろへ 下がる').toBeGreaterThan(Math.cos(Math.PI / 6));
  });

  it('お手本でも、パスの あとに 足の 届く 速さで 下がる', () => {
    const cuts = buildDemo(stage('ro-wall')).cuts;
    const i = cuts.findIndex((c) => c.backRuns);
    expect(cuts[i - 1].to.h3).toEqual(before.positions.h3);
    expect(cuts[i].to.h3).toEqual(after.positions.h3);
    expect(dist(cuts[i].from.h3, cuts[i].to.h3) / cuts[i].duration).toBeLessThanOrEqual(BACK_RUN.maxMps + 1e-9);
  });

  it('うしろ向きに 走る 選手は、パスで 移った あとに 動き出す 選手に 含まれる', () => {
    for (const s of STAGES) for (const b of Object.values(s.beats)) for (const o of b.options) {
      const next = o.result.type === 'next' ? s.beats[o.result.beat] : undefined;
      if (!next?.backRuns) continue;
      expect(o.kind, b.id).toBe('pass');
      expect(next.reacts, next.id).toEqual(expect.arrayContaining(next.backRuns));
    }
  });
});

describe('3つの 高さ で 最初に 受ける フリーマン', () => {
  const b = beat('diamond', 'dm-2');
  const [me, rival] = [b.positions[b.holder], b.positions[b.fendsOff!]];

  it('相手に 腕が とどく ところで、相手を 右、パスを 出した 味方を 左に 見る 半身で 受ける', () => {
    expect(b.fendsOff).toBe('d2');
    const side = (p: Vec) => (b.opensTo!.x * (p.y - me.y) - b.opensTo!.y * (p.x - me.x)) / dist(p, me);
    expect(side(rival)).toBeLessThan(-0.6);
    expect(side(b.positions.h1)).toBeGreaterThan(0.8);
    expect(dist(me, rival)).toBeLessThan(1.7);
  });

  it('相手から 遠い 左足で 止める', () => {
    const from = beat('diamond', 'dm-1').positions.h1;
    expect(trapFoot(trapFor(from, me, me, b.opensTo), me, [b.positions.d1, rival])).toBe('left');
  });

  it('腕で おさえる 相手は、止める 足が 決まる いちばん 近い 相手', () => {
    for (const s of STAGES) for (const x of Object.values(s.beats)) {
      if (!x.fendsOff) continue;
      expect(x.opensTo, x.id).toBeDefined();
      const at = x.positions[x.holder];
      for (const d of fieldDefenders(s, x)) expect(dist(x.positions[x.fendsOff], at), x.id).toBeLessThanOrEqual(dist(d, at));
    }
  });
});

describe('スペースへの パスで クリアする お手本', () => {
  it('受け手が スペースまで 走り、ボールに 追いついて 終わる', () => {
    const last = buildDemo(stage('bd-wall3')).cuts.at(-1)!;
    const space = { x: -6, y: 11 };
    expect(last.to.h8).toEqual(space);
    expect(last.ballTo).toEqual(space);
  });
});

describe('オフサイド', () => {
  for (const s of STAGES.filter((st) => st.players.some((p) => p.keeper))) {
    it(`${s.title}：つながる パスの 受け手は オフサイドの位置に いない`, () => {
      for (const b of Object.values(s.beats)) {
        for (const o of b.options) {
          if (o.kind === 'pass' && o.grade !== 'risky') expect(isOffside(s, b, o.to!), `${b.id} → ${o.to}`).toBe(false);
        }
      }
    });
  }
});

describe('パスの間の 相手の動き', () => {
  for (const s of STAGES) {
    it(`${s.title}：通ったパスに 相手が 追いついたように 見えない`, () => {
      const tooClose: string[] = [];
      for (const b of Object.values(s.beats)) {
        const away = s.players.filter((p) => p.team === 'away' && !p.keeper).map((p) => p.id);
        for (const o of b.options) {
          if ((o.kind !== 'pass' && o.kind !== 'support') || (o.result.type !== 'next' && o.result.type !== 'clear')) continue;
          const next = o.result.type === 'next' ? s.beats[o.result.beat] : b;
          if (o.result.type === 'next' && next.holder === b.holder) continue;
          if (isDefending(s, b) || isDefending(s, next)) continue;
          const to = o.result.type === 'clear' && (o.spot ?? o.space) ? (o.spot ?? o.space)! : next.positions[o.to!];
          for (const id of away) {
            const closest = closestApproach(b.positions[b.holder], to, b.positions[id], next.positions[id]);
            if (closest <= PASS_CLEARANCE_M) tooClose.push(`${b.id} → ${o.to}：${id} ${closest.toFixed(1)}m`);
          }
        }
      }
      expect(tooClose).toEqual([]);
    });
  }
});

describe('ボールを 奪う 相手', () => {
  for (const s of STAGES) {
    it(`${s.title}：パスを カットする 相手は、強い パスにも 先回り できる`, () => {
      const far: string[] = [];
      for (const b of Object.values(s.beats)) {
        for (const o of b.options) {
          if (o.kind !== 'pass' || o.result.type !== 'lost' || o.result.how) continue;
          if (!canCut(b.positions[o.result.by], b.positions[b.holder], b.positions[o.to!])) far.push(`${b.id} → ${o.to}：${o.result.by}`);
        }
      }
      expect(far).toEqual([]);
    });

    it(`${s.title}：「寄せられた」失敗は、パスが 届いてから 受け手が 奪われる`, () => {
      const cut: string[] = [];
      for (const b of Object.values(s.beats)) {
        for (const o of b.options) {
          if (o.result.type === 'lost' && o.note.includes('寄せられた') && o.result.how !== 'pressed') cut.push(`${b.id} → ${o.to}`);
        }
      }
      expect(cut).toEqual([]);
    });

    it(`${s.title}：ドリブルを 止める 相手は、1秒ほどで 届く 近さに いる`, () => {
      const far: string[] = [];
      for (const b of Object.values(s.beats)) {
        for (const o of b.options) {
          if (o.kind !== 'dribble' || o.result.type !== 'lost') continue;
          const from = b.positions[b.holder];
          const dir = o.dir ?? { x: 0, y: 1 };
          const len = Math.hypot(dir.x, dir.y);
          const at = { x: from.x + (dir.x / len) * 3, y: from.y + (dir.y / len) * 3 };
          const d = dist(b.positions[o.result.by], at);
          if (d > PLAYER_MAX_SPEED_MPS * 1.1) far.push(`${b.id}：${o.result.by} ${d.toFixed(1)}m`);
        }
      }
      expect(far).toEqual([]);
    });
  }
});

/** 体どうしが ふれずに すれちがえる きょり */
const BODY_GAP_M = 1.2;

describe('ドリブルで 相手を かわす', () => {
  for (const s of STAGES) {
    it(`${s.title}：運ぶ 選手が 相手の 体を すりぬけない`, () => {
      const through: string[] = [];
      for (const b of Object.values(s.beats)) {
        for (const o of b.options) {
          if (o.kind !== 'dribble' || o.result.type !== 'next') continue;
          const next = s.beats[o.result.beat];
          const at = (id: string, t: number) => {
            const via = next.curves?.[id];
            return via ? curvePoint(b.positions[id], via, next.positions[id], smooth(t)) : lerpVec(b.positions[id], next.positions[id], smooth(t));
          };
          for (const rival of s.players.filter((p) => p.team === 'away')) {
            const closest = Math.min(...Array.from({ length: 101 }, (_, i) => dist(at(b.holder, i / 100), at(rival.id, i / 100))));
            if (closest < BODY_GAP_M) through.push(`${b.id}：${rival.id} ${closest.toFixed(2)}m`);
          }
        }
      }
      expect(through).toEqual([]);
    });
  }

  it('1対1 では、相手の いる ほうへ つっこむと 取られ、あいている 外からも 中からも ぬける', () => {
    for (const [stageId, beatId] of [['bd-solo', 'bd2-2'], ['fn-one-v-one', 'fn12-2']]) {
      const b = beat(stageId, beatId);
      const holder = b.positions[b.holder];
      const rival = b.positions[b.holder === 'h7' ? 'a3' : 'a2'];
      const toward = { x: rival.x - holder.x, y: rival.y - holder.y };
      expect(matchOption(b, { dir: toward, power: 1, dribble: true })?.result.type, beatId).toBe('lost');
      expect(matchOption(b, { dir: { x: -toward.x * 0.6, y: toward.y }, power: 1, dribble: true })?.result.type, beatId).toBe('next');
      const inside = Math.sign(-holder.x);
      for (const [side, x, ys] of [['中', inside, [-0.3, 0, 0.3]], ['外', -inside, [0, 0.3, 0.6, 0.8, 1]]] as const) {
        for (const y of ys) {
          for (const dribble of [true, false]) expect(matchOption(b, { dir: { x, y }, power: 1, dribble })?.result.type, `${beatId} ${side}へ ${y}`).toBe('next');
        }
      }
    }
  });

  it('「1対1 で ぬく」は、外から ぬいても 中から ぬいても、FW への スルーパスから シュートで 終わる', () => {
    const s = STAGES.find((st) => st.id === 'bd-solo')!;
    const beaten = [...new Set(s.beats['bd2-2'].options.flatMap((o) => (o.result.type === 'next' ? [o.result.beat] : [])))];
    expect(beaten).toHaveLength(2);
    for (const id of beaten) {
      const through = s.beats[id].options.find((o) => o.space)!;
      expect(through, id).toMatchObject({ to: 'h9', result: { type: 'next' } });
      if (through.result.type !== 'next') continue;
      expect(s.beats[through.result.beat].options.find((o) => o.kind === 'shoot'), id).toMatchObject({ grade: 'good', result: { type: 'shot' } });
    }
  });

  it('「1対1 で ぬく」で ぬいた あと、FW の 足元から 少し ずれても、スペースで 止めても スルーパスに なり、遠い ボランチからは 打てない', () => {
    const s = STAGES.find((st) => st.id === 'bd-solo')!;
    for (const id of ['bd2-3', 'bd2-4']) {
      const b = s.beats[id];
      const through = b.options.find((o) => o.space)!;
      const from = b.positions.h7;
      const feet = Math.atan2(b.positions.h9.y - from.y, b.positions.h9.x - from.x);
      for (const deg of [-5, 0, 5]) {
        const a = feet + (deg * Math.PI) / 180;
        expect(matchOption(b, { dir: { x: Math.cos(a), y: Math.sin(a) }, power: 2, dribble: false }), `${id} ${deg}度`).toBe(through);
      }
      expect(holdProgress(b, { x: through.space!.x - from.x, y: through.space!.y - from.y }, 900), id).toBeNull();
    }
    const far = Object.values(s.beats).filter((b) => b.holder === 'h6' && b.options.some((o) => o.kind === 'shoot'));
    expect(far.map((b) => b.id)).toEqual([]);
  });

  it('選んだのに 同じ 場面へ もどって 何も 起きない 選択肢は ない', () => {
    const loops = STAGES.flatMap((s) => Object.values(s.beats).flatMap((b) => b.options.filter((o) => o.result.type === 'next' && o.result.beat === b.id).map(() => `${s.id} ${b.id}`)));
    expect(loops).toEqual([]);
  });
});

describe('タップで ぬく', () => {
  it('ぴったりの 前後 だけ 成功に なる', () => {
    expect([-1, -TAP_WINDOW_S - 0.01, -TAP_WINDOW_S, 0, TAP_WINDOW_S, TAP_WINDOW_S + 0.01].map(judgeTap)).toEqual(['early', 'early', 'just', 'just', 'just', 'late']);
  });

  it('相手に 近づかない 動きは 設定の まちがいとして 知らせる', () => {
    const still = (x: number) => ({ from: { x, y: 0 }, to: { x, y: 0 } });
    expect(() => strikeAt(still(0), still(10))).toThrow();
  });

  const duels = STAGES.flatMap((s) => Object.values(s.beats).flatMap((b) => b.options.filter((o) => o.duel).map((o) => ({ s, b, o }))));

  it('1対1 の 2つの ステージに ある', () => {
    expect([...new Set(duels.map(({ s }) => s.id))].sort()).toEqual(['bd-solo', 'fn-one-v-one']);
  });

  for (const { s, b, o } of duels) {
    it(`${s.title}：${o.result.type === 'next' ? o.result.beat : ''} へ ぬく とき、円が 縮むのを 見てから タップできる`, () => {
      expect(s.players.find((p) => p.id === o.duel)?.team).toBe('away');
      if (o.result.type !== 'next') throw new Error('ぬいた 先の 場面が ない');
      const next = s.beats[o.result.beat];
      const path = (id: string) => ({ from: b.positions[id], via: next.curves?.[id], to: next.positions[id] });
      const at = strikeAt(path(b.holder), path(o.duel!));
      expect(at).toBeLessThan(0.7);
      const strikeS = at * motionDuration(Math.max(0.9, dist(b.positions[b.holder], next.positions[b.holder]) / 7), b.positions, next.positions);
      let seen = 0;
      for (let elapsed = 0; elapsed < strikeS; elapsed += duelRate(strikeS - elapsed) / 60) if (tapOffset(strikeS - elapsed) >= -DUEL_LEAD_S) seen += 1 / 60;
      expect(seen).toBeGreaterThan(0.6);
      expect(DUEL_SLOW).toBeLessThan(1);
    });
  }
});

describe('選手の 位置', () => {
  for (const s of STAGES) {
    it(`${s.title}：2人の 選手が 重なって 立たない`, () => {
      const overlaps: string[] = [];
      for (const b of Object.values(s.beats)) {
        const ids = Object.keys(b.positions);
        ids.forEach((a, i) => ids.slice(i + 1).forEach((c) => dist(b.positions[a], b.positions[c]) < 1 && overlaps.push(`${b.id}：${a} と ${c}`)));
      }
      expect([...new Set(overlaps)]).toEqual([]);
    });
  }

  it(`どの 選手も 秒速 ${PLAYER_MAX_SPEED_MPS}m より 速くは 動かない`, () => {
    const from = { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } };
    const to = { a: { x: 3, y: 0 }, b: { x: 27, y: 0 } };
    expect(motionDuration(0.7, from, to)).toBeCloseTo(27 / PLAYER_MAX_SPEED_MPS);
    expect(motionDuration(5, from, to)).toBe(5);
  });
});

describe('ロンドの 得点', () => {
  it('2人の 間を通す パスだけ COOL に なる', () => {
    for (const b of Object.values(stage('rondo').beats)) {
      const holder = b.positions[b.holder];
      for (const o of b.options.filter((opt) => opt.kind === 'pass')) {
        const target = b.positions[o.to!];
        const across = (p: Vec) => Math.sign((target.x - holder.x) * (p.y - holder.y) - (target.y - holder.y) * (p.x - holder.x));
        const split = across(b.positions.d1) * across(b.positions.d2) < 0 && o.grade !== 'risky';
        expect(o.grade === 'cool', `${b.id} → ${o.to}`).toBe(split);
      }
    }
  });
});

describe('ロンドの 相手の 走り', () => {
  it('パスを 横切らずに 済むなら、2人の うち 近い ほうが 次の 位置へ 走る', () => {
    const rondo = stage('rondo');
    const farther: string[] = [];
    for (const b of Object.values(rondo.beats)) {
      for (const o of b.options) {
        if (o.result.type !== 'next') continue;
        const next = rondo.beats[o.result.beat];
        const { d1, d2 } = b.positions;
        const { d1: n1, d2: n2 } = next.positions;
        const crosses = [[d1, n2], [d2, n1]].some(([from, to]) => closestApproach(b.positions[b.holder], next.positions[next.holder], from, to) <= PASS_CLEARANCE_M);
        if (!crosses && Math.max(dist(d1, n1), dist(d2, n2)) > Math.max(dist(d1, n2), dist(d2, n1)) + 1e-6) farther.push(`${b.id} → ${next.id}`);
      }
    }
    expect(farther).toEqual([]);
  });

  it('コートの 半分ちかく（8m 以上）を 走る 場面の うつりかわりは 4回に 1回より 少ない', () => {
    const rondo = stage('rondo');
    const runs = Object.values(rondo.beats).flatMap((b) =>
      b.options.flatMap((o) => {
        if (o.result.type !== 'next') return [];
        const next = rondo.beats[o.result.beat];
        return [Math.max(...['d1', 'd2'].map((d) => dist(b.positions[d], next.positions[d])))];
      }),
    );
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.filter((r) => r >= 8).length / runs.length).toBeLessThan(0.25);
  });
});

describe('ロンド 6対2の パスコース', () => {
  const passes = () => Object.values(stage('rondo6').beats).flatMap((b) => b.options.map((o) => ({ b, o })));

  it('走って 届く 相手が いる パスは 通らず、だれも 届かない パスは 通る', () => {
    const wrong = passes().filter(({ b, o }) => {
      const reached = ['d1', 'd2'].some((d) => canCut(b.positions[d], b.positions[b.holder], b.positions[o.to!], CUT_REACTION_S));
      return reached !== (o.result.type === 'lost');
    });
    expect(wrong.map(({ b, o }) => `${b.id} → ${o.to}`)).toEqual([]);
  });

  it('もらった 味方へ すぐ 返す パスは カットされる', () => {
    const { beats } = stage('rondo6');
    const returned = passes().flatMap(({ b, o }) => {
      if (o.result.type !== 'next') return [];
      const back = beats[o.result.beat].options.find((x) => x.to === b.holder);
      return [back?.result.type];
    });
    expect(returned.length).toBeGreaterThan(0);
    expect(new Set(returned)).toEqual(new Set(['lost']));
  });

  it('どの 場面でも 通る 味方が 2人 以上 いる', () => {
    for (const b of Object.values(stage('rondo6').beats)) {
      expect(b.options.filter((o) => o.result.type !== 'lost').length, b.id).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('最初に ボールを 持つ 選手の 向き', () => {
  it('ロンドでは コーンの 枠の 内側を 向く', () => {
    const { x, y } = startFacing(stage('ro-rhythm'))!;
    expect(x).toBeGreaterThan(0);
    expect(y).toBeLessThan(0);
    const left = startFacing(stage('ro-cancel'))!;
    expect(left.x).toBeGreaterThan(0);
    expect(left.y).toBeCloseTo(0);
  });

  it('枠の ない ステージと、ほかの 選手から パスが 来る ステージでは 決めない', () => {
    for (const s of STAGES.filter((x) => !x.cones?.length || x.kickFrom)) expect(startFacing(s), s.id).toBeNull();
  });
});

describe('ロンドの サポートの 高さ', () => {
  const supports = () => Object.values(stage('rondo').beats).filter((b) => b.mover);
  const situation = (b: Beat) => {
    const holder = b.positions[b.holder];
    const inward = { x: -holder.x / Math.hypot(holder.x, holder.y), y: -holder.y / Math.hypot(holder.x, holder.y) };
    const depth = (p: Vec) => (p.x - holder.x) * inward.x + (p.y - holder.y) * inward.y;
    const pressed = Math.min(dist(b.positions.d1, holder), dist(b.positions.d2, holder)) < 3;
    const flat = Math.abs(depth(b.positions.d1) - depth(b.positions.d2)) < 1;
    return { pressed, flat, depth };
  };
  const pick = (b: Beat, side: 'low' | 'high') => {
    const holder = b.positions[b.holder];
    const [near, far] = [...b.options].sort((x, y) => dist(x.spot!, holder) - dist(y.spot!, holder));
    return side === 'low' ? near : far;
  };

  it('パスを 出す 場面と、受ける 高さを 決める 場面が 交互に くる', () => {
    const rondo = stage('rondo');
    for (const b of Object.values(rondo.beats)) {
      for (const o of b.options) {
        if (o.result.type !== 'next') continue;
        expect(!!rondo.beats[o.result.beat].mover, `${b.id} → ${o.result.beat}`).toBe(!b.mover);
      }
    }
  });

  it('受ける 味方は 自分の 辺の 上で、手前と 奥の マーカーの どちらかを 選ぶ', () => {
    const markers = stage('rondo').markers!;
    for (const b of supports()) {
      expect(b.options.map((o) => o.kind), b.id).toEqual(['support', 'support']);
      const side = b.positions[b.mover!];
      const inward = { x: -side.x, y: -side.y };
      for (const o of b.options) {
        expect(markers.some((m) => dist(m, o.spot!) < 1e-6), b.id).toBe(true);
        expect(dist(o.spot!, side), b.id).toBeCloseTo(SUPPORT_HEIGHT_M);
        expect((o.spot!.x - side.x) * inward.x + (o.spot!.y - side.y) * inward.y, b.id).toBeCloseTo(0);
      }
    }
  });

  it('ボールを持つ 味方に よゆうが あり 相手が 横に ならぶ ときは、奥で 受けると COOL', () => {
    const cases = supports().filter((b) => !situation(b).pressed && situation(b).flat);
    expect(cases.length).toBeGreaterThan(0);
    for (const b of cases) {
      expect(pick(b, 'high').grade, b.id).toBe('cool');
      expect(pick(b, 'low').grade, b.id).toBe('good');
    }
  });

  it('ボールを持つ 味方が つめられている ときは、手前で 受けると COOL、奥は とられる', () => {
    const cases = supports().filter((b) => situation(b).pressed);
    expect(cases.length).toBeGreaterThan(0);
    for (const b of cases) {
      expect(pick(b, 'low').grade, b.id).toBe('cool');
      expect(pick(b, 'high').result.type, b.id).toBe('lost');
    }
  });

  it('相手が たてに ならぶ ときは、2人の 間の 高さの 手前が COOL', () => {
    const cases = supports().filter((b) => !situation(b).pressed && !situation(b).flat);
    expect(cases.length).toBeGreaterThan(0);
    for (const b of cases) {
      const { depth } = situation(b);
      const low = pick(b, 'low');
      const [front, back] = [depth(b.positions.d1), depth(b.positions.d2)].sort((x, y) => x - y);
      expect(depth(low.spot!), b.id).toBeGreaterThan(front);
      expect(depth(low.spot!), b.id).toBeLessThan(back);
      expect(low.grade, b.id).toBe('cool');
    }
  });

  it('とられる ときは 相手が パスの 通り道に いて、通る ときは 通り道から はなれている', () => {
    for (const b of STAGES.flatMap((st) => Object.values(st.beats).filter((x) => x.mover).map((x) => ({ ...x, stage: st })))) {
      const holder = b.positions[b.holder];
      const away = b.stage.players.filter((p) => p.team === 'away' && !p.keeper).map((p) => p.id);
      for (const o of b.options) {
        if (o.result.type === 'next' && b.stage.beats[o.result.beat].holder === b.holder) continue;
        if (o.result.type === 'lost' && o.result.how) continue;
        if (isDefending(b.stage, b) || (o.result.type === 'next' && isDefending(b.stage, b.stage.beats[o.result.beat]))) continue;
        const gaps = away.map((d) => distanceToSegment(b.positions[d], holder, o.spot!));
        if (o.result.type === 'lost') expect(distanceToSegment(o.onRun?.positions[o.result.by] ?? b.positions[o.result.by], holder, o.spot!), b.id).toBeLessThan(1.4);
        else expect(Math.min(...gaps), b.id).toBeGreaterThan(PASS_CLEARANCE_M);
      }
    }
  });
});

describe('裏へ 抜ける', () => {
  it('向こうの フリーマンへ 届く パスは 裏の ゾーンから だけで、届けば かならず クリア', () => {
    const s = stage('run');
    for (const b of Object.values(s.beats)) {
      for (const o of b.options.filter((x) => x.to === 'f2' && x.result.type !== 'lost')) {
        expect(o.result.type, b.id).toBe('clear');
        expect(b.positions[b.holder].y, b.id).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('囮の 走りでは ボールは 動かず、相手が 走った 味方に ついていく', () => {
    const s = stage('run');
    const run = beat('run', 'rn-3').options.find((o) => o.grade === 'cool')!;
    expect(run.result.type).toBe('next');
    const next = s.beats[(run.result as { beat: string }).beat];
    expect(next.holder).toBe('f1');
    const d = (b: Beat) => dist(b.positions.d2, b.positions.a2);
    expect(d(next)).toBeLessThan(d(beat('run', 'rn-3')));
  });
});

describe('本から 足した ステージ', () => {
  const spotOf = (b: Beat, grade: Grade) => b.options.find((o) => o.grade === grade)!.spot!;

  it('SB の 高さ：前の 相手より 奥で 受けると COOL、手前で 受けると その 相手に とられる', () => {
    const b = beat('height', 'ht-1');
    const front = b.positions.a11.y;
    expect(spotOf(b, 'cool').y).toBeGreaterThan(front);
    expect(spotOf(b, 'risky').y).toBeLessThan(front);
    expect(b.options.find((o) => o.grade === 'risky')!.result).toEqual({ type: 'lost', by: 'a11' });
  });

  it('動く ふり：走りだして 相手が つられた あとに 行き先を 選び、もどると COOL、そのまま 進むと とられる', () => {
    const [run, choose, receive] = ['ro7-1', 'ro7-2', 'ro7-3'].map((id) => beat('ro-feint', id));
    const target = { x: -11, y: 11 };
    expect(run.options.map((o) => o.result)).toEqual([{ type: 'next', beat: 'ro7-2' }]);
    expect(dist(choose.positions.a1, target)).toBeLessThan(dist(run.positions.a1, target) - 4);
    const [back, on] = choose.options;
    expect([back.grade, on.grade]).toEqual(['cool', 'risky']);
    expect(on.spot).toEqual(target);
    expect(canCut(choose.positions.a1, choose.positions.h1, on.spot!)).toBe(true);
    expect(dist(receive.positions.a1, receive.positions.h2)).toBeGreaterThan(dist(choose.positions.a1, choose.positions.h2) + 2);
  });

  it('いまは 待って：影への パスの 道は、はじめは 寄せた 相手が ふさぎ、下へ 落とすと だれにも ふさがれない', () => {
    const [early, drop, now] = ['ro8-1', 'ro8-2', 'ro8-3'].map((id) => beat('ro-notyet', id));
    const blockers = (b: Beat, to: Vec) => ['a1', 'a2', 'a3'].filter((id) => distanceToSegment(b.positions[id], b.positions[b.holder], to) <= PASS_CLEARANCE_M);
    const risky = early.options.find((o) => o.grade === 'risky')!;
    expect(risky.result).toEqual({ type: 'lost', by: 'a1' });
    expect(blockers(early, risky.spot!)).toEqual(['a1']);
    expect(blockers(drop, drop.positions.h2)).toEqual([]);
    for (const up of ['h4', 'h5']) expect(blockers(drop, drop.positions[up]), up).toContain('a1');
    expect(drop.options.filter((o) => o.result.type === 'next').map((o) => o.to)).toEqual(['h2']);
    expect(blockers(now, spotOf(now, 'cool'))).toEqual([]);
    const last = beat('ro-notyet', 'ro8-4');
    for (const id of ['h1', 'h5']) expect(blockers(last, last.positions[id]), id).toEqual(['a1']);
    expect(blockers(last, last.positions.h4)).toEqual([]);
  });

  it('いまは 待って：はじめに 動かす 味方へは 出したくても 相手が 道を ふさいでいて、左へ 動くと 近くの DF も 少し つられる', () => {
    const [first, drop] = ['ro8-1', 'ro8-2'].map((id) => beat('ro-notyet', id));
    expect(first.shut).toBe(first.mover);
    expect(distanceToSegment(first.positions.a1, first.positions[first.holder], first.positions.h4)).toBeLessThanOrEqual(PASS_CLEARANCE_M);
    const lured = dist(first.positions.a3, drop.positions.a3);
    expect(drop.reacts).toEqual(['a3']);
    expect(lured).toBeGreaterThan(1);
    expect(lured).toBeLessThan(2.5);
    expect(drop.positions.a3.x).toBeLessThan(first.positions.a3.x);
    expect(dist(drop.positions.a3, drop.positions.h4)).toBeLessThan(dist(first.positions.a3, drop.positions.h4));
    expect(dist(drop.positions.a3, drop.positions.h4)).toBeGreaterThan(2.5);
  });

  it('いまは 待って：パスを 選ぶ 場面では、先へ 進む 味方の ほかは だれへ 出しても カットされ、同じ 場面を くり返さない', () => {
    for (const [id, forward] of [['ro8-2', 'h2'], ['ro8-4', 'h4']]) {
      const passes = beat('ro-notyet', id).options.filter((o) => o.kind === 'pass');
      expect(passes.map((o) => o.to).sort(), id).toEqual(['h1', 'h2', 'h3', 'h4', 'h5'].filter((p) => p !== beat('ro-notyet', id).holder));
      for (const o of passes) expect(o.result.type === 'lost', `${id} ${o.to}`).toBe(o.to !== forward);
    }
  });

  it('いまは 待って：下へ 落とすと、いちばん 近い DF が 左どなりへの パスの 道に 立ち、ふさがれた 道が 見える', () => {
    const [drop, now] = ['ro8-2', 'ro8-3'].map((id) => beat('ro-notyet', id));
    const gap = (b: Beat, id: string) => distanceToSegment(b.positions[id], now.positions.h2, now.positions.h3);
    const [nearest] = ['a1', 'a2', 'a3'].sort((a, b) => gap(drop, a) - gap(drop, b));
    expect(now.holder).toBe('h2');
    expect(now.shut).toBe('h3');
    expect(gap(drop, nearest)).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(gap(now, nearest)).toBeLessThan(1);
    expect(Object.keys(now.thoughts!)).toEqual([nearest]);
  });

  it('いまは 待って：左を 切った DF は、左への 道を ふさいだまま ボールを 持つ 味方へ 寄せつづけ、影への 道は ふさがない', () => {
    const [now, last] = ['ro8-3', 'ro8-4'].map((id) => beat('ro-notyet', id));
    const { h2: ball, h3: left } = now.positions;
    const path = [now.positions.a2, now.closes!.a2, last.positions.a2, last.closes!.a2];
    path.slice(1).forEach((p, i) => expect(dist(p, ball), `${i}`).toBeLessThan(dist(path[i], ball) - 0.5));
    expect(dist(path[3], ball)).toBeLessThan(2.5);
    for (const p of path) {
      expect(distanceToSegment(p, ball, left)).toBeLessThan(1);
      expect(distanceToSegment(p, ball, spotOf(now, 'cool'))).toBeGreaterThan(PASS_CLEARANCE_M);
    }
  });

  it('いまは 待って：影へ 入ると DF が ついてきて、早いと ぴったり つかれ、落とした あとなら パスが 先に とどく', () => {
    const [early, now, last] = ['ro8-1', 'ro8-3', 'ro8-4'].map((id) => beat('ro-notyet', id));
    const risky = early.options.find((o) => o.grade === 'risky')!;
    expect(dist(risky.onRun!.positions.a3, risky.spot!)).toBeLessThan(2);
    expect(dist(last.positions.a3, last.positions.h4)).toBeLessThan(dist(now.positions.a3, spotOf(now, 'cool')) - 2);
    expect(dist(last.positions.a3, last.positions.h4)).toBeGreaterThan(2.5);
    expect(dist(last.closes!.a3, last.positions.h4)).toBeLessThan(dist(last.positions.a3, last.positions.h4));
    expect(distanceToSegment(last.closes!.a3, last.positions.h2, last.positions.h4)).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('どっちの 3人目：中を 切られたら 外 → 中、外を 切られたら 中 → 外 で つながる', () => {
    const [center, outside] = ['h3', 'h5'];
    const cool = (id: string) => beat('ro-which', id).options.find((o) => o.grade === 'cool')!.to;
    const blockers = (id: string, to: string) => {
      const b = beat('ro-which', id);
      return ['a1', 'a2'].filter((a) => distanceToSegment(b.positions[a], b.positions[b.holder], b.positions[to]) <= PASS_CLEARANCE_M);
    };
    expect(blockers('ro9-1', center)).toEqual(['a1']);
    expect([cool('ro9-1'), cool('ro9-2')]).toEqual(['h2', center]);
    expect(blockers('ro9-4', outside)).toEqual(['a2']);
    expect([cool('ro9-4'), cool('ro9-5')]).toEqual([center, outside]);
  });

  it('どっちの 3人目：つながる パスの 道は あいていて、カットされる パスの 道は その 相手が ふさいでいる', () => {
    for (const b of Object.values(stage('ro-which').beats)) {
      expect(b.options.map((o) => o.to).sort(), b.id).toEqual(['h1', 'h2', 'h3', 'h4', 'h5'].filter((id) => id !== b.holder));
      for (const o of b.options) {
        const blocking = ['a1', 'a2'].filter((a) => distanceToSegment(b.positions[a], b.positions[b.holder], b.positions[o.to!]) <= PASS_CLEARANCE_M);
        expect(blocking, `${b.id} ${o.to}`).toEqual(o.result.type === 'lost' ? [o.result.by] : []);
      }
    }
  });

  it('3人目は まにあう？：相手が 遠ければ 1タッチ 待って 3人目へ 出し、近ければ 3人目を やめて まん中を 通す', () => {
    const cool = (id: string) => beat('ro-cancel', id).options.find((o) => o.grade === 'cool')!;
    const nearest = (id: string) => {
      const b = beat('ro-cancel', id);
      return Math.min(...['a1', 'a2'].map((a) => dist(b.positions[a], b.positions[b.holder])));
    };
    expect(cool('ro10-2').kind).toBe('dribble');
    expect(cool('ro10-3').to).toBe('h3');
    expect(cool('ro10-8')).toMatchObject({ kind: 'pass', to: 'h1', result: { type: 'clear' } });
    expect(beat('ro-cancel', 'ro10-8').options.find((o) => o.kind === 'dribble')!.result.type).toBe('lost');
    expect(nearest('ro10-8')).toBeLessThan(nearest('ro10-2') - 1);
  });

  it('3人目は まにあう？：相手が 外を 切れば 縦パスから 外の 3人目へ、中を 切れば 外に 当てて 奥の 3人目へ つなぐ', () => {
    const { beats, start } = stage('ro-cancel');
    const route: string[] = [];
    for (let b: Beat | undefined = beats[start]; b; ) {
      const o: ActionOption = b.options.find((x) => x.grade !== 'risky')!;
      if (o.kind === 'pass') route.push(`${b.holder}→${o.to}`);
      b = o.result.type === 'next' ? beats[o.result.beat] : undefined;
    }
    expect(route).toEqual(['h1→h2', 'h2→h3', 'h3→h2', 'h2→h4', 'h4→h1', 'h1→h2', 'h2→h1']);
    const lost = (id: string) => beats[id].options.filter((o) => o.result.type === 'lost').map((o) => o.to).sort();
    expect(lost('ro10-1')).toEqual(['h3', 'h4']);
    expect(lost('ro10-5')).toEqual(['h1', 'h3']);
    expect(lost('ro10-7')).toEqual(['h3', 'h4']);
  });

  it('3人目は まにあう？：相手は 上と 下の 細長い ところ（はばの 4分の1ずつ）へ 入らない', () => {
    for (const b of Object.values(stage('ro-cancel').beats)) for (const a of ['a1', 'a2']) expect(Math.abs(b.positions[a].y), `${b.id} ${a}`).toBeLessThanOrEqual(3.5);
  });

  it('3人目は まにあう？：待つ ときは、体を 左へ 向けたまま、横へ ステップして 上へ 運ぶ', () => {
    const [from, to] = [beat('ro-cancel', 'ro10-2'), beat('ro-cancel', 'ro10-3')].map((b) => b.positions.h2);
    expect(to.y).toBeGreaterThan(from.y);
    expect(beat('ro-cancel', 'ro10-3').sideSteps).toEqual({ x: -1, y: 0 });
    const cuts = buildDemo(stage('ro-cancel')).cuts.filter((c) => c.sideSteps);
    expect(cuts.map((c) => [c.carrier, c.sideSteps])).toEqual([['h2', { x: -1, y: 0 }]]);
    expect(dist(from, to) / cuts[0].duration).toBeLessThanOrEqual(SIDE_STEP.maxMps + 1e-9);
  });

  it('3人目は まにあう？：待つのは 1タッチ ぶんだけで、1m・1秒より 短い', () => {
    const [before, after] = ['ro10-2', 'ro10-3'].map((id) => beat('ro-cancel', id).positions);
    expect(dist(before.h2, after.h2)).toBeLessThan(1);
    const [cut] = buildDemo(stage('ro-cancel')).cuts.filter((c) => c.sideSteps);
    expect(cut.duration).toBeLessThan(1);
  });

  it('3人目は まにあう？：下へ 出された とき、上の 相手は まず ボールへ 寄り、そのあと 出した 選手の ほうへ 少し もどる', () => {
    const [before, after] = ['ro10-3', 'ro10-4'].map((id) => beat('ro-cancel', id));
    const path = Array.from({ length: 21 }, (_, i) => curvePoint(before.positions.a1, after.curves!.a1, after.positions.a1, i / 20));
    const toBall = path.map((p) => dist(p, after.positions.h3));
    const closest = toBall.indexOf(Math.min(...toBall));
    expect(toBall[closest]).toBeLessThan(toBall[0] - 1);
    expect(closest).toBeLessThan(20);
    expect(dist(path[20], after.positions.h2)).toBeLessThan(dist(path[closest], after.positions.h2));
    expect(dist(path[20], path[closest])).toBeLessThan(2);
    expect(turnsToRun(path[0], path[20]), 'ボールに 背を 向けない').toBe(false);
    for (const p of path.slice(1)) expect(dist(p, after.positions.h4)).toBeGreaterThan(dist(path[0], after.positions.h4));
  });

  it('リズムを 変える：味方が まだなら 待つと つながり、もう 着いていれば すぐ 出すと つながって 待つと とられる', () => {
    const option = (id: string, kind: ActionOption['kind'], to?: string) => beat('ro-rhythm', id).options.find((o) => o.kind === kind && o.to === to)!;
    const moves = (id: string, next: string, who: string) => dist(beat('ro-rhythm', id).positions[who], beat('ro-rhythm', next).positions[who]) > 1;
    expect(moves('ro12-2', 'ro12-3', 'h4')).toBe(true);
    expect(option('ro12-2', 'dribble').grade).toBe('cool');
    expect(option('ro12-2', 'dribble').dir!.y).toBeGreaterThan(0);
    const [before, after, received] = ['ro12-2', 'ro12-3', 'ro12-4'].map((id) => beat('ro-rhythm', id).positions);
    expect(after.h3.y, '味方へ 近づかずに 待つ').toBeGreaterThan(before.h3.y);
    expect(dist(before.h3, after.h3)).toBeLessThan(1);
    for (const a of ['a1', 'a2']) expect(dist(received[a], received.h4), a).toBeGreaterThan(5);
    expect(beat('ro-rhythm', 'ro12-3').backSteps, '下側の 相手は ドリブルを 見ながら ステップで 動く').toEqual(['a2']);
    expect(after.a2.y).toBeLessThan(after.a1.y);
    const stepped = buildDemo(stage('ro-rhythm')).cuts.find((c) => c.backSteps)!;
    expect([stepped.carrier, stepped.backSteps]).toEqual(['h3', ['a2']]);
    expect(dist(before.a2, after.a2) / stepped.duration).toBeLessThanOrEqual(BACK_STEP.maxMps);
    const lane = (p: Record<string, Vec>, to: Vec, who: string) => distanceToSegment(p[who], p.h3, to);
    const quick = beat('ro-rhythm', 'ro12-2').options.filter((o) => o.kind === 'pass' && o.to === 'h4');
    const [feet, space] = [quick.find((o) => !o.space)!, quick.find((o) => o.space)!];
    expect(dist(before.h3, before.h4), '受けた ときは 味方が 近すぎる').toBeLessThan(7);
    expect(dist(after.h3, after.h4), '待つと 味方が はなれる').toBeGreaterThan(10);
    expect(feet.result).toEqual({ type: 'lost', by: 'a2' });
    expect(lane(before, before.h4, 'a2'), '味方は 相手の かげ').toBeLessThan(0.5);
    expect(space.result).toEqual({ type: 'lost', by: 'a1', how: 'pressed' });
    const [run, chase] = [{ x: space.space!.x - before.h4.x, y: space.space!.y - before.h4.y }, { x: before.a1.x - before.h4.x, y: before.a1.y - before.h4.y }];
    expect(run.x * chase.x + run.y * chase.y, 'うしろから 追われる').toBeLessThan(0);
    for (const a of ['a1', 'a2']) expect(lane(after, after.h4, a), a).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(option('ro12-4', 'pass', 'h3').result, '出し手へ もどす 道は 切られている').toEqual({ type: 'lost', by: 'a2' });
    expect(distanceToSegment(received.a2, received.h4, received.h3)).toBeLessThan(0.5);
    for (const a of ['a1', 'a2']) expect(distanceToSegment(received[a], received.h4, received.h2), a).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(moves('ro12-4', 'ro12-5', 'h1')).toBe(false);
    for (const [id, to] of [['ro12-3', 'h4'], ['ro12-5', 'h1']]) {
      expect(option(id, 'pass', to).grade, id).toBe('cool');
      expect(option(id, 'dribble').result.type, id).toBe('lost');
    }
    expect(option('ro12-5', 'pass', 'h1').result.type).toBe('clear');
  });

  it('リズムを 変える：右下は ダイレクトで 出し、左下は 相手が 追っても 寄せきれない うちに 止めてから 出す', () => {
    expect(beat('ro-rhythm', 'ro12-4').oneTouch).toBe(true);
    const { oneTouch, holder, positions, closes } = beat('ro-rhythm', 'ro12-5');
    expect(oneTouch).toBeUndefined();
    for (const a of ['a1', 'a2']) {
      expect(dist(closes![a], positions[holder]), `${a} は 追いかける`).toBeLessThan(dist(positions[a], positions[holder]) - 1);
      expect(dist(closes![a], positions[holder]), `${a} は とどかない`).toBeGreaterThan(4);
    }
  });

  it('横への ステップは、体の 向きと 直角に 運ぶ ドリブルだけで 使う', () => {
    for (const s of STAGES) for (const b of Object.values(s.beats)) for (const o of b.options) {
      const next = o.result.type === 'next' ? s.beats[o.result.beat] : undefined;
      if (!next?.sideSteps) continue;
      const [from, to] = [b.positions[b.holder], next.positions[b.holder]];
      expect([o.kind, o.duel, next.holder], b.id).toEqual(['dribble', undefined, b.holder]);
      expect((to.x - from.x) * next.sideSteps.x + (to.y - from.y) * next.sideSteps.y, b.id).toBeCloseTo(0);
    }
  });

  it('3人目は まにあう？：つながる パスの 道は あいていて、カットされる パスの 道は その 相手が ふさいでいる', () => {
    for (const b of Object.values(stage('ro-cancel').beats)) {
      for (const o of b.options.filter((x) => x.kind === 'pass' && !(x.result.type === 'lost' && x.result.how === 'pressed'))) {
        const blocking = ['a1', 'a2'].filter((a) => distanceToSegment(b.positions[a], b.positions[b.holder], b.positions[o.to!]) <= PASS_CLEARANCE_M);
        expect(blocking, `${b.id} ${o.to}`).toEqual(o.result.type === 'lost' ? [o.result.by] : []);
      }
    }
  });

  it('集めてから 反対へ：相手を 左に 集めて まん中を 通す 道だけが つながり、ほかの 味方へは カットされる', () => {
    const connected = ['dy-1', 'dy-2', 'dy-3'].map((id) => beat('dynamic-rondo', id).options.filter((o) => o.grade !== 'risky').map((o) => o.to));
    expect(connected).toEqual([['l2'], ['c'], ['r1', 'r2']]);
    expect(Object.keys(stage('dynamic-rondo').beats)).toEqual(['dy-1', 'dy-2', 'dy-3']);
    const toBall = (id: string) => {
      const b = beat('dynamic-rondo', id);
      return ['d1', 'd2', 'd3'].reduce((sum, d) => sum + dist(b.positions[d], b.positions.l2), 0);
    };
    expect(toBall('dy-2')).toBeLessThan(toBall('dy-1'));
  });

  it('エリアで 待つ：FW は ボールから はなれて エリアに 入ると COOL、ボールへ 寄ると MISS', () => {
    const b = beat('box', 'bx-1');
    const ball = b.positions[b.holder];
    expect(dist(spotOf(b, 'cool'), ball)).toBeGreaterThan(dist(b.positions.h9, ball));
    expect(dist(spotOf(b, 'risky'), ball)).toBeLessThan(dist(b.positions.h9, ball));
    expect(spotOf(b, 'cool').y).toBeGreaterThan(GOAL.y - 16.5);
  });

  it('エリアで 待つ：角度の ない ファーで 打つと MISS、中へ 折り返すと COOL', () => {
    const b = beat('box', 'bx-4');
    expect(b.options.find((o) => o.kind === 'shoot' && !o.implicit)!.grade).toBe('risky');
    expect(b.options.find((o) => o.to === 'h8')!.grade).toBe('cool');
  });

  it('中を 通して 外へ：守りが 整っている ときは、外へ 直接より 中を 通すほうが 良い', () => {
    const b = beat('wide', 'cw-1');
    expect(b.options.find((o) => o.to === 'h8')!.grade).toBe('cool');
    expect(b.options.find((o) => o.to === 'h11')!.grade).toBe('ok');
  });

  it('ライン間の 四角形：COOL の 受け場所は 4人の だれからも、MISS の 受け場所より 遠い', () => {
    const b = beat('square', 'sq-1');
    const nearestOf = (p: Vec) => Math.min(...['a9', 'a10', 'a8', 'a6'].map((id) => dist(p, b.positions[id])));
    expect(nearestOf(spotOf(b, 'cool'))).toBeGreaterThan(nearestOf(spotOf(b, 'risky')) + 3);
  });

  it('止まって 助ける：受けた 味方が つめられたら、遠くへ 走るより 近くで 止まるほうが 良い', () => {
    for (const id of ['z-2', 'z-4']) {
      const b = beat('zone', id);
      const mover = b.positions[b.mover!];
      expect(dist(spotOf(b, 'cool'), mover), id).toBeLessThan(dist(spotOf(b, 'risky'), mover));
      expect(dist(spotOf(b, 'cool'), b.positions[b.holder]), id).toBeLessThan(dist(spotOf(b, 'risky'), b.positions[b.holder]));
    }
  });

  it('早めの クロス：近くの 相手から はなれる 外向きの トラップが COOL、相手の ほうは MISS', () => {
    const b = beat('early', 'ec-1');
    const away = { x: b.positions.h2.x - b.positions.a3.x, y: b.positions.h2.y - b.positions.a3.y };
    const toward = (o: ActionOption) => o.dir!.x * away.x + o.dir!.y * away.y;
    const touches = b.options.filter((o) => o.kind === 'touch');
    const best = touches.find((o) => o.grade === 'cool')!;
    const worst = touches.find((o) => o.grade === 'risky')!;
    expect(touches.every((o) => toward(o) <= toward(best))).toBe(true);
    expect(toward(worst)).toBeLessThan(0);
  });

  it('出た SB の 背中：止めずに 背中へ 出すと COOL、持つと 寄せてきた SB に とられる', () => {
    const b = beat('pressed', 'ps-1');
    expect(b.options.find((o) => o.to === 'h7')!.grade).toBe('cool');
    expect(b.options.find((o) => o.kind === 'dribble')!.result).toEqual({ type: 'lost', by: 'a3' });
  });
});

describe('GKと 組み立て', () => {
  const s = stage('build-up');

  it('最初の CB には、相手 FW が 3m 以内まで 寄せている', () => {
    const b = s.beats[s.start];
    expect(dist(b.positions[b.holder], b.positions.a9)).toBeLessThan(3);
  });

  it('キーパーへ 戻しても、サイドへ 運んで 逃げても、反対の CB が フリーに なる', () => {
    const start = s.beats[s.start];
    const next = (b: Beat, dir: Vec, dribble: boolean): Beat => {
      const result = matchOption(b, { dir, power: 1, dribble })!.result;
      if (result.type !== 'next') throw new Error(`${b.id}：つながらない`);
      return s.beats[result.beat];
    };
    const toKeeper = (b: Beat): Vec => ({ x: b.positions.h1.x - b.positions[b.holder].x, y: b.positions.h1.y - b.positions[b.holder].y });
    const direct = next(start, toKeeper(start), false);
    const escaped = next(start, { x: -1, y: 0 }, true);
    expect(escaped.holder).toBe('h4');
    for (const b of [direct, next(escaped, toKeeper(escaped), false)]) {
      expect(b.holder).toBe('h1');
      expect(b.options.find((o) => o.grade === 'cool')?.to).toBe('h5');
    }
  });

  it('キーパーへ 寄せるのは 中央の FW で、最初の FW は CB の そばに 残る', () => {
    for (const id of ['bu-2', 'bu-2s']) {
      const { h1, h4, a9, a11 } = s.beats[id].positions;
      expect(dist(a11, h1), id).toBeLessThan(5);
      expect(dist(a9, h4), id).toBeLessThan(5);
      expect(dist(a9, h1), id).toBeGreaterThan(dist(a11, h1) + 5);
    }
  });
});

describe('本との 対応', () => {
  it('どの ステージにも 本の ページと 説明がある', () => {
    for (const s of STAGES) {
      expect(s.book.length, s.id).toBeGreaterThan(0);
      for (const ref of s.book) {
        expect(ref.pages, s.id).toMatch(/^\d+-\d+$/);
        expect(ref.text.length, s.id).toBeGreaterThan(0);
      }
    }
  });
});

describe('得点', () => {
  it('ロンド以外の ステージには それぞれ COOL の プレイがある', () => {
    for (const s of STAGES.filter((s) => s.id !== 'rondo')) {
      expect(Object.values(s.beats).some((b) => b.options.some((o) => o.grade === 'cool')), s.id).toBe(true);
    }
  });

  it('COOL 5 点、NICE 3 点、GOOD 1 点、MISS 0 点の 合計', () => {
    const r = (grade: Grade): DecisionRecord => ({ beat: 'x', from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, grade, note: '', scanned: null });
    expect(scoreOf([r('cool'), r('good'), r('ok'), r('risky')])).toBe(9);
  });

  it('首を振らずに 選ぶと 1 段 下がる', () => {
    expect(gradeWithScan('cool', beat('scan', 's2-1'), false)).toBe('good');
  });
});

describe('ガイド', () => {
  it('ガイドの向きに なぞれば 良い判断の選択肢が選ばれる', () => {
    for (const s of STAGES) {
      for (const b of Object.values(s.beats)) {
        if (DEAD_ENDS.has(b.id)) continue;
        const g = guideFor(b, b.positions.gk ?? null, fieldDefenders(s, b))!;
        const option = matchOption(b, { dir: g.dir, power: 2.5, dribble: g.kind === 'dribble' });
        const best = b.options.some((o) => o.grade === 'cool' || o.grade === 'good') ? ['cool', 'good'] : ['ok'];
        expect(best, `${s.id}/${b.id}`).toContain(option?.grade);
      }
    }
  });

  it('どのシュート場面でも ガイドどおりに 蹴れば ゴールになる', () => {
    for (const s of STAGES) {
      for (const b of Object.values(s.beats)) {
        if (DEAD_ENDS.has(b.id)) continue;
        const g = guideFor(b, b.positions.gk ?? null, fieldDefenders(s, b))!;
        if (g.kind !== 'shoot') continue;
        expect(shotOutcome(b.positions[b.holder], g.dir, 2.5, b.positions.gk, fieldDefenders(s, b)), `${s.id}/${b.id}`).toBe('goal');
      }
    }
  });

  it('すすめる シュートの コースに、味方が 立っていない', () => {
    const inLane: string[] = [];
    let shots = 0;
    for (const s of STAGES) {
      const mates = s.players.filter((p) => p.team === 'home').map((p) => p.id);
      for (const b of Object.values(s.beats)) {
        if (!b.options.some((o) => o.kind === 'shoot' && o.grade !== 'risky')) continue;
        shots++;
        const from = b.positions[b.holder];
        const dir = cornerShot(from, b.positions.gk ?? null, fieldDefenders(s, b));
        const goal = { x: from.x + dir.x, y: from.y + dir.y };
        for (const id of mates) {
          if (id === b.holder) continue;
          const d = distanceToSegment(b.positions[id], from, goal);
          if (d <= SHOT_BLOCK_M) inLane.push(`${s.id}/${b.id}：${id} ${d.toFixed(2)}m`);
        }
      }
    }
    expect(shots).toBeGreaterThan(0);
    expect(inLane).toEqual([]);
  });

  it('見えない相手がいる場面では 見るべき側を 教える', () => {
    expect(guideFor(beat('scan', 's2-1'), null)?.lookSides).toEqual(['left']);
    expect(guideFor(beat('scan', 's2-2'), null)?.lookSides).toEqual([]);
  });
});

describe('スマホの 縦画面', () => {
  const phone = { fov: 58, aspect: 390 / 844 };
  for (const s of STAGES) {
    it(`${s.title}：選べる パスの 受け手が ボールと いっしょに 画面に 入る`, () => {
      const outside: string[] = [];
      for (const b of Object.values(s.beats)) {
        const targets = b.options.flatMap((o) => (o.kind === 'pass' && o.to && !o.implicit ? [b.positions[o.to]] : []));
        if (!framingFor(b.positions[b.holder], targets, s.cones ? 0.72 : 1, phone).fits) outside.push(b.id);
      }
      expect(outside).toEqual([]);
    });

    it(`${s.title}：俯瞰の 構図では、次に 動く 選手が 画面の 中央に いて、学びに 関係する 選手が 全員 入る`, () => {
      const probe = new THREE.PerspectiveCamera(phone.fov, phone.aspect);
      const ndc = new THREE.Vector3();
      const project = (p: Vec) => ndc.copy(toWorld(p)).project(probe).clone();
      const centerY = (FOCUS_EDGE.top + FOCUS_EDGE.bottom) / 2;
      const framing = s.cones ? 0.72 : 1;
      const wrong: string[] = [];
      for (const b of Object.values(s.beats)) {
        const ball = b.positions[b.holder];
        const actor = b.positions[actorOf(b)];
        const points = lessonPoints(s, b, () => true);
        const f = overviewFor(ball, actor, points, framing, phone);
        if (!f.fits) continue;
        placeCamera(probe, f.x, ball.y + f.lead, framing * f.zoom);
        const a = project(actor);
        if (Math.abs(a.x) > ACTOR_CENTER_BOX || Math.abs(a.y - centerY) > ACTOR_CENTER_BOX) wrong.push(`${b.id}：中央から ずれた`);
        if (points.some((p) => Math.abs(project(p).x) >= FOCUS_EDGE.x)) wrong.push(`${b.id}：はみ出した`);
      }
      expect(wrong).toEqual([]);
    });
  }
});

describe('弧を 描いて 抜け出す', () => {
  const runOf = (prevId: string, nextId: string, id: string) => {
    const prev = beat('curve', prevId);
    const next = beat('curve', nextId);
    return { prev, next, at: (t: number) => curvePoint(prev.positions[id], next.curves![id], next.positions[id], t) };
  };
  const headingAt = (run: ReturnType<typeof runOf>, t: number) => {
    const a = run.at(t);
    const b = run.at(t + 0.01);
    return Math.atan2(b.y - a.y, b.x - a.x);
  };

  it('FW は 戻る 走りも 抜け出す 走りも、まっすぐ ではなく 曲がって 走る', () => {
    for (const [p, n] of [['cv-1', 'cv-2'], ['cv-2', 'cv-3']]) {
      const run = runOf(p, n, 'h9');
      const turn = Math.abs(headingAt(run, 0.9) - headingAt(run, 0));
      expect(Math.min(turn, Math.PI * 2 - turn)).toBeGreaterThan(Math.PI / 4);
    }
  });

  it('戻りおわりの 向きのまま 抜け出しへ つながり、走りが 折れ曲がらない', () => {
    const back = runOf('cv-1', 'cv-2', 'h9');
    const out = runOf('cv-2', 'cv-3', 'h9');
    const gap = Math.abs(headingAt(out, 0) - headingAt(back, 0.99));
    expect(Math.min(gap, Math.PI * 2 - gap)).toBeLessThan(Math.PI / 6);
  });

  it('弧の 走りは DF と ぶつからない', () => {
    for (const [p, n] of [['cv-1', 'cv-2'], ['cv-2', 'cv-3']]) {
      const run = runOf(p, n, 'h9');
      for (let i = 0; i <= 20; i++) {
        const t = smooth(i / 20);
        const fw = run.at(t);
        for (const df of ['a4', 'a5']) {
          const d = { x: run.prev.positions[df].x + (run.next.positions[df].x - run.prev.positions[df].x) * t, y: run.prev.positions[df].y + (run.next.positions[df].y - run.prev.positions[df].y) * t };
          expect(Math.hypot(fw.x - d.x, fw.y - d.y)).toBeGreaterThan(2);
        }
      }
    }
  });
});

describe('スローイン', () => {
  const TOUCHLINE_X = 34;
  const throwIns = Object.values(stage('at-throw-in').beats).filter((b) => b.throwIn);

  it('投げる 選手は タッチラインの 外に 立ち、投げ終わるまで 動かない', () => {
    expect(throwIns.map((b) => b.id)).toEqual(['at13-1', 'at13-2', 'at13-2b', 'at13-3']);
    for (const b of throwIns) {
      expect(Math.abs(b.positions[b.holder].x), b.id).toBeGreaterThan(TOUCHLINE_X);
      expect(b.positions[b.holder], b.id).toEqual(throwIns[0].positions[b.holder]);
    }
  });

  it('スローインでは、手で 投げる 選択肢か 受ける 味方の 動きだけを 選べる', () => {
    for (const b of throwIns) expect(b.options.every((o) => o.kind === 'pass' || o.kind === 'support'), b.id).toBe(true);
  });

  it('一度 投げた あとに、スローインの 場面へ 戻らない', () => {
    for (const b of Object.values(stage('at-throw-in').beats)) {
      for (const o of b.options) {
        if (o.result.type !== 'next' || !stage('at-throw-in').beats[o.result.beat].throwIn) continue;
        expect(b.throwIn && o.kind === 'support', `${b.id} → ${o.result.beat}`).toBe(true);
      }
    }
  });

  it('投げた ボールは 頭の 上の 高さから 足元まで、上がらずに 落ちる', () => {
    const heights = [0, 0.25, 0.5, 0.75, 1].map((t) => fallHeight(2, t));
    expect(heights[0]).toBe(2);
    expect(heights[4]).toBe(0);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
  });
});

describe('シュートだけの 場面', () => {
  it('キーパーと 1対1 なら、打つ 選手と キーパーと ゴールだけに 寄り、ほかの 味方は 写さない', () => {
    const s = STAGES.find((st) => st.id === 'split')!;
    const b = s.beats['sp-3'];
    const points = lessonPoints(s, b, () => true);
    const others = s.players.filter((p) => p.team === 'home' && p.id !== b.holder).map((p) => b.positions[p.id]);
    expect(points).toContainEqual(b.positions.gk);
    expect(points).toContainEqual({ x: 0, y: GOAL.y });
    expect(points.filter((p) => others.includes(p))).toEqual([]);
  });

  it('パスも 出せるが シュートが いちばん 良い 場面でも、打つ 選手と キーパーと ゴールに 寄る', () => {
    const s = STAGES.find((st) => st.id === 'scan')!;
    const b = s.beats['s2-4'];
    const points = lessonPoints(s, b, () => true);
    expect(points).toContainEqual(b.positions.gk);
    expect(points).not.toContainEqual(b.positions.h11);
  });

  it('シュートより 良い パスが ある 場面では、受け手も 写す', () => {
    const s = STAGES.find((st) => st.id === 'behind')!;
    const b = s.beats['bh-2'];
    const authored = b.options.filter((o) => o.kind === 'pass' && !o.implicit).map((o) => b.positions[o.to!]);
    expect(authored.length).toBeGreaterThan(0);
    const points = lessonPoints(s, b, () => true);
    for (const t of authored) expect(points).toContainEqual(t);
  });
});

describe('うしろで つないで 反対へ', () => {
  it('ボールが 左に ある あいだ、反対側の 相手は 中央へ しぼり、反対の SB が 大きく あく', () => {
    const s = stage('bd-continue');
    for (const id of ['bd5-1', 'bd5-2', 'bd5-3']) {
      const { a7, h3 } = s.beats[id].positions;
      expect(a7.x, id).toBeLessThan(5);
      expect(h3.x - a7.x, id).toBeGreaterThan(20);
    }
  });

  it('反対の CB へ わたると、しぼっていた 相手は 外へ 動くが、SB には 間に合わない', () => {
    const [before, after] = ['bd5-3', 'bd5-4'].map((id) => stage('bd-continue').beats[id].positions);
    expect(after.a7.x).toBeGreaterThan(before.a7.x);
    expect(dist(after.a7, after.h3)).toBeGreaterThan(18);
  });
});

describe('用意した 選択肢に ない プレー', () => {
  it('シュートの 場面でも、フリーの 味方へ 出すと つながり、自分で 打てたことを 教える', () => {
    const pass = beat('pausa', 'pa-3').options.find((o) => o.to === 'h11')!;
    expect(pass.grade).toBe('ok');
    expect(pass.note).toContain('シュート');
    expect(pass.result).toEqual({ type: 'next', beat: 'pa-3~h11' });
  });

  it('つないだ 味方は、決められる 位置なら シュートできる', () => {
    expect(beat('pausa', 'pa-3~h11').options.some((o) => o.kind === 'shoot' && o.grade === 'good')).toBe(true);
  });

  it('相手が ぴったり ついている 味方へ 出すと、その 相手に 奪われる', () => {
    expect(beat('pausa', 'pa-3').options.find((o) => o.to === 'h9')?.result).toMatchObject({ type: 'lost' });
  });
});

describe('ことばの 説明', () => {
  it('ステージに 出てくる むずかしい ことばを、そのステージの 説明に のせる', () => {
    const words = (id: string) => termsFor(stage(id)).map((t) => t.word);
    expect(words('switch')).toEqual(expect.arrayContaining(['SB', 'オーバーラップ', 'マイナスの パス', 'サイドチェンジ']));
    expect(words('shadow')).toContain('影');
    expect(words('run')).toEqual(expect.arrayContaining(['フリーマン', 'ワンツー']));
    expect(words('rondo')).toContain('サポートの 高さ');
    expect(words('rondo')).not.toContain('オフサイド');
  });
});

describe('まもる', () => {
  const defending = AREAS.find((a) => a.id === 'defend')!.stages.flatMap((s) => Object.values(s.beats).filter((b) => isDefending(s, b)).map((b) => ({ s, b })));

  it('相手が ボールを 持つ 場面では、守る 味方を 動かして 選ぶ', () => {
    expect(defending.length).toBeGreaterThan(0);
    for (const { s, b } of defending) {
      expect(s.players.find((p) => p.id === b.mover)?.team, b.id).toBe('home');
      expect(b.options.every((o) => o.kind === 'support'), b.id).toBe(true);
    }
  });

  it('とり返す 動きは、ボールから フリーの 相手への 通り道に 入る', () => {
    const steals = defending.flatMap(({ s, b }) => b.options.filter((o) => o.result.type === 'next' && s.beats[o.result.beat].holder === o.to).map((o) => ({ b, o })));
    expect(steals.length).toBe(3);
    for (const { b, o } of steals) {
      const free = b.options.map((x) => x.result).find((r) => r.type === 'lost' && r.how === 'escaped') as { by: string };
      expect(distanceToSegment(o.spot!, b.positions[b.holder], b.positions[free.by]), b.id).toBeLessThan(PASS_CLEARANCE_M);
    }
  });

  it('見はる ときは 残った 相手の そばへ 寄り、とられた ときは ボールへ 寄ると COOL', () => {
    const closer = (b: Beat, target: Vec) => {
      const spot = b.options.find((o) => o.grade === 'cool')!.spot!;
      return dist(spot, target) < 4 && dist(spot, target) < dist(b.positions[b.mover!], target);
    };
    const watch = beat('df-watch', 'wt-3');
    const react = beat('df-react', 'rc-1');
    expect(closer(watch, watch.positions.a9)).toBe(true);
    expect(closer(react, react.positions.a1)).toBe(true);
  });

  it('見はる 場面では、前に 味方が 4人 いて、うしろの 相手が 1人 フリーに なって いる', () => {
    const { positions: p, holder, mover } = beat('df-watch', 'wt-3');
    const home = Object.keys(p).filter((id) => id.startsWith('h') && id !== mover);
    expect(home.filter((id) => p[id].y >= p[holder].y)).toHaveLength(4);
    const left = ['a9', 'a11'].filter((id) => home.every((h) => dist(p[h], p[id]) > 5));
    expect(left).toEqual(['a9']);
  });

  it('先に 見はって いた 2回目は、1回目の 半分より 短い 走りで とり返せる', () => {
    const run = (b: Beat) => dist(b.options.find((o) => o.result.type === 'next')!.spot!, b.positions[b.mover!]);
    expect(run(beat('df-watch', 'wt-4'))).toBeLessThan(run(beat('df-watch', 'wt-1')) / 2);
  });

  it('先に 見はる 場面を 通らずに クリアできない', () => {
    const s = stage('df-watch');
    const seen = new Set<string>();
    const queue = [s.start];
    while (queue.length > 0) {
      const id = queue.pop()!;
      if (seen.has(id) || id === 'wt-3') continue;
      seen.add(id);
      for (const o of s.beats[id].options) {
        expect(['clear', 'shot'], `${id} → ${o.to}`).not.toContain(o.result.type);
        if (o.result.type === 'next') queue.push(o.result.beat);
      }
    }
    expect([...seen].some((id) => id.includes('~'))).toBe(true);
  });

  it('1回目に とり返して ゴール前へ つないだ あとも シュートでき、こぼれ球から 見はる 場面へ 続く', () => {
    const s = stage('df-watch');
    const b = beat('df-watch', 'wt-2~h9');
    const dir = cornerShot(b.positions.h9, b.positions.gk, fieldDefenders(s, b));
    const option = matchOption(b, { dir, power: 2.5, dribble: false });
    expect(option?.kind).toBe('shoot');
    expect(option?.result).toEqual({ type: 'next', beat: 'wt-3' });
  });

  it('つながれる 失敗では、ボールを 持つ 選手とは 別の 相手へ 渡り、味方の ボールなら 先に 相手が うばう', () => {
    for (const s of STAGES) {
      for (const b of Object.values(s.beats)) {
        for (const o of b.options) {
          if (o.result.type !== 'lost' || o.result.how !== 'escaped') continue;
          expect(o.result.by, b.id).not.toBe(b.holder);
          const passer = o.result.via ?? b.holder;
          expect(s.players.find((p) => p.id === passer)?.team, b.id).toBe('away');
          expect(passer, b.id).not.toBe(o.result.by);
          expect(s.players.find((p) => p.id === (o.result as { by: string }).by)?.team, b.id).toBe('away');
        }
      }
    }
  });
});

describe('クリア後の 一言', () => {
  const rec = (grade: Grade, note: string): DecisionRecord => ({ beat: 'x', from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, grade, note, scanned: null });

  it('どの ステージにも、一息で 読める 長さの 一言が ある', () => {
    expect(Object.keys(PRAISE).sort()).toEqual(STAGES.map((s) => s.id).sort());
    for (const [id, text] of Object.entries(PRAISE)) expect(text.replaceAll(' ', '').length, id).toBeLessThanOrEqual(20);
  });

  it('良い 判断だけなら ステージの 一言、そうで なければ 実際に いちばん 良かった 判断を ほめる', () => {
    const s = stage('df-watch');
    expect(praiseFor(s, [rec('cool', 'A！ B'), rec('good', 'C')])).toBe(PRAISE['df-watch']);
    expect(praiseFor(s, [rec('ok', 'つながった'), rec('good', 'よく 見た。だから'), rec('cool', '間を 通した！ すごい')])).toBe('間を 通した');
    expect(praiseFor(s, [rec('ok', 'つながった。でも')])).toBe('あきらめずに 最後まで つないだ');
  });
});

describe('クリア後の 学び', () => {
  it('どの ステージにも「どんなとき・どうする・なぜ」が、一目で 読める 長さで ある', () => {
    expect(Object.keys(LESSONS).sort()).toEqual(STAGES.map((s) => s.id).sort());
    for (const [id, { when, act, why, wrong }] of Object.entries(LESSONS)) {
      for (const [text, max] of [[when, 18], [act, 20], [why, 26], [wrong, 26]] as const) {
        const length = text.replaceAll(' ', '').length;
        expect(length, `${id}：${text}`).toBeGreaterThan(0);
        expect(length, `${id}：${text}`).toBeLessThanOrEqual(max);
      }
      expect(why, id).toMatch(/から$/);
      expect(wrong, id).toMatch(/から$/);
    }
  });

  it('クイズの まちがいの 選択肢は、どの ステージの 正解とも 重ならない', () => {
    const answers = new Set(Object.values(LESSONS).map((l) => l.why));
    for (const [id, { wrong }] of Object.entries(LESSONS)) expect(answers.has(wrong), id).toBe(false);
  });

  it('クイズの まちがいの 選択肢は、考えなくても 消せる 極端な 理由に しない', () => {
    for (const [id, { wrong }] of Object.entries(LESSONS)) expect(wrong, id).not.toMatch(/反則|禁止|取り消し|必ず|いつも|点が (入る|ふえる|2倍)/);
  });
});

describe('クリア後の 動く お手本', () => {
  it('どの ステージも、MISS の ない 道すじで クリアまで たどり着く', () => {
    for (const s of STAGES) {
      const path = modelPath(s);
      expect(path.every(({ option }) => option.grade !== 'risky'), s.id).toBe(true);
      expect(['clear', 'shot'], s.id).toContain(path.at(-1)!.option.result.type);
    }
  });

  it('1手ごとに、一目で 読める 長さの ことばが ある', () => {
    expect(Object.keys(DEMO_WORDS).sort()).toEqual(STAGES.map((s) => s.id).sort());
    for (const s of STAGES) {
      expect(DEMO_WORDS[s.id].length, s.id).toBe(modelPath(s).length);
      for (const text of DEMO_WORDS[s.id]) expect(text.replaceAll(' ', '').length, `${s.id}「${text}」`).toBeLessThanOrEqual(14);
    }
  });

  it('味方の 走りから 始まる ステージだけに、その 走りの ことばが ある', () => {
    const withRun = STAGES.filter((s) => s.beats[s.start].from).map((s) => s.id);
    expect(Object.keys(DEMO_INTROS).sort()).toEqual(withRun.sort());
  });

  it('選手も ボールも、つぎの 場面へ 移るとき とばずに つながる', () => {
    const jumps: string[] = [];
    for (const s of STAGES) {
      const { cuts } = buildDemo(s);
      cuts.slice(1).forEach((c, i) => {
        const prev = cuts[i];
        if (dist(prev.ballTo, c.ballFrom) > 0.01) jumps.push(`${s.id} ${c.step}：ボール`);
        for (const id of Object.keys(c.from)) if (dist(prev.to[id], c.from[id]) > 0.01) jumps.push(`${s.id} ${c.step}：${id}`);
      });
      for (const c of cuts) for (const v of [c.ballTo.x, c.ballTo.y, c.duration]) expect(Number.isFinite(v), s.id).toBe(true);
    }
    expect(jumps).toEqual([]);
  });
});

describe('四角形に 着いて 前を 向く', () => {
  const s = stage('at-arrive-square');
  const [run, pass, turn] = ['at9-1', 'at9-2', 'at9-3'].map((id) => beat('at-arrive-square', id));
  const me = turn.positions.h7;
  const toPass = { x: pass.positions.h6.x - me.x, y: pass.positions.h6.y - me.y };
  const trap = { from: toPass, to: turn.turnsTo! };
  const apart = (a: Vec, b: Vec) => Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y));

  it('四角形へ 走る あいだに、受ける 選手が うしろを 確かめる', () => {
    expect(pass.shoulderChecks).toEqual([run.mover]);
    expect(buildDemo(s).cuts[0].shoulderChecks).toEqual([run.mover]);
  });

  it('走り去らずに 足で 止め、ふれるまでは パスの 来る ほう、ふれて から ゴールの ほうを 向く', () => {
    expect(meetsBall(pass.positions.h6, pass.positions.h7, me)).toBe(true);
    expect(apart(touchTurn(trap, -1), toPass)).toBeCloseTo(0);
    expect(apart(touchTurn(trap, 0.1), toPass)).toBeGreaterThan(0.05);
    expect(apart(touchTurn(trap, TRAP_S), { x: 0, y: 1 })).toBeCloseTo(0);
  });

  it('お手本でも、パスの 来る ほうを 向いて 待ち、止めてから 前を 向く', () => {
    const bodies = buildDemo(s).cuts.flatMap((c) => (c.body ? [c.body] : []));
    expect(apart(bodies[0].trap.to, toPass)).toBeCloseTo(0);
    expect(apart(bodies[1].trap.from, toPass)).toBeCloseTo(0);
    expect(bodies[1].trap.to).toEqual(turn.turnsTo);
    expect(bodies[2].trap.from).toEqual(turn.turnsTo);
  });

  it('相手の SB が WG に つられて 中へ 寄り、あいた 外を 味方の SB が 上がる', () => {
    expect(turn.positions.a3.x).toBeLessThan(run.positions.a3.x - 3);
    expect(turn.positions.h2.x - turn.positions.a3.x).toBeGreaterThan(10);
    expect(turn.positions.h2.y).toBeGreaterThan(run.positions.h2.y + 10);
    expect(turn.options.find((o) => o.grade === 'cool')).toMatchObject({ kind: 'pass', to: 'h2' });
  });

  it('お手本で、ボールが 着いてから 向き直るまでに 読む 間を おかない', () => {
    const { cuts } = buildDemo(s);
    const turning = cuts.findIndex((c) => c.body?.trap.to === turn.turnsTo);
    expect(cuts[turning].say).toBe(cuts[turning - 1].say);
    expect(cuts[turning + 1].say).not.toBe(cuts[turning].say);
  });
});

describe('ブロックの 外で 受けて 前を 向く', () => {
  const pass = beat('outside-block', 'ob-2');
  const turn = beat('outside-block', 'ob-3');
  const me = turn.positions.h8;
  const toPass = { x: pass.positions.h2.x - me.x, y: pass.positions.h2.y - me.y };
  const apart = (a: Vec, b: Vec) => Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y));

  it('その場で ボールの ほうを 向いて 待ち、止めてから ゴールの ほうを 向く', () => {
    expect(me).toEqual(pass.positions.h8);
    const trap = { from: toPass, to: turn.turnsTo! };
    expect(apart(touchTurn(trap, -1), toPass)).toBeCloseTo(0);
    expect(apart(touchTurn(trap, TRAP_S), { x: 0, y: 1 })).toBeCloseTo(0);
  });

  it('お手本でも、ボールの ほうを 向いて 止めてから 前を 向き、そのまま WG へ 出す', () => {
    const traps = buildDemo(stage('outside-block')).cuts.flatMap((c) => (c.body?.id === 'h8' ? [c.body.trap] : []));
    const turning = traps.findIndex((t) => t.to === turn.turnsTo);
    expect(turning).toBeGreaterThanOrEqual(0);
    expect(apart(traps[turning].from, toPass)).toBeCloseTo(0);
    expect(traps[turning + 1].from).toEqual(turn.turnsTo);
  });
});

describe('下りながら うしろを 確かめる 走り', () => {
  const samples = Array.from({ length: 101 }, (_, i) => shoulderCheckYaw(i / 100));

  it('左右とも 真横より うしろまで 見て、受ける ときには 前へ 向き直っている', () => {
    expect(Math.max(...samples)).toBeGreaterThan(Math.PI / 2);
    expect(Math.min(...samples)).toBeLessThan(-Math.PI / 2);
    expect(samples[0]).toBe(0);
    expect(samples[100]).toBe(0);
  });

  it('首が 一しゅんで 向きを 変えない', () => {
    const jumps = samples.slice(1).map((yaw, i) => Math.abs(yaw - samples[i]));
    expect(Math.max(...jumps)).toBeLessThan(0.3);
  });

  it('マークを はずすの FW は、うしろの CB を 見ながら、どの 相手にも パスを 切られない 所へ 下りる', () => {
    const start = beat('desmarque', 'ds-1');
    const run = start.options.find((o) => o.grade === 'cool')!;
    expect(run.onRun!.shoulderChecks).toEqual(['h9']);
    const arrived = { ...start, positions: { ...start.positions, ...run.onRun!.positions } };
    for (const d of fieldDefenders(stage('desmarque'), arrived)) expect(canCut(d, start.positions.h6, run.spot!), JSON.stringify(d)).toBe(false);
  });

  it('マークを はずすでは、出し手の パスを えらばせず、味方が 走った あとに 自動で パスが 来る', () => {
    const s = stage('desmarque');
    const path = modelPath(s);
    expect(path.map(({ beat: b }) => actorOf(b))).toEqual(['h9', 'h9', 'h8', 'h8']);
    const runs = path.filter(({ option }) => option.kind === 'support');
    expect(runs).toHaveLength(2);
    for (const { beat: b, option } of runs) {
      const next = s.beats[(option.result as { beat: string }).beat];
      expect(next.holder, b.id).toBe(b.mover);
      const arrived = { ...b.positions, ...option.onRun!.positions };
      for (const id of ['a2', 'a4', 'a5', 'a6', 'a8']) {
        expect(distanceToSegment(arrived[id], b.positions.h6, next.positions[next.holder]), `${b.id} ${id}`).toBeGreaterThan(PASS_CLEARANCE_M);
      }
    }
  });

  it('マークを はずすの 左の ウイングには いつも 相手が ぴったり つき、パスを 出すと カットされる', () => {
    const s = stage('desmarque');
    expect(Object.values(s.beats).map((b) => b.holder)).not.toContain('h11');
    for (const b of Object.values(s.beats)) {
      expect(dist(b.positions.a2, b.positions.h11), b.id).toBeLessThan(2);
      expect(distanceToSegment(b.positions.a2, b.positions[b.holder], b.positions.h11), b.id).toBeLessThan(1);
      if (b.options.some((o) => o.kind !== 'support' && o.kind !== 'dribble')) expect(b.options.find((o) => o.to === 'h11'), b.id).toMatchObject({ grade: 'risky', result: { type: 'lost', by: 'a2' } });
    }
  });

  describe('マークを はずすの、2列目から 裏へ ぬける 走り', () => {
    const s = stage('desmarque');
    const b = s.beats['ds-3'];
    const { spot, onRun, result } = b.options.find((o) => o.grade === 'cool')! as Required<ActionOption>;
    const via = onRun.via!;
    const next = s.beats[(result as { beat: string }).beat];
    const [from, to] = [b.positions.h8, next.positions.h8];
    const ballAt = b.positions.h6;
    const bendS = bendDuration(from, via, spot);
    const burstS = dist(ballAt, to) / 16;
    const burst = burstRun('h8', via, spot, bendS, to, burstS);
    const N = 200;
    const steps = Array.from({ length: N + 1 }, (_, i) => i / N);
    const bendAt = (t: number) => curvePoint(from, via, spot, runOnProgress(bendRun('h8'), t));
    const burstAt = (t: number) => lerpVec(spot, to, runOnProgress(burst, t));
    const defender = (id: string, t: number) => lerpVec(b.positions[id], onRun.positions[id] ?? b.positions[id], smooth(t));

    it('外へ ふくらんで 弧を えがき、だれにも ぶつからずに ぬける', () => {
      const line = steps.map((t) => distanceToSegment(bendAt(t), from, spot));
      expect(Math.max(...line)).toBeGreaterThan(0.4);
      for (const id of ['a4', 'a5', 'a8']) for (const t of steps) expect(dist(bendAt(t), defender(id, t)), `${id} ${t}`).toBeGreaterThan(1.5);
    });

    it('パスが 出る ときも 止まらず、同じ 速さと 向きの まま 走り続ける', () => {
      const speeds = [...steps.slice(1).map((t, i) => (dist(bendAt(t), bendAt(steps[i])) * N) / bendS), ...steps.slice(1).map((t, i) => (dist(burstAt(t), burstAt(steps[i])) * N) / burstS)];
      expect(Math.abs(speeds[N] - speeds[N - 1])).toBeLessThan(0.3);
      expect(Math.max(...speeds)).toBeLessThan(PLAYER_MAX_SPEED_MPS);
      const [a, c] = [{ x: spot.x - via.x, y: spot.y - via.y }, { x: to.x - spot.x, y: to.y - spot.y }];
      expect(Math.abs(Math.atan2(a.x * c.y - a.y * c.x, a.x * c.x + a.y * c.y))).toBeLessThan(0.1);
    });

    it('走りながら 出し手を 見て、首が 一しゅんで 向きを 変えない', () => {
      const yaws = steps.slice(1, -1).map((t) => {
        const [me, p, q] = [bendAt(t), bendAt(t - 1 / N), bendAt(t + 1 / N)];
        return lookBackYaw(bendRun('h8'), t, { x: q.x - p.x, y: q.y - p.y }, { x: ballAt.x - me.x, y: ballAt.y - me.y });
      });
      expect(Math.max(...yaws), '見る 肩を かえない').toBeLessThanOrEqual(0);
      expect(yaws.at(-1)!).toBeLessThan(-1.4);
      expect(Math.max(...yaws.slice(1).map((y, i) => (Math.abs(y - yaws[i]) * N) / bendS))).toBeLessThan(18);
      const seam = lookBackYaw(burst, 0, { x: to.x - spot.x, y: to.y - spot.y }, { x: ballAt.x - spot.x, y: ballAt.y - spot.y });
      expect(Math.abs(seam - yaws.at(-1)!)).toBeLessThan(0.3);
      expect(lookBackYaw(burst, 1, { x: 0, y: 1 }, { x: 0.1, y: -1 })).toBeCloseTo(0);
    });

    it('小学生でも 通せるよう、20m より 短く、どの 相手からも 3m より はなれた パスコースに なる', () => {
      expect(dist(ballAt, to)).toBeLessThan(20);
      for (const { x, y } of fieldDefenders(s, { ...b, positions: { ...b.positions, ...onRun.positions } })) expect(distanceToSegment({ x, y }, ballAt, to), `${x},${y}`).toBeGreaterThan(3);
    });

    it('オフサイドに ならず、CB に スルーパスを 切られない', () => {
      expect(spot.y).toBeLessThan(b.positions.a5.y);
      for (const id of ['a4', 'a5']) {
        const start = onRun.positions[id] ?? b.positions[id];
        expect(closestApproach(ballAt, to, start, next.positions[id]), id).toBeGreaterThan(PASS_CLEARANCE_M);
      }
    });

    it('点線も お手本も、同じ 曲線を 通る', () => {
      const dashes = curveDashes(from, via, spot, from, 1.6, 0.95);
      expect(dashes.length).toBeGreaterThan(2);
      for (const d of dashes) expect(Math.min(...steps.map((t) => dist(d.at, curvePoint(from, via, spot, t))))).toBeLessThan(0.05);
      const cuts = buildDemo(s).cuts.filter((c) => c.runOn);
      expect(cuts.map((c) => c.runOn!.id)).toEqual(['h8', 'h8']);
      expect(cuts[0].curves).toEqual({ h8: via });
      expect(cuts[1].from.h8).toEqual(spot);
    });
  });

  it('マークを はずすの FW は、CB の 右下から 裏へ 行く ふりで CB を 下げ、はじめより 手前に 出て、CB より 速く はなれて 受ける', () => {
    const b = beat('desmarque', 'ds-1');
    const { spot, onRun } = b.options.find((o) => o.grade === 'cool')! as Required<ActionOption>;
    const from = b.from!;
    expect(from.h9.x).toBeGreaterThan(from.a4.x + 1);
    expect(from.h9.y).toBeLessThan(from.a4.y - 1);
    expect(b.positions.h9.y - from.h9.y).toBeGreaterThan(3);
    expect(b.positions.a4.y - from.a4.y).toBeGreaterThan(3);
    expect(b.positions.h9.y, 'オフサイドに ならない').toBeLessThan(b.positions.a5.y);
    expect(spot.y).toBeLessThan(from.h9.y);
    expect(dist(spot, onRun.positions!.a4)).toBeGreaterThan(dist(b.positions.h9, b.positions.a4) + 1);
    expect(buildDemo(stage('desmarque')).cuts[0].from).toMatchObject(from);
  });

  it('マークを はずすでは、FW に ついて 出た CB の うしろへ、2列目の 味方が ぬける', () => {
    const { positions } = beat('desmarque', 'ds-3');
    const { h8 } = beat('desmarque', 'ds-4').positions;
    expect(positions.h8.y).toBeLessThan(positions.h9.y);
    expect(dist(positions.a4, positions.h9)).toBeLessThan(3);
    expect(h8.y).toBeGreaterThan(positions.a4.y + 5);
    expect(h8.y).toBeGreaterThan(positions.a5.y);
  });

  it('マークを はずすで 裏へ ぬける 場面では、CB を つり出した FW も スマホの 画面に 入る', () => {
    const s = stage('desmarque');
    const b = s.beats['ds-3'];
    const points = lessonPoints(s, b, () => true);
    for (const id of ['h9', 'a4']) expect(points).toContainEqual(b.positions[id]);
    expect(overviewFor(b.positions.h6, b.positions.h8, points, 1, { fov: 50, aspect: 390 / 844 }).fits).toBe(true);
  });

  it('お手本でも、首を 振り終える 長さを とって 下りる', () => {
    const cut = buildDemo(stage('desmarque')).cuts.find((c) => c.shoulderChecks)!;
    expect(cut.shoulderChecks).toEqual(['h9']);
    expect(cut.duration).toBeGreaterThanOrEqual(SHOULDER_CHECK.runS);
  });
});

describe('トラップと 同時の ターン', () => {
  const at = { x: 0, y: 0 };

  it('ボールの 来る ほうを 向いて 受け、終わると 進む ほうを 向く', () => {
    const trap = trapFor({ x: 0, y: -10 }, at, { x: 2, y: 5 });
    expect(trapPose(trap, 0).dir.y).toBeCloseTo(-1);
    const end = trapPose(trap, TRAP_S).dir;
    expect(Math.atan2(end.y, end.x)).toBeCloseTo(Math.atan2(5, 2));
  });

  it('ボールが 足元に 収まる ときには、もう 回りはじめて いて まだ 回りきって いない', () => {
    const trap = trapFor({ x: 0, y: -10 }, at, { x: 2, y: 5 });
    let s = 0;
    while (trapPose(trap, s).caught < 1) s += 0.01;
    const { dir } = trapPose(trap, s);
    expect(dir.y).toBeGreaterThan(-0.95);
    expect(dir.y).toBeLessThan(0.5);
  });

  it('いちばん 近い 相手から 遠い ほうの 足で 受ける', () => {
    const stop = trapFor({ x: 0, y: 10 }, at, at);
    expect(trapFoot(stop, at, [{ x: -3, y: 1 }, { x: 8, y: 0 }])).toBe('right');
    expect(trapFoot(stop, at, [{ x: 3, y: 1 }, { x: -8, y: 0 }])).toBe('left');
  });

  it('相手が 真うしろに いるか、だれも いない ときは、回る ほうの 足で 受ける', () => {
    const ballFrom = { x: 0, y: -10 };
    const left = trapFor(ballFrom, at, { x: 5, y: 0 });
    const { dir } = trapPose(left, TRAP_CATCH_S);
    expect(trapFoot(left, at, [{ x: -dir.x * 3, y: -dir.y * 3 }])).toBe('left');
    expect(trapFoot(left, at, [])).toBe('left');
    expect(trapFoot(trapFor(ballFrom, at, { x: -5, y: 0 }), at, [])).toBe('right');
  });

  it('どの ステージの トラップも、相手の いる 側の 足では 受けない', () => {
    for (const s of STAGES) {
      for (const b of Object.values(s.beats)) {
        for (const o of b.options) {
          if (o.kind !== 'touch' || o.result.type !== 'next') continue;
          const here = b.positions[b.holder];
          const from = Object.values(s.beats).flatMap((prev) => prev.options.filter((p) => (p.kind === 'pass' || (p.kind === 'support' && prev.holder !== b.holder)) && p.result.type === 'next' && p.result.beat === b.id).map(() => prev.positions[prev.holder]))[0] ?? b.positions[s.kickFrom!];
          const trap = trapFor(from, here, s.beats[o.result.beat].positions[b.holder], b.opensTo);
          const defenders = fieldDefenders(s, b);
          const near = [...defenders].sort((p, q) => dist(p, here) - dist(q, here))[0];
          const dir = trap.opened ? trap.from : trapPose(trap, TRAP_CATCH_S).dir;
          const side = (dir.x * (near.y - here.y) - dir.y * (near.x - here.x)) / dist(near, here);
          const foot = trapFoot(trap, here, defenders);
          if (Math.abs(side) > 0.2) expect(foot, `${s.id} ${b.id}`).toBe(side > 0 ? 'right' : 'left');
        }
      }
    }
  });

  it('パスは 足が ふれる 所まで 転がり、足を 引く 間に 受け手の 足元へ 収まる', () => {
    const from = { x: 0, y: -10 };
    const touch = receivePass(from, at, 1 - TRAP_CUSHION_S, 1);
    expect(touch.travel).toBe(1);
    expect(dist(touch.ball, at)).toBeCloseTo(TRAP_BALL_M.catch - TRAP_BALL_M.feet);
    expect(dist(receivePass(from, at, 0, 1).ball, from)).toBeCloseTo(0);
    expect(dist(receivePass(from, at, 1, 1).ball, at)).toBeCloseTo(0);
  });

  it('止まっているか ボールへ 寄る 選手は むかえて 止め、ボールから はなれて 走る 選手は 止まらない', () => {
    const from = { x: 0, y: -10 };
    expect(meetsBall(from, at, at)).toBe(true);
    expect(meetsBall(from, { x: 0, y: 5 }, at)).toBe(true);
    expect(meetsBall(from, { x: 0, y: -5 }, at)).toBe(false);
  });

  it('止めずに 蹴ると 教える 場面でだけ、トラップを 省く', () => {
    for (const s of STAGES) {
      for (const b of Object.values(s.beats)) {
        const says = /ダイレクト|ワンタッチ/.test([b.caption, ...b.options.filter((o) => o.grade !== 'risky').map((o) => o.note)].join());
        expect(Boolean(b.oneTouch), `${s.id} ${b.id}`).toBe(says);
      }
    }
  });

  it('「3つの 高さ」で 落としを 受ける 3人目は、転がって くる ボールを 止めずに 上の 味方へ 出す', () => {
    const b = beat('diamond', 'dm-3');
    expect([b.holder, b.oneTouch]).toEqual(['h2', true]);
    const best = b.options.find((o) => o.grade === 'cool')!;
    expect([best.kind, best.to]).toEqual(['pass', 't1']);
    expect(b.positions.t1.y).toBeGreaterThan(b.positions.h2.y);
  });

  it('止めずに 蹴る 場面へは、どこから 移っても ほかの 選手の パスで 入る', () => {
    for (const s of STAGES) for (const b of Object.values(s.beats)) {
      if (!b.oneTouch) continue;
      if (s.start === b.id) expect(s.kickFrom, b.id).toBeDefined();
      for (const prev of Object.values(s.beats)) for (const o of prev.options) {
        if (o.result.type === 'next' && o.result.beat === b.id) expect(prev.holder, `${prev.id} → ${b.id}`).not.toBe(b.holder);
      }
    }
  });

  it('ボールに ふれる 瞬間に、受ける 足も 軸足も 踏みこみも 形に なっている', () => {
    for (const [part, weight] of Object.entries(trapMotion(TRAP_CATCH_S))) expect(weight, part).toBeCloseTo(1);
  });

  it('立ち姿から 始まって 立ち姿へ 戻り、途中で 姿勢が 飛ばない', () => {
    const steps = Array.from({ length: Math.round(TRAP_S * 60) + 1 }, (_, i) => trapMotion(i / 60));
    for (const part of ['receive', 'plant', 'step', 'balance'] as const) {
      expect(steps[0][part], part).toBe(0);
      expect(steps.at(-1)![part], part).toBeCloseTo(0);
      const jumps = steps.slice(1).map((s, i) => Math.abs(s[part] - steps[i][part]));
      expect(Math.max(...jumps), part).toBeLessThan(0.15);
    }
  });

  it('前で ふれた ボールを、足を 引きながら 足元へ 寄せる', () => {
    const trap = trapFor({ x: 0, y: -10 }, at, { x: 2, y: 5 });
    expect(trapPose(trap, TRAP_CATCH_S).ballM).toBeCloseTo(TRAP_BALL_M.catch);
    expect(trapPose(trap, TRAP_S).ballM).toBeCloseTo(TRAP_BALL_M.feet);
  });

  it('ボールに ふれるまで 走り出さず、時間内に 着く', () => {
    expect(trapRunProgress(TRAP_CATCH_S, 1.3)).toBe(0);
    expect(trapRunProgress(1.3, 1.3)).toBe(1);
  });

  it('その場で ピタッと 止める ときは、ボールの ほうを 向いた まま', () => {
    const trap = trapFor({ x: -7, y: 0 }, at, { x: 0, y: -0.5 });
    expect(trapPose(trap, TRAP_S).dir).toEqual(trapPose(trap, 0).dir);
  });

  it('ボールが 足元に ある ところから 始まっても、向きが 決まる', () => {
    const { dir } = trapPose(trapFor(at, at, { x: 1, y: 0 }), 0);
    expect(dir.x).toBeCloseTo(1);
  });

  it('トラップから 始まる ステージは、どれも 相手に とられない パスを 受けて 始まる', () => {
    const starts = STAGES.filter((s) => s.beats[s.start].options.some((o) => o.kind === 'touch'));
    expect(starts.map((s) => s.id)).toEqual(expect.arrayContaining(['body', 'bd-fake', 'ro-hide']));
    for (const s of starts) {
      const { holder, positions } = s.beats[s.start];
      expect(s.kickFrom, s.id).toBeDefined();
      for (const d of s.players.filter((p) => p.team === 'away')) {
        expect(distanceToSegment(positions[d.id], positions[s.kickFrom!], positions[holder]), `${s.id} ${d.id}`).toBeGreaterThan(PASS_CLEARANCE_M);
      }
      expect(dist(buildDemo(s).cuts[0].ballFrom, positions[s.kickFrom!]), s.id).toBe(0);
    }
  });

  it('「かくして 通す」は、出し手へ 寄せた 相手が そのまま 受け手へ 向かい、もう1人が まん中を 切りながら 右を 見る', () => {
    const s = stage('ro-hide');
    const { positions } = beat('ro-hide', 'ro5-1');
    const { from, to } = s.press!;
    expect(dist(to.a1, positions.h4)).toBeLessThan(dist(from.a1, positions.h4) - 3);
    expect(closestApproach(positions.h4, positions.h1, to.a1, positions.a1)).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(dist(positions.a1, positions.h1)).toBeLessThan(dist(to.a1, positions.h1) - 3);
    for (const id of ['ro5-2', 'ro5-2b']) {
      const next = beat('ro-hide', id).positions;
      expect(dist(next.a1, next.h1), id).toBeLessThan(dist(positions.a1, positions.h1));
    }
    expect(distanceToSegment(positions.a2, positions.h1, positions.h2)).toBeLessThan(PASS_CLEARANCE_M);
    expect(positions.a2.x).toBeGreaterThan(0);
    const [press, pass] = buildDemo(s).cuts;
    expect(press.ballTo).toEqual(positions.h4);
    expect(press.to.a1).toEqual(to.a1);
    expect(pass.ballTo).toEqual(positions.h1);
  });

  describe('「あいてる 場所へ」', () => {
    const s = stage('ro-space');
    const [first, second] = ['ro6-1', 'ro6-2'].map((id) => beat('ro-space', id));
    const same = (a: Vec, b: Vec) => dist(a, b) < 1e-6;
    const vacant = (b: Beat) => s.markers!.filter((m) => !s.players.some((p) => p.team === 'home' && same(b.positions[p.id], m)));
    const sorted = (ps: Vec[]) => ps.map((p) => `${p.x},${p.y}`).sort();
    const spotOf = (b: Beat, grade: Grade) => b.options.find((o) => o.grade === grade)!.spot!;
    /** 寄せて くる あいだの どの しゅん間でも、ボールから to への 道に いちばん 近い 相手との きょり */
    const gaps = (b: Beat, to: Vec) => [0, 0.25, 0.5, 0.75, 1].map((t) => Math.min(...['a1', 'a2'].map((id) => distanceToSegment(lerpVec(b.positions[id], b.closes?.[id] ?? b.positions[id], t), b.positions[b.holder], to))));

    it('味方は みんな マーカーの 上に いて、パスに かかわる', () => {
      const home = s.players.filter((p) => p.team === 'home').map((p) => p.id);
      for (const b of [first, second]) for (const id of home) expect(s.markers!.some((m) => same(b.positions[id], m)), `${b.id} ${id}`).toBe(true);
      expect([...new Set([first, second].flatMap((b) => [b.holder, b.mover!]))].sort()).toEqual(home.sort());
    });

    it('動く 先は どれも あいていて、はじめは 光り、つぎは 光らない', () => {
      for (const b of [first, second]) {
        expect(sorted(b.free!.at), b.id).toEqual(sorted(b.options.map((o) => o.spot!)));
        for (const at of b.free!.at) expect(vacant(b).some((m) => same(m, at)), b.id).toBe(true);
      }
      expect([first.free!.lit, second.free!.lit]).toEqual([true, false]);
    });

    it('はじめに 相手に かくれて いた 場所が、ボールが 動くと 正解に なる', () => {
      expect(spotOf(second, 'cool')).toEqual(spotOf(first, 'risky'));
    });

    it('あいていて ボールから 見える 所なら 通り、動かない ままや ほかの 所では 相手に かくれる', () => {
      for (const b of [first, second]) {
        const good = spotOf(b, 'cool');
        expect(vacant(b).some((m) => same(m, good)), b.id).toBe(true);
        expect(Math.min(...gaps(b, good)), b.id).toBeGreaterThan(PASS_CLEARANCE_M);
        for (const bad of [b.positions[b.mover!], spotOf(b, 'risky')]) expect(Math.max(...gaps(b, bad)), `${b.id} ${bad.x},${bad.y}`).toBeLessThan(SHOT_BLOCK_M);
      }
    });

    it('相手は 時間と ともに ボールへ 寄せて くる', () => {
      for (const b of [first, second]) for (const [id, to] of Object.entries(b.closes!)) expect(dist(to, b.positions[b.holder]), `${b.id} ${id}`).toBeLessThan(dist(b.positions[id], b.positions[b.holder]) - 0.5);
    });
  });

  it('ななめに 顔を 出す：前の 相手は ボールより 左から 縦を 切りながら ボールへ 寄せ、かくれた 味方への 道だけを ふさぎつづける', () => {
    const { beats, start } = STAGES.find((s) => s.id === 'diagonal')!;
    const { positions, closes, options, holder } = beats[start];
    const ball = positions[holder];
    const [good, bad] = ['cool', 'risky'].map((grade) => options.find((o) => o.grade === grade)!.spot!);
    const next = beats['dg-2'].positions;
    const path = [0, 0.25, 0.5, 0.75, 1].map((t) => lerpVec(positions.d2, closes!.d2, t));
    for (const p of path) {
      expect(distanceToSegment(p, ball, bad)).toBeLessThan(PASS_CLEARANCE_M);
      expect(closestApproach(ball, good, p, next.d2)).toBeGreaterThan(PASS_CLEARANCE_M);
    }
    expect(positions.d2.x).toBeLessThan(ball.x - 2);
    expect(Math.abs(closes!.d2.x - ball.x)).toBeLessThan(Math.abs(positions.d2.x - ball.x));
    expect(dist(closes!.d2, ball)).toBeLessThan(dist(positions.d2, ball) - 2);
  });

  it('ななめに 顔を 出す：右から 来る 相手と 反対へ 止めると、相手から はなれて 遠くへの 道も あき、相手の ほうへ 止めると とられる', () => {
    const b = STAGES.find((s) => s.id === 'diagonal')!.beats['dg-2'];
    const next = STAGES.find((s) => s.id === 'diagonal')!.beats['dg-3'];
    const [away, toward] = ['cool', 'risky'].map((grade) => b.options.find((o) => o.grade === grade)!);
    const { h2, d3 } = b.positions;
    const towardRival = (o: ActionOption) => o.dir!.x * (d3.x - h2.x) + o.dir!.y * (d3.y - h2.y);
    expect(d3.x).toBeGreaterThan(h2.x);
    expect(towardRival(away)).toBeLessThan(0);
    expect(towardRival(toward)).toBeGreaterThan(0);
    expect(toward.result).toMatchObject({ type: 'lost', by: 'd3' });
    expect(dist(next.positions.h2, next.positions.d3)).toBeGreaterThan(dist(h2, d3) + 2);
    for (const id of ['d1', 'd2', 'd3']) expect(distanceToSegment(next.positions[id], next.positions.h2, next.positions.h3), id).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('ななめに 顔を 出す：はじめは 向こうへ 直接 出せず、中つぎが 相手を つり出すと、相手 3人より 前に いる 向こうへの 道が あく', () => {
    const { beats, start } = STAGES.find((s) => s.id === 'diagonal')!;
    const [first, last] = [beats[start], beats['dg-3']];
    const clearance = (b: Beat) => Math.min(...['d1', 'd2', 'd3'].map((id) => distanceToSegment(b.positions[id], b.positions[b.holder], b.positions.h3)));
    expect(first.shut).toBe('h3');
    expect(clearance(first)).toBeLessThan(PASS_CLEARANCE_M);
    expect(clearance(last)).toBeGreaterThan(PASS_CLEARANCE_M);
    for (const b of Object.values(beats)) for (const id of ['h1', 'h2', 'd1', 'd2', 'd3']) expect(b.positions.h3.y - b.positions[id].y, `${b.id} ${id}`).toBeGreaterThan(5);
  });

  it('ななめの パスで 前へ：はじめは 向こうへも 3人目へも 出せず、ななめに 出して 3人目へ 落とすと、向こうへの 道が あく', () => {
    const { beats, start } = STAGES.find((s) => s.id === 'diagonal-pass')!;
    const [first, last] = [beats[start], beats['dp-3']];
    const clearance = (b: Beat, to: string) => Math.min(...['d1', 'd2', 'd3', 'd4'].map((id) => distanceToSegment(b.positions[id], b.positions[b.holder], b.positions[to])));
    expect(first.shut).toBe('t2');
    for (const id of ['t2', 'm1']) expect(clearance(first, id), id).toBeLessThan(PASS_CLEARANCE_M);
    expect(first.options.filter((o) => o.grade !== 'risky').map((o) => o.to)).toEqual(['t1']);
    expect(clearance(first, 't1')).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(clearance(beats['dp-2'], 'm1')).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(clearance(last, 't2')).toBeGreaterThan(PASS_CLEARANCE_M);
    for (const b of Object.values(beats)) for (const id of ['b1', 't1', 'm1', 'd1', 'd2', 'd3', 'd4']) expect(b.positions.t2.y - b.positions[id].y, `${b.id} ${id}`).toBeGreaterThan(5);
  });

  it('ななめの パスで 前へ：最初の パスから 向こうへ とどくまで、だれも ボールを 止めない', () => {
    const s = STAGES.find((x) => x.id === 'diagonal-pass')!;
    for (const b of Object.values(s.beats)) expect(b.oneTouch, b.id).toBe(true);
    const { positions, holder } = s.beats[s.start];
    for (const id of ['d1', 'd2', 'd3', 'd4']) expect(distanceToSegment(positions[id], positions[s.kickFrom!], positions[holder]), id).toBeGreaterThan(PASS_CLEARANCE_M);
    const cuts = buildDemo(s).cuts;
    expect(cuts.map((c) => c.ballFrom)).toEqual([positions.b2, positions.b1, s.beats['dp-2'].positions.t1, s.beats['dp-3'].positions.m1]);
  });

  it('まん中から サイドへ：サイドを ふさいで いた 相手が、まん中へ 出した あとに 寄って きて、サイドへの 道が あく', () => {
    const { beats, start } = STAGES.find((s) => s.id === 'hexagon')!;
    const [first, second, last] = [beats[start], beats['hx-2'], beats['hx-3']];
    const clearance = (b: Beat, to: string) => Math.min(...['p1', 'p2', 'p3'].map((id) => distanceToSegment(b.positions[id], b.positions[b.holder], b.positions[to])));
    expect(first.shut).toBe('s2');
    for (const p2 of [first.positions.p2, first.closes!.p2]) expect(distanceToSegment(p2, first.positions.c2, first.positions.s2)).toBeLessThan(PASS_CLEARANCE_M);
    expect(clearance(first, 'm1')).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(second.reacts).toEqual(['p2']);
    expect(dist(second.positions.p2, second.positions.m1)).toBeLessThan(dist(first.closes!.p2, first.positions.m1));
    expect(clearance(second, 's2')).toBeGreaterThan(PASS_CLEARANCE_M);
    for (const b of [first, second]) expect(clearance(b, 'w2'), b.id).toBeLessThan(PASS_CLEARANCE_M);
    expect(clearance(last, 'w2')).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('運んで 道を あける：横へ 運ぶ だけでは 道は ふさがれた ままで、相手が 止めに 出てくるから まん中への 道が あく', () => {
    const { beats, start } = STAGES.find((s) => s.id === 'ro-carry')!;
    const [first, second, last] = [beats[start], beats['ro16-2'], beats['ro16-3']];
    const clearance = (b: Beat, to: string) => Math.min(...['a1', 'a2', 'a3'].map((id) => distanceToSegment(b.positions[id], b.positions[b.holder], b.positions[to])));
    expect(first.shut).toBe('h2');
    expect(clearance(first, 'h2')).toBeLessThan(PASS_CLEARANCE_M);
    expect(distanceToSegment(first.positions.a2, second.positions.h1, second.positions.h2)).toBeLessThan(PASS_CLEARANCE_M);
    expect(dist(second.positions.a2, second.positions.h1)).toBeLessThan(dist(first.positions.a2, second.positions.h1));
    expect(clearance(second, 'h2')).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(clearance(last, 'h5')).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('前を 向けない 味方を 助ける：背中に 相手が いる まん中から、見える ところへ 走った 3人目が もらうと、ふさがれて いた 前への 道が あく', () => {
    const { beats, start } = STAGES.find((s) => s.id === 'three-zone')!;
    const [first, second, last] = [beats[start], beats['tz-2'], beats['tz-3']];
    const clearance = (b: Beat, to: Vec) => Math.min(...['p1', 'p2', 'p3'].map((id) => distanceToSegment(b.positions[id], b.positions[b.holder], to)));
    const [good, bad] = ['cool', 'risky'].map((grade) => second.options.find((o) => o.grade === grade)!.spot!);
    expect(first.shut).toBe('f1');
    expect(clearance(first, first.positions.f1)).toBeLessThan(PASS_CLEARANCE_M);
    expect(clearance(first, first.positions.m1)).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(second.positions.p2.y).toBeGreaterThan(second.positions.m1.y);
    expect(dist(second.positions.p2, second.positions.m1)).toBeLessThan(2);
    expect(good.y).toBeLessThan(second.positions.m1.y);
    expect(distanceToSegment(second.positions.p1, second.positions.m1, good)).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(distanceToSegment(second.positions.p1, second.positions.m1, bad)).toBeLessThan(PASS_CLEARANCE_M);
    expect(last.positions.m2).toEqual(good);
    expect(clearance(last, last.positions.f1)).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('寄せた 相手は、つぎの 場面で うしろへ 下がらない', () => {
    const now = { a2: { x: 7, y: -4 } };
    const closed = { a2: { x: 9.3, y: -1.7 } };
    const settle = (p: typeof now) => keepClosing(p, now, ['a2'], { x: 11, y: 0 }).a2;
    expect(settle(now)).toEqual(now.a2);
    expect(settle(closed)).toEqual(closed.a2);
  });

  it('「かくして 通す」は、右へ 止めたのを 見てから 右の 相手が つられ、それまで 間は あかない', () => {
    const [before, after] = ['ro5-1', 'ro5-2'].map((id) => beat('ro-hide', id));
    expect(after.reacts).toEqual(['a2']);
    const cuts = buildDemo(stage('ro-hide')).cuts;
    const at = cuts.findIndex((c) => c.lured);
    const [touch, lure] = [cuts[at - 1], cuts[at]];
    expect(touch.to.h1).toEqual(after.positions.h1);
    expect(touch.to.a2).toEqual(before.positions.a2);
    expect(lure.lured).toEqual(['a2']);
    expect(lure.from.a2).toEqual(before.positions.a2);
    expect(lure.to.a2).toEqual(after.positions.a2);
    const gap = (a2: Vec) => distanceToSegment(a2, after.positions.h1, after.positions.h2);
    expect(gap(before.positions.a2)).toBeLessThan(PASS_CLEARANCE_M);
    expect(gap(after.positions.a2)).toBeGreaterThan(PASS_CLEARANCE_M);
  });

  it('体の向きの お手本は、うしろからの パスで 始まり、受けながら 前へ 向きを 変える', () => {
    const [pass, touch, next] = buildDemo(stage('body')).cuts;
    expect(pass.ballFrom).toEqual(beat('body', 's3-1').positions.h4);
    expect(pass.body!.trap.to.y).toBeLessThan(0);
    expect(touch.body!.trap.from).toEqual(pass.body!.trap.to);
    expect(touch.body!.trap.to.y).toBeGreaterThan(0);
    expect(next.body!.trap.from).toEqual(touch.body!.trap.to);
    expect(touch.duration).toBeGreaterThanOrEqual(TRAP_S);
  });
});

describe('動かす 選手の そばの 案内', () => {
  const scene = (over: Partial<BubbleScene> = {}): BubbleScene => ({
    feet: { x: 400, y: 200 }, head: { x: 400, y: 140 }, ring: 30, tag: 0, size: { w: 160, h: 50 },
    area: { left: 0, top: 80, right: 844, bottom: 390 }, avoid: [], ...over,
  });

  it('どの 場面でも、短い ことばで つぎに する ことと 指の 動かし方を 出す', () => {
    for (const s of STAGES) {
      for (const b of Object.values(s.beats)) {
        const prompt = promptFor(b, null);
        if (!prompt) continue;
        const { act, how } = prompt;
        expect(act.replaceAll(' ', '').length, b.id).toBeLessThanOrEqual(13);
        expect(how.replaceAll(' ', '').length, b.id).toBeLessThanOrEqual(15);
        expect(act + how, b.id).not.toContain('輪');
      }
    }
  });

  it('走る 場面、投げる 場面、シュートの 場面で ことばが 変わる', () => {
    expect(promptFor(beat('at-throw-in', 'at13-1'), null)?.act).toBe('どっちに いく？');
    expect(promptFor(beat('at-throw-in', 'at13-3'), null)?.act).toBe('だれに 投げる？');
    expect(promptFor(beat('body', 's3-3'), null)?.act).toBe('シュート！');
    expect(promptFor(beat('repeat-finish', 'rf-3'), null)?.act).toBe('スペースが あいている！');
  });

  it('行き先が 1つだけの 場面では、ことばを 出さない', () => {
    expect(promptFor(beat('ro-feint', 'ro7-1'), null)).toBeNull();
  });

  it('ほかの 選手や 行き先が ある 側を さけて 出す', () => {
    expect(placeBubble(scene(), null).side).toBe('below');
    expect(placeBubble(scene({ avoid: [360, 400, 440].map((x) => ({ at: { x, y: 270 }, radius: 10, weight: 1 })) }), null).side).toBe('right');
  });

  it('選手の 下を なぞって いる ときは、指の 跡に かからない 側へ 出す', () => {
    const from = { x: 400, y: 340 };
    const to = { x: 400, y: 250 };
    const { x, y } = placeBubble(scene({ avoid: fingerAvoid(from, to) }), { side: 'below', shift: 0 });
    for (const p of [from, to]) expect(p.x > x && p.x < x + 160 && p.y > y && p.y < y + 50).toBe(false);
  });

  it('画面の 端や 上の 文字に かからず、動かす 選手を かくさない', () => {
    for (const feet of [{ x: 20, y: 370 }, { x: 830, y: 370 }, { x: 400, y: 380 }, { x: 400, y: 150 }, { x: 20, y: 150 }]) {
      const head = { x: feet.x, y: feet.y - 60 };
      const { x, y } = placeBubble(scene({ feet, head }), null);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + 160).toBeLessThanOrEqual(844);
      expect(y).toBeGreaterThanOrEqual(80);
      expect(y + 50).toBeLessThanOrEqual(390);
      const hidesFeet = feet.x > x && feet.x < x + 160 && feet.y > y && feet.y < y + 50;
      expect(hidesFeet, JSON.stringify(feet)).toBe(false);
    }
  });

  it('わずかな 差では 反対側へ うつらない', () => {
    expect(placeBubble(scene(), { side: 'right', shift: 0 }).side).toBe('right');
  });

  it('転がって くる ボールを かくさない', () => {
    const px = (p: Vec) => ({ x: p.x * 20, y: p.y * 20 });
    const s = scene();
    const hidden = placeBubble(s, null);
    const ball = { x: (hidden.x + s.size.w / 2) / 20, y: (hidden.y + s.size.h / 2) / 20 };
    const { x, y } = placeBubble(scene({ avoid: [ballAvoid(ball, px)] }), null);
    const at = px(ball);
    expect(at.x > x && at.x < x + s.size.w && at.y > y && at.y < y + s.size.h).toBe(false);
  });

  it('どの 場面でも、選ぶ 輪や パスの 受け手を かくさない', () => {
    const hidden: string[] = [];
    for (const [w, h, fov, top] of [[390, 844, 58, 130], [844, 390, 45, 66], [667, 375, 45, 66]]) {
      const view = { fov, aspect: w / h };
      const camera = new THREE.PerspectiveCamera(fov, w / h, 0.5, 400);
      const project = (p: Vec, height = 0): Vec => {
        const ndc = toWorld(p, height).project(camera);
        return { x: ((ndc.x + 1) / 2) * w, y: ((1 - ndc.y) / 2) * h };
      };
      for (const s of STAGES) {
        const scale = s.cones ? 0.72 : 1;
        for (const b of Object.values(s.beats)) {
          const ball = b.positions[b.holder];
          const actor = actorOf(b);
          const at = b.positions[actor];
          const overview = overviewFor(ball, at, lessonPoints(s, b, () => true), scale, view);
          const f = overview.fits ? overview : framingFor(ball, shotOnly(b) ? shotPoints(s, b) : choiceTargets(b), scale, view);
          placeCamera(camera, f.x, ball.y + f.lead, scale * f.zoom);
          const feet = project(at);
          const ring = Math.abs(project({ x: at.x + 1.6, y: at.y }).x - feet.x);
          const avoid = bubbleAvoid(b, b.positions, actor, ring, project);
          const size = { w: 175, h: 52 };
          const { x, y } = placeBubble({ feet, head: project(at, 5), ring, tag: b.tags?.[actor] ? 26 : 0, size, area: { left: 0, top, right: w, bottom: h }, avoid }, null);
          const covers = (p: Vec) => p.x > x && p.x < x + size.w && p.y > y && p.y < y + size.h;
          if (avoid.some((a) => a.weight > 1 && covers(a.at))) hidden.push(`${w}x${h} ${b.id}`);
        }
      }
    }
    expect(hidden).toEqual([]);
  });
});

describe('ことばづかい', () => {
  it('問題文は 一目で 読める 長さに する', () => {
    for (const s of STAGES) for (const b of Object.values(s.beats)) expect(b.caption.replaceAll(' ', '').length, `${b.id}：${b.caption}`).toBeLessThanOrEqual(30);
  });

  it('名札と その 説明に、ユニフォームの 色で わかる「味方」「相手」を 書かない', () => {
    for (const s of STAGES) for (const b of Object.values(s.beats)) for (const t of Object.values(b.tags ?? {})) expect(`${t.name}${t.role}`, b.id).not.toMatch(/(味方|相手)$|^相手/);
  });

  it('プレー中の 結果には 最初の 一文だけを 出す', () => {
    expect(firstSentence('間を 通した！ すごい')).toBe('間を 通した！');
    expect(firstSentence('つながった。でも')).toBe('つながった');
  });

  it('なじみの ない 略語（IH・VO）を、遊ぶ 画面に 出さない', () => {
    for (const s of STAGES) expect(JSON.stringify(s), s.id).not.toMatch(/(?<![A-Za-z])(IH|VO)(?![A-Za-z])/);
  });
});

describe('ステージの URL', () => {
  it('どの ステージの URL を 開いても、その ステージに なる', () => {
    for (const s of STAGES) expect(stageFromHash(stageHash(s)), s.id).toBe(s);
  });

  it('どの ステージの URL も、書き換えられずに そのまま 残る 文字だけで できている', () => {
    for (const s of STAGES) expect(s.id).toMatch(/^[A-Za-z0-9-]+$/);
  });

  it('ステージの ない URL では、どの ステージも 開かない', () => {
    for (const hash of ['', '#', MENU_HASH, '#/no-such-stage']) expect(stageFromHash(hash), hash).toBeUndefined();
  });
});

describe('分野', () => {
  it('どの ステージも、ちょうど 1つの 分野に 入っている', () => {
    const ids = AREAS.flatMap((area) => area.stages.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(STAGES.length);
  });

  it('ロンドの 分野には コートの 線を 引いた ステージだけが 入る', () => {
    expect(AREAS.find((a) => a.id === 'rondo')!.stages.every((s) => s.cones)).toBe(true);
  });
});

describe('行き先への 点線', () => {
  it('動く 選手の 輪と 行き先の 輪の あいだに、どちらにも かさならず 並ぶ', () => {
    const [from, to] = [{ x: 2, y: 3 }, { x: 8, y: 11 }];
    const dashes = dashCenters(from, to, 1.6, 0.95);
    expect(dashes.length).toBeGreaterThan(2);
    for (const d of dashes) {
      expect(distanceToSegment(d, from, to)).toBeCloseTo(0);
      expect(dist(d, from)).toBeGreaterThanOrEqual(1.6 + DASH.length / 2 - 1e-9);
      expect(dist(d, to)).toBeGreaterThanOrEqual(0.95 + DASH.length / 2 - 1e-9);
    }
  });

  it('輪どうしが 近すぎる ときや、行き先に 着いた ときは 出さない', () => {
    expect(dashCenters({ x: 0, y: 0 }, { x: 2.5, y: 0 }, 1.6, 0.95)).toEqual([]);
    expect(dashCenters({ x: 1, y: 1 }, { x: 1, y: 1 }, 1.6, 0.95)).toEqual([]);
  });

  it('動いて 受ける どの 場面でも、輪どうしが 離れて いれば 行き先まで 線が 見える', () => {
    for (const s of STAGES) for (const b of Object.values(s.beats)) for (const o of b.options) {
      if (o.kind !== 'support') continue;
      const from = b.positions[b.mover!];
      const apart = dist(from, o.spot!) - 1.6 - 0.95;
      if (apart >= 1) expect(dashCenters(from, o.spot!, 1.6, 0.95).length, `${s.id} ${b.id}`).toBeGreaterThan(0);
    }
  });
});

describe('ゴールに 入った ボール', () => {
  const GOAL_HEIGHT = 2.44;
  const shots = [8, 14, 22, 40, 60].flatMap((speed) =>
    [-50, -20, 0, 20, 50].flatMap((deg) =>
      [-3.4, 0, 3.4].map((x): GoalBall => {
        const rad = (deg * Math.PI) / 180;
        return enterGoal(x, shotHeight(speed / 6), { x: Math.sin(rad), y: Math.cos(rad) }, speed);
      }),
    ),
  );
  const run = (ball: GoalBall, seconds: number) => {
    const path = [ball];
    for (let t = 0; t < seconds; t += 1 / 60) path.push(advanceInGoal(path.at(-1)!, 1 / 60));
    return path;
  };
  const pushed = (b: GoalBall) => Math.hypot(netPush(b).x, netPush(b).depth);

  it('網を のばしてから 落ち、結果が 出る 前に ゴールの 中で 止まる', () => {
    for (const shot of shots) {
      const path = run(shot, 2.6);
      const label = JSON.stringify(shot);
      expect(Math.max(...path.map(pushed)), label).toBeGreaterThan(0.05);
      expect(Math.max(...path.map(pushed)), label).toBeLessThan(1);
      const last = path.at(-1)!;
      expect(last.height, label).toBe(0);
      expect(Math.hypot(last.vx, last.vDepth), label).toBeLessThan(0.3);
      expect(last.depth, label).toBeGreaterThan(BALL_RADIUS);
      expect(last.depth, label).toBeLessThan(NET_DEPTH_M + BALL_RADIUS);
    }
  });

  it('どんなに 強く 蹴っても バーの 下を 通る', () => {
    for (let power = 0; power <= 10; power++) expect(shotHeight(power) + BALL_RADIUS * 2).toBeLessThan(GOAL_HEIGHT);
  });

  it('コマの 長さが 変わっても ほぼ 同じ 所で 止まる', () => {
    const at = (fps: number) => {
      let ball = shots[8];
      for (let i = 0; i < fps * 3; i++) ball = advanceInGoal(ball, 1 / fps);
      return ball;
    };
    expect(Math.abs(at(20).depth - at(60).depth)).toBeLessThan(0.1);
  });
});

describe('キックの 体の 動き', () => {
  const styles = Object.keys(KICKS) as KickStyle[];
  const clips = {
    short: { right: kickShortRight, left: kickShortLeft },
    long: { right: kickLongRight, left: kickLongLeft },
    shot: { right: kickShotRight, left: kickShotLeft },
  };
  const feet = ['right', 'left'] as const;

  it('ボールに 近い 方の 足で 蹴る', () => {
    const up = { x: 0, y: 1 };
    expect(nearFoot(up, { x: -1, y: 1 })).toBe('right');
    expect(nearFoot(up, { x: 1, y: 1 })).toBe('left');
    expect(nearFoot({ x: 1, y: 0 }, up)).toBe('right');
    expect(nearFoot({ x: -1, y: 0 }, up)).toBe('left');
  });

  it('ボールが 両足の 間に あるときは 右足で 蹴る', () => {
    for (const x of [-0.1, 0, 0.1]) expect(nearFoot({ x: 0, y: 3 }, { x: x * 5, y: 5 }), `${x}`).toBe('right');
  });

  it('左足の キックは 右足の キックと 左右 対称に 動く', () => {
    for (const style of styles) {
      const [right, left] = feet.map((foot) => clips[style][foot].tracks.find((t) => t.name === 'pelvis.position')!.values);
      right.forEach((v, i) => expect(left[i], `${style} ${i}`).toBeCloseTo(i % 3 === 0 ? -v : v, 2));
    }
  });

  it('遠い パスだけ 大きく 振り抜く', () => {
    expect(passStyleFor(LONG_KICK_M - 0.1)).toBe('short');
    expect(passStyleFor(LONG_KICK_M)).toBe('long');
  });

  it('立ち姿に 戻りきるまで 動きが 途切れない', () => {
    for (const style of styles) for (const foot of feet) expect(clips[style][foot].duration, `${style} ${foot}`).toBeGreaterThanOrEqual(KICKS[style].impact + FOLLOW_THROUGH_S + RECOVER_S);
  });

  it('ボールが 飛び出す ころに、蹴り足の ひざが 最も 速く 伸びる', () => {
    for (const [style, foot] of styles.flatMap((s) => feet.map((f) => [s, f] as const))) {
      const { times, values } = clips[style][foot].tracks.find((t) => t.name === `calf_${foot[0]}.quaternion`)!;
      const turned = times.slice(1).map((_, i) => {
        const dot = [0, 1, 2, 3].reduce((sum, k) => sum + values[i * 4 + k] * values[i * 4 + 4 + k], 0);
        return 2 * Math.acos(Math.min(1, Math.abs(dot)));
      });
      const fastest = times[turned.indexOf(Math.max(...turned))];
      expect(Math.abs(fastest - KICKS[style].impact), `${style} ${foot} ${fastest}`).toBeLessThan(0.08);
    }
  });

  it('走り出す 選手は、蹴った 後に 早く 切り上げる', () => {
    for (const style of styles) {
      const soon = KICKS[style].impact + 0.3;
      expect(kickEnded(style, soon, true), style).toBe(true);
      expect(kickEnded(style, soon, false), style).toBe(false);
      expect(kickEnded(style, KICKS[style].impact, true), style).toBe(false);
    }
  });
});

describe('ダイビングヘッド', () => {
  const headers = STAGES.flatMap((s) => Object.values(s.beats).filter((b) => b.header).map((b) => ({ s, b })));

  it('1対1 で ぬいた あとの スルーパスは、どちらの 道でも 頭で 決める', () => {
    expect(headers.map(({ b }) => b.id).sort()).toEqual(['bd2-5', 'bd2-6']);
    for (const { b } of headers) expect(promptFor(b, null)?.act, b.id).toBe('飛びこめ！');
  });

  it('頭が ボールに 当たる 所は、ゴールより 手前に ある', () => {
    for (const { b } of headers) expect(b.positions[b.holder].y + DIVE.reach, b.id).toBeLessThan(GOAL.y);
  });

  it('飛びこみは 前へだけ 進み、起き上がる 終わりで 倒れた 姿勢へ 戻らない', () => {
    let before = divePose(0);
    for (let time = 0; time < DIVE.end + 0.5; time += 1 / 60) {
      const pose = divePose(time);
      expect(pose.travel, time.toFixed(2)).toBeGreaterThanOrEqual(before.travel);
      expect(Math.abs(pose.pitch - before.pitch), time.toFixed(2)).toBeLessThan(0.1);
      before = pose;
    }
    expect(before.pitch).toBe(0);
    expect(before.lift).toBe(0);
  });
});

describe('ひきつける 走り', () => {
  it('ひきつける 相手が いて、同じ 選手が ボールを 持ったまま つぎの 場面へ 進む', () => {
    const drawing = STAGES.flatMap((s) => Object.values(s.beats).flatMap((b) => b.options.filter((o) => o.draws).map((o) => ({ s, b, o }))));
    expect(drawing.length).toBeGreaterThan(0);
    for (const { s, b, o } of drawing) {
      expect(o.kind, b.id).toBe('support');
      expect(o.draws!.ids.length, b.id).toBeGreaterThan(0);
      for (const id of o.draws!.ids) expect(s.players.find((p) => p.id === id)?.team, `${b.id} ${id}`).toBe('away');
      expect(o.result.type === 'next' && s.beats[o.result.beat].holder, b.id).toBe(b.holder);
    }
  });
});

describe('ライン上で 受けて ターン', () => {
  it('FW の 間に 立つと、FW 2人が 中へ ひきつけられて 寄る', () => {
    const s = stage('bd-online');
    const support = s.beats['bd6-1'].options.find((o) => o.draws)!;
    expect(support).toMatchObject({ to: 'h6', grade: 'cool', draws: { ids: ['a9', 'a10'] }, result: { beat: 'bd6-2' } });
    const [before, after] = ['bd6-1', 'bd6-2'].map((id) => s.beats[id].positions);
    for (const id of ['a9', 'a10']) expect(Math.abs(before[id].x - support.spot!.x) - Math.abs(after[id].x - support.spot!.x), id).toBeGreaterThan(2);
  });

  describe('FW の 間へ 下がる あいだの 見え方', () => {
    const s = stage('bd-online');
    const [start, end] = ['bd6-1', 'bd6-2'].map((id) => s.beats[id].positions);
    const angle = (a: Vec, b: Vec) => Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y));
    const from = (at: Vec, p: Vec) => ({ x: p.x - at.x, y: p.y - at.y });
    const sees = (spots: Record<string, Vec>, turn: number, id: string) => angle(sideOnPose(spots.h6, spots.h4, turn).body, from(spots.h6, spots[id])) < SIDE_ON.sightRad;

    it('左右の どちらへ 体を 開いても、顔は ボールを 向いた まま', () => {
      for (const turn of [-1, -0.5, 0, 0.5, 1]) {
        const { body, look } = sideOnPose(end.h6, end.h4, turn);
        expect(angle(turnVec(body, look), from(end.h6, end.h4)), `turn=${turn}`).toBeCloseTo(0);
      }
    });

    it('開いた 側の FW だけが 見え、反対の FW は 見えない', () => {
      for (const spots of [start, end]) {
        expect([sees(spots, -1, 'a9'), sees(spots, -1, 'a10')]).toEqual([true, false]);
        expect([sees(spots, 1, 'a9'), sees(spots, 1, 'a10')]).toEqual([false, true]);
      }
    });

    it('間に 立つと、開いた 側の うしろの MF も 見える', () => {
      expect([sees(end, -1, 'a8'), sees(end, 1, 'a6')]).toEqual([true, true]);
    });

    it('間に 立って ボールへ まっすぐ 向くと、FW 2人が 両方 見える', () => {
      expect(['a9', 'a10'].every((id) => sees(end, 0, id))).toBe(true);
    });

    it('お手本では、左、右の 順に 体を 開いてから ボールへ 向き直る', () => {
      expect([0, 0.3, 0.66, 1].map(demoGlance)).toEqual([0, -1, 1, 0]);
    });
  });

  describe('体の 向きを 保って 横へ 動く ステップ', () => {
    const phases = Array.from({ length: 100 }, (_, i) => i / 100);

    it('どちらかの 足が いつも 地面に つき、ついて いる 足は すべらない', () => {
      const speed = 1.5;
      expect(phases.every((p) => Math.min(sideStepFeet(p, speed).left.lift, sideStepFeet(p, speed).right.lift) === 0)).toBe(true);
      const onGround = phases.filter((p) => p < SIDE_STEP.planted).map((p) => sideStepFeet(p, speed).left.along + speed * p * SIDE_STEP.periodS);
      for (const at of onGround) expect(at).toBeCloseTo(onGround[0]);
    });

    it('いちばん 速い ときも、よせた 足は 反対の 足と 交差しない', () => {
      const peak = SIDE_STEP.maxMps * 1.5;
      const gaps = phases.map((p) => sideStepFeet(p, peak)).map(({ left, right }) => Math.abs(left.along - right.along));
      expect(Math.max(...gaps)).toBeLessThan(0.6);
    });

    it('ボールは ステップの あいだ つま先の すぐ 前に あり、始めと 終わりは 蹴れる 所に ある', () => {
      const duration = 1.5;
      expect([0, duration].map((s) => sideStepTuck(s, duration))).toEqual([0, 0]);
      for (const s of [SIDE_STEP.tuckS, duration / 2, duration - SIDE_STEP.tuckS]) expect(sideStepTuck(s, duration)).toBeCloseTo(1);
    });
  });

  describe('両足で はねて 下がる ステップ', () => {
    const phases = Array.from({ length: 100 }, (_, i) => i / 100);

    it('ついて いる 足は 地面の 同じ 所に とどまり、すべらない', () => {
      const speed = 2;
      const onGround = phases.filter((p) => p < BACK_STEP.planted).map((p) => backStepFeet(p, speed).along + speed * p * BACK_STEP.periodS);
      for (const at of onGround) expect(at).toBeCloseTo(onGround[0]);
    });

    it('体は 両足が うく ときに いちばん 高く、両足で 踏む ときに いちばん しずむ', () => {
      const byHeight = [...phases].sort((a, b) => backStepBounce(a) - backStepBounce(b));
      expect(backStepFeet(byHeight[0], 2).lift).toBe(0);
      expect(backStepFeet(byHeight.at(-1)!, 2).lift).toBeCloseTo(1);
    });

    it('その場で 待つ あいだも はね 続ける', () => {
      expect(phases.every((p) => Math.abs(backStepFeet(p, 0).along) === 0)).toBe(true);
      expect(Math.max(...phases.map((p) => backStepFeet(p, 0).lift))).toBeCloseTo(1, 1);
    });
  });

  describe('うしろ向きの 走り', () => {
    const phases = Array.from({ length: 100 }, (_, i) => i / 100);

    it('ついて いる 足は すべらず、左右の 足は 交互に 地面に つく', () => {
      const speed = 3;
      const onGround = phases.filter((p) => p < BACK_RUN.planted).map((p) => backRunFeet(p, speed).left.along + speed * p * BACK_RUN.periodS);
      for (const at of onGround) expect(at).toBeCloseTo(onGround[0]);
      for (const p of phases) expect(backRunFeet(p, speed).left.lift === 0 && backRunFeet(p, speed).right.lift === 0, String(p)).toBe(false);
    });

    it('体は 左右 どちらの 足で 踏む ときも しずむ', () => {
      for (const p of [BACK_RUN.planted / 2, BACK_RUN.planted / 2 + 0.5]) expect(backRunBounce(p)).toBeCloseTo(-1);
    });
  });

  it('まだ 見ていない 側だけを 促す', () => {
    expect(glancePrompt(['left', 'right'], true).act).toBe('◀ 左と 右 ▶を たしかめて！');
    expect(glancePrompt(['left'], false).act).toBe('◀ 左も たしかめて！');
    expect(glancePrompt(['right'], false).act).toBe('右 ▶も たしかめて！');
  });

  it('前の FW は どの 場面でも CB 2人に 前後から はさまれ、ボランチからの パスの 道が ない', () => {
    const s = stage('bd-online');
    for (const b of Object.values(s.beats)) {
      const { h6, h9, a4, a5 } = b.positions;
      for (const cb of [a4, a5]) expect(dist(cb, h9), b.id).toBeLessThan(2.5);
      expect(a4.y, b.id).toBeGreaterThan(h9.y);
      expect(a5.y, b.id).toBeLessThan(h9.y);
      expect(distanceToSegment(a5, h6, h9), b.id).toBeLessThan(1);
    }
    expect(s.beats['bd6-4'].options.find((o) => o.to === 'h9')).toMatchObject({ grade: 'risky', result: { type: 'lost', by: 'a5' } });
  });

  it('左の 味方は、運ぶまで 中めで MF の かげに いて、運ぶと 外へ 開いて フリーに なる', () => {
    const { 'bd6-5': opened, ...before } = stage('bd-online').beats;
    for (const b of Object.values(before)) expect(b.positions.h8.x, b.id).toBeGreaterThan(-10);
    const turned = before['bd6-4'];
    const lane = (b: Beat) => distanceToSegment(b.positions.a8, b.positions.h6, b.positions.h8);
    expect(lane(turned)).toBeLessThan(1);
    const toLeft = { dir: { x: turned.positions.h8.x - turned.positions.h6.x, y: turned.positions.h8.y - turned.positions.h6.y }, power: 2, dribble: false };
    expect(matchOption(turned, toLeft)).toMatchObject({ to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a8' } });
    expect(turned.options.find((o) => o.kind === 'dribble')).toMatchObject({ grade: 'cool', result: { beat: 'bd6-5' } });
    expect(turned.positions.h8.x - opened.positions.h8.x).toBeGreaterThan(5);
    expect(lane(opened)).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(opened.options.find((o) => o.to === 'h8')).toMatchObject({ grade: 'cool', result: { type: 'clear' } });
  });

  it('左の 味方は、ボールを 見たまま、足の 届く 速さの ステップで 外へ 開く', () => {
    const { 'bd6-4': turned, 'bd6-5': opened } = stage('bd-online').beats;
    expect(opened.backSteps).toEqual(['h8']);
    const cut = buildDemo(stage('bd-online')).cuts.find((c) => c.backSteps)!;
    expect(cut.backSteps).toEqual(['h8']);
    expect(dist(turned.positions.h8, opened.positions.h8) / cut.duration).toBeLessThanOrEqual(BACK_STEP.maxMps + 1e-9);
  });

  it('ステップで 動く 選手が 場面の あいだに 動くのは、ドリブルで 移る ときだけ', () => {
    for (const s of STAGES) for (const b of Object.values(s.beats)) for (const o of b.options) {
      const next = o.result.type === 'next' ? s.beats[o.result.beat] : undefined;
      if (next?.backSteps?.some((id) => dist(b.positions[id], next.positions[id]) > 0)) expect([o.kind, o.duel], b.id).toEqual(['dribble', undefined]);
    }
  });

  it('お手本でも、左右を 見る 長さを とって 間に 立つ', () => {
    const cut = buildDemo(stage('bd-online')).cuts.find((c) => c.sideOn)!;
    expect(cut.sideOn).toBe('h6');
    expect(cut.duration).toBeGreaterThanOrEqual(SIDE_ON.runS);
  });
});

describe('大外で 止まる の 守り方', () => {
  const s = stage('fix-width');
  const laneGap = (b: Beat, to: string) => Math.min(...fieldDefenders(s, b).map((d) => distanceToSegment(d, b.positions[b.holder], b.positions[to])));

  it('ゴール前の FW には どの 場面でも 相手が ぴったり つき、パスの 道も ふさがれている', () => {
    for (const id of ['fx-1', 'fx-2', 'fx-3']) {
      const b = s.beats[id];
      expect(Math.min(...fieldDefenders(s, b).map((d) => dist(d, b.positions.h9))), id).toBeLessThan(2.5);
      expect(laneGap(b, 'h9'), id).toBeLessThan(1);
    }
    for (const id of ['fx-2', 'fx-3']) expect(s.beats[id].options.find((o) => o.to === 'h9'), id).toMatchObject({ grade: 'risky', result: { type: 'lost' } });
  });

  it('ウイングが 大外で 止まると、SB が 外へ ひきつけられて ついてくる', () => {
    const support = s.beats['fx-1'].options.find((o) => o.draws)!;
    expect(support).toMatchObject({ to: 'h11', grade: 'cool', draws: { ids: ['a2'] }, result: { beat: 'fx-2' } });
    const before = s.beats['fx-1'].positions.a2;
    const after = s.beats['fx-2'].positions;
    expect(before.x - after.a2.x).toBeGreaterThan(4);
    expect(dist(after.a2, after.h11)).toBeLessThan(dist(before, support.spot!));
  });

  it('ウイングが 寄ると、SB も ついてきて、パスの 道の すぐ わきから カットする', () => {
    const b = s.beats['fx-1'];
    const { spot, onRun, result } = b.options.find((o) => o.kind === 'support' && o.grade === 'risky')! as Required<ActionOption>;
    expect(result).toEqual({ type: 'lost', by: 'a2' });
    const sb = onRun.positions.a2;
    const ball = b.positions[b.holder];
    expect(dist(sb, spot)).toBeLessThan(3);
    expect(dist(sb, ball)).toBeLessThan(dist(spot, ball));
    expect(sb.y).toBeGreaterThan(spot.y);
    expect(distanceToSegment(sb, ball, spot)).toBeLessThan(2.5);
  });

  it('ひきつけられた SB は ウイングの すぐ 前に 立ち、縦へも 外へも 運ばせない', () => {
    const { a2, h11 } = s.beats['fx-2'].positions;
    expect(dist(a2, h11)).toBeLessThan(2.5);
    expect(a2.y - h11.y).toBeGreaterThan(1.5);
    expect(Math.abs(a2.x - h11.x)).toBeLessThan(1);
  });

  it('中へ 出た SB は、ボールを 持った MF の 前を ふさぐ', () => {
    const { a2, h10 } = s.beats['fx-3'].positions;
    expect(a2.y - h10.y).toBeGreaterThan(3);
    expect(dist(a2, h10)).toBeLessThan(6);
  });

  it('SB が 出たあとの ウイングは フリーで、パスの 道も あいていて、オフサイドでも ない', () => {
    const b = s.beats['fx-3'];
    expect(Math.min(...fieldDefenders(s, b).map((d) => dist(d, b.positions.h11)))).toBeGreaterThan(8);
    expect(laneGap(b, 'h11')).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(isOffside(s, b, 'h11')).toBe(false);
  });
});

describe('4人目で 前へ の 最初の 判断', () => {
  const s = STAGES.find((st) => st.id === 'bd-fourth')!;
  const laneGap = (b: Beat, to: string) => Math.min(...fieldDefenders(s, b).map((d) => distanceToSegment(d, b.positions[b.holder], b.positions[to])));

  it('フリーで 持っても 運んだ あとでも、道が あいているのは まん中の FW だけ', () => {
    for (const id of ['bd4-1', 'bd4-1b']) {
      const b = s.beats[id];
      expect(laneGap(b, 'h9'), id).toBeGreaterThan(PASS_CLEARANCE_M);
      for (const to of ['h6', 'h11']) expect(laneGap(b, to), `${id} ${to}`).toBeLessThan(1);
    }
  });

  it('フリーの CB は、止めてから なぞると 前へ 運べて、そこからも FW へ つながる', () => {
    const up = { x: 0, y: 1 };
    const carry = matchOption(s.beats['bd4-1'], { dir: up, power: 2, dribble: true })!;
    expect(carry).toMatchObject({ kind: 'dribble', grade: 'good', result: { type: 'next', beat: 'bd4-1b' } });
    expect(matchOption(s.beats['bd4-1'], { dir: up, power: 2, dribble: false })).toMatchObject({ kind: 'pass', to: 'h9', grade: 'cool' });
    expect(matchOption(s.beats['bd4-1b'], { dir: up, power: 2, dribble: false })).toMatchObject({ to: 'h9', result: { beat: 'bd4-2' } });
  });

  it('運ぶと、ボランチの 前の 相手が ボールへ 寄ってくる', () => {
    const before = s.beats['bd4-1'].positions;
    const after = s.beats['bd4-1b'].positions;
    expect(dist(after.a6, before.h4)).toBeLessThan(dist(before.a6, before.h4) - 1);
  });

  it('WG の 行き先を 決めると、それだけで パスが 出て クリアに なる', () => {
    const best = matchOption(s.beats['bd4-3'], { dir: { x: 16, y: 12 }, power: 2, dribble: false })!;
    expect(best).toMatchObject({ kind: 'support', to: 'h11', grade: 'cool', result: { type: 'clear' } });
    const last = buildDemo(s).cuts.at(-1)!;
    expect(last.from.h11).toEqual(s.beats['bd4-3'].positions.h11);
    expect(last.to.h11).toEqual(best.spot);
    expect(last.ballTo).toEqual(best.spot);
  });

  it('パスが 出る しゅん間、WG は オフサイドに ならない', () => {
    const b = s.beats['bd4-3'];
    expect(b.positions.h11.y).toBeLessThanOrEqual(Math.max(...fieldDefenders(s, b).map((d) => d.y)));
  });

  it('走りこむ WG も 出た パスも、相手に ふれない', () => {
    const from = s.beats['bd4-3'].positions;
    const best = s.beats['bd4-3'].options.find((o) => o.through)!;
    const to: Record<string, Vec> = { ...from, ...best.through, h11: best.spot! };
    for (const { id } of s.players.filter((p) => p.team === 'away')) {
      expect(Math.min(...Array.from({ length: 101 }, (_, i) => dist(lerpVec(from.h11, to.h11, i / 100), lerpVec(from[id], to[id], i / 100)))), id).toBeGreaterThan(BODY_GAP_M);
      expect(closestApproach(from.h6, best.spot!, from[id], to[id]), id).toBeGreaterThan(PASS_CLEARANCE_M);
    }
  });

  it('相手を 背負う 選手は、受けるときも 落としたあとも、ずれるだけで 前を 向かない', () => {
    for (const [a, b] of [['bd4-1', 'bd4-2'], ['bd4-1b', 'bd4-2'], ['bd4-2', 'bd4-3']]) {
      expect(turnsToRun(s.beats[a].positions.h9, s.beats[b].positions.h9), `${a} → ${b}`).toBe(false);
    }
  });

  it('はっきり 走る 選手は、走る ほうを 向く', () => {
    const b = s.beats['bd4-3'];
    expect(turnsToRun(b.positions.h11, b.options.find((o) => o.through)!.spot!)).toBe(true);
  });
});

describe('パスを くり返して 動かす', () => {
  const s = stage('repeat');
  const lane = (b: Beat) => distanceToSegment(b.positions.a4, b.positions[b.holder], b.positions.h9);

  it('MF へ とどくまでは、うしろから FW への 長い パスを DF が カットする', () => {
    for (const id of ['rp-1', 'rp-2', 'rp-3']) {
      const b = s.beats[id];
      expect(lane(b), id).toBeLessThan(1);
      expect(b.options.find((o) => o.to === 'h9'), id).toMatchObject({ grade: 'risky', result: { type: 'lost' } });
    }
  });

  it('MF が 前を 向くと、FW が DF の かげから 出て パスが 通る', () => {
    const b = s.beats['rp-4'];
    expect(lane(b)).toBeGreaterThan(PASS_CLEARANCE_M);
    expect(b.options.find((o) => o.to === 'h9')).toMatchObject({ grade: 'cool', result: { type: 'clear' } });
  });
});

describe('中へ 寄せて 外へ', () => {
  const s = stage('at-same-side');
  const away = s.players.filter((p) => p.team === 'away').map((p) => p.id);

  it('最初は SB が WG の 前を ふさぎ、中へ パスすると 寄って 外が あく', () => {
    const [before, after] = [s.beats['at2-1'], s.beats['at2-2']].map((b) => b.positions);
    expect(before.h7.x - before.a2.x).toBeLessThan(7);
    expect(after.h7.x - after.a2.x).toBeGreaterThan(14);
  });

  it('外への パスは、どの 相手からも 足が とどかない 道を 通る', () => {
    const b = s.beats['at2-2'];
    const target = passTarget(b.options.find((o) => o.to === 'h7')!, b.positions);
    for (const id of away) expect(distanceToSegment(b.positions[id], b.positions.h10, target), id).toBeGreaterThan(4);
  });

  it('外で 受けた WG は、まわりに 相手が いない フリーに なる', () => {
    const { positions } = s.beats['at2-3'];
    for (const id of away) expect(dist(positions[id], positions.h7), id).toBeGreaterThan(8);
  });
});

describe('5人の 守りに 穴を あける', () => {
  const s = stage('repeat-finish');
  const gap = (b: Beat, a: string, c: string) => dist(b.positions[a], b.positions[c]);

  it('DF を 引き出すまでは、FW へ 直接 出すと 取られる', () => {
    for (const id of ['rf-1', 'rf-2']) {
      const toForward = s.beats[id].options.filter((o) => o.to === 'h9');
      expect(toForward.map((o) => o.result.type), id).toEqual(['lost']);
    }
  });

  it('ゴール前の 味方には、最初から DF が 寄せられる 近さに いて、パスが 出ると さらに つめる', () => {
    expect(gap(s.beats['rf-1'], 'a4', 'h8')).toBeLessThan(4.5);
    expect(gap(s.beats['rf-1'], 'a5', 'h9')).toBeLessThan(2.5);
    expect(gap(s.beats['rf-2'], 'a4', 'h8')).toBeLessThan(2.5);
  });

  it('シュートを 打つ FW は、ラインに そって 横へ 走りだし、弧を 描いて ゴールへ 向かう', () => {
    const [from, to] = [s.beats['rf-3'].positions.h9, s.beats['rf-4'].positions.h9];
    const step = (t: number) => {
      const [a, b] = [t, t + 0.01].map((k) => curvePoint(from, s.beats['rf-4'].curves!.h9, to, k));
      return { x: b.x - a.x, y: b.y - a.y };
    };
    expect(Math.abs(step(0).x)).toBeGreaterThan(step(0).y * 3);
    expect(step(0.99).y).toBeGreaterThan(Math.abs(step(0.99).x) * 3);
  });
});

describe('影を 突く の 最初の 判断', () => {
  const b = beat('shadow', 'sg-1');

  it('左の 2人への コースは DF が 切っていて、出すと カットされる', () => {
    for (const id of ['r5', 'r4']) {
      expect(distanceToSegment(b.positions.d3, b.positions.r0, b.positions[id]), id).toBeLessThan(PASS_CLEARANCE_M);
      expect(b.options.find((o) => o.to === id), id).toMatchObject({ grade: 'risky', result: { type: 'lost', by: 'd3' } });
    }
  });

  it('つながるのは、相手を 引き出す 右への パスだけ', () => {
    expect(b.options.filter((o) => o.result.type !== 'lost').map((o) => o.to)).toEqual(['r1']);
  });
});

describe('遠い 足で 受ける', () => {
  const s = stage('far-foot');
  const touches = Object.values(s.beats).filter((b) => b.options.some((o) => o.foot));
  const passer = (b: Beat): Vec => {
    const from = Object.values(s.beats).find((p) => p.options.some((o) => !o.implicit && o.kind === 'pass' && o.result.type === 'next' && o.result.beat === b.id));
    return from ? from.positions[from.holder] : b.positions[s.kickFrom!];
  };

  it('印の 左右は、ボールの ほうを 向いた 選手の 足と 合っている', () => {
    for (const b of touches) {
      const here = b.positions[b.holder];
      const ball = passer(b);
      for (const o of b.options) {
        const left = (ball.x - here.x) * o.dir!.y - (ball.y - here.y) * o.dir!.x;
        expect(left > 0 ? 'left' : 'right', b.id).toBe(o.foot);
        expect(Math.abs(left) / dist(ball, here) / Math.hypot(o.dir!.x, o.dir!.y), b.id).toBeGreaterThan(0.95);
      }
    }
  });

  it('いちばん 近い 相手から 遠い 足だけが つながり、近い 足は その 相手に とられる', () => {
    expect(touches.map((b) => b.id)).toEqual(['ff-1', 'ff-3', 'ff-5']);
    for (const b of touches) {
      const here = b.positions[b.holder];
      const near = s.players.filter((p) => p.team === 'away').sort((p, q) => dist(b.positions[p.id], here) - dist(b.positions[q.id], here))[0].id;
      const safe = b.options.find((o) => o.grade !== 'risky')!;
      const next = s.beats[(safe.result as { beat: string }).beat];
      expect(safe.foot, b.id).toBe(trapFoot(trapFor(passer(b), here, next.positions[b.holder]), here, fieldDefenders(s, b)));
      expect(b.options.find((o) => o.grade === 'risky')!.result, b.id).toMatchObject({ type: 'lost', by: near });
    }
  });

  it('同じ 足や 同じ 向きを 選び続けても クリアできない', () => {
    const safe = touches.map((b) => b.options.find((o) => o.grade !== 'risky')!);
    expect(new Set(safe.map((o) => o.foot)).size).toBe(2);
    for (const dir of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      expect(touches.every((b) => matchOption(b, { dir, power: 1, dribble: false })?.grade !== 'risky' && matchOption(b, { dir, power: 1, dribble: false }) !== null)).toBe(false);
    }
  });

  it('足の 印から ずれた フリックは、ボールを 失わず やり直しに なる', () => {
    expect(missesRun(s.beats['ff-1'], { dir: { x: 0, y: 1 }, power: 1, dribble: false })).toBe(true);
    expect(missesRun(s.beats['ff-1'], { dir: { x: 1, y: 1 }, power: 1, dribble: false })).toBe(false);
  });

  it('背中の 相手を 見ないで 選ぶと、正しい 足でも 評価が 下がる', () => {
    expect(gradeWithScan('cool', s.beats['ff-5'], false)).toBe('good');
  });

  it('まん中で 前を 向いた あとは、前の 味方への パスで クリアし、ほかの 味方への コースは 相手が 切っている', () => {
    const b = s.beats['ff-6'];
    const passes = b.options.filter((o) => o.kind === 'pass');
    expect(Object.fromEntries(passes.map((o) => [o.to, o.result.type]))).toEqual({ h4: 'lost', h6: 'lost', h8: 'lost', h9: 'clear' });
    for (const o of passes.filter((x) => x.result.type === 'lost')) {
      expect(Math.min(...fieldDefenders(s, b).map((d) => distanceToSegment(d, b.positions.h10, b.positions[o.to!]))), o.to).toBeLessThan(PASS_CLEARANCE_M);
    }
  });

  it('つなぐ パスの コースは あいている', () => {
    for (const b of Object.values(s.beats)) {
      for (const o of b.options.filter((x) => x.kind === 'pass' && !x.implicit && x.grade !== 'risky')) {
        for (const d of fieldDefenders(s, b)) expect(distanceToSegment(d, b.positions[b.holder], b.positions[o.to!]), b.id).toBeGreaterThan(PASS_CLEARANCE_M);
      }
    }
  });
});

describe('影を 突く の トラップ', () => {
  const s = stage('shadow');
  const defenders = (b: Beat) => fieldDefenders(s, b);
  const nearest = (b: Beat, at: Vec) => [...defenders(b)].sort((p, q) => dist(p, at) - dist(q, at))[0];
  const flick = (b: Beat, dir: Vec) => matchOption(b, { dir, power: 1, dribble: false });
  const after = (b: Beat, dir: Vec) => {
    const result = flick(b, dir)!.result;
    return s.beats[(result as { beat: string }).beat];
  };
  const received = [['sg-2', 'sg-1'], ['sg-3', 'sg-2'], ['sg-4', 'sg-3']] as const;
  const foot = (id: string, from: string, to: Vec) => {
    const b = s.beats[id];
    return trapFoot(trapFor(s.beats[from].positions[s.beats[from].holder], b.positions[b.holder], to, b.opensTo), b.positions[b.holder], defenders(b));
  };

  it('影で 受ける 選手だけが 止める 向きを フリックで 決め、外の 2人は すぐ パスを えらぶ', () => {
    expect(Object.values(s.beats).filter((b) => b.options.some((o) => o.kind === 'touch')).map((b) => b.id)).toEqual(['sg-4']);
    expect(modelPath(s).map((p) => p.beat.id)).toEqual(['sg-1', 'sg-2', 'sg-3', 'sg-4', 'sg-5']);
  });

  it('3人とも、寄せる 相手から 遠い 右足で 止める', () => {
    for (const [id, from] of received) {
      const b = s.beats[id];
      expect(foot(id, from, b.positions[b.holder]), id).toBe('right');
    }
    expect(foot('sg-4', 'sg-3', s.beats['sg-5'].positions.r3)).toBe('right');
  });

  it('外の 2人は、半身の 左右 どちらに 見える 味方へも つなげる', () => {
    const left = (b: Beat, p: Vec) => b.opensTo!.x * (p.y - b.positions[b.holder].y) - b.opensTo!.y * (p.x - b.positions[b.holder].x);
    for (const [id, leftId, rightId] of [['sg-2', 'r0', 'r2'], ['sg-3', 'r1', 'r3']]) {
      const b = s.beats[id];
      expect(left(b, b.positions[leftId]), id).toBeGreaterThan(0);
      expect(left(b, b.positions[rightId]), id).toBeLessThan(0);
      for (const to of [leftId, rightId]) expect(b.options.find((o) => o.to === to)!.result.type, `${id} ${to}`).toBe('next');
    }
  });

  it('遠い 足で 止めて とられる リスクを へらした ことを、プレー中に 出る 一文で 伝える', () => {
    expect(farFootNote('right')).toBe('相手から 遠い 右足で 止めて、とられる リスクを へらした');
    expect(farFootNote('left')).toContain('左足');
    expect(firstSentence(flick(s.beats['sg-4'], { x: 0, y: -1 })!.note)).toContain(farFootNote('right'));
  });

  it('影へ 走りこんだ 味方を ねらった パスは、左右に 5° ずれても その 味方へ 出る', () => {
    const b = s.beats['sg-3'];
    const aim = Math.atan2(b.positions.r3.y - b.positions.r2.y, b.positions.r3.x - b.positions.r2.x);
    for (const deg of [-5, 0, 5]) {
      const rad = aim + (deg * Math.PI) / 180;
      expect(flick(b, { x: Math.cos(rad), y: Math.sin(rad) })?.to, `${deg}°`).toBe('r3');
    }
  });

  it('前を 向いた あとは、反対側の 味方への パスで クリアし、ほかの 味方への コースは 相手が 切っている', () => {
    const b = s.beats['sg-5'];
    const passes = b.options.filter((o) => o.kind === 'pass');
    expect(Object.fromEntries(passes.map((o) => [o.to, o.result.type]))).toEqual({ r0: 'lost', r1: 'lost', r2: 'lost', r4: 'lost', r5: 'clear' });
    for (const o of passes.filter((x) => x.result.type === 'lost')) {
      expect(Math.min(...defenders(b).map((d) => distanceToSegment(d, b.positions.r3, b.positions[o.to!]))), o.to).toBeLessThan(PASS_CLEARANCE_M);
    }
  });

  it('寄せてきた 相手の ほうへ 止めると とられる', () => {
    expect(flick(s.beats['sg-4'], { x: -1, y: 1 })?.result).toMatchObject({ type: 'lost', by: 'd3' });
  });

  it('外れた フリックは、止める 向きを えらぶ ときだけ やり直しに なる', () => {
    const miss = { dir: { x: 1, y: 0.2 }, power: 1, dribble: false };
    expect(missesRun(s.beats['sg-4'], miss)).toBe(true);
    expect(missesRun(s.beats['sg-2'], miss)).toBe(false);
  });

  it('つながる パスの コースは あいている', () => {
    for (const b of Object.values(s.beats)) {
      for (const o of b.options.filter((x) => x.to && x.result.type !== 'lost')) {
        for (const d of defenders(b)) expect(distanceToSegment(d, b.positions[b.holder], b.positions[o.to!]), `${b.id} ${o.to}`).toBeGreaterThan(PASS_CLEARANCE_M);
      }
    }
  });

  it('まん中で 時計回りに 持ち出すと、反対側の フリーの 味方へ 通り、寄せた 相手の いる 味方へは 通らない', () => {
    const b = s.beats['sg-4'];
    const next = after(b, { x: 0, y: -1 });
    const here = b.positions.r3;
    const to = next.positions.r3;
    const trap = trapFor(b.positions.r2, here, to, b.opensTo);
    expect(nearest(b, here)).toEqual(b.positions.d3);
    expect(dist(b.positions.d3, here)).toBeLessThan(2.5);
    expect(trap.from.x * trap.to.y - trap.from.y * trap.to.x).toBeLessThan(0);
    expect(next.options.find((o) => o.to === 'r5')!.result.type).toBe('clear');
    expect(distanceToSegment(next.positions.d3, to, next.positions.r4)).toBeLessThan(PASS_CLEARANCE_M);
  });
});

describe('教えたい 判断へ しむける 配置', () => {
  it.each(['bd-carry-gap', 'bd-carry-side', 'bd-hold2'])('%s は、教えたい プレーの ほかに つながる パスが なく、パスを 回し続けられない', (id) => {
    const loose = Object.values(stage(id).beats).flatMap((b) => b.options.filter((o) => o.implicit && o.result.type === 'next').map((o) => `${b.id} ${o.to}`));
    expect(loose).toEqual([]);
  });
});

describe('横へ 運んで 迷わせる', () => {
  const [before, after] = ['bd9-1', 'bd9-2'].map((id) => beat('bd-carry-side', id));

  it('となりの CB には FW が ついていて、どの 味方へ パスを 出しても ステージが 終わる', () => {
    const beats = Object.values(stage('bd-carry-side').beats);
    expect(beats.map((b) => b.id)).toEqual(['bd9-1', 'bd9-2']);
    for (const b of beats) {
      const passes = b.options.filter((o) => o.kind === 'pass');
      expect(passes.map((o) => o.to).sort()).toEqual(['h10', 'h4', 'h8']);
      expect(passes.find((o) => o.to === 'h4')!.result, b.id).toMatchObject({ type: 'lost', by: 'a9' });
      for (const o of passes) expect(o.result.type, `${b.id} ${o.to}`).not.toBe('next');
    }
  });

  it('寄せる 相手の MF は、ボールより 左の MF の 側に 残り、パスを 警戒しながら 前へ 出る', () => {
    const [from, to] = [before.positions.a6, after.positions.a6];
    expect(to.x).toBeLessThan(after.positions.h5.x);
    expect(from.y - to.y).toBeGreaterThan(Math.abs(to.x - from.x));
    expect(dist(to, after.positions.h5)).toBeLessThan(dist(from, after.positions.h5));
  });

  it('2人の 間へ 運ぶと、追ってきた 相手と 前の 相手の どちらも ボールへ 行ける 近さで、迷う 声が 出る', () => {
    expect(Object.keys(after.thoughts!).sort()).toEqual(['a10', 'a6']);
    const { a6, a10, h5 } = after.positions;
    expect(a6.x).toBeLessThan(h5.x);
    expect(a10.x).toBeGreaterThan(h5.x);
    for (const p of [a6, a10]) expect(dist(p, h5)).toBeLessThan(8);
  });

  it('左の MF は、ボールを 見たまま 広がりながら 下がり、パスの 道を あける', () => {
    const [from, to] = [before.positions.h8, after.positions.h8];
    expect(to.x).toBeLessThan(from.x);
    expect(to.y).toBeLessThan(from.y);
    expect(after.backSteps).toEqual(['h8']);
    const lane = (receiver: Vec) => distanceToSegment(after.positions.a6, after.positions.h5, receiver);
    expect(lane(from)).toBeLessThan(PASS_CLEARANCE_M);
    expect(lane(to)).toBeGreaterThan(PASS_CLEARANCE_M);
  });
});

describe('下がって 選ばせる', () => {
  const stage = STAGES.find((s) => s.id === 'ro-drop')!;
  const before = stage.beats['ro2-1'];
  const after = stage.beats['ro2-2'];
  const blockers = (beat: Beat, receiver: Vec) =>
    ['a1', 'a2'].filter((id) => distanceToSegment(beat.positions[id], beat.positions.h1, receiver) <= PASS_CLEARANCE_M);

  it('最初は 相手 2人が 間を 閉じていて、遠くへの パスは 通らない', () => {
    const { a1, a2, h3 } = before.positions;
    expect(Math.hypot(a1.x - a2.x, a1.y - a2.y)).toBeLessThan(2 * PASS_CLEARANCE_M + 0.5);
    expect(blockers(before, h3)).toEqual(['a1']);
  });

  it('下がった 味方に 相手が ついて いくと 間が 広がり、遠くへの パスが 通る', () => {
    expect(after.positions.a2).toEqual(before.positions.a2);
    expect(blockers(after, after.positions.h3)).toEqual([]);
  });

  it('遠くの 味方は、間が あいてから 上へ ずれ、パスは 2人の DF の どちらからも 遠い まん中を 通る', () => {
    expect(after.reacts).toEqual(['h3']);
    const opened = beforeReaction(before.positions, after.positions, after.reacts!);
    expect(opened).toEqual({ ...after.positions, h3: before.positions.h3 });
    expect(after.positions.h3.y).toBeGreaterThan(before.positions.h3.y);
    const [upper, lower] = ['a1', 'a2'].map((id) => distanceToSegment(after.positions[id], after.positions.h1, after.positions.h3));
    expect(Math.min(upper, lower)).toBeGreaterThan(3);
    expect(Math.abs(upper - lower)).toBeLessThan(0.5);
  });

  it('パスを 選ぶ 場面に いる 味方は、だれへ 出しても 結果が 決まっている', () => {
    const mates = stage.players.filter((p) => p.team === 'home' && p.id !== after.holder).map((p) => p.id);
    expect(after.options.map((o) => o.to).sort()).toEqual(mates.sort());
  });

  it('ボールから はなれる 動きでは、相手の うしろに かくれる', () => {
    const away = before.options.find((o) => o.grade === 'risky')!;
    expect(blockers(before, away.spot!)).toEqual(['a1']);
  });
});

describe('ラインを 上げる', () => {
  const near = beat('line-break', 'lb-1b');
  const lane = (id: string, to: string) => distanceToSegment(near.positions[id], near.positions.r1, near.positions[to]);

  it('近くで 受けると、1人目が 受けた 味方へ 寄せ、2人目が 縦の 味方への コースに 入る', () => {
    const start = beat('line-break', 'lb-1');
    expect(dist(near.positions.d1, near.positions.r1)).toBeLessThan(3);
    expect(dist(near.positions.d1, near.positions.r1)).toBeLessThan(dist(start.positions.d1, near.positions.r1));
    expect(lane('d2', 'r2')).toBeLessThan(PASS_CLEARANCE_M);
    expect(near.options.find((o) => o.to === 'r2')).toMatchObject({ grade: 'risky', result: { type: 'lost', by: 'd2' } });
  });

  it('近くで 受けると、1人目が 左を 切り、戻す パスも 反対への パスも カットされて、最初の 場面へは 戻れない', () => {
    for (const to of ['r0', 'r3']) {
      expect(lane('d1', to), to).toBeLessThan(PASS_CLEARANCE_M);
      expect(near.options.find((o) => o.to === to), to).toMatchObject({ grade: 'risky', result: { type: 'lost', by: 'd1' } });
    }
    expect(near.options.every((o) => o.result.type === 'lost')).toBe(true);
  });
});
