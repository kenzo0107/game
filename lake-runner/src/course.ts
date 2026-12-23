export const DECK_Y = 1.5;
/** ふつうの 高さでは、回る ひしがたの 下半分が 水に しずんで 大きさが 見えない */
const HIGH_DECK_Y = 6.2;
/** 足元から ぶら下がった手まで（m） */
export const REACH = 2.1;
export const ROPE_LEN = 4;
export const STEP_GAP = 2.1;
export const RUNG_GAP = 0.55;
export const BAG_GAP = 2.8;
export const BAG_LEN = 3.2;
export const WALL_H = 4.2;
export const WALL_DEPTH = 2.4;
export const TOWER_H = 10;
export const LADDER_STEP = 0.5;
export const SPIDER_STEP = 0.42;
export const SPIDER_HALF = 0.78;
export const HOLDS = 3;
/** 回る ひしがたの 中心から とがった角・広い角までと、奥ゆき */
export const DIAMOND_SHARP = 4.4;
export const DIAMOND_WIDE = 2.5;
export const DIAMOND_W = 3;
export const DIAMOND_GAP = 9.2;
const DIAMOND_EDGE = 4.7;
export const TRAMPOLINE_R = 0.8;
const RAILS = [{ from: 2.7, len: 5.5, high: 1.2, low: 0.4 }, { from: 10.1, len: 4.5, high: 0.5, low: 0.05 }];
export const RAIL_COUNT = RAILS.length;
const HOLD_GAP = 0.42;
const LEDGE_GAP = 1.15;

export type Spec =
    | { kind: 'leap'; gap: number }
    | { kind: 'steps'; n: number; hold: number }
    | { kind: 'beam'; len: number; roll: number }
    | { kind: 'swing'; n: number }
    | { kind: 'diamond'; n: number; spin: number }
    | { kind: 'glider' }
    | { kind: 'bars'; n: number }
    | { kind: 'bags'; n: number; period: number }
    | { kind: 'ladder'; n: number }
    | { kind: 'cliff'; n: number }
    | { kind: 'spider'; n: number; up: boolean }
    | { kind: 'wall' }
    | { kind: 'climb' };

/** x0〜x1 が この障害の 範囲、start は 手前の デッキの 端、end は 向こう側の デッキの 端 */
export type Section = Spec & { name: string; x0: number; start: number; end: number; x1: number; y: number; endY: number };

export interface Stage {
    name: string;
    time: number;
    sections: Section[];
    goalX: number;
    goalY: number;
}

const NAMES: Record<Spec['kind'], string> = {
    leap: 'じょそう ジャンプ', steps: 'ななめいた とび', beam: 'まるた ころがし', swing: 'ロープ スイング',
    bars: 'てつぼう うんてい', bags: 'ゆれる ハンマー', ladder: 'バー とびのぼり', cliff: 'ゆびさき わたり',
    diamond: 'ふたごの ひしがた', glider: 'りゅうの すべりわたり',
    spider: 'りょうかべ つっぱり', wall: 'そそりたつ カーブ', climb: 'てっとう つなのぼり',
};

function spanOf(spec: Spec): { before: number; gap: number; after: number; rise: number } {
    switch (spec.kind) {
        case 'leap': return { before: 7, gap: spec.gap, after: 3, rise: 0 };
        case 'steps': return { before: 3, gap: STEP_GAP * (spec.n + 1), after: 3, rise: 0 };
        case 'beam': return { before: 3, gap: spec.len, after: 3, rise: 0 };
        case 'swing': return { before: 4, gap: 2.8 + ropeSpacing * (spec.n - 1) + 3.6, after: 3, rise: 0 };
        case 'diamond': return { before: 3, gap: DIAMOND_EDGE * 2 + DIAMOND_GAP * (spec.n - 1), after: 3, rise: 0 };
        case 'glider': return { before: 5, gap: RAILS[1].from + RAILS[1].len + 1.2, after: 3, rise: 0 };
        case 'bars': return { before: 3, gap: RUNG_GAP * (spec.n + 1), after: 3, rise: 0 };
        case 'bags': return { before: 3, gap: BAG_GAP * spec.n, after: 3, rise: 0 };
        case 'ladder': return { before: 4, gap: 3, after: 3, rise: LADDER_STEP * spec.n };
        case 'cliff': return { before: 4, gap: 1.6 + ledgeSpan * spec.n - LEDGE_GAP, after: 3, rise: 0 };
        case 'spider': return spec.up ? { before: 4, gap: 1.8, after: 3, rise: SPIDER_STEP * spec.n } : { before: 4, gap: SPIDER_STEP * spec.n + 1.6, after: 3, rise: 0 };
        case 'wall': return { before: 11, gap: WALL_DEPTH, after: 3, rise: WALL_H };
        case 'climb': return { before: 4, gap: 1.4, after: 3, rise: TOWER_H };
    }
}

const ropeSpacing = 4.8;
const ledgeSpan = HOLD_GAP * (HOLDS - 1) + LEDGE_GAP;
export const pivotOf = (sec: Section, i: number) => ({ x: sec.start + 2.8 + ropeSpacing * i, y: sec.y + 1.9 + ROPE_LEN });
export const rungOf = (sec: Section, i: number) => ({ x: sec.start + RUNG_GAP * (i + 1), y: sec.y + REACH + 0.15 });
export const bagOf = (sec: Section, i: number) => ({ x: sec.start + BAG_GAP * (i + 0.5), y: sec.y + 1 + BAG_LEN });
export const barOf = (sec: Section, i: number) => ({ x: sec.start + 1.5, y: sec.y + REACH + 0.3 + LADDER_STEP * i });
export const holdOf = (sec: Section, i: number) => {
    const ledge = Math.floor(i / HOLDS);
    return { x: sec.start + 0.8 + ledge * ledgeSpan + (i % HOLDS) * HOLD_GAP, y: sec.y + REACH + 0.2 + (ledge % 2) * 0.35 };
};
export const plateOf = (sec: Section, i: number) => ({ x: sec.start + STEP_GAP * i, z: i % 2 ? 0.6 : -0.6 });
export const diamondOf = (sec: Section, i: number) => ({ x: sec.start + DIAMOND_EDGE + DIAMOND_GAP * i, y: sec.y - 1.6 });
export const trampolineOf = (sec: Section) => ({ x: sec.start + 1.2, y: sec.y - 0.25 });
/** バーを 握る 手の 通り道 */
export const railOf = (sec: Section, i: number) => {
    const { from, len, high, low } = RAILS[i];
    return { x0: sec.start + from, y0: sec.y + REACH + high, x1: sec.start + from + len, y1: sec.y + REACH + low };
};
export const wallHeight = (d: number) => WALL_H * Math.max(0, Math.min(1, d / WALL_DEPTH)) ** 2.4;

function build(name: string, time: number, specs: Spec[], deckY = DECK_Y): Stage {
    let x = 0;
    let y = deckY;
    const sections = specs.map((spec): Section => {
        const { before, gap, after, rise } = spanOf(spec);
        const x0 = x;
        const start = x0 + before;
        x = start + gap + after;
        y += rise;
        return { ...spec, name: NAMES[spec.kind], x0, start, end: start + gap, x1: x, y: y - rise, endY: y };
    });
    return { name, time, sections, goalX: x + 2, goalY: y };
}

export const STAGES: Stage[] = [
    build('1st みなもの とりで', 120, [{ kind: 'leap', gap: 2.6 }, { kind: 'steps', n: 5, hold: 1.1 }, { kind: 'diamond', n: 2, spin: 1 }, { kind: 'beam', len: 7, roll: 0.7 }, { kind: 'bags', n: 3, period: 2.6 }, { kind: 'swing', n: 1 }, { kind: 'glider' }, { kind: 'wall' }], HIGH_DECK_Y),
    build('2nd はがねの かいろう', 90, [{ kind: 'steps', n: 7, hold: 0.8 }, { kind: 'ladder', n: 5 }, { kind: 'spider', n: 12, up: false }, { kind: 'bags', n: 4, period: 2.1 }, { kind: 'wall' }]),
    build('3rd うでだけの たに', 110, [{ kind: 'bars', n: 14 }, { kind: 'cliff', n: 3 }, { kind: 'swing', n: 3 }, { kind: 'ladder', n: 7 }, { kind: 'cliff', n: 4 }]),
    build('FINAL てんくうの てっとう', 45, [{ kind: 'spider', n: 16, up: true }, { kind: 'climb' }]),
];
