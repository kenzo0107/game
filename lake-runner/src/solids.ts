import { BELT_FROM, BONE, CROSS, DIAMOND_SHARP, DIAMOND_W, DIAMOND_WIDE, DRIVER, GATES, HILL, PERCH, PRISM, REACH, BANK, DETOUR, SPIDER_HALF, STAGES, TRAMPOLINE_R, diamondOf, isCross, onPrism, perchOf, plateOf, screwOf, trampolineOf } from './course';
import type { Section } from './course';
import { PLATE_SLOPE, diamondClock, diamondTurn, sectionOf, seesawTilt } from './logic';
import type { World } from './logic';

type Vec = [number, number, number];
interface Solid { at: Vec; half: Vec; axis?: 'x' | 'z'; angle?: number; round?: boolean; rhombus?: boolean }

const BODY_R = 0.26;
export const HIP = 0.95;
/** 前か 後ろへ バランスを くずしきった ときの かたむき（rad） */
export const LEAN = 0.6;
const SPREAD = 0.58;
const BOUNCE = 0.25;
const SLIP = 7;
const WEDGED = 0.7;

/** 落ちる 体の かたむき。pivot は 回す 中心の 高さ */
export function leanOf(w: World) {
    const { pose, since, tilt } = w.body;
    if (pose === 'knock') return { pitch: 0, roll: Math.sign(w.vz) * Math.min(1.9, since * 2.6), pivot: 0 };
    if (sectionOf(w)?.kind === 'diamond' && tilt) return { pitch: -Math.sign(tilt) * Math.min(1.1, LEAN + since * 1.6), roll: 0, pivot: HIP };
    return { pitch: -Math.min(1.1, since * 1.6), roll: tilt * (0.6 + since), pivot: HIP };
}

const box = (x0: number, x1: number, y0: number, y1: number, z: number, hz: number): Solid => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, z], half: [(x1 - x0) / 2, (y1 - y0) / 2, hz] });

function solidsIn(sec: Section, w: World): Solid[] {
    const each = (n: number, make: (i: number) => Solid[]) => Array.from({ length: n }, (_, i) => make(i)).flat();
    switch (sec.kind) {
        case 'steps': return each(sec.n, (i) => {
            const { x, z } = plateOf(sec, i + 1);
            const way = Math.sign(z);
            return [
                { at: [x, sec.y - 0.2, z], half: [0.575, 0.08, 0.75], axis: 'x', angle: -way * Math.atan(PLATE_SLOPE) },
                box(x - 0.12, x + 0.12, -1, sec.y - 0.4, z + way * 0.45, 0.12),
            ];
        });
        case 'diamond': return each(sec.n, (i) => {
            const { x, y } = diamondOf(sec, i);
            const angle = diamondTurn(sec, i, diamondClock(w));
            if (isCross(i)) return [angle, angle + Math.PI / 2].map((a): Solid => ({ at: [x, y, 0], half: [CROSS.len, CROSS.half, DIAMOND_W / 2], axis: 'z', angle: a }));
            return [{ at: [x, y, 0], half: [DIAMOND_SHARP, DIAMOND_WIDE, DIAMOND_W / 2], axis: 'z', angle, rhombus: true }];
        });
        case 'seesaw': {
            const slope = Math.atan((PRISM.top - PRISM.low) / PRISM.half);
            const tilt = seesawTilt(w);
            return [-1, 1].map((way): Solid => {
                const { x, y } = onPrism(sec, (way * PRISM.half) / 2, tilt);
                const angle = -way * slope - tilt;
                return { at: [x + 0.1 * Math.sin(angle), y - 0.1 * Math.cos(angle), 0], half: [PRISM.half / 2 / Math.cos(slope), 0.1, PRISM.wide], axis: 'z', angle };
            });
        }
        case 'beam': return [{ at: [(sec.start + sec.end) / 2, sec.y - 0.34, 0], half: [(sec.end - sec.start) / 2, 0.34, 0.34], round: true }];
        case 'glider': {
            const { x, y } = trampolineOf(sec);
            return [box(x - TRAMPOLINE_R, x + TRAMPOLINE_R, y - 0.09, y + 0.09, 0, TRAMPOLINE_R)];
        }
        case 'screw': {
            const { x, y, z } = screwOf(sec);
            return [
                box(x - 0.17, x + 0.17, -1, y + DRIVER.chest + 1.2, z, 0.17),
                box(sec.start - DETOUR.turn + 0.8, sec.start + BANK.line + BANK.low, sec.y - 0.24, sec.y, (BANK.from + BANK.back) / 2, (BANK.from - BANK.back) / 2),
                box(sec.start - DETOUR.turn + 0.8, sec.start, sec.y - 0.24, sec.y, (BANK.from - 1.6) / 2, (-1.6 - BANK.from) / 2),
                // 当たりは かたむけられないので、細い 段に 分けて しゃめんに 近づける
                ...each(6, (i) => {
                    const step = (BANK.high + BANK.low) / 6;
                    const from = step * i - BANK.high;
                    const top = sec.y - (from + step / 2) * Math.tan(BANK.tilt);
                    return [box(sec.start + BANK.line + from, sec.start + BANK.line + from + step, top - 0.24, top, (BANK.from + BANK.end) / 2, (BANK.end - BANK.from) / 2)];
                }),
            ];
        }
        case 'bones': return [
            ...each(PERCH.rise.length, (i) => {
                const { x, y } = perchOf(sec, i + 1);
                return [box(x - PERCH.r, x + PERCH.r, -1, y, 0, PERCH.r)];
            }),
            ...GATES.flatMap((at) => [-1, 1].map((side) => box(sec.start + at - 0.15, sec.start + at + 0.15, -1, sec.y + BONE.high, side * BONE.gate, 0.15))),
        ];
        case 'belt': return [box(sec.start + BELT_FROM, sec.end, sec.y - 0.3, sec.y, 0, 0.7)];
        case 'cliff': return [box(sec.start + 0.1, sec.end - 0.1, sec.y + REACH - 1.7, sec.y + REACH + 1.3, -0.34, 0.08)];
        case 'spider': return [-1, 1].map((side) => box(sec.start + 0.2, sec.end - 0.2, sec.y - 0.5, sec.y + 2.3, side * (SPIDER_HALF + 0.05), 0.03));
        default: return [];
    }
}

function solidsNear(w: World): Solid[] {
    const { sections } = STAGES[w.stage];
    const sec = sections[w.index];
    const before = sections[w.index - 1]?.end ?? -7;
    const next = sections[w.index + 1];
    const deck = (x0: number, x1: number, y: number) => (x1 > x0 ? [box(x0, x1, y - 0.26, y, 0, 1.74)] : []);
    const foot = next?.kind === 'hill' ? [box(next.start, next.start + HILL.up, next.y - 0.7, next.y, 0, 1.55)] : [];
    return [...deck(before, sec.start, sec.y), ...deck(sec.end, sec.x1, sec.endY), ...foot, ...solidsIn(sec, w)];
}

/** めりこみの 深さと、外へ 押す 向き。当たって いなければ null */
function touch(p: Vec, solid: Solid): { depth: number; out: Vec; edge: Vec } | null {
    const { at, half, axis, angle = 0, round, rhombus } = solid;
    const turn = (d: Vec, a: number): Vec => {
        const [c, s] = [Math.cos(a), Math.sin(a)];
        if (axis === 'x') return [d[0], d[1] * c - d[2] * s, d[1] * s + d[2] * c];
        return axis === 'z' ? [d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2]] : d;
    };
    const d = turn([p[0] - at[0], p[1] - at[1], p[2] - at[2]], -angle);
    if (d.some((c, i) => Math.abs(c) >= half[i] + BODY_R)) return null;
    const side = (i: number): Vec => [0, 1, 2].map((j) => (j === i ? (d[i] < 0 ? -1 : 1) : 0)) as Vec;
    const edge = round || half[2] - Math.abs(d[2]) < half[0] - Math.abs(d[0]) ? side(2) : side(0);
    if (round) {
        const far = Math.hypot(d[1], d[2]);
        const depth = half[1] + BODY_R - far;
        return depth > 0 ? { depth, out: far ? [0, d[1] / far, d[2] / far] : [0, 1, 0], edge } : null;
    }
    if (rhombus) {
        const long = Math.hypot(half[0], half[1]);
        const slope: Vec = [((d[0] < 0 ? -1 : 1) * half[1]) / long, ((d[1] < 0 ? -1 : 1) * half[0]) / long, 0];
        const depth = (half[0] * half[1]) / long + BODY_R - (d[0] * slope[0] + d[1] * slope[1]);
        if (depth <= 0) return null;
        const beside = half[2] + BODY_R - Math.abs(d[2]);
        return beside < depth ? { depth: beside, out: side(2), edge } : { depth, out: turn(slope, angle), edge };
    }
    const gap = d.map((c, i) => c - Math.max(-half[i], Math.min(half[i], c))) as Vec;
    const far = Math.hypot(...gap);
    if (far >= BODY_R) return null;
    if (far > 0) return { depth: BODY_R - far, out: turn(gap.map((c) => c / far) as Vec, angle), edge: turn(edge, angle) };
    const room = d.map((c, i) => half[i] - Math.abs(c));
    const i = room.indexOf(Math.min(...room));
    return { depth: room[i] + BODY_R, out: turn(side(i), angle), edge: turn(edge, angle) };
}

/** 落ちて いる 体を 障害物の 外へ 押し出して はね返す。いちばん 強く ぶつかった 速さを 返す */
export function collide(w: World, dt: number): number {
    const { body } = w;
    const { pitch, roll, pivot } = leanOf(w);
    const axis: Vec = [-Math.sin(pitch), Math.cos(pitch) * Math.cos(roll), Math.cos(pitch) * Math.sin(roll)];
    const solids = solidsNear(w);
    let hit = 0;
    for (const part of [-SPREAD, 0, SPREAD]) {
        const along = HIP + part - pivot;
        for (const solid of solids) {
            const found = touch([body.x + axis[0] * along, body.y + pivot + axis[1] * along, body.z + axis[2] * along], solid);
            if (!found) continue;
            const { depth, out, edge } = found;
            body.x += out[0] * depth;
            body.y += out[1] * depth;
            body.z += out[2] * depth;
            const into = -(w.vx * out[0] + w.vy * out[1] + w.vz * out[2]);
            if (into > 0) {
                hit = Math.max(hit, into);
                w.vx += out[0] * into * (1 + BOUNCE);
                w.vy += out[1] * into * (1 + BOUNCE);
                w.vz += out[2] * into * (1 + BOUNCE);
            }
            // 押し返す だけだと 平らな 面の 上で 止まり、水に 落ちずに ミスが 決まらない
            if (out[1] > 0.6) {
                // すきまに 橋の ように はさまると 左右の 押し合いで 動けないので、横へ 逃がす
                const [dx, , dz] = w.pt > WEDGED ? [0, 0, body.z < 0 ? -1 : 1] : edge;
                w.vx += dx * SLIP * dt;
                w.vz += dz * SLIP * dt;
            }
        }
    }
    return hit;
}
