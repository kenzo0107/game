import * as THREE from 'three';
import { BAG_LEN, DIAMOND_SHARP, DIAMOND_W, DIAMOND_WIDE, RAIL_COUNT, REACH, ROPE_LEN, RUNG_GAP, SPIDER_HALF, WALL_DEPTH, WALL_H, TRAMPOLINE_R, bagOf, barOf, diamondOf, HOLDS, holdOf, pivotOf, plateOf, railOf, rungOf, trampolineOf, wallHeight } from './course';
import type { Section, Stage } from './course';
import { PLATE_SLOPE, bagAngle, diamondClock, diamondTurn, hookable, onTrampoline, stageOf, swingAngle } from './logic';
import type { World } from './logic';
import { canvasTexture } from './scenery';

type Updater = (w: World, dt: number) => void;
type Of<K extends Section['kind']> = Section & { kind: K };

const DECK_W = 3.2;
const DARK = 0x272d36;
const RED = 0xd3202c;
const YELLOW = 0xf6c519;
const UP = new THREE.Vector3(0, 1, 0);
const ARCH = 9;

const mat = canvasTexture(256, (ctx, size) => {
    ctx.fillStyle = '#3b424d';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#2a3039';
    ctx.fillRect(0, 0, 5, size);
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 90; i++) ctx.fillRect((i * 67) % size, (i * 131) % size, 3, 3);
});
const hazard = canvasTexture(64, (ctx, size) => {
    ctx.fillStyle = '#f6c519';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#1b1f26';
    for (const x of [-64, 0, 64]) {
        ctx.beginPath();
        ctx.moveTo(x, size);
        ctx.lineTo(x + 32, size);
        ctx.lineTo(x + 96, 0);
        ctx.lineTo(x + 64, 0);
        ctx.fill();
    }
});
const stripes = canvasTexture(64, (ctx, size) => {
    ctx.fillStyle = '#e9ecef';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#d3202c';
    ctx.fillRect(0, 0, size, size / 2);
});

const paint = (color: number, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
const steel = new THREE.MeshStandardMaterial({ color: 0xc3cad2, roughness: 0.4, metalness: 0.35 });
const glow = (color: number) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const ropeMat = paint(0xe8d3a2, 0.95);

export class Course {
    readonly group = new THREE.Group();
    private readonly updaters: Updater[] = [];
    private readonly struts: THREE.Matrix4[] = [];
    private cleared = 0;

    constructor(readonly stage: Stage) {
        let from = -7;
        for (const [i, sec] of stage.sections.entries()) {
            this.deck(from, sec.start, sec.y);
            (this[sec.kind] as (s: Section, i: number) => void)(sec, i);
            from = sec.end;
        }
        this.deck(from, stage.goalX + 4, stage.goalY);
        this.goal();
        this.gantry();
        this.weld();
    }

    update(w: World, dt: number) {
        for (const run of this.updaters) run(w, dt);
        this.cleared = w.status === 'clear' ? this.cleared + dt : 0;
    }

    private add<T extends THREE.Object3D>(object: T, x: number, y: number, z = 0): T {
        object.position.set(x, y, z);
        object.traverse((o) => { o.castShadow = o.receiveShadow = true; });
        this.group.add(object);
        return object;
    }

    private box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z = 0) {
        return this.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material), x, y, z);
    }

    private pole(x: number, bottom: number, top: number, z: number, material: THREE.Material = steel, r = 0.07) {
        return this.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, top - bottom, 10), material), x, (top + bottom) / 2, z);
    }

    private rail(x0: number, x1: number, y: number, z: number, r = 0.05) {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, x1 - x0, 10).rotateZ(Math.PI / 2), steel);
        return this.add(mesh, (x0 + x1) / 2, y, z);
    }

    private strut(a: [number, number, number], b: [number, number, number], r = 0.03) {
        const from = new THREE.Vector3(...a);
        const line = new THREE.Vector3(...b).sub(from);
        const turn = new THREE.Quaternion().setFromUnitVectors(UP, line.clone().normalize());
        this.struts.push(new THREE.Matrix4().compose(from.addScaledVector(line, 0.5), turn, new THREE.Vector3(r, line.length(), r)));
    }

    private truss(a: [number, number, number], b: [number, number, number], size = 0.32) {
        const upright = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) + Math.abs(b[2] - a[2]);
        const alongX = !upright && Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]);
        const h = size / 2;
        const corners = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([p, q]): [number, number, number] => (upright ? [p, 0, q] : alongX ? [0, p, q] : [p, q, 0]));
        const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const parts = Math.max(1, Math.round(len / (size * 1.8)));
        const at = (k: number, c: [number, number, number]): [number, number, number] => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k + c[i]) as [number, number, number];
        for (const [i, corner] of corners.entries()) {
            this.strut(at(0, corner), at(1, corner), 0.028);
            for (let j = 0; j < parts; j++) this.strut(at(j / parts, corners[(i + (j % 2)) % 4]), at((j + 1) / parts, corners[(i + 1 - (j % 2)) % 4]), 0.014);
        }
    }

    private weld() {
        const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), steel, this.struts.length);
        for (const [i, matrix] of this.struts.entries()) mesh.setMatrixAt(i, matrix);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        this.group.add(mesh);
    }

    // 手前がわに 柱を 立てると カメラを ふさぐので、奥だけで 支える
    private gantry() {
        const { sections, goalX, goalY } = this.stage;
        const height = (x: number) => sections.find((sec) => x < sec.end)?.y ?? goalY;
        const back = -3.6;
        for (let x = -5; x < goalX + 4; x += ARCH) {
            const top = height(x) + 6.6;
            this.truss([x, -1, back], [x, top, back]);
            this.truss([x, top, back], [x, top, back + 2.4]);
            if (x + ARCH < goalX + 4 && height(x + ARCH) === height(x)) this.truss([x, top, back], [x + ARCH, top, back]);
            for (const z of [back + 0.9, back + 2]) {
                const lamp = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), paint(DARK)), x, top - 0.36, z);
                const face = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16).rotateX(Math.PI / 2), glow(0xfff6d8));
                face.position.y = -0.16;
                lamp.add(face);
                const beam = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.15, 1.5, 6, 20, 1, true).translate(0, -3.1, 0),
                    new THREE.MeshBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0.035, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
                );
                lamp.add(beam);
            }
        }
    }

    private deck(x0: number, x1: number, y: number) {
        const len = x1 - x0;
        const map = mat.clone();
        map.repeat.set(len / 1.4, 1);
        this.box(len, 0.24, DECK_W, new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), (x0 + x1) / 2, y - 0.12);
        for (const side of [-1, 1]) this.box(len, 0.26, 0.14, paint(RED, 0.5), (x0 + x1) / 2, y - 0.13, side * (DECK_W / 2 + 0.07));
        for (const x of [x0 + 0.14, x1 - 0.14]) {
            const edge = hazard.clone();
            edge.repeat.set(1, 8);
            this.box(0.28, 0.02, DECK_W, new THREE.MeshStandardMaterial({ map: edge, roughness: 0.7 }), x, y + 0.004);
        }
        const posts = y > 4 ? 2 : Math.max(2, Math.round(len / 4) + 1);
        for (let i = 0; i < posts; i++) for (const side of [-1, 1]) this.truss([x0 + 0.3 + ((len - 0.6) * i) / (posts - 1), -1, side * 1.3], [x0 + 0.3 + ((len - 0.6) * i) / (posts - 1), y - 0.25, side * 1.3], 0.26);
    }

    private flag(x: number, y: number, z: number, color: number) {
        this.pole(x, y, y + 2.6, z, steel, 0.035);
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5, 8, 1).translate(0.45, 0, 0), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }));
        this.add(cloth, x, y + 2.3, z);
        this.updaters.push((w) => { cloth.rotation.y = Math.sin(w.t * 2.4 + x) * 0.35; });
    }

    private leap(sec: Of<'leap'>) {
        this.flag(sec.start - 0.3, sec.y, -1.45, RED);
        this.flag(sec.end + 0.3, sec.y, -1.45, YELLOW);
        this.box(1.4, 0.02, DECK_W - 0.2, paint(RED), sec.start - 0.85, sec.y + 0.012);
    }

    private steps(sec: Of<'steps'>) {
        for (let i = 1; i <= sec.n; i++) {
            const { x, z } = plateOf(sec, i);
            const way = Math.sign(z);
            const face = z > 0 ? 0x2c82d8 : 0xef5b4a;
            const plate = this.box(1.15, 0.14, 1.5, paint(DARK, 0.7), x, sec.y - 0.2, z);
            plate.rotation.x = -way * Math.atan(PLATE_SLOPE);
            const surface = new THREE.MeshStandardMaterial({ color: face, emissive: face, roughness: 0.6 });
            const pad = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.02, 1.33), surface);
            pad.position.y = 0.075;
            pad.receiveShadow = true;
            plate.add(pad);
            this.updaters.push((w) => { surface.emissiveIntensity = stageOf(w).sections[w.index] === sec && w.n === i ? 0.75 : 0.12; });
            this.truss([x, -1, z + way * 0.45], [x, sec.y - 0.15, z + way * 0.45], 0.24);
            this.strut([x, -1, z - way * 0.4], [x, sec.y - 0.6, z - way * 0.4], 0.05);
        }
    }

    private beam(sec: Of<'beam'>) {
        const map = stripes.clone();
        map.repeat.set(1, 7);
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, sec.end - sec.start - 0.1, 24).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
        this.add(log, (sec.start + sec.end) / 2, sec.y - 0.34);
        for (const x of [sec.start + 0.02, sec.end - 0.02]) this.box(0.12, 0.9, 1, steel, x, sec.y - 0.6);
        this.updaters.push((w) => { if (stageOf(w).sections[w.index] === sec && w.phase === 'cross') log.rotation.x = w.body.tilt * 1.6; });
    }

    private swing(sec: Of<'swing'>) {
        const top = pivotOf(sec, 0).y + 0.12;
        const posts = [sec.start - 0.5, sec.end + 0.5];
        for (const x of posts) for (const side of [-1, 1]) this.pole(x, sec.y, top, side * 1.45, paint(RED), 0.1);
        for (const x of posts) this.box(0.18, 0.18, 3.1, paint(RED), x, top);
        this.box(posts[1] - posts[0], 0.2, 0.2, steel, (posts[0] + posts[1]) / 2, top);
        for (let i = 0; i < sec.n; i++) {
            const rope = new THREE.Group();
            rope.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, ROPE_LEN + 0.7, 8).translate(0, -(ROPE_LEN + 0.7) / 2, 0), ropeMat));
            rope.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8).translate(0, -ROPE_LEN - 0.7, 0), paint(RED)));
            const pivot = pivotOf(sec, i);
            this.add(rope, pivot.x, pivot.y);
            this.updaters.push((w, dt) => {
                const here = stageOf(w).sections[w.index] === sec && w.n === i;
                if (here && w.phase === 'hang') {
                    rope.rotation.z = swingAngle(w);
                    return;
                }
                const coming = here && w.arc?.then === 'hang';
                const goal = coming ? -0.45 : 0.06 * Math.sin(w.t * 1.7 + i);
                rope.rotation.z += (goal - rope.rotation.z) * Math.min(1, dt * (coming ? 9 : 2));
            });
        }
    }

    private diamond(sec: Of<'diamond'>) {
        const slab = (scale: number, depth: number, material: THREE.Material | THREE.Material[]) => {
            const [a, b] = [DIAMOND_SHARP * scale, DIAMOND_WIDE * scale];
            const shape = new THREE.Shape().moveTo(a, 0).lineTo(0, b).lineTo(-a, 0).lineTo(0, -b);
            return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), material);
        };
        const edge = Math.hypot(DIAMOND_SHARP, DIAMOND_WIDE);
        const slope = Math.atan2(DIAMOND_WIDE, DIAMOND_SHARP);
        for (let i = 0; i < sec.n; i++) {
            const { x, y } = diamondOf(sec, i);
            const block = new THREE.Group();
            block.add(slab(1, DIAMOND_W, [paint(0xf2f4f7), paint(YELLOW, 0.55)]));
            block.add(slab(0.78, DIAMOND_W + 0.03, paint(i ? 0x2c82d8 : RED, 0.55)));
            block.add(slab(0.4, DIAMOND_W + 0.06, paint(0xf2f4f7)));
            const [sharp, wide] = [glow(0xff3b30), glow(0x35d27f)];
            for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const [k, material] of [[0.11, sharp], [0.89, wide]] as const) {
                const strip = new THREE.Mesh(new THREE.BoxGeometry(edge * 0.2, 0.05, DIAMOND_W + 0.05), material);
                strip.position.set(sx * DIAMOND_SHARP * (1 - k), sy * DIAMOND_WIDE * k, 0);
                strip.rotation.z = -sx * sy * slope;
                block.add(strip);
            }
            block.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, DIAMOND_W + 0.8, 20).rotateX(Math.PI / 2), steel));
            this.add(block, x, y);
            // 手前がわの 柱は ひしがたの 形を かくすので、奥だけで 支える
            this.truss([x, -1, -DIAMOND_W / 2 - 0.3], [x, y + 0.1, -DIAMOND_W / 2 - 0.3], 0.6);
            this.updaters.push((w) => { block.rotation.z = diamondTurn(sec, i, diamondClock(w)); });
        }
    }

    private glider(sec: Of<'glider'>) {
        const at = trampolineOf(sec);
        this.add(new THREE.Mesh(new THREE.TorusGeometry(TRAMPOLINE_R, 0.09, 12, 40).rotateX(Math.PI / 2), paint(RED, 0.5)), at.x, at.y);
        for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.pole(at.x + dx * 0.56, -1, at.y, dz * 0.56, steel, 0.05);
        const bed = this.add(new THREE.Mesh(new THREE.CircleGeometry(TRAMPOLINE_R - 0.04, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3d7bd9, roughness: 0.8, side: THREE.DoubleSide, flatShading: true })), at.x, at.y);
        const middle = bed.geometry.getAttribute('position');
        this.updaters.push((w) => {
            const on = stageOf(w).sections[w.index] === sec && onTrampoline(w);
            middle.setY(0, on ? Math.min(0, w.body.y - at.y) : middle.getY(0) * 0.8);
            middle.needsUpdate = true;
        });
        for (let i = 0; i < RAIL_COUNT; i++) {
            const { x0, y0, x1, y1 } = railOf(sec, i);
            const slope = (y1 - y0) / (x1 - x0);
            const top = (x: number) => y0 + slope * (x - x0) + 0.62;
            const [from, to] = [x0 - 0.35, x1 + 0.35];
            const beam = this.box(Math.hypot(to - from, top(to) - top(from)), 0.14, 0.14, paint(RED, 0.4), (from + to) / 2, (top(from) + top(to)) / 2);
            beam.rotation.z = Math.atan(slope);
            for (const x of [from, to]) {
                this.box(0.16, 0.34, 0.24, paint(YELLOW), x, top(x));
                this.truss([x, -1, -1.9], [x, top(x) + 0.35, -1.9], 0.28);
                this.truss([x, top(x) + 0.3, -1.9], [x, top(x) + 0.3, 0.1], 0.22);
            }
            const trolley = new THREE.Group();
            const part = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number, z = 0) => {
                const mesh = new THREE.Mesh(geometry, material);
                mesh.position.set(0, y, z);
                trolley.add(mesh);
            };
            part(new THREE.BoxGeometry(0.34, 0.2, 0.26), paint(DARK), 0.6);
            for (const side of [-1, 1]) part(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 8), steel, 0.27, side * 0.1);
            part(new THREE.CylinderGeometry(0.034, 0.034, 0.84, 12).rotateX(Math.PI / 2), paint(YELLOW, 0.3), 0);
            this.add(trolley, x0, y0);
            this.updaters.push((w, dt) => {
                const index = this.stage.sections.indexOf(sec);
                const here = w.index === index;
                let { x } = trolley.position;
                if (w.index > index || (here && w.n > i)) x += (x1 - x) * Math.min(1, dt * 6);
                else if (here && w.n === i && w.phase === 'hang') x = w.body.x;
                else if (!here || w.n < i || w.phase !== 'falling') x = x0;
                trolley.position.set(x, y0 + slope * (x - x0), 0);
            });
        }
    }

    private bars(sec: Of<'bars'>) {
        const first = rungOf(sec, 0);
        const x0 = sec.start - 0.5;
        const x1 = sec.end + 0.5;
        for (const side of [-1, 1]) {
            this.rail(x0, x1, first.y, side * 0.62);
            for (const x of [x0, x1]) this.pole(x, sec.y, first.y + 0.05, side * 0.62, paint(DARK), 0.08);
        }
        for (let i = 0; i < sec.n; i++) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.24, 10).rotateX(Math.PI / 2), paint(i % 2 ? RED : YELLOW, 0.35));
            this.add(bar, first.x + RUNG_GAP * i, first.y);
        }
    }

    private ladder(sec: Of<'ladder'>) {
        const { x, y } = barOf(sec, 0);
        const top = barOf(sec, sec.n).y + 0.5;
        const hooks = Array.from({ length: sec.n + 1 }, () => paint(YELLOW));
        for (const side of [-1, 1]) {
            this.truss([x + 0.25, -1, side * 0.78], [x + 0.25, top, side * 0.78], 0.22);
            for (let i = 0; i <= sec.n; i++) {
                const hook = this.box(0.3, 0.05, 0.1, hooks[i], x + 0.03, barOf(sec, i).y - 0.07, side * 0.62);
                hook.rotation.z = -0.35;
            }
        }
        this.box(0.2, 0.2, 1.8, paint(RED), x + 0.25, top);
        const bar = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 12).rotateX(Math.PI / 2), paint(RED, 0.3)), x, y);
        this.updaters.push((w) => {
            const here = stageOf(w).sections[w.index] === sec;
            for (const [i, hook] of hooks.entries()) hook.emissive.setHex(here && hookable(w) && i === w.n + 1 ? 0x2fe08a : 0);
            if (here && w.body.pose === 'ladder') bar.position.set(x - w.apart, w.body.y + REACH, 0);
            else if (!here || w.phase === 'approach') bar.position.set(x, barOf(sec, w.index > this.stage.sections.indexOf(sec) ? sec.n : 0).y, 0);
        });
    }

    private cliff(sec: Of<'cliff'>) {
        const x0 = sec.start + 0.1;
        const x1 = sec.end - 0.1;
        const y = sec.y + REACH;
        this.box(x1 - x0, 3, 0.16, paint(0x4a525e, 0.8), (x0 + x1) / 2, y - 0.2, -0.34);
        for (const edge of [y + 1.36, y - 1.76]) this.box(x1 - x0, 0.12, 0.24, paint(RED), (x0 + x1) / 2, edge, -0.34);
        for (const x of [x0, (x0 + x1) / 2, x1]) this.truss([x, -1, -0.6], [x, y + 1.4, -0.6], 0.26);
        for (let i = 0; i < sec.n; i++) {
            const a = holdOf(sec, i * HOLDS);
            const b = holdOf(sec, i * HOLDS + HOLDS - 1);
            this.box(b.x - a.x + 0.66, 0.07, 0.1, paint(YELLOW, 0.6), (a.x + b.x) / 2, a.y - 0.05, -0.21);
        }
    }

    private spider(sec: Of<'spider'>) {
        const x0 = sec.start + 0.2;
        const x1 = sec.end - 0.2;
        const low = sec.y - 0.5;
        const high = sec.up ? sec.endY + 0.4 : sec.y + 2.3;
        const glass = new THREE.MeshStandardMaterial({ color: 0x9fd0ff, roughness: 0.15, transparent: true, opacity: 0.26, depthWrite: false });
        for (const side of [-1, 1]) {
            const z = side * (SPIDER_HALF + 0.05);
            this.box(x1 - x0, high - low, 0.06, glass, (x0 + x1) / 2, (high + low) / 2, z).castShadow = false;
            for (const x of [x0, x1]) this.truss([x, -1, z + side * 0.16], [x, high, z + side * 0.16], 0.2);
            for (const y of [low, high]) this.box(x1 - x0, 0.1, 0.14, paint(RED), (x0 + x1) / 2, y, z);
            if (sec.up) for (let y = low + 2; y < high - 1; y += 2) this.box(x1 - x0, 0.05, 0.1, paint(YELLOW), (x0 + x1) / 2, y, z);
        }
    }

    private bags(sec: Of<'bags'>) {
        this.box(sec.end - sec.start, 0.2, 0.9, paint(DARK), (sec.start + sec.end) / 2, sec.y - 0.1);
        for (let i = 1; i < sec.n; i++) this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.2, 24), paint(YELLOW)), sec.start + ((sec.end - sec.start) * i) / sec.n, sec.y - 0.095);
        for (let i = 0; i < sec.n; i++) {
            const at = bagOf(sec, i);
            for (const side of [-1, 1]) this.pole(at.x, -1, at.y + 0.1, side * 3.6, paint(DARK), 0.1);
            this.box(0.18, 0.18, 7.3, paint(DARK), at.x, at.y + 0.1);
            const bag = new THREE.Group();
            bag.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, BAG_LEN - 0.7, 6).translate(0, -(BAG_LEN - 0.7) / 2, 0), steel));
            bag.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.85, 6, 20).translate(0, -BAG_LEN, 0), paint(RED, 0.5)));
            bag.add(new THREE.Mesh(new THREE.CylinderGeometry(0.368, 0.368, 0.2, 24).translate(0, -BAG_LEN, 0), paint(0xffffff)));
            this.add(bag, at.x, at.y);
            this.updaters.push((w) => { bag.rotation.x = -bagAngle(sec, i, w.t); });
        }
    }

    private wall(sec: Of<'wall'>) {
        const shape = new THREE.Shape().moveTo(0, -0.2);
        for (let i = 0; i <= 28; i++) shape.lineTo((i / 28) * WALL_DEPTH, wallHeight((i / 28) * WALL_DEPTH));
        shape.lineTo(WALL_DEPTH, -0.2);
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: DECK_W, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -DECK_W / 2);
        this.add(new THREE.Mesh(geometry, [paint(DARK), paint(0xf5f1e6, 0.5)]), sec.start, sec.y);
        this.box(0.14, 0.14, DECK_W, paint(YELLOW), sec.end + 0.02, sec.y + WALL_H - 0.06);
        this.box(1.8, 0.02, DECK_W - 0.3, paint(0xffffff), sec.start - 0.9, sec.y + 0.012);
        this.pole(sec.end + 0.3, -1, sec.y + WALL_H - 0.2, 0, paint(DARK), 0.3);
    }

    private climb(sec: Of<'climb'>) {
        const x = sec.start + 0.65;
        const top = sec.endY + REACH + 0.6;
        this.pole(x, sec.y - 1, top, 0, ropeMat, 0.045);
        const far = sec.end + 3;
        for (const side of [-1, 1]) {
            for (const at of [sec.end + 0.3, far]) this.truss([at, -1, side * 1.45], [at, at === far ? sec.endY - 0.2 : top, side * 1.45], 0.34);
            for (let y = sec.y; y < sec.endY - 1; y += 2.4) {
                this.strut([sec.end + 0.3, y, side * 1.45], [far, y + 2.4, side * 1.45], 0.045);
                this.strut([far, y, side * 1.45], [sec.end + 0.3, y + 2.4, side * 1.45], 0.045);
            }
        }
        for (let y = sec.y; y < sec.endY - 1; y += 2.4) this.box(0.1, 0.1, 2.9, glow(0xff3b3b), sec.end + 0.3, y + 1.2);
        this.box(0.2, 0.2, 3.1, paint(RED), sec.end + 0.3, top);
        this.box(1.2, 0.16, 0.16, paint(RED), sec.end - 0.15, top);
    }

    private goal() {
        const { goalX, goalY } = this.stage;
        const x = goalX + 0.75;
        this.box(0.42, 0.95, 0.42, paint(DARK), x, goalY + 0.475);
        this.box(0.52, 0.06, 0.52, paint(YELLOW), x, goalY + 0.97);
        const button = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: RED, emissive: 0xff2020, emissiveIntensity: 0.5, roughness: 0.3 })), x, goalY + 1);
        const jets = [-1, 1].map((side) => {
            const jet = new THREE.Mesh(new THREE.ConeGeometry(0.5, 4, 20, 1, true).rotateX(Math.PI).translate(0, 2, 0), new THREE.MeshBasicMaterial({ color: 0xe8f0ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
            this.group.add(jet);
            jet.position.set(goalX + 2.4, goalY, side * 1.35);
            return jet;
        });
        this.truss([goalX + 3, goalY, -1.4], [goalX + 3, goalY + 3.6, -1.4]);
        this.truss([goalX + 3, goalY, 1.4], [goalX + 3, goalY + 3.6, 1.4]);
        this.truss([goalX + 3, goalY + 3.6, -1.4], [goalX + 3, goalY + 3.6, 1.4]);
        this.updaters.push((w) => {
            const t = this.cleared;
            button.scale.y = t > 0 ? 0.45 : 1;
            button.material.emissiveIntensity = t > 0 ? 2 + 2 * Math.sin(t * 22) : 0.5 + 0.3 * Math.sin(w.t * 5);
            for (const [i, jet] of jets.entries()) {
                jet.visible = t > 0;
                jet.scale.set(1 + 0.15 * Math.sin(t * 31 + i), Math.min(1, t * 5) * (0.9 + 0.1 * Math.sin(t * 43)), 1);
            }
        });
    }
}
