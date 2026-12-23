export const DECK_Y = 1.5;
/** 足元から ぶら下がった手まで（m） */
export const REACH = 2.1;
export const ROPE_LEN = 4;
export const STEP_GAP = 2.1;
export const RUNG_GAP = 0.55;
export const BAG_GAP = 2.8;
export const BAG_LEN = 3.2;
export const WALL_H = 3.6;
export const WALL_DEPTH = 2.4;
export const TOWER_H = 8;

export type Spec =
    | { kind: 'leap'; gap: number }
    | { kind: 'steps'; n: number; hold: number }
    | { kind: 'beam'; len: number; roll: number }
    | { kind: 'swing'; n: number }
    | { kind: 'bars'; n: number }
    | { kind: 'bags'; n: number; period: number }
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
    leap: 'さんばし ジャンプ', steps: 'うきぶね わたり', beam: 'まるた ころがし', swing: 'ロープ スイング',
    bars: 'みずの うえの うんてい', bags: 'ゆれる サンドバッグ', wall: 'カーブ ウォール', climb: 'とうだい のぼり',
};

function spanOf(spec: Spec): { before: number; gap: number; after: number; rise: number } {
    switch (spec.kind) {
        case 'leap': return { before: 7, gap: spec.gap, after: 3, rise: 0 };
        case 'steps': return { before: 3, gap: STEP_GAP * (spec.n + 1), after: 3, rise: 0 };
        case 'beam': return { before: 3, gap: spec.len, after: 3, rise: 0 };
        case 'swing': return { before: 4, gap: 2.8 + ropeSpacing * (spec.n - 1) + 3.6, after: 3, rise: 0 };
        case 'bars': return { before: 3, gap: RUNG_GAP * (spec.n + 1), after: 3, rise: 0 };
        case 'bags': return { before: 3, gap: BAG_GAP * spec.n, after: 3, rise: 0 };
        case 'wall': return { before: 11, gap: WALL_DEPTH, after: 3, rise: WALL_H };
        case 'climb': return { before: 4, gap: 1.4, after: 3, rise: TOWER_H };
    }
}

const ropeSpacing = 4.8;
export const pivotOf = (sec: Section, i: number) => ({ x: sec.start + 2.8 + ropeSpacing * i, y: sec.y + 1.9 + ROPE_LEN });
export const rungOf = (sec: Section, i: number) => ({ x: sec.start + RUNG_GAP * (i + 1), y: sec.y + REACH + 0.15 });
export const bagOf = (sec: Section, i: number) => ({ x: sec.start + BAG_GAP * (i + 0.5), y: sec.y + 1 + BAG_LEN });
export const wallHeight = (d: number) => WALL_H * Math.max(0, Math.min(1, d / WALL_DEPTH)) ** 2.4;

function build(name: string, time: number, specs: Spec[]): Stage {
    let x = 0;
    let y = DECK_Y;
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
    build('あさもやの さんばし', 60, [{ kind: 'leap', gap: 2.6 }, { kind: 'steps', n: 5, hold: 1.1 }, { kind: 'beam', len: 7, roll: 0.7 }, { kind: 'swing', n: 1 }]),
    build('まひるの いりえ', 80, [{ kind: 'leap', gap: 3.2 }, { kind: 'bags', n: 3, period: 2.6 }, { kind: 'bars', n: 14 }, { kind: 'swing', n: 2 }, { kind: 'wall' }]),
    build('ゆうやけの とうだい', 95, [{ kind: 'steps', n: 8, hold: 0.8 }, { kind: 'beam', len: 9, roll: 1.05 }, { kind: 'bags', n: 4, period: 2.1 }, { kind: 'bars', n: 20 }, { kind: 'swing', n: 3 }, { kind: 'climb' }]),
];
