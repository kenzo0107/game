export const DECK_Y = 1.5;
/** ふつうの 高さでは、回る ひしがたの 下半分が 水に しずんで 大きさが 見えない */
const HIGH_DECK_Y = 7;
/** 足元から ぶら下がった手まで（m） */
export const REACH = 2.1;
export const ROPE_LEN = 4;
export const STEP_GAP = 2.1;
/** フィッシュボーンの 円筒の 足場。gap は 1歩の 幅、edge は ふみだす 足・ふみおわる 足の デッキの はしからの はなれ、rise は デッキから みた それぞれの 高さ（m）。pocket 番目は どの ほねも とどかない */
export const PERCH = { gap: 0.8, edge: 0.2, r: 0.2, rise: [-0.04, 0.04, -0.02, 0.05, 0, 0.04], pocket: 4 };
/** フィッシュボーンの 軸と ほね。gate は 門の 柱の 通り道からの はなれ（m）。軸は 進む 向きに 横たわり、デッキから high の 高さで 回る。wave は ほねの すきまが 前へ すすむ 速さ（m/s） */
export const BONE = { high: 3.45, len: 2.55, r: 0.13, arms: 3, wave: 1.25, gate: 1.95 };
/** 軸ごとの、手前の デッキから みた 両はし（m）と ほねの 並ぶ 位置。spin は 走る 人から みて 左まわりを 正と した 回る 速さの 倍率 */
export const SPINES = [
    { from: -0.7, to: 2.55, ribs: [0.6, 1.4, 2.2], spin: 1 },
    { from: 2.75, to: 5.85, ribs: [3, 3.8, 4.6], spin: -1.15 },
];
export const GATES = [-0.7, 2.65, 5.85];
export const WALL_H = 4.2;
export const WALL_DEPTH = 2.4;
const TOWER_H = 10;
export const LADDER_STEP = 0.4;
/** のぼり用と くだり用の ラダーの 間（m） */
const LADDER_GAP = 1.7;
export const SPIDER_STEP = 0.42;
export const SPIDER_HALF = 0.78;
const SPIDER_DROP = 1.4;
/** land は、とびうつって 立つ のぼりの 位置（m） */
export const HILL = { high: 1.8, up: 2.6, flat: 3.4, len: 6, land: 0.5, logs: 12, r: 0.27 };
/** 三角柱の 半分の 長さ・はばと、かいてん軸から みた 頂上と はしの 高さ（m） */
export const PRISM = { half: 2.6, wide: 1.2, top: 0.8, low: -0.2 };
/** 柱から よこに のびる ぼうに、両腕を 上から かぶせて ぶら下がる。arm は ぼうの 長さ、chest は つかまった 足から ぼうまでの 高さ、hold は 柱から つかまった 体までの 距離、lift は 回りはじめる 前の、つかまる 足の デッキからの 高さ、sink は 1周で 下がる 高さ、run は ボタンから ななめ足場の はしまでの 助走、leap は B で とべる はしからの 距離、off は 走る 線から 柱までの 距離、over は 柱から むこうの デッキまでの 距離（m） */
export const DRIVER = { arm: 3.2, r: 0.15, chest: 1.12, hold: 2.43, lift: 0.75, sink: 1.1, run: 6, leap: 0.9, off: 2.1, over: 1.4 };
/** 水ぎわに そって 奥から 手前へ のびる、水の がわへ かたむいた 足場。90° 回った ぼうの よこまで 走れる。line は デッキの はしから 走る 線までの 距離、high と low は 走る 線から 上と 下の へりまでの はば、tilt は かたむき（rad）、from と end は 奥と 手前の はしの z、back は ボタンの 立ち台の 奥の z（m） */
export const BANK = { line: 1.25, high: 1.2, low: 0.6, tilt: 0.42, from: -2.6, end: 2.8, back: -4.2 };
/** デッキから ボタンの 立ち台への まわり道。デッキの はしの turn 手前で 奥へ それ、corner 手前で まがり終える（m） */
export const DETOUR = { turn: 4, corner: 0.9 };
/** thick は かべの あつさ、last は ぜんぶ 重なってから 倒れるまでに 押す 距離（m） */
export const TACKLE = { count: 3, gap: 3.2, thick: 0.73, last: 1.5 };
const TACKLE_CLOSE = TACKLE.gap - TACKLE.thick;
const LIFT_GAP = 2.6;
export const LIFTS = 3;
export const BELT_FROM = 0.9;
const FLY_GAP = 1.9;
const PILLAR_GAP = 2.3;
export const PILLAR_R = 0.34;
export const PIPE = { from: 1.2, step: 1.2, slides: 5 };
export const GRIP_STEP = 0.45;
export const HOLDS = 3;
/** 1つめの ひしがた「D」の 中心から とがった角・広い角までと、奥ゆき */
export const DIAMOND_SHARP = 3.6;
export const DIAMOND_WIDE = 3;
export const DIAMOND_W = 3;
/** 2つめの 十字「X」の、中心から うでの 先までと、うでの 太さの 半分（m） */
export const CROSS = { len: 3.5, half: 1.1 };
const DIAMOND_EDGE = 3.9;
/** 「D」と「X」の 中心の 間。これより 近いと、回る 角どうしが ぶつかる（m） */
const DIAMOND_SPAN = 7.4;
/** ひしがた 1つに つき、むこうの デッキが 低く なる 高さ（m） */
const DIAMOND_DROP = 0.5;
export const TRAMPOLINE_R = 0.8;
/** たかい ところから 下り、dip の わりあいの ところを 底に して、おわりで lift だけ 上る */
const RAILS = [{ from: 2.7, len: 5.5, high: 1.5, low: 0, lift: 0.35, dip: 0.74 }, { from: 10.1, len: 4.5, high: 0.65, low: -0.15, lift: 0.35, dip: 0.66 }];
export const RAIL_COUNT = RAILS.length;
const HOLD_GAP = 0.42;
const LEDGE_GAP = 1.15;

export type Spec =
    | { kind: 'steps'; n: number; hold: number }
    | { kind: 'beam'; len: number; roll: number }
    | { kind: 'swing'; n: number }
    | { kind: 'diamond'; n: number; spin: number }
    | { kind: 'glider' }
    | { kind: 'seesaw' }
    | { kind: 'hill' }
    | { kind: 'screw'; period: number }
    | { kind: 'bones'; period: number }
    | { kind: 'tackle' }
    | { kind: 'swim'; len: number }
    | { kind: 'belt'; len: number }
    | { kind: 'lift' }
    | { kind: 'fly'; n: number }
    | { kind: 'pillar'; n: number }
    | { kind: 'pipe' }
    | { kind: 'board'; n: number }
    | { kind: 'ladder'; n: number; down: number }
    | { kind: 'cliff'; n: number; thin: boolean }
    | { kind: 'spider'; n: number }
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
    steps: 'ななめいた とび', seesaw: 'プリズム シーソー', hill: 'まるたの おか', screw: 'スクリュードライバー', bones: 'フィッシュボーン',
    diamond: 'まわる ひしがた', glider: 'りゅうの すべりわたり', tackle: 'おもかべ たいあたり', wall: 'そそりたつ カーブ',
    beam: 'まるた ころがし', ladder: 'バー とびのぼり', spider: 'りょうかべ つっぱり', swim: 'さかながれ およぎ', belt: 'ぎゃくそう ベルト', lift: 'おもかべ もちあげ',
    fly: 'とびうつり バー', pillar: 'まわる つりばしら', swing: 'ロープ スイング', cliff: 'ゆびさき わたり', pipe: 'パイプ すべり',
    board: 'かべ かけのぼり', climb: 'てっとう つなのぼり',
};

const nameOf = (spec: Spec) => (spec.kind === 'cliff' && spec.thin ? 'ほそい でっぱり' : spec.kind === 'ladder' && spec.down ? 'バー のぼりおり' : NAMES[spec.kind]);

function spanOf(spec: Spec): { before: number; gap: number; after: number; rise: number } {
    switch (spec.kind) {
        case 'steps': return { before: 3, gap: STEP_GAP * (spec.n + 1), after: 3, rise: 0 };
        case 'beam': return { before: 3, gap: spec.len, after: 3, rise: 0 };
        case 'swing': return { before: 4, gap: 2.8 + ropeSpacing * (spec.n - 1) + 3.6, after: 3, rise: 0 };
        case 'diamond': return { before: 3, gap: DIAMOND_EDGE * 2 + DIAMOND_SPAN * (spec.n - 1), after: 3, rise: -DIAMOND_DROP * spec.n };
        case 'glider': return { before: 5, gap: RAILS[1].from + RAILS[1].len + 1.2, after: 3, rise: 0 };
        case 'seesaw': return { before: 4, gap: PRISM.half * 2 + 2.2, after: 0, rise: 0 };
        case 'hill': return { before: 0, gap: HILL.len + 1.6, after: 3, rise: 0 };
        case 'screw': return { before: DETOUR.turn + 1.5, gap: BANK.line + DRIVER.off + DRIVER.over, after: 3.5, rise: 0 };
        case 'bones': return { before: 3, gap: PERCH.gap * (PERCH.rise.length + 1) - PERCH.edge * 2, after: 3, rise: 0 };
        case 'tackle': return { before: 5, gap: TACKLE.gap * TACKLE.count, after: 3, rise: 0 };
        case 'swim': return { before: 4, gap: spec.len, after: 3, rise: 0 };
        case 'belt': return { before: 3, gap: BELT_FROM + spec.len, after: 3, rise: 0 };
        case 'lift': return { before: 3, gap: LIFT_GAP * LIFTS, after: 3, rise: 0 };
        case 'fly': return { before: 4, gap: 2.8 + FLY_GAP * (spec.n - 1), after: 3, rise: 0 };
        case 'pillar': return { before: 4, gap: 3.4 + PILLAR_GAP * (spec.n - 1), after: 3, rise: 0 };
        case 'pipe': return { before: 4, gap: PIPE.from + PIPE.step * PIPE.slides + 1.6, after: 3, rise: 0 };
        case 'board': return { before: 4, gap: 1.6, after: 3, rise: GRIP_STEP * spec.n + 2 };
        case 'ladder': return { before: 4, gap: spec.down ? 3 + LADDER_GAP : 3, after: 3, rise: LADDER_STEP * (spec.n - spec.down) };
        case 'cliff': return { before: 4, gap: 1.6 + ledgeSpan * spec.n - LEDGE_GAP, after: 3, rise: 0 };
        case 'spider': return { before: 4, gap: SPIDER_STEP * spec.n + 1.6, after: 3, rise: -SPIDER_DROP };
        case 'wall': return { before: 11, gap: WALL_DEPTH, after: 3, rise: WALL_H };
        case 'climb': return { before: 4, gap: 1.4, after: 3, rise: TOWER_H };
    }
}

const ropeSpacing = 4.8;
const ledgeSpan = HOLD_GAP * (HOLDS - 1) + LEDGE_GAP;
export const pivotOf = (sec: Section, i: number) => ({ x: sec.start + 2.8 + ropeSpacing * i, y: sec.y + 1.9 + ROPE_LEN });
export const hillHeight = (d: number) => HILL.high * Math.max(0, Math.min(1, d / HILL.up, (HILL.len - d) / (HILL.len - HILL.flat)));
/** 手前から i 本目の まるたの、のぼりくちからの 距離（m） */
export const logOf = (i: number) => HILL.r + ((HILL.len - HILL.r * 2) * i) / (HILL.logs - 1);
export const onHill = (sec: Section, d: number) => ({ x: sec.start + d, y: sec.y + hillHeight(d) });
export const prismOf = (sec: Section) => ({ x: sec.start + 1 + PRISM.half, y: sec.y });
/** 三角柱の 上の 面で、まんなかから 前へ lead 進んだ ところ。tilt は むこう側が 下がる 向きが 正（rad） */
export const onPrism = (sec: Section, lead: number, tilt: number) => {
    const { x, y } = prismOf(sec);
    const high = PRISM.top - ((PRISM.top - PRISM.low) * Math.abs(lead)) / PRISM.half;
    return { x: x + lead * Math.cos(tilt) + high * Math.sin(tilt), y: y - lead * Math.sin(tilt) + high * Math.cos(tilt) };
};
/** 回りはじめる ボタンの 上の 面の まんなか。sink だけ 押しこめる */
export const BUTTON = { sink: 0.06, sec: 0.08 };
export const buttonOf = (sec: Section) => ({ x: sec.start + BANK.line + 0.55, y: sec.y + 1.14, z: BANK.end - DRIVER.run + 0.35 });
export const screwOf = (sec: Section) => ({ x: sec.start + BANK.line + DRIVER.off, y: sec.y + DRIVER.lift, z: 0 });
/** ボタンの 立ち台へ まわりこむ 通り道の z */
export const detourPath = (sec: Section, x: number) => (BANK.end - DRIVER.run) * Math.max(0, Math.min(1, (x - sec.start + DETOUR.turn) / (DETOUR.turn - DETOUR.corner)));
/** 手前から n 番目の 足場の 上。0 番目は ふみだす デッキ、さいごの つぎは むこうの デッキ */
export const perchOf = (sec: Section, n: number) => ({ x: sec.start - PERCH.edge + PERCH.gap * n, y: n > PERCH.rise.length ? sec.endY : sec.y + (PERCH.rise[n - 1] ?? 0) });
/** たいあたりで 体が さいしょの かべに ふれる 位置 */
export const tackleOf = (sec: Section) => sec.start + 1.4;
/** 手前の かべを reach だけ 押した ときに、i 番目の かべが 押されて 動いた 距離（m） */
export const shovedOf = (i: number, reach: number) => Math.max(0, reach - TACKLE_CLOSE * i);
/** n+1 まい 重ねて 押す 区間が おわる、手前の かべを 押した 距離（m） */
export const shoveGoal = (n: number) => (n + 1 < TACKLE.count ? TACKLE_CLOSE * (n + 1) : TACKLE_CLOSE * n + TACKLE.last);
export const liftOf = (sec: Section, i: number) => sec.start + 1.3 + LIFT_GAP * i;
export const cradleOf = (sec: Section, i: number) => ({ x: sec.start + 1.4 + FLY_GAP * i, y: sec.y + REACH + 0.3 + (i % 2) * 0.25 });
export const pillarOf = (sec: Section, i: number) => sec.start + 1.7 + PILLAR_GAP * i;
type Ladder = Section & { kind: 'ladder' };
/** 下から i 番目の 段。sec.n より 先は、くだり用の ラダーを 上から かぞえる */
export const barOf = (sec: Ladder, i: number) => {
    const across = i > sec.n;
    return { x: sec.start + 1.5 + (across ? LADDER_GAP : 0), y: sec.y + REACH + 0.3 + LADDER_STEP * (across ? 2 * sec.n + 1 - i : i) };
};
export const lastBar = (sec: Ladder) => (sec.down ? sec.n + 1 + sec.down : sec.n);
export const holdOf = (sec: Section, i: number) => {
    const ledge = Math.floor(i / HOLDS);
    return { x: sec.start + 0.8 + ledge * ledgeSpan + (i % HOLDS) * HOLD_GAP, y: sec.y + REACH + 0.2 + (ledge % 2) * 0.35 };
};
export const GRIP_Z = 0.24;
/** かべの i 番目の でっぱりの、足場からの 高さ */
export const gripY = (i: number) => 0.3 + GRIP_STEP * (i + 1) + 1.5;
export const plateOf = (sec: Section, i: number) => ({ x: sec.start + STEP_GAP * i, z: i % 2 ? 0.6 : -0.6 });
export const isCross = (i: number) => i % 2 === 1;
export const diamondOf = (sec: Section, i: number) => ({ x: sec.start + DIAMOND_EDGE + DIAMOND_SPAN * i, y: sec.y - (isCross(i) ? 1 : 2.2) });
export const trampolineOf = (sec: Section) => ({ x: sec.start + 1.2, y: sec.y - 0.25 });
/** バーを 握る 手の 通り道 */
export const railOf = (sec: Section, i: number) => {
    const { from, len, high, low, lift, dip } = RAILS[i];
    const x0 = sec.start + from;
    const heightAt = (x: number) => {
        const u = (x - x0) / len;
        const down = Math.min(1, Math.max(0, u / dip));
        const up = Math.max(0, (u - dip) / (1 - dip));
        return sec.y + REACH + high + (low - high) * down ** 2 * (3 - 2 * down) + lift * up ** 2;
    };
    const slopeAt = (x: number) => (heightAt(x + 0.01) - heightAt(x - 0.01)) / 0.02;
    return { x0, y0: heightAt(x0), x1: x0 + len, heightAt, slopeAt };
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
        return { ...spec, name: nameOf(spec), x0, start, end: start + gap, x1: x, y: y - rise, endY: y };
    });
    return { name, time, sections, goalX: x + 2, goalY: y };
}

export const STAGES: Stage[] = [
    build('1st みなもの とりで', 150, [{ kind: 'steps', n: 4, hold: 1.1 }, { kind: 'seesaw' }, { kind: 'hill' }, { kind: 'screw', period: 10.5 }, { kind: 'bones', period: 4.5 }, { kind: 'diamond', n: 2, spin: 0.85 }, { kind: 'glider' }, { kind: 'tackle' }, { kind: 'wall' }], HIGH_DECK_Y),
    build('2nd はがねの かいろう', 120, [{ kind: 'beam', len: 7, roll: 0.7 }, { kind: 'ladder', n: 4, down: 3 }, { kind: 'spider', n: 12 }, { kind: 'swim', len: 8 }, { kind: 'belt', len: 7 }, { kind: 'lift' }], 2.8),
    build('3rd うでだけの たに', 120, [{ kind: 'fly', n: 4 }, { kind: 'pillar', n: 4 }, { kind: 'swing', n: 3 }, { kind: 'cliff', n: 4, thin: false }, { kind: 'cliff', n: 3, thin: true }, { kind: 'pipe' }]),
    build('FINAL てんくうの てっとう', 75, [{ kind: 'board', n: 14 }, { kind: 'ladder', n: 8, down: 0 }, { kind: 'climb' }]),
];
