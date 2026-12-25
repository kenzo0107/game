import * as THREE from 'three';
import { BELT_FROM, BONE, BUTTON, CROSS, DIAMOND_SHARP, DIAMOND_W, DIAMOND_WIDE, DRIVER, GATES, GRIP_Z, HILL, HOLDS, LIFTS, PERCH, PILLAR_R, PIPE, PRISM, RAIL_COUNT, REACH, ROPE_LEN, BANK, DETOUR, SPIDER_HALF, SPINES, HOIST, TRAMPOLINE_R, WALL_DEPTH, WALL_H, barOf, lastBar, buttonOf, cradleOf, diamondOf, gripY, hillHeight, hoistOf, holdOf, isCross, logOf, liftOf, perchOf, pillarOf, pivotOf, plateOf, prismOf, railOf, screwOf, trampolineOf, wallHeight } from './course';
import type { Section, Stage } from './course';
import { PLATE_SLOPE, barLean, beltSpeed, boneAngle, boneTwist, diamondClock, diamondTurn, hookable, onTrampoline, pillarSpin, promptOf, screwAt, screwSunk, screwTurn, seesawTilt, stageOf, swingAngle } from './logic';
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
const grooves = canvasTexture(128, (ctx, size) => {
    ctx.fillStyle = '#1d2026';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#f6c519';
    for (let i = 0; i < 4; i++) ctx.fillRect((i * size) / 4, 0, size / 16, size);
});
const rings = canvasTexture(128, (ctx, size) => {
    for (const [i, k] of [1, 0.78, 0.56, 0.34, 0.14].entries()) {
        ctx.fillStyle = i % 2 ? '#1d2026' : '#b6e02c';
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, (size / 2) * k, 0, Math.PI * 2);
        ctx.fill();
    }
});
const candy = canvasTexture(256, (ctx, size) => {
    ctx.fillStyle = '#d5dbe2';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#d3202c';
    for (let i = 0; i < 6; i++) ctx.fillRect((i * size) / 6, 0, size / 18, size);
});
const planks = canvasTexture(256, (ctx, size) => {
    ctx.fillStyle = '#d9a866';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(120,72,24,.18)';
    for (let i = 0; i < 40; i++) ctx.fillRect(0, (i * 47) % size, size, 1 + (i % 3));
    ctx.fillStyle = '#8a5a2a';
    for (const y of [0, size / 2]) ctx.fillRect(0, y, size, 4);
    ctx.fillRect(size / 2, 0, 3, size);
});
const weightFace = (kg: number) => canvasTexture(256, (ctx, size) => {
    ctx.fillStyle = '#6e7885';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#4b535e';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, size - 24, size - 24);
    ctx.fillStyle = '#f6c519';
    ctx.font = `900 ${size * 0.5}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(kg), size / 2, size * 0.45);
    ctx.font = `900 ${size * 0.16}px sans-serif`;
    ctx.fillText('kg', size / 2, size * 0.78);
});

const paint = (color: number, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
/** すべりわたりの はしごレールの、まん中から 左右への はなれと、はばの 半分（m） */
const RAIL = { z: 0.46, half: 0.12 };
const steel = new THREE.MeshStandardMaterial({ color: 0xc3cad2, roughness: 0.4, metalness: 0.35 });
const glow = (color: number) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const ropeMat = paint(0xe8d3a2, 0.95);

const CLOTH = { yellow: 0xf2e01c, green: 0x43b53a, deep: 0x0d5a43, black: 0x0c2a26, white: 0xf4f8ee };
type Dye = keyof typeof CLOTH;
type Facet = [Dye, ...THREE.Vector2[]];
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
const p2 = (x: number, y: number) => new THREE.Vector2(x, y);

/** ぬのの もようを、うしろの ものほど 手前に 重ねた 1まいの 面に する */
function facetGeometry(facets: Facet[]): THREE.BufferGeometry {
    const at: number[] = [];
    const dye: number[] = [];
    facets.forEach(([name, ...points], layer) => {
        const { r, g, b } = new THREE.Color(CLOTH[name]);
        const ring = THREE.ShapeUtils.isClockWise(points) ? [...points].reverse() : points;
        for (let k = 1; k < ring.length - 1; k++) for (const { x, y } of [ring[0], ring[k], ring[k + 1]]) {
            at.push(x, y, 0.01 + layer * 0.0015);
            dye.push(r, g, b);
        }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(dye, 3));
    geometry.computeVertexNormals();
    return geometry;
}

const diamondCorners = (scale: number) => [p2(DIAMOND_SHARP, 0), p2(0, DIAMOND_WIDE), p2(-DIAMOND_SHARP, 0), p2(0, -DIAMOND_WIDE)].map((p) => p.multiplyScalar(scale));

function diamondFacets(): THREE.BufferGeometry {
    const corner = (k: number, scale: number) => diamondCorners(scale)[k % 4];
    const between = (k: number, scale: number, t = 0.5) => corner(k, scale).lerp(corner(k + 1, scale), t);
    const band = (k: number, outer: number, inner: number) => [corner(k, outer), corner(k + 1, outer), corner(k + 1, inner), corner(k, inner)];
    const facets = [0, 1, 2, 3].flatMap((k): Facet[] => {
        const [main, other]: Dye[] = k % 2 ? ['green', 'yellow'] : ['yellow', 'green'];
        return [
            [main, corner(k, 1), corner(k + 1, 1), p2(0, 0)],
            [k % 2 ? 'deep' : 'green', corner(k, 1), between(k, 1, 0.55), corner(k + 1, 0.84)],
            [other, corner(k + 1, 1), between(k, 1, 0.86), corner(k + 1, 0.84)],
            k % 2 ? ['black', ...band(k, 0.8, 0.69)] : ['white', ...band(k, 0.77, 0.72)],
            [other, ...band(k, 0.64, 0.56)],
            ['deep', ...band(k, 0.48, 0.28)],
            [other, corner(k, 0.48), corner(k + 1, 0.48), between(k, 0.32)],
            ['yellow', corner(k, 0.28), between(k, 0.28), p2(0, 0)],
            ['green', between(k, 0.28), corner(k + 1, 0.28), p2(0, 0)],
        ];
    });
    return facetGeometry(facets);
}

const spun = (k: number, points: THREE.Vector2[]) => points.map((p) => p.rotateAround(p2(0, 0), (k * Math.PI) / 2));

function crossOutline(): THREE.Vector2[] {
    const { len, half } = CROSS;
    return [0, 1, 2, 3].flatMap((k) => spun(k, [p2(len, -half), p2(len, half), p2(half, half)]));
}

function crossFacets(): THREE.BufferGeometry {
    const { len, half } = CROSS;
    const gem = (scale: number) => [p2(2.45 + 0.95 * scale, 0), p2(2.45, 0.62 * scale), p2(2.45 - 0.95 * scale, 0), p2(2.45, -0.62 * scale)];
    const arms = [0, 1, 2, 3].flatMap((k): Facet[] => {
        const facet = (dye: Dye, ...points: THREE.Vector2[]): Facet => [dye, ...spun(k, points)];
        const [right, , left] = gem(0.62);
        return [
            facet('green', p2(half, -half), p2(len, -half), p2(len, half), p2(half, half)),
            facet('yellow', p2(half, half), p2(len, half), p2(2.45, 0)),
            facet('yellow', p2(len, -half), p2(len, 0.1), p2(2.2, -0.2)),
            facet('deep', p2(half, half), p2(2.3, half), p2(1.6, 0.3)),
            facet('deep', p2(half, -half), p2(2, -half), p2(1.5, -0.1)),
            facet('white', ...gem(1)),
            facet('green', ...gem(0.62)),
            facet('yellow', right, p2(2.45, 0.38), left),
            facet('deep', ...gem(0.25)),
            facet('green', p2(half, -half), p2(half, half), p2(0, 0)),
            facet('white', p2(half, half), p2(half + 0.45, half * 0.35), p2(half * 0.55, half * 0.35)),
            facet('yellow', p2(0.95, 0), p2(0.67, 0.67), p2(0, 0)),
            facet('deep', p2(half, -half), p2(half, 0), p2(0.67, -0.67)),
        ];
    });
    return facetGeometry(arms);
}

/** うでの 横を まく くろい おびと、うでの またの くろい クッション。登る 面の 高さを 変えないよう うすく はる */
function crossPads(): THREE.Object3D[] {
    const { len, half } = CROSS;
    const pads: [from: number, to: number][] = [[half, half + 0.75], [2.55, 2.8]];
    return [0, 1, 2, 3].map((k) => {
        const arm = new THREE.Group();
        arm.rotation.z = (k * Math.PI) / 2;
        for (const side of [-1, 1]) for (const [from, to] of pads) {
            const pad = new THREE.Mesh(new THREE.BoxGeometry(to - from, 0.04, DIAMOND_W), paint(CLOTH.black, 0.85));
            pad.position.set((from + to) / 2, side * half, 0);
            arm.add(pad);
        }
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.04, half * 2, DIAMOND_W), paint(CLOTH.black, 0.85));
        tip.position.x = len;
        arm.add(tip);
        return arm;
    });
}

export class Course {
    readonly group = new THREE.Group();
    private readonly updaters: Updater[] = [];
    private readonly struts: THREE.Matrix4[] = [];
    private cleared = 0;

    constructor(readonly stage: Stage) {
        let from = -7;
        for (const [i, sec] of stage.sections.entries()) {
            if (sec.start > from) this.deck(from, sec.start, sec.y);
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

    private box(w: number, h: number, d: number, material: THREE.Material | THREE.Material[], x: number, y: number, z = 0) {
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
        // スクリュードライバーは ボタンの 立ち台が 奥へ はりだすので、ほかと 同じ 列に 立てると 塔が 台を つきぬける
        const footOf = (x: number) => (sections.some((sec) => sec.kind === 'screw' && x > sec.start - DETOUR.turn && x < sec.start + BANK.line + BANK.low + 0.5) ? BANK.back - 0.6 : back);
        for (let x = -5; x < goalX + 4; x += ARCH) {
            const top = height(x) + 6.6;
            this.truss([x, -1, footOf(x)], [x, top, footOf(x)]);
            this.truss([x, top, footOf(x)], [x, top, back + 2.4]);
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

    private floor(sec: Section) {
        const map = mat.clone();
        map.repeat.set((sec.end - sec.start) / 1.4, 1);
        this.box(sec.end - sec.start, 0.24, DECK_W, new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), (sec.start + sec.end) / 2, sec.y - 0.13);
    }

    private here(w: World, sec: Section) {
        return stageOf(w).sections[w.index] === sec;
    }

    private past(w: World, sec: Section, i: number) {
        const index = this.stage.sections.indexOf(sec);
        return w.index > index || (w.index === index && w.n > i);
    }

    private seesaw(sec: Of<'seesaw'>) {
        const { x, y } = prismOf(sec);
        const { half, wide, top, low } = PRISM;
        const shape = new THREE.Shape().moveTo(-half, low - 0.12);
        for (const [px, py] of [[-half, low], [0, top], [half, low], [half, low - 0.12]]) shape.lineTo(px, py);
        const prism = new THREE.Group();
        const body = new THREE.ExtrudeGeometry(shape, { depth: wide * 2, bevelEnabled: false }).translate(0, 0, -wide);
        prism.add(new THREE.Mesh(body, paint(RED, 0.45)));
        const slope = Math.atan((top - low) / half);
        const long = Math.hypot(half, top - low);
        for (const way of [-1, 1]) {
            const map = mat.clone();
            map.repeat.set(long / 1.4, 1);
            const face = new THREE.Mesh(new THREE.BoxGeometry(long - 0.1, 0.02, wide * 2 - 0.3), new THREE.MeshStandardMaterial({ map, color: way < 0 ? 0xffffff : 0x9cc4ff, roughness: 0.9 }));
            face.position.set((way * half) / 2, (top + low) / 2, 0);
            face.rotation.z = -way * slope;
            prism.add(face);
        }
        prism.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, wide * 2), glow(YELLOW)).translateY(top));
        prism.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, wide * 2 + 0.9, 18).rotateX(Math.PI / 2), steel));
        this.add(prism, x, y);
        for (const z of [-1, 1].map((side) => side * (wide + 0.3))) {
            for (const foot of [-0.9, 0.9]) this.strut([x + foot, -1, z], [x, y, z], 0.07);
            this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 20).rotateX(Math.PI / 2), paint(YELLOW, 0.4)), x, y, z);
        }
        let tilt = 0;
        this.updaters.push((w, dt) => {
            const loaded = this.here(w, sec) && (['near', 'far', 'edge', 'falling'].includes(w.phase) || w.arc?.then === 'drown');
            tilt = loaded ? seesawTilt(w) : tilt * Math.exp(-dt * 3);
            prism.rotation.z = -tilt;
        });
    }

    private hill(sec: Of<'hill'>) {
        const { r } = HILL;
        const shape = new THREE.Shape().moveTo(0, -0.7);
        for (const d of [0, HILL.up, HILL.flat, HILL.len]) shape.lineTo(d, hillHeight(d) - r);
        shape.lineTo(HILL.len, -0.7);
        const side = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
        for (const z of [-1.5, 1.42]) this.add(new THREE.Mesh(side.clone(), paint(0x8d97a3, 0.5)), sec.start, sec.y, z);
        side.dispose();
        for (const x of [0.3, HILL.up, HILL.flat, HILL.len - 0.3]) this.truss([sec.start + x, -1, -1.2], [sec.start + x, sec.y - 0.6, -1.2], 0.26);
        const logs = Array.from({ length: HILL.logs }, (_, i) => {
            const d = logOf(i);
            const cap = new THREE.MeshStandardMaterial({ map: rings.clone(), roughness: 0.6 });
            const log = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 3.1, 20).rotateX(Math.PI / 2), [new THREE.MeshStandardMaterial({ map: grooves.clone(), roughness: 0.7 }), cap, cap]);
            return this.add(log, sec.start + d, sec.y + hillHeight(d) - r);
        });
        this.updaters.push((w, dt) => {
            const here = this.here(w, sec);
            const ridden = w.phase === 'up' ? 5 : ['down', 'scoot', 'crouch'].includes(w.phase) ? 0 : 0.8;
            for (const log of logs) log.rotation.z += dt * (here && Math.abs(log.position.x - w.body.x) < 0.9 ? ridden : 0.8);
        });
    }

    private screw(sec: Of<'screw'>) {
        const { x, y, z } = screwOf(sec);
        const index = this.stage.sections.indexOf(sec);
        const bar = y + DRIVER.chest;
        const top = bar + 1.2;
        const map = candy.clone();
        this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, top + 1, 24), new THREE.MeshStandardMaterial({ map, roughness: 0.4 })), x, (top - 1) / 2, z);
        const rotor = new THREE.Group();
        rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 24), paint(DARK, 0.4)));
        rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(DRIVER.r, DRIVER.r, DRIVER.arm, 20).rotateZ(Math.PI / 2).translate(-DRIVER.arm / 2, 0, 0), paint(YELLOW, 0.45)));
        rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(DRIVER.r + 0.04, DRIVER.r + 0.04, 0.1, 20).rotateZ(Math.PI / 2).translate(-DRIVER.arm, 0, 0), paint(RED, 0.4)));
        this.add(rotor, x, bar, z);

        const floor = (w: number, d: number, h: number, at: [number, number, number]) => {
            const map = mat.clone();
            map.repeat.set(w / 1.4, d / DECK_W);
            return this.box(w, h, d, new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), ...at);
        };
        const [near, far, low] = [sec.start - DETOUR.turn + 0.8, sec.start, sec.start + BANK.line + BANK.low];
        floor(low - near, BANK.from - BANK.back, 0.24, [(near + low) / 2, sec.y - 0.12, (BANK.from + BANK.back) / 2]);
        floor(far - near, -DECK_W / 2 - BANK.from, 0.24, [(near + far) / 2, sec.y - 0.12, (BANK.from - DECK_W / 2) / 2]);
        for (const at of [near + 0.3, far - 0.3, low - 0.3]) this.truss([at, -1, BANK.back + 0.3], [at, sec.y - 0.25, BANK.back + 0.3], 0.26);

        const long = BANK.end - BANK.from;
        const wide = (BANK.high + BANK.low) / Math.cos(BANK.tilt);
        const slope = new THREE.Group();
        const plate = (w: number, h: number, d: number, material: THREE.Material, px: number, py: number) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
            mesh.position.set(px, py, 0);
            mesh.castShadow = mesh.receiveShadow = true;
            slope.add(mesh);
        };
        const cover = mat.clone();
        cover.repeat.set(wide / 1.4, long / DECK_W);
        const center = (BANK.low - BANK.high) / 2 / Math.cos(BANK.tilt);
        plate(wide, 0.2, long, new THREE.MeshStandardMaterial({ map: cover, roughness: 0.9 }), center, -0.1);
        for (const way of [-1, 1]) plate(0.1, 0.24, long + 0.02, paint(RED, 0.5), center + (way * wide) / 2, -0.1);
        slope.rotation.z = -BANK.tilt;
        this.add(slope, sec.start + BANK.line, sec.y, (BANK.from + BANK.end) / 2);
        for (const at of [BANK.from + 0.3, 0, BANK.end - 0.3]) {
            for (const side of [0.2 - BANK.high, BANK.low - 0.2]) this.truss([sec.start + BANK.line + side, -1, at], [sec.start + BANK.line + side, sec.y - 0.22 - side * Math.tan(BANK.tilt), at], 0.26);
        }

        const stand = buttonOf(sec);
        this.pole(stand.x, sec.y, sec.y + 0.95, stand.z, steel, 0.06);
        this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 24), paint(DARK)), stand.x, sec.y + 0.98, stand.z);
        const button = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 24), glow(RED)), stand.x, stand.y - 0.06, stand.z);

        let since = 0;
        this.updaters.push((w, dt) => {
            // つぎの 障害へ 進むと 押した 時刻が 消えるので、止まるまでの 回りは ここで つづける
            since = w.index > index ? since + dt : this.here(w, sec) && w.pushed !== null ? w.t - w.pushed : 0;
            const turn = this.here(w, sec) ? screwTurn(w, sec) : screwAt(sec, since);
            rotor.rotation.y = turn;
            rotor.position.y = bar - DRIVER.sink * screwSunk(turn);
            button.position.y = stand.y - 0.06 - BUTTON.sink * Math.min(1, since / BUTTON.sec);
        });
    }

    private bones(sec: Of<'bones'>) {
        const silver = paint(0xb4b9c0, 0.45);
        for (let n = 1; n <= PERCH.rise.length; n++) {
            const { x, y } = perchOf(sec, n);
            this.pole(x, -1, y - 1.1, 0, paint(RED, 0.5), PERCH.r);
            this.pole(x, y - 1.1, y - 0.08, 0, silver, PERCH.r);
            this.pole(x, y - 0.08, y, 0, n === PERCH.pocket ? paint(0x2c82d8, 0.5) : silver, PERCH.r + 0.005);
        }
        const high = sec.y + BONE.high;
        for (const at of GATES) {
            const x = sec.start + at;
            for (const side of [-1, 1]) this.truss([x, -1, side * BONE.gate], [x, high, side * BONE.gate], 0.3);
            this.truss([x, high, -BONE.gate], [x, high, BONE.gate], 0.3);
        }
        for (const [i, { from, to, ribs, spin }] of SPINES.entries()) {
            const color = paint(spin > 0 ? RED : YELLOW, 0.45);
            const axle = new THREE.Group();
            axle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, to - from, 6).rotateZ(Math.PI / 2).translate((from + to) / 2, 0, 0), color));
            for (const rib of ribs) {
                axle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.306, 0.306, 0.05, 6).rotateZ(Math.PI / 2).translate(rib + 0.3, 0, 0), paint(DARK, 0.5)));
                for (let arm = 0; arm < BONE.arms; arm++) {
                    const bone = new THREE.Group();
                    const tip = BONE.len * 0.36;
                    bone.add(new THREE.Mesh(new THREE.CylinderGeometry(BONE.r, BONE.r, BONE.len - tip, 18).translate(0, (tip - BONE.len) / 2, 0), color));
                    bone.add(new THREE.Mesh(new THREE.CylinderGeometry(BONE.r, BONE.r, tip, 18).translate(0, tip / 2 - BONE.len, 0), silver));
                    bone.position.x = rib;
                    bone.rotation.x = -boneTwist(sec, i, rib) - (arm / BONE.arms) * Math.PI * 2;
                    axle.add(bone);
                }
            }
            this.add(axle, sec.start, high);
            this.updaters.push((w) => { axle.rotation.x = -boneAngle(sec, i, w.t); });
        }
    }

    private hoist(sec: Of<'hoist'>) {
        this.floor(sec);
        for (let i = 0; i < HOIST.count; i++) {
            const x = hoistOf(sec, i);
            const wall = new THREE.Group();
            const part = (w: number, h: number, d: number, material: THREE.Material | THREE.Material[], py: number, pz = 0) => {
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
                mesh.position.set(0, py, pz);
                wall.add(mesh);
            };
            const height = 1.7 + i * 0.25;
            const plain = paint(0x7d8794, 0.45);
            const face = new THREE.MeshStandardMaterial({ map: weightFace((i + 1) * 50), roughness: 0.55 });
            part(HOIST.thick - 0.04, height, 2.6, [plain, face, plain, plain, plain, plain], HOIST.foot + height / 2);
            const edge = hazard.clone();
            edge.repeat.set(6, 0.6);
            for (const py of [0.1, height - 0.1]) part(HOIST.thick, 0.2, 2.63, new THREE.MeshStandardMaterial({ map: edge, roughness: 0.6 }), HOIST.foot + py);
            for (const side of [-1, 1]) {
                part(0.3, HOIST.foot, 0.24, paint(RED, 0.5), HOIST.foot / 2, side * 1.18);
                this.truss([x, sec.y, side * 1.5], [x, sec.y + height + 1.7, side * 1.5], 0.16);
            }
            this.truss([x, sec.y + height + 1.7, -1.5], [x, sec.y + height + 1.7, 1.5], 0.16);
            this.add(wall, x, sec.y);
            this.updaters.push((w, dt) => {
                const mine = this.here(w, sec) && w.n === i && ['heave', 'shoulder', 'under'].includes(w.phase);
                if (mine) wall.position.y = sec.y + w.lift * HOIST.rise;
                else wall.position.y += (sec.y - wall.position.y) * Math.min(1, dt * 20);
            });
        }
    }

    private swim(sec: Of<'swim'>) {
        const [x0, x1] = [sec.start + 0.12, sec.end - 0.12];
        const [low, high] = [sec.y - 2, sec.y - 0.1];
        const middle = (x0 + x1) / 2;
        const glass = new THREE.MeshStandardMaterial({ color: 0x6fe3ff, emissive: 0x1a90b8, emissiveIntensity: 0.5, roughness: 0.1, transparent: true, opacity: 0.2, depthWrite: false });
        this.box(x1 - x0, high - low, 0.06, new THREE.MeshStandardMaterial({ color: 0x39b7dd, emissive: 0x1583ad, emissiveIntensity: 0.7, roughness: 0.4 }), middle, (low + high) / 2, -1.3);
        this.box(x1 - x0, 0.1, 2.6, paint(0x1c6f93), middle, low);
        this.box(x1 - x0, high - low, 0.04, glass, middle, (low + high) / 2, 1.3).castShadow = false;
        const surface = this.box(x1 - x0, 0.02, 2.56, new THREE.MeshStandardMaterial({ color: 0x9af0ff, emissive: 0x2aa9cf, emissiveIntensity: 0.4, roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }), middle, sec.y - 0.52);
        surface.castShadow = false;
        const panes = Math.round((x1 - x0) / 1.9);
        for (let i = 0; i <= panes; i++) for (const z of [-1.3, 1.3]) this.box(0.1, high - low, 0.1, steel, x0 + ((x1 - x0) * i) / panes, (low + high) / 2, z);
        for (const z of [-1.3, 1.3]) for (const y of [low, high]) this.box(x1 - x0, 0.1, 0.12, steel, middle, y, z);
        for (const x of [x0 + 0.4, x1 - 0.4]) this.truss([x, -1, 0], [x, low, 0], 0.5);
        const streaks = Array.from({ length: 26 }, (_, i) => {
            const streak = this.box(0.5, 0.025, 0.05, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), x0, sec.y - 0.5 - ((i * 0.37) % 1.2), -1.1 + ((i * 0.61) % 2.2));
            streak.castShadow = false;
            return streak;
        });
        const span = x1 - x0 - 0.5;
        this.updaters.push((w) => {
            for (const [i, streak] of streaks.entries()) streak.position.x = x1 - 0.25 - ((w.t * (1.1 + (i % 4) * 0.25) + i * 1.7) % span);
        });
    }

    private belt(sec: Of<'belt'>) {
        const x0 = sec.start + BELT_FROM;
        const len = sec.end - x0;
        const map = hazard.clone();
        map.repeat.set(len / 1.2, 1);
        this.box(len, 0.24, 1.4, [paint(DARK), paint(DARK), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }), paint(DARK), paint(RED), paint(RED)], (x0 + sec.end) / 2, sec.y - 0.12);
        for (const x of [x0 + 0.13, sec.end - 0.13]) this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 18).rotateX(Math.PI / 2), steel), x, sec.y - 0.15);
        const alarm = new THREE.MeshStandardMaterial({ color: 0xc3cad2, roughness: 0.4, metalness: 0.3 });
        const r = 1.05;
        const hoops = Math.round(len / 0.9);
        for (let i = 0; i <= hoops; i++) this.add(new THREE.Mesh(new THREE.TorusGeometry(r, i % 2 ? 0.02 : 0.045, 8, 28, Math.PI).rotateY(Math.PI / 2), alarm), x0 + (len * i) / hoops, sec.y);
        for (let k = 0; k <= 6; k++) this.rail(x0, sec.end, sec.y + Math.sin((k / 6) * Math.PI) * r, Math.cos((k / 6) * Math.PI) * r, 0.016);
        for (const x of [x0 + 0.5, sec.end - 0.5]) this.truss([x, -1, -0.5], [x, sec.y - 0.25, -0.5], 0.3);
        this.updaters.push((w, dt) => {
            const speed = this.here(w, sec) ? beltSpeed(w) : 0.7;
            map.offset.x = (map.offset.x + (speed * dt) / 1.2) % 1;
            const hot = this.here(w, sec) && promptOf(w)?.button === 'B';
            alarm.emissive.setHex(hot && Math.sin(w.t * 24) > -0.3 ? 0xff2a1a : 0);
        });
    }

    private lift(sec: Of<'lift'>) {
        this.floor(sec);
        for (let i = 0; i < LIFTS; i++) {
            const x = liftOf(sec, i);
            const height = 1.7 + i * 0.35;
            const plain = paint(0x6e7885, 0.5);
            const face = new THREE.MeshStandardMaterial({ map: weightFace((i + 3) * 10), roughness: 0.55 });
            const wall = this.box(0.3, height, 2.4, [plain, face, plain, plain, plain, plain], x, sec.y + height / 2);
            const lamp = new THREE.MeshStandardMaterial({ color: YELLOW, roughness: 0.4 });
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 2.42), lamp);
            bar.position.y = 0.06 - height / 2;
            wall.add(bar);
            for (const side of [-1, 1]) this.truss([x, sec.y, side * 1.38], [x, sec.y + height + 1.5, side * 1.38], 0.2);
            this.truss([x, sec.y + height + 1.5, -1.38], [x, sec.y + height + 1.5, 1.38], 0.2);
            this.updaters.push((w, dt) => {
                const mine = this.here(w, sec) && w.n === i && ['heave', 'under'].includes(w.phase);
                const goal = sec.y + height / 2 + (mine ? w.lift * 1.35 : 0);
                wall.position.y = mine ? goal : wall.position.y + (goal - wall.position.y) * Math.min(1, dt * 9);
                lamp.emissive.setHex(mine && promptOf(w)?.button === 'B' ? 0x2fe08a : 0);
            });
        }
    }

    private fly(sec: Of<'fly'>) {
        const top = sec.y + REACH + 2.3;
        const [from, to] = [sec.start - 0.4, sec.end + 0.4];
        for (const x of [from, to]) this.truss([x, sec.y, -1.4], [x, top, -1.4], 0.3);
        for (const z of [-1.4, 0]) this.truss([from, top, z], [to, top, z], 0.3);
        for (const x of [from, to]) this.truss([x, top, -1.4], [x, top, 0], 0.3);
        for (let i = 0; i < sec.n; i++) {
            const { x, y } = cradleOf(sec, i);
            this.box(0.14, 0.12, 1.5, paint(DARK), x + 0.28, y + 0.75);
            this.pole(x + 0.28, y + 0.75, top, 0, steel, 0.05);
            for (const side of [-1, 1]) {
                this.pole(x + 0.28, y - 0.08, y + 0.75, side * 0.68, steel, 0.035);
                this.box(0.56, 0.08, 0.16, paint(RED, 0.4), x + 0.02, y - 0.09, side * 0.68);
                this.box(0.08, 0.2, 0.16, paint(RED, 0.4), x - 0.23, y - 0.03, side * 0.68);
            }
        }
        const first = cradleOf(sec, 0);
        const bar = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.7, 12).rotateX(Math.PI / 2), paint(YELLOW, 0.3)), first.x, first.y);
        this.updaters.push((w, dt) => {
            const here = this.here(w, sec);
            if (here && w.phase === 'falling') {
                const rest = cradleOf(sec, w.n);
                if (Math.hypot(bar.position.x - rest.x, bar.position.y - rest.y) > 0.1) bar.position.y -= dt * (1 + w.pt * 9.8);
            } else if (here && ['hang', 'soar'].includes(w.phase)) bar.position.set(w.body.x, w.body.y + REACH, 0);
            else if (!here || w.phase === 'approach') {
                const at = cradleOf(sec, this.past(w, sec, sec.n) ? sec.n - 1 : 0);
                bar.position.set(at.x, at.y, 0);
            }
        });
    }

    private pillar(sec: Of<'pillar'>) {
        const top = sec.y + 4.6;
        const [from, to] = [sec.start - 0.4, sec.end + 0.4];
        for (const x of [from, to]) {
            this.truss([x, sec.y, -1.4], [x, top, -1.4], 0.3);
            this.truss([x, top, -1.4], [x, top, 0], 0.3);
        }
        this.truss([from, top, 0], [to, top, 0], 0.34);
        for (let i = 0; i < sec.n; i++) {
            const map = candy.clone();
            const post = new THREE.Group();
            post.add(new THREE.Mesh(new THREE.CylinderGeometry(PILLAR_R, PILLAR_R, 3.3, 28, 1).translate(0, 1.75, 0), new THREE.MeshStandardMaterial({ map, roughness: 0.35, metalness: 0.2 })));
            post.add(new THREE.Mesh(new THREE.SphereGeometry(PILLAR_R, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 0.1, 0), paint(RED, 0.4)));
            post.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 10).translate(0, 4, 0), steel));
            this.add(post, pillarOf(sec, i), sec.y);
            this.updaters.push((w, dt) => {
                const mine = this.here(w, sec) && w.n === i && w.phase === 'hang';
                post.rotation.y += pillarSpin(i) * dt;
                post.position.y = mine ? sec.y - w.lift : post.position.y + (sec.y - post.position.y) * Math.min(1, dt * 4);
            });
        }
    }

    private pipe(sec: Of<'pipe'>) {
        const y = sec.y + 0.3 + REACH;
        const [from, to] = [sec.start + 0.5, sec.start + PIPE.from + PIPE.step * PIPE.slides + 0.5];
        for (const side of [-1, 1]) {
            this.rail(from, to, y, side * 0.27, 0.05);
            for (let x = from + 0.35; x < to; x += PIPE.step) this.box(0.1, 0.15, 0.15, paint(0x35c26b, 0.4), x, y + 0.02, side * 0.27);
        }
        for (const x of [from + 0.1, (from + to) / 2, to - 0.1]) {
            this.truss([x, -1, -1.6], [x, y + 0.7, -1.6], 0.28);
            this.truss([x, y + 0.7, -1.6], [x, y + 0.7, 0.3], 0.2);
            for (const side of [-1, 1]) this.pole(x, y, y + 0.7, side * 0.27, steel, 0.025);
        }
        this.box(2.4, 0.1, DECK_W - 0.3, paint(RED, 0.8), sec.end + 1.3, sec.endY + 0.03);
    }

    private board(sec: Of<'board'>) {
        const x = sec.start + 1.25;
        const height = sec.endY - sec.y + 0.5;
        const map = planks.clone();
        map.repeat.set(1, height / 2.6);
        this.box(0.34, height, 2.6, new THREE.MeshStandardMaterial({ map, roughness: 0.8 }), x + 0.17, sec.endY - height / 2 - 0.02);
        for (const side of [-1, 1]) this.truss([x + 0.2, -1, side * 1.45], [x + 0.2, sec.endY - 0.3, side * 1.45], 0.26);
        const holds = Array.from({ length: sec.n }, (_, i) => {
            const material = paint(RED, 0.5);
            const hold = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10).scale(0.8, 0.75, 1.25), material), x - 0.02, sec.y + gripY(i));
            return { hold, material };
        });
        this.updaters.push((w) => {
            const here = this.here(w, sec);
            for (const [i, { hold, material }] of holds.entries()) {
                const right = here ? w.letters[i] === 'B' : i % 2 === 1;
                const color = right ? 0x2c82d8 : 0xef5b4a;
                hold.position.z = right ? GRIP_Z : -GRIP_Z;
                material.color.setHex(color);
                material.emissive.setHex(color);
                material.emissiveIntensity = here && i === w.n && w.phase === 'hang' ? 1.1 : 0.08;
            }
        });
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

    /** 手前から「D」と「X」の 形を した、2つの 回る 足場 */
    private diamond(sec: Of<'diamond'>) {
        for (let i = 0; i < sec.n; i++) {
            const { x, y } = diamondOf(sec, i);
            const block = new THREE.Group();
            const [outline, facets] = isCross(i) ? [crossOutline(), crossFacets()] : [diamondCorners(1), diamondFacets()];
            const body = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: DIAMOND_W, bevelEnabled: false }).translate(0, 0, -DIAMOND_W / 2);
            block.add(new THREE.Mesh(body, [paint(CLOTH.yellow), paint(isCross(i) ? CLOTH.yellow : CLOTH.deep, 0.7)]));
            for (const side of [0, Math.PI]) {
                const face = new THREE.Mesh(facets, cloth);
                face.rotation.y = side;
                face.position.z = (side ? -1 : 1) * DIAMOND_W / 2;
                block.add(face);
            }
            if (isCross(i)) block.add(...crossPads());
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
            const { x0, y0, x1, heightAt, slopeAt } = railOf(sec, i);
            const top = (x: number) => heightAt(x) + 0.62;
            const [from, to] = [x0 - 0.35, x1 + 0.35];
            const glow = new THREE.MeshStandardMaterial({ color: 0xe8f3ff, emissive: 0x4a86ff, emissiveIntensity: 0.45, roughness: 0.4 });
            const across = (x: number, off: number) => {
                const slope = Math.atan(slopeAt(x));
                return new THREE.Vector3(x - Math.sin(slope) * off, top(x) + Math.cos(slope) * off, 0);
            };
            const rungs = Math.round((to - from) / 0.28);
            for (const side of [-1, 1]) {
                for (const edge of [-1, 1]) {
                    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, k) => across(from + ((to - from) * k) / 32, edge * RAIL.half)));
                    this.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.028, 8), glow), 0, 0, side * RAIL.z);
                }
                for (let k = 0; k <= rungs; k++) {
                    const x = from + ((to - from) * k) / rungs;
                    this.box(0.035, RAIL.half * 2, 0.035, glow, x, top(x), side * RAIL.z).rotation.z = Math.atan(slopeAt(x));
                }
            }
            for (const x of [from, to]) {
                this.box(0.14, 0.3, RAIL.z * 2 + 0.16, paint(YELLOW), x, top(x));
                this.truss([x, -1, -1.9], [x, top(x) + 0.35, -1.9], 0.28);
                this.truss([x, top(x) + 0.3, -1.9], [x, top(x) + 0.3, RAIL.z + 0.1], 0.22);
            }
            const trolley = new THREE.Group();
            const part = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number, z = 0) => {
                const mesh = new THREE.Mesh(geometry, material);
                mesh.position.set(0, y, z);
                trolley.add(mesh);
            };
            part(new THREE.BoxGeometry(0.3, 0.16, 0.34), paint(DARK), 0.6);
            part(new THREE.CylinderGeometry(0.03, 0.03, RAIL.z * 2, 10).rotateX(Math.PI / 2), steel, 0.62);
            for (const side of [-1, 1]) part(new THREE.CylinderGeometry(RAIL.half - 0.03, RAIL.half - 0.03, 0.06, 16).rotateX(Math.PI / 2), paint(RED, 0.4), 0.62, side * (RAIL.z - 0.07));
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
                trolley.position.set(x, heightAt(x), 0);
            });
        }
    }

    private ladder(sec: Of<'ladder'>) {
        this.rack(sec, 0, sec.n);
        if (sec.down) this.rack(sec, sec.n + 1, lastBar(sec));
    }

    /** first 番目から last 番目までの 段を もつ ラダーと、first 番目に かかった バー */
    private rack(sec: Of<'ladder'>, first: number, last: number) {
        const { x, y } = barOf(sec, first);
        const top = Math.max(y, barOf(sec, last).y) + 0.5;
        const hooks = Array.from({ length: last - first + 1 }, () => paint(YELLOW));
        for (const side of [-1, 1]) {
            this.truss([x + 0.25, -1, side * 0.78], [x + 0.25, top, side * 0.78], 0.22);
            for (const [i, paintwork] of hooks.entries()) {
                const hook = this.box(0.3, 0.05, 0.1, paintwork, x + 0.03, barOf(sec, first + i).y - 0.07, side * 0.62);
                hook.rotation.z = -0.35;
            }
        }
        this.box(0.2, 0.2, 1.8, paint(RED), x + 0.25, top);
        const bar = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 12).rotateX(Math.PI / 2), paint(RED, 0.3)), x, y);
        let speed = 0;
        this.updaters.push((w, dt) => {
            const index = this.stage.sections.indexOf(sec);
            const here = w.index === index;
            for (const [i, hook] of hooks.entries()) hook.emissive.setHex(here && hookable(w) && first + i === w.n + 1 ? 0x2fe08a : 0);
            const n = w.index > index ? last : here ? Math.max(first, Math.min(last, w.n)) : first;
            const held = here && w.n === n;
            if (held && w.spilled) {
                speed -= 9.8 * dt;
                bar.position.y += speed * dt;
                bar.rotation.x += 1.5 * dt;
                return;
            }
            speed = w.vy;
            const loose = held && w.body.pose === 'ladder';
            bar.rotation.x = held ? barLean(w) : 0;
            bar.position.set(x - (loose ? w.apart : 0), barOf(sec, n).y + (loose ? w.lift : 0), 0);
        });
    }

    private cliff(sec: Of<'cliff'>) {
        const x0 = sec.start + 0.1;
        const x1 = sec.end - 0.1;
        const y = sec.y + REACH;
        this.box(x1 - x0, 3, 0.16, paint(sec.thin ? 0xe9ecef : 0x4a525e, 0.8), (x0 + x1) / 2, y - 0.2, -0.34);
        for (const edge of [y + 1.36, y - 1.76]) this.box(x1 - x0, 0.12, 0.24, paint(RED), (x0 + x1) / 2, edge, -0.34);
        for (const x of [x0, (x0 + x1) / 2, x1]) this.truss([x, -1, -0.6], [x, y + 1.4, -0.6], 0.26);
        for (let i = 0; i < sec.n; i++) {
            const a = holdOf(sec, i * HOLDS);
            const b = holdOf(sec, i * HOLDS + HOLDS - 1);
            this.box(b.x - a.x + 0.66, sec.thin ? 0.04 : 0.07, 0.1, paint(sec.thin ? RED : YELLOW, 0.6), (a.x + b.x) / 2, a.y - 0.05, -0.21);
        }
    }

    private spider(sec: Of<'spider'>) {
        const x0 = sec.start + 0.2;
        const x1 = sec.end - 0.2;
        const low = sec.y - 0.5;
        const high = sec.y + 2.3;
        const glass = new THREE.MeshStandardMaterial({ color: 0xffa95c, emissive: 0xff7a1a, emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.32, depthWrite: false });
        for (const side of [-1, 1]) {
            const z = side * (SPIDER_HALF + 0.05);
            this.box(x1 - x0, high - low, 0.06, glass, (x0 + x1) / 2, (high + low) / 2, z).castShadow = false;
            for (const x of [x0, x1]) this.truss([x, -1, z + side * 0.16], [x, high, z + side * 0.16], 0.2);
            for (const y of [low, high]) this.box(x1 - x0, 0.1, 0.14, paint(RED), (x0 + x1) / 2, y, z);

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
