import * as THREE from 'three';
import type { Section } from './course';
import { READY_SEC, sectionOf, stageOf } from './logic';
import type { World } from './logic';
import { Monitor } from './opening';
import { Course } from './props';
import type { Runner } from './runner';
import { MOODS, buildScenery } from './scenery';

interface View { from: [number, number, number]; to: [number, number, number] }
const VIEWS: Record<Section['kind'] | 'bank' | 'dash' | 'prowl' | 'goal' | 'cheer' | 'opening' | 'closeup', View> = {
    seesaw: { from: [0.8, 1.3, 8.6], to: [0.8, 0.9, 0] },
    hill: { from: [-1.6, 2.4, 7.4], to: [1.4, 0.9, 0] },
    bank: { from: [2.6, 4.5, 7.4], to: [1.3, 0.8, 0] },
    screw: { from: [3.4, 2.9, 8.2], to: [1.3, 0.9, 0] },
    hoist: { from: [-2.9, 1.5, 3.1], to: [0.6, 0.95, 0] },
    dash: { from: [1.9, 0.95, 2.9], to: [0.1, 0.75, 0] },
    prowl: { from: [2.7, 0.75, 2.5], to: [0.3, 0.45, 0] },
    swim: { from: [-2, 2.4, 5.6], to: [1, 0.5, 0] },
    belt: { from: [-2.6, 1.9, 4.6], to: [1.2, 0.5, 0] },
    lift: { from: [-2.9, 1.5, 3.1], to: [0.6, 0.95, 0] },
    fly: { from: [-1, 1.6, 6.4], to: [1.3, 1.6, 0] },
    pillar: { from: [-1.6, 1.7, 5.8], to: [1.2, 1.3, 0] },
    pipe: { from: [-2, 1.6, 5], to: [1.1, 1.6, 0] },
    board: { from: [-4.4, 1.5, 2], to: [0.5, 1.8, 0] },
    steps: { from: [-4.8, 3, 1], to: [1.6, 0.6, 0] },
    beam: { from: [-4.4, 2.3, 0.7], to: [2, 0.8, 0] },
    swing: { from: [-0.6, 1.8, 6.8], to: [1, 1.5, 0] },
    diamond: { from: [4.4, 1.6, 15.5], to: [4.4, -0.7, 0] },
    glider: { from: [-3.6, 1.9, 5.4], to: [2, 1.5, 0] },
    bones: { from: [-3.4, 2.5, 6.2], to: [1.2, 1.5, 0] },
    wall: { from: [-2.6, 2, 7.2], to: [1.4, 1.5, 0] },
    climb: { from: [-4.6, 0.6, 4.6], to: [0.4, 1.4, 0] },
    ladder: { from: [-3.6, 1.5, 4.8], to: [0.4, 1.7, 0] },
    cliff: { from: [-1.6, 1.7, 5.4], to: [0.7, 1.5, 0] },
    spider: { from: [-4.4, 1.9, 0.35], to: [1, 1, 0] },
    goal: { from: [-4, 2.4, 4.6], to: [1.6, 1.2, 0] },
    opening: { from: [-0.5, 1.5, 6.4], to: [0, 1.55, 0] },
    closeup: { from: [0.5, 1.1, 3.9], to: [0, 1.5, 0] },
    cheer: { from: [-0.8, 1.5, 4.4], to: [0.5, 1.5, 0] },
};
const DROPS = 90;

const isWarming = (w: World) => w.body.pose === 'stretch' || w.body.pose === 'psych';

function release(root: THREE.Object3D) {
    root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.geometry) return;
        if (o instanceof THREE.InstancedMesh) o.dispose();
        mesh.geometry.dispose();
        for (const material of [mesh.material].flat()) {
            (material as THREE.MeshStandardMaterial).map?.dispose();
            material.dispose();
        }
    });
}

export class Scene {
    private readonly renderer: THREE.WebGLRenderer;
    private readonly scene = new THREE.Scene();
    private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
    private readonly sun = new THREE.DirectionalLight();
    private readonly sky = new THREE.HemisphereLight();
    private readonly eye = new THREE.Vector3();
    private readonly look = new THREE.Vector3();
    private readonly drops: THREE.InstancedMesh;
    private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
    private readonly flying = Array.from({ length: DROPS }, () => ({ at: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3() }));
    private ringAge = 9;
    private scenery: ReturnType<typeof buildScenery> | null = null;
    private course: Course | null = null;
    private snap = true;
    private readonly monitor = new Monitor();

    constructor(canvas: HTMLCanvasElement, private readonly runner: Runner) {
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.shadowMap.enabled = true;
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(2048, 2048);
        this.sun.shadow.normalBias = 0.03;
        Object.assign(this.sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 70 });
        this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: 0xeafaff }), DROPS);
        this.drops.frustumCulled = false;
        this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
        this.scene.add(this.sun, this.sun.target, this.sky, runner.group, this.drops, this.ring, this.monitor.group);
        this.resize();
        addEventListener('resize', () => this.resize());
    }

    private resize() {
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        this.renderer.setSize(innerWidth, innerHeight, false);
        this.camera.aspect = innerWidth / innerHeight;
        // 縦画面で 画角を 固定すると 横が 狭くなり、次の 障害が 見えない
        this.camera.fov = this.camera.aspect < 1 ? 66 : 48;
        this.camera.updateProjectionMatrix();
    }

    setStage(w: World) {
        for (const old of [this.scenery?.group, this.course?.group]) if (old) {
            this.scene.remove(old);
            release(old);
        }
        const mood = MOODS[w.stage];
        this.scenery = buildScenery(mood, stageOf(w).goalX);
        this.course = new Course(stageOf(w));
        this.scene.add(this.scenery.group, this.course.group);
        this.scene.fog = new THREE.Fog(new THREE.Color(mood.low).lerp(new THREE.Color(mood.top), 0.5), 60, 480);
        this.sun.color.setHex(mood.sun);
        this.sun.intensity = mood.light;
        this.sky.color.setHex(mood.top).lerp(new THREE.Color(0xffffff), 0.8);
        this.sky.groundColor.setHex(mood.water).lerp(new THREE.Color(0xe8d8c0), 0.7);
        this.sky.intensity = mood.ambient;
        this.monitor.group.position.set(w.body.x, w.body.y, w.body.z);
        this.snap = true;
    }

    splash(x: number, z: number) {
        for (const drop of this.flying) {
            const angle = Math.random() * Math.PI * 2;
            const out = Math.random() * 2.4;
            drop.at.set(x + Math.cos(angle) * 0.3, 0, z + Math.sin(angle) * 0.3);
            drop.v.set(Math.cos(angle) * out, 2.5 + Math.random() * 4.5, Math.sin(angle) * out);
        }
        this.ring.position.set(x, 0.05, z);
        this.ringAge = 0;
    }

    private spray(dt: number) {
        const matrix = new THREE.Matrix4();
        for (const [i, drop] of this.flying.entries()) {
            drop.v.y -= 9.8 * dt;
            drop.at.addScaledVector(drop.v, dt);
            this.drops.setMatrixAt(i, matrix.makeTranslation(drop.at));
        }
        this.drops.instanceMatrix.needsUpdate = true;
        this.ringAge += dt;
        this.ring.scale.setScalar(0.4 + this.ringAge * 2.2);
        this.ring.material.opacity = Math.max(0, 0.8 - this.ringAge * 0.6);
    }

    private aim(w: World, dt: number) {
        const { x, y, z } = w.body;
        const goal = sectionOf(w)?.kind ?? 'goal';
        // ぶらさがる ときと おなじ 高さから 写すと、奥で 待つ 選手が ぼうに かくれる
        const onBank = goal === 'screw' && ['approach', 'watch', 'dash'].includes(w.phase);
        // もちあげる ときと おなじ うしろから 写すと、落ちて くる かべの 下を ぬける 体が かべに かくれる
        const ducking = goal === 'hoist' && ['lock', 'pass', 'under'].includes(w.phase);
        const prowling = goal === 'lift' && ['lock', 'duck', 'crawl', 'rise'].includes(w.phase);
        const warming = isWarming(w);
        const view = VIEWS[warming ? w.body.pose === 'psych' ? 'closeup' : 'opening' : w.status === 'clear' || w.status === 'done' ? 'cheer' : onBank ? 'bank' : ducking ? 'dash' : prowling ? 'prowl' : goal];
        const base = (goal === 'diamond' || goal === 'seesaw') && w.phase !== 'leave' ? sectionOf(w)!.y : y;
        const floor = Math.max(base, w.status === 'down' || w.phase === 'falling' ? 0.9 : 0);
        const eye = new THREE.Vector3(x, floor, z * 0.4).add(new THREE.Vector3(...view.from));
        const look = new THREE.Vector3(x, floor, z * 0.4).add(new THREE.Vector3(...view.to));
        // 縦画面では 横が 狭く、つぎの ひしがたの 向きが 見えない
        if (goal === 'diamond' && this.camera.aspect < 1) {
            eye.add(new THREE.Vector3(-1.2, 0, 6.5));
            look.x -= 1.2;
        }
        // 落ちる 体に 合わせて 下げると、高い 面では 手前の デッキを 突き抜けて 床下から 写る
        eye.y = Math.max(eye.y, (sectionOf(w)?.y ?? y) + view.from[1]);
        if (warming && this.camera.aspect < 1) eye.z += 0.9;
        if (w.status === 'ready' && !warming) {
            const back = 1 - THREE.MathUtils.smoothstep((READY_SEC - w.wait) / 2.6, 0, 1);
            const { goalX, goalY } = stageOf(w);
            const shift = new THREE.Vector3((goalX - x) * back, (goalY - y) * back + Math.sin(back * Math.PI) * 2, 0);
            eye.add(shift).add(new THREE.Vector3(0, back * 1.5, back * 5));
            look.add(shift);
            this.snap = true;
        }
        const k = this.snap ? 1 : 1 - Math.exp(-dt * 4.5);
        this.snap = false;
        this.eye.lerp(eye, k);
        this.look.lerp(look, k);
        this.camera.position.copy(this.eye);
        this.camera.lookAt(this.look);
        this.sun.target.position.set(this.look.x, this.look.y - 1, 0);
        this.sun.position.copy(this.sun.target.position).addScaledVector(new THREE.Vector3(...MOODS[w.stage].sunDir).normalize(), 35);
    }

    render(w: World, dt: number) {
        this.runner.update(w, dt);
        this.runner.group.visible = !(['down', 'over'].includes(w.status) && !w.timedOut);
        this.course!.update(w, dt);
        this.scenery!.update(w.t);
        this.spray(dt);
        this.aim(w, dt);
        this.monitor.group.visible = isWarming(w);
        if (isWarming(w)) this.monitor.film(this.renderer, this.scene, [this.course!.group, this.scenery!.group]);
        this.renderer.render(this.scene, this.camera);
    }
}
