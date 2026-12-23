import * as THREE from 'three';
import { BAG_LEN, REACH, ROPE_LEN, RUNG_GAP, STEP_GAP, WALL_DEPTH, WALL_H, bagOf, pivotOf, rungOf, wallHeight } from './course';
import type { Section, Stage } from './course';
import { bagAngle, stageOf, swingAngle } from './logic';
import type { World } from './logic';
import { canvasTexture } from './scenery';

type Updater = (w: World, dt: number) => void;
type Of<K extends Section['kind']> = Section & { kind: K };

const DECK_W = 3.2;
const TEAL = 0x1fa99b;
const SUN = 0xffb62e;
const CORAL = 0xff6f59;

const planks = canvasTexture(256, (ctx, size) => {
    for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ['#d9ae78', '#cfa06a', '#deb684', '#c99a63'][i];
        ctx.fillRect((i * size) / 4, 0, size / 4, size);
        ctx.fillStyle = 'rgba(90,55,25,.55)';
        ctx.fillRect((i * size) / 4, 0, 4, size);
        ctx.fillStyle = 'rgba(110,70,35,.16)';
        for (let j = 0; j < 7; j++) ctx.fillRect((i * size) / 4 + 6 + ((j * 23) % 50), (j * 71) % size, 2, 90);
    }
});
const stripes = canvasTexture(64, (ctx, size) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#1fa99b';
    ctx.fillRect(0, 0, size, size / 2);
});

const paint = (color: number, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
const steel = new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.35, metalness: 0.3 });
const ropeMat = paint(0xe8d3a2, 0.95);
const wood = paint(0x9a6b3f, 0.9);

export class Course {
    readonly group = new THREE.Group();
    private readonly updaters: Updater[] = [];
    private bell!: THREE.Group;
    private rung = 0;

    constructor(readonly stage: Stage) {
        let from = -7;
        for (const [i, sec] of stage.sections.entries()) {
            this.deck(from, sec.start, sec.y);
            (this[sec.kind] as (s: Section, i: number) => void)(sec, i);
            from = sec.end;
        }
        this.deck(from, stage.goalX + 4, stage.goalY);
        this.goal();
    }

    update(w: World, dt: number) {
        for (const run of this.updaters) run(w, dt);
        this.rung = w.status === 'clear' ? this.rung + dt : 0;
        this.bell.rotation.x = Math.sin(this.rung * 9) * 0.5 * Math.exp(-this.rung * 0.5);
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

    private deck(x0: number, x1: number, y: number) {
        const len = x1 - x0;
        const map = planks.clone();
        map.repeat.set(len / 1.4, 1);
        this.box(len, 0.22, DECK_W, new THREE.MeshStandardMaterial({ map, roughness: 0.85 }), (x0 + x1) / 2, y - 0.11);
        for (const side of [-1, 1]) this.box(len, 0.3, 0.12, paint(TEAL), (x0 + x1) / 2, y - 0.13, side * (DECK_W / 2 + 0.06));
        for (const x of [x0 + 0.08, x1 - 0.08]) this.box(0.16, 0.03, DECK_W, paint(SUN), x, y + 0.005);
        const posts = Math.max(2, Math.round(len / 4) + 1);
        for (let i = 0; i < posts; i++) for (const side of [-1, 1]) this.pole(x0 + 0.3 + ((len - 0.6) * i) / (posts - 1), -1, y - 0.2, side * 1.35, wood, 0.13);
    }

    private flag(x: number, y: number, z: number, color: number) {
        this.pole(x, y, y + 2.6, z, steel, 0.035);
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5, 8, 1).translate(0.45, 0, 0), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }));
        this.add(cloth, x, y + 2.3, z);
        this.updaters.push((w) => { cloth.rotation.y = Math.sin(w.t * 2.4 + x) * 0.35; });
    }

    private leap(sec: Of<'leap'>) {
        this.flag(sec.start - 0.3, sec.y, -1.45, CORAL);
        this.flag(sec.end + 0.3, sec.y, -1.45, SUN);
        this.box(1.4, 0.02, DECK_W - 0.2, paint(CORAL), sec.start - 0.85, sec.y + 0.012);
    }

    private steps(sec: Of<'steps'>) {
        for (let i = 1; i <= sec.n; i++) {
            const float = new THREE.Group();
            float.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 28).translate(0, -0.08, 0), paint(0xffffff)));
            float.add(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.17, 28).translate(0, -0.08, 0), paint(i % 2 ? CORAL : SUN)));
            float.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.72, 1.5, 28).translate(0, -0.9, 0), paint(TEAL)));
            const y = sec.y - 0.12;
            this.add(float, sec.start + STEP_GAP * i, y);
            this.updaters.push((w, dt) => {
                const on = stageOf(w).sections[w.index] === sec && w.n === i && w.phase === 'stand';
                const goal = on ? w.body.y : y;
                float.position.y = on ? goal : float.position.y + (goal - float.position.y) * Math.min(1, dt * 4);
            });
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
        for (const x of posts) for (const side of [-1, 1]) this.pole(x, sec.y, top, side * 1.45, paint(CORAL), 0.1);
        for (const x of posts) this.box(0.18, 0.18, 3.1, paint(CORAL), x, top);
        this.box(posts[1] - posts[0], 0.2, 0.2, steel, (posts[0] + posts[1]) / 2, top);
        for (let i = 0; i < sec.n; i++) {
            const rope = new THREE.Group();
            rope.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, ROPE_LEN + 0.7, 8).translate(0, -(ROPE_LEN + 0.7) / 2, 0), ropeMat));
            rope.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8).translate(0, -ROPE_LEN - 0.7, 0), paint(CORAL)));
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

    private bars(sec: Of<'bars'>) {
        const first = rungOf(sec, 0);
        const x0 = sec.start - 0.5;
        const x1 = sec.end + 0.5;
        for (const side of [-1, 1]) {
            this.rail(x0, x1, first.y, side * 0.62);
            for (const x of [x0, x1]) this.pole(x, sec.y, first.y + 0.05, side * 0.62, paint(TEAL), 0.08);
        }
        for (let i = 0; i < sec.n; i++) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.24, 10).rotateX(Math.PI / 2), paint(i % 2 ? CORAL : SUN, 0.35));
            this.add(bar, first.x + RUNG_GAP * i, first.y);
        }
    }

    private bags(sec: Of<'bags'>) {
        this.box(sec.end - sec.start, 0.2, 0.9, wood, (sec.start + sec.end) / 2, sec.y - 0.1);
        for (let i = 1; i < sec.n; i++) this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.2, 24), paint(SUN)), sec.start + ((sec.end - sec.start) * i) / sec.n, sec.y - 0.095);
        for (let i = 0; i < sec.n; i++) {
            const at = bagOf(sec, i);
            for (const side of [-1, 1]) this.pole(at.x, -1, at.y + 0.1, side * 3.6, paint(TEAL), 0.1);
            this.box(0.18, 0.18, 7.3, paint(TEAL), at.x, at.y + 0.1);
            const bag = new THREE.Group();
            bag.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, BAG_LEN - 0.7, 6).translate(0, -(BAG_LEN - 0.7) / 2, 0), steel));
            bag.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.85, 6, 20).translate(0, -BAG_LEN, 0), paint(CORAL, 0.5)));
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
        this.add(new THREE.Mesh(geometry, [paint(TEAL), paint(0xf5f1e6, 0.5)]), sec.start, sec.y);
        this.box(0.14, 0.14, DECK_W, paint(SUN), sec.end + 0.02, sec.y + WALL_H - 0.06);
        this.box(1.8, 0.02, DECK_W - 0.3, paint(0xffffff), sec.start - 0.9, sec.y + 0.012);
        this.pole(sec.end + 0.3, -1, sec.y + WALL_H - 0.2, 0, wood, 0.3);
    }

    private climb(sec: Of<'climb'>) {
        const width = sec.x1 - sec.end;
        const map = stripes.clone();
        map.repeat.set(1, 3);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.6, sec.endY + 0.8, 32), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
        this.add(tower, sec.end + width / 2 + 0.4, (sec.endY - 1.2) / 2);
        const x = sec.start + 0.65;
        const top = sec.endY + REACH + 0.6;
        this.pole(x, sec.y - 1, top, 0, ropeMat, 0.045);
        for (const side of [-1, 1]) this.pole(sec.end + 0.4, sec.endY, top, side * 1.2, paint(CORAL), 0.09);
        this.box(0.16, 0.16, 2.6, paint(CORAL), sec.end + 0.4, top);
        this.box(1.2, 0.16, 0.16, paint(CORAL), sec.end - 0.15, top);
    }

    private goal() {
        const { goalX, goalY } = this.stage;
        const x = goalX + 1.4;
        for (const side of [-1, 1]) this.pole(x, goalY, goalY + 3.4, side * 1.3, paint(CORAL), 0.1);
        this.box(0.2, 0.2, 2.9, paint(CORAL), x, goalY + 3.4);
        this.bell = new THREE.Group();
        const gold = new THREE.MeshStandardMaterial({ color: 0xffc940, roughness: 0.3, metalness: 0.1 });
        const profile = [[0.02, 0], [0.16, -0.03], [0.24, -0.2], [0.28, -0.5], [0.42, -0.72]].map(([r, y]) => new THREE.Vector2(r, y));
        gold.side = THREE.DoubleSide;
        this.bell.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 24), gold), new THREE.Mesh(new THREE.SphereGeometry(0.09).translate(0, -0.72, 0), gold));
        this.add(this.bell, x, goalY + 3.25);
        for (const side of [-1, 1]) this.flag(x + 1.2, goalY, side * 1.4, SUN);
    }
}
