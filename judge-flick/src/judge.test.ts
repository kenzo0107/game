import { describe, expect, it } from 'vitest';
import { framingFor } from './framing';
import { termsFor } from './glossary';
import { PASS_CLEARANCE_M, closestApproach } from './motion';
import { STAGES, RONDO_PASSES, distanceToSegment, isOffside } from './stages';
import { SHOT_MIN_POWER, flickPower, scoreOf, guideFor, gradeWithScan, matchOption, passQuality, shotOutcome, starsFor } from './judge';
import type { Beat, DecisionRecord, Grade, Vec } from './types';

const stage = (id: string) => STAGES.find((s) => s.id === id)!;
const beat = (stageId: string, beatId: string): Beat => stage(stageId).beats[beatId];

describe('フリックから選択肢を決める', () => {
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

      it('パスを選ぶ場面では、どの 味方へ 出しても 結果が 決まっている', () => {
        if (s.id.startsWith('rondo')) return;
        const home = s.players.filter((p) => p.team === 'home').map((p) => p.id);
        for (const b of Object.values(s.beats)) {
          if (!b.options.some((o) => o.kind === 'pass')) continue;
          const reachable = new Set(b.options.map((o) => o.to));
          expect(home.filter((id) => id !== b.holder && !reachable.has(id)), b.id).toEqual([]);
        }
      });

      it('どの場面にも 失敗しない選択肢がある', () => {
        for (const b of Object.values(s.beats)) {
          expect(b.options.some((o) => o.grade !== 'risky')).toBe(true);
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
    const to = b.positions[option.to!];
    expect(across(b.positions[left], from, to) * across(b.positions[right], from, to)).toBe(-1);
    for (const d of [left, right]) expect(distanceToSegment(b.positions[d], from, to)).toBeGreaterThan(1.4);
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
      const away = s.players.filter((p) => p.team === 'away' && !p.keeper).map((p) => p.id);
      const tooClose: string[] = [];
      for (const b of Object.values(s.beats)) {
        for (const o of b.options) {
          if (o.kind !== 'pass' || o.result.type !== 'next') continue;
          const next = s.beats[o.result.beat];
          for (const id of away) {
            const closest = closestApproach(b.positions[b.holder], next.positions[o.to!], b.positions[id], next.positions[id]);
            if (closest <= PASS_CLEARANCE_M) tooClose.push(`${b.id} → ${o.to}：${id} ${closest.toFixed(1)}m`);
          }
        }
      }
      expect(tooClose).toEqual([]);
    });
  }
});

describe('ロンドの 得点', () => {
  it('2人の 間を通す パスだけ COOL に なる', () => {
    for (const b of Object.values(stage('rondo').beats)) {
      const holder = b.positions[b.holder];
      for (const o of b.options) {
        const target = b.positions[o.to!];
        const across = (p: Vec) => Math.sign((target.x - holder.x) * (p.y - holder.y) - (target.y - holder.y) * (p.x - holder.x));
        const split = across(b.positions.d1) * across(b.positions.d2) < 0 && o.grade !== 'risky';
        expect(o.grade === 'cool', `${b.id} → ${o.to}`).toBe(split);
      }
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
        const g = guideFor(b, b.positions.gk ?? null)!;
        const option = matchOption(b, { dir: g.dir, power: 2.5, dribble: g.kind === 'dribble' });
        const best = b.options.some((o) => o.grade === 'cool' || o.grade === 'good') ? ['cool', 'good'] : ['ok'];
        expect(best, `${s.id}/${b.id}`).toContain(option?.grade);
      }
    }
  });

  it('どのシュート場面でも ガイドどおりに 蹴れば ゴールになる', () => {
    for (const s of STAGES) {
      for (const b of Object.values(s.beats)) {
        const g = guideFor(b, b.positions.gk ?? null)!;
        if (g.kind !== 'shoot') continue;
        expect(shotOutcome(b.positions[b.holder], g.dir, 2.5, b.positions.gk), `${s.id}/${b.id}`).toBe('goal');
      }
    }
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
  }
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
    expect(words('rondo')).not.toContain('オフサイド');
  });
});
