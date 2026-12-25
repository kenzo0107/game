import * as THREE from 'three';
import { GLTFLoader } from './addons';
import { BUTTON, DRIVER, GRIP_Z, HOIST, REACH, DETOUR, SPIDER_HALF, SPIDER_STEP, WALL_DEPTH, WALL_H, barOf, buttonOf, gripY, hillHeight, hoistOf, holdOf, logOf, perchOf, plateOf } from './course';
import type { Section } from './course';
import { BEARING, BOARD_SEC, CRAWLING, HOISTING, barLean, cliffSec, crouching, detourHeading, heldCorner, ladderPower, onTrampoline, scootOf, sectionOf, seesawTilt, sinking, swingAngle } from './logic';
import type { Pose, World } from './logic';
import { psychAt, stretchAt } from './opening';
import { LEAN, leanOf } from './solids';

type Clip = 'Idle' | 'Walk' | 'Jog' | 'Sprint' | 'JumpStart' | 'JumpLand' | 'Roll' | 'Hit' | 'Dance';
const CLIPS: Clip[] = ['Idle', 'Walk', 'Jog', 'Sprint', 'JumpStart', 'JumpLand', 'Roll', 'Hit', 'Dance'];
/** 各モーションで 足が 地面を 蹴る 速さ（m/s）。移動の 速さとの 比で 再生し、足が すべって 見えないようにする */
const GAIT_SPEED = { Walk: 1.4, Jog: 3.6, Sprint: 4.8 };
const COLORS: Record<string, number> = { Shirt: 0xf2f4f7, Shorts: 0x20252e, Socks: 0x20252e, Boots: 0xd8232f };
const SPLIT_AT = 0.27;
/** Sprint の 中で 左足で 蹴って 右足が 前に 出て 着くまでの 時刻。半周 ずらすと 左右が 入れ替わる */
const STRIDE = { push: 0.1, split: 0.27, touch: 0.333, stand: 0.42, half: 1 / 3 };
const ANKLE = 0.11;
const TUCK_AT = 0.45;
const DIVE_AT = 0.2;
const CROUCH_AT = 0.25;
/** はう ときの 腰から 手・足までの 前後の 距離（m） */
const CRAWL_HALF = 0.55;
/** かべの 下を はう 体。hip は 地面から 腰まで（m）、pitch は 体の たおし（rad）、sec は 手足を 入れかえる 時間（秒）、twist は 肩の ひねり（rad）。hand と foot は 腰から みた 手足の、ちぢめた ときと のばした ときの 前後の 位置、heel は つまさきで けって いる ときの 足首の 高さ（m） */
const PROWL = { hip: 0.32, pitch: -1.5, sec: 0.2, twist: 0.3, hand: [0.5, 0.95], foot: [-0.2, -0.85], heel: 0.2 };
/** すわった ときの、まるたの 上から 腰の 骨までの 高さ（m） */
const SEAT = 0.15;
/** ぼうに おぶさった ときの、ぼうの 芯から 体の 芯までの 距離（m） */
const CHEST_GAP = DRIVER.r + 0.1;
/** バーの 芯から みた 手首の うしろと 下への はなれ（m）、うでが とどくまで 体を 引きあげる 高さ（m）、指の 根もとから 先への、真上から 手のひらの がわへの まがり（rad）。親指は バーの 下から まわす */
const GRIP = { back: 0.04, below: 0.09, rise: 0.15, curl: [0.9, 1.6, 2.6], thumb: [1.7, 1.1, 0.2] };
/** 壁の 面から 手首の 芯までの はなれ（m）と、壁に ひらいた 指の 根もとから 先への 向き（壁に そった 前・上） */
const PRESS = { off: 0.035, hand: [0.25, 1], fingers: { index: [0.42, 1], middle: [0.27, 1], ring: [0.12, 1], pinky: [-0.05, 1], thumb: [1, 0.55] } } as const;

interface Limb { upper: THREE.Object3D; lower: THREE.Object3D; end: THREE.Object3D; side: number }

const LOG_STEP = logOf(1) - logOf(0);
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const smooth = (k: number) => THREE.MathUtils.smoothstep(k, 0, 1);

function setWorldRotation(bone: THREE.Object3D, world: THREE.Quaternion, weight: number) {
    const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.slerp(parent.invert().multiply(world), weight);
    bone.updateWorldMatrix(false, true);
}

function aimBone(bone: THREE.Object3D, dir: THREE.Vector3, weight: number) {
    const world = bone.getWorldQuaternion(new THREE.Quaternion());
    const along = UP.clone().applyQuaternion(world);
    setWorldRotation(bone, new THREE.Quaternion().setFromUnitVectors(along, dir.clone().normalize()).multiply(world), weight);
}

function reachLimb({ upper, lower, end }: Limb, target: THREE.Vector3, outward: THREE.Vector3, weight = 1) {
    const root = upper.getWorldPosition(v(0, 0, 0));
    const joint = lower.getWorldPosition(v(0, 0, 0));
    const a = root.distanceTo(joint);
    const b = joint.distanceTo(end.getWorldPosition(v(0, 0, 0)));
    const line = target.clone().sub(root);
    const d = THREE.MathUtils.clamp(line.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
    line.normalize();
    const along = (a * a - b * b + d * d) / (2 * d);
    const bend = Math.sqrt(Math.max(0, a * a - along * along));
    const side = outward.clone().addScaledVector(line, -outward.dot(line)).normalize();
    aimBone(upper, line.clone().multiplyScalar(along).addScaledVector(side, bend), weight);
    aimBone(lower, line.clone().multiplyScalar(d - along).addScaledVector(side, -bend), weight);
}

const ledgeOf = (w: World, sec: Section) => (sec.kind === 'diamond' ? heldCorner(w, sec) : { x: sec.end, y: sec.endY });
const wallAt = (sec: Section, y: number) => sec.start + WALL_DEPTH * THREE.MathUtils.clamp((y - sec.y) / WALL_H, 0, 1) ** (1 / 2.4);

const onPlate = (w: World, sec: Section | undefined) => sec?.kind === 'steps' && w.phase === 'stand' && w.n > 0;
const onSeesaw = (w: World, sec: Section | undefined) => sec?.kind === 'seesaw' && ['near', 'far', 'edge'].includes(w.phase);
const onPerch = (w: World, sec: Section | undefined) => sec?.kind === 'bones' && w.n > 0 && ['stand', 'air'].includes(w.phase);
const strideOf = (w: World) => (w.arc ? w.arc.t / w.arc.T : 1);
const leadsRight = (sec: Section, n: number) => plateOf(sec, n).z > 0;

function strideAt(w: World, sec: Section) {
    const { push, split, touch, stand, half } = STRIDE;
    const k = w.arc ? w.arc.t / w.arc.T : 1;
    const time = w.arc
        ? push + (split - push) * smooth(k / 0.4) + (touch - split) * smooth((k - 0.7) / 0.3)
        : touch + (stand - touch) * smooth(w.body.since / 0.12);
    return (time + (leadsRight(sec, w.n) ? 0 : half)) % (half * 2);
}

/** はう 体の 下の 面の 高さ */
const groundAt = (w: World, sec: Section | undefined, x: number) => (sec?.kind === 'hill' ? sec.y + hillHeight(x - sec.start) : w.body.y);
const crawlSlope = (w: World, sec: Section | undefined) => Math.atan2(groundAt(w, sec, w.body.x + CRAWL_HALF) - groundAt(w, sec, w.body.x - CRAWL_HALF), CRAWL_HALF * 2);

/** かべを ささえて 進む ときの、足の ずれと 高さ（m）。右、左の 順に 2歩ぶんずつ ずらす */
function shuffled(lead: number, left: boolean) {
    const pair = lead / BEARING.stride / 2 + (left ? 0.5 : 0);
    const k = Math.min(1, (pair % 1) * 2);
    return { x: 2 * BEARING.stride * (Math.floor(pair) + smooth(k) - (left ? 1 : 0)), y: Math.sin(k * Math.PI) * 0.05 };
}

/** 頭の ほねから みた、顔の 前と 頭の てっぺんまでの 距離（m） */
const FACE = { front: 0.23, top: 0.24 };

export class Runner {
    readonly group = new THREE.Group();
    private readonly figure = new THREE.Group();
    private readonly mixer: THREE.AnimationMixer;
    private readonly actions = new Map<Clip, THREE.AnimationAction>();
    private readonly arms: Limb[] = [];
    private readonly legs: Limb[] = [];
    private readonly spine: THREE.Object3D;
    private readonly pelvis: THREE.Object3D;
    private readonly head: THREE.Object3D;
    private kip = 0;
    /** バーへ 体を 引きつけた 高さ（m） */
    private pull = 0;
    /** すべりわたりの バーへ のばした 手の、のびぐあい（0〜1） */
    private grasp = { right: 0, left: 0 };
    /** 右手だけで バーに ぶらさがって いる ぐあい（0〜1） */
    private clung = 0;
    private readonly posed: { bone: THREE.Object3D; rest: THREE.Quaternion }[] = [];
    private active: THREE.AnimationAction | null = null;
    private landing = 0;
    private lastPose: Pose = 'idle';
    private armBlend = 0;
    private pitch = 0;
    private lying = 0;
    private sitting = 0;
    private turn = 0;
    private dip = 0;
    private squat = 0;
    /** かべを ささえて いた ときの、体から みた 手足の 位置 */
    private braced = new Map<Limb, THREE.Vector3>();
    private crouch = 0;
    private stoop = 0;
    /** おもかべに 顔が 当たらないよう、体を うしろへ ひいて いる 距離（m） */
    private recoil = 0;
    private duck = 0;
    private raised = 0;
    private perching = 0;
    private draped = 0;
    /** とびあがって 両手 両足が 壁から はなれて いる ぐあい（0〜1） */
    private tucked = 0;

    static async load(url: string): Promise<Runner> {
        const gltf = await new GLTFLoader().loadAsync(url);
        return new Runner(gltf.scene, gltf.animations);
    }

    private constructor(model: THREE.Object3D, clips: THREE.AnimationClip[]) {
        model.rotation.y = Math.PI / 2;
        model.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            const material = mesh.material as THREE.MeshStandardMaterial;
            if (COLORS[material.name] !== undefined) material.color.setHex(COLORS[material.name]);
            mesh.castShadow = true;
            // 骨を 大きく 曲げると、元の 姿勢の 外箱で 画面外と 判定されて 体が 消える
            mesh.frustumCulled = false;
        });
        const bone = (name: string) => {
            const found = model.getObjectByName(name);
            if (!found) throw new Error(`骨が ありません: ${name}`);
            return found;
        };
        for (const [s, side] of [['l', -1], ['r', 1]] as const) {
            this.arms.push({ upper: bone(`upperarm_${s}`), lower: bone(`lowerarm_${s}`), end: bone(`hand_${s}`), side });
            this.legs.push({ upper: bone(`thigh_${s}`), lower: bone(`calf_${s}`), end: bone(`foot_${s}`), side });
        }
        this.spine = bone('spine_01');
        this.pelvis = bone('pelvis');
        this.head = bone('Head');
        this.mixer = new THREE.AnimationMixer(model);
        for (const name of CLIPS) {
            const clip = THREE.AnimationClip.findByName(clips, name);
            if (!clip) throw new Error(`モーションが ありません: ${name}`);
            this.actions.set(name, this.mixer.clipAction(clip));
        }
        this.figure.add(model);
        this.group.add(this.figure);
        this.play('Idle', 0, 1);
    }

    // れんだで 速さが こきざみに ゆれると、さかい目を またぐ たびに 足の 動きが はじめから やりなおしに なる
    private faster(speed: number, border: number, gait: Clip) {
        return speed > border - (this.active === this.actions.get(gait) ? 0.6 : 0);
    }

    private play(name: Clip, fade: number, rate: number, holdAt?: number) {
        const next = this.actions.get(name)!;
        if (next !== this.active) {
            next.reset().setEffectiveWeight(1).play();
            if (this.active) next.crossFadeFrom(this.active, fade, false);
            this.active = next;
        }
        next.timeScale = rate;
        if (holdAt !== undefined) next.time = holdAt;
    }

    // mixer は 前の コマと 値が 同じ 骨を 書き直さないので、戻さずに 重ねると 曲げた 分が たまり続ける
    private unpose() {
        while (this.posed.length) {
            const { bone, rest } = this.posed.pop()!;
            bone.quaternion.copy(rest);
        }
    }

    private keep(limbs: Limb[]) {
        for (const { upper, lower, end } of limbs) for (const bone of [upper, lower, end]) this.posed.push({ bone, rest: bone.quaternion.clone() });
    }

    update(w: World, dt: number) {
        const { body } = w;
        const sec = sectionOf(w);
        if (body.pose !== this.lastPose) {
            if (this.lastPose === 'air' && body.pose === 'idle') this.landing = 0.45;
            if (['hang', 'rope', 'climb', 'ledge', 'ladder', 'cliff', 'spider', 'glide', 'swim', 'crawl', 'hoist', 'hug', 'board'].includes(body.pose)) this.armBlend = 0.35;
            this.lastPose = body.pose;
        }
        this.landing = Math.max(0, this.landing - dt);
        this.armBlend = Math.min(1, this.armBlend + dt * 6);
        this.tucked += ((body.pose === 'spider' && w.phase === 'hop' ? 1 : 0) - this.tucked) * Math.min(1, dt * 30);
        this.unpose();
        this.chooseClip(w, sec);
        this.mixer.update(dt);
        this.group.position.set(body.x, body.y, body.z);
        this.placeFigure(w, sec, dt);
        this.group.updateWorldMatrix(true, true);
        this.bend(w, sec);
    }

    private chooseClip(w: World, sec: Section | undefined) {
        const { pose, speed, since } = w.body;
        if (sec && (onPlate(w, sec) || (sec.kind === 'steps' && pose === 'air'))) return this.play('Sprint', 0.12, 0, strideAt(w, sec));
        if (sec?.kind === 'glider' && onTrampoline(w)) return this.play('JumpLand', 0.12, 0, CROUCH_AT + 0.3 * (1 - sinking(w)));
        if (onPerch(w, sec)) return this.play('Idle', 0.15, 1);
        if (w.phase === 'crouch') return this.play('JumpLand', 0.12, 0, CROUCH_AT + 0.12 * (1 - crouching(w)));
        switch (pose) {
            case 'run': {
                const gait = this.faster(speed, 4.4, 'Sprint') ? 'Sprint' : 'Jog';
                return this.play(gait, 0.15, speed / GAIT_SPEED[gait]);
            }
            case 'walk': {
                const gait = this.faster(Math.abs(speed), 2.4, 'Jog') ? 'Jog' : 'Walk';
                return this.play(gait, 0.2, speed / GAIT_SPEED[gait]);
            }
            case 'balance': return this.play('Walk', 0.2, 1.25);
            case 'air': {
                const long = sec?.kind === 'diamond' && w.phase === 'air';
                return long ? this.play('Sprint', 0.12, 0, SPLIT_AT) : this.play('JumpStart', 0.12, 0, Math.min(0.12 + since, TUCK_AT));
            }
            case 'wallrun': return this.play('Sprint', 0.1, 1.3);
            case 'slide': return this.play('JumpLand', 0.15, 0, CROUCH_AT);
            case 'fall': return this.play('Roll', 0.25, 0, DIVE_AT);
            case 'knock': return this.play('Hit', 0.05, 0.4);
            case 'cheer': return this.play('Dance', 0.3, 1);
            case 'stretch': case 'psych': return this.play('Idle', 0.2, 1);
            case 'idle': return this.landing > 0 ? this.play('JumpLand', 0.08, 1.3) : this.play('Idle', 0.2, 1);
            case 'hoist': return w.phase === 'under' ? this.play('Sprint', 0.1, Math.max(0.6, speed / GAIT_SPEED.Sprint)) : this.play('Idle', 0.15, 0.6);
            default: return this.play('Idle', 0.15, 0.6);
        }
    }

    private placeFigure(w: World, sec: Section | undefined, dt: number) {
        const { pose, tilt, since } = w.body;
        const f = this.figure;
        const k = strideOf(w);
        const reaching = pose === 'air' && w.arc?.then === 'hang';
        const ease = Math.min(1, dt * 16);
        this.grasp.right += ((reaching && w.buffered ? 1 : 0) - this.grasp.right) * ease;
        this.grasp.left += ((reaching && w.buffered === 'B' ? 1 : 0) - this.grasp.left) * ease;
        const oneHanded = sec?.kind === 'glider' && reaching && k >= 1 && w.buffered;
        this.clung = oneHanded ? Math.min(1, this.clung + dt * 8) : pose === 'glide' ? this.clung : 0;
        const dip = onPerch(w, sec) ? 0.13 * (w.n === 1 ? smooth(k) : 0.3 + 0.7 * Math.abs(2 * k - 1)) : 0;
        const leaving = sec?.kind === 'bones' && w.phase === 'leave';
        this.perching = onPerch(w, sec) ? (w.n === 1 ? Math.min(1, k / 0.4) : 1) : leaving ? Math.max(0, this.perching - dt / 0.2) : 0;
        this.dip += (dip - this.dip) * Math.min(1, dt * 18);
        // 足より おそく 腰が 戻ると、足が デッキに めりこむ
        if (leaving) this.dip = Math.min(this.dip, 0.13 * smooth(this.perching));
        this.squat = THREE.MathUtils.clamp(this.squat + (pose === 'hoist' ? dt : -dt) / 0.25, 0, 1);
        if (pose === 'hoist') {
            const crouch = w.phase === 'under' ? 0.3 : w.phase === 'pass' || w.lead > 0 ? Math.min(0.64, 1.13 - w.lift) : THREE.MathUtils.lerp(0.64, 0.13, smooth(w.lift));
            this.crouch += (crouch - this.crouch) * Math.min(1, dt * 14);
            this.stoop = w.phase === 'under' ? 0 : 1 - smooth((HOIST.foot + w.lift * HOIST.rise) / 0.8);
        }
        this.recoil = Math.max(0, this.recoil - dt * 1.2);
        f.position.set(-0.3 * this.stoop * smooth(this.squat), -this.dip - this.crouch * smooth(this.squat), 0);
        f.rotation.set(0, 0, 0);
        f.position.y += pose === 'air' ? GRIP.rise * this.clung : 0;
        let pitch = 0;
        if (pose === 'rope' || pose === 'glide') {
            f.rotation.z = tilt;
            f.position.copy(v(0, REACH, 0).sub(v(0, REACH, 0).applyAxisAngle(v(0, 0, 1), tilt)));
            if (pose === 'glide') f.position.y += GRIP.rise * Math.max(this.clung, this.armBlend);
        } else if (pose === 'ladder') {
            const power = w.phase === 'hang' ? ladderPower(w) : 0;
            const shock = w.phase === 'hang' && w.pt < 0.4 ? Math.sin((w.pt / 0.4) * Math.PI) : 0;
            const pull = w.phase === 'rise' ? 0.14 + 0.24 * (1 - smooth((w.pt - 0.12) / 0.35)) : w.phase === 'sink' ? 0.14 : 0.2 * power;
            this.kip += (Math.max(power, 0.4 * shock) - this.kip) * Math.min(1, dt * 14);
            this.pull += (pull - this.pull) * Math.min(1, dt * 16);
            f.rotation.z = 0.25 * this.kip;
            f.position.copy(v(0, REACH, 0).sub(v(0, REACH, 0).applyEuler(f.rotation)));
            // まっすぐ 引きあげると、バーが 顔を つきぬける
            f.position.add(v(-w.apart - this.pull * 0.6, (GRIP.rise + 0.02) * this.armBlend + this.pull, 0));
        } else if (pose === 'balance') {
            f.rotation.x = tilt * 0.55;
        } else if (pose === 'fall') {
            pitch = leanOf(w).pitch;
            f.rotation.x = leanOf(w).roll;
        } else if (pose === 'knock') {
            f.rotation.x = leanOf(w).roll;
        } else if (pose === 'wallrun') {
            pitch = 0.25;
        } else if (pose === 'slide') {
            pitch = 0.45;
        } else if (pose === 'swim') {
            pitch = -Math.PI / 2;
        } else if (pose === 'crawl') {
            pitch = sec?.kind === 'lift' ? PROWL.pitch : crawlSlope(w, sec) - 1.3;
        } else if (pose === 'sit') {
            pitch = 0.22 + Math.sin(w.t * 31) * 0.012;
        } else if (pose === 'ledge' && sec) {
            f.position.x = -0.32 * (1 - smooth((w.body.y - (ledgeOf(w, sec).y - REACH)) / REACH));
        } else if (this.onRhombus(w, sec)) pitch = w.phase === 'over' ? -LEAN * tilt : -0.22;
        else if (onSeesaw(w, sec)) pitch = -seesawTilt(w) * 0.9;
        else if (pose === 'run') pitch = -0.08;
        this.pitch = pose === 'fall' ? pitch : this.pitch + (pitch - this.pitch) * Math.min(1, dt * 10);
        const diving = sec?.kind === 'lift' && w.phase === 'duck' ? w.pt / CRAWLING.duck : null;
        // 腰を おとすより 先に 体を たおすと、頭が かべを つきぬける
        if (diving !== null) this.pitch = PROWL.pitch * smooth((diving - 0.2) / 0.8);
        const rounding = sec?.kind === 'screw' && w.phase === 'approach' && w.body.z < 0 && w.body.x < sec.start - DETOUR.corner;
        const alongBank = sec?.kind === 'screw' && (w.phase === 'watch' || w.phase === 'dash' || w.arc?.then === 'drown');
        const mounting = sec?.kind === 'screw' && w.arc?.then === 'hang';
        const abreast = Math.atan2(-Math.cos(w.swingT), Math.sin(w.swingT));
        const facing = mounting ? abreast : rounding ? detourHeading : alongBank ? -Math.PI / 2 : sec?.kind === 'cliff' && (pose === 'cliff' || w.arc?.then === 'hang') ? Math.PI / 2 : 0;
        this.turn += (facing - this.turn) * Math.min(1, dt * 9);
        f.rotation.y = this.turn;
        if (pose === 'hang') f.rotation.y = this.turn = abreast;
        this.draped += ((pose === 'hang' || mounting ? 1 : 0) - this.draped) * Math.min(1, dt * 14);
        // ぼうの 前に つくと、遠ざかる ぼうを 追って とびつく ときに ぼうが 体を つきぬける
        if (sec?.kind === 'screw') f.position.add(v(Math.sin(w.swingT), 0, Math.cos(w.swingT)).multiplyScalar(-CHEST_GAP * this.draped));
        if (pose === 'hug') f.rotation.y = this.turn = Math.atan2(Math.sin(w.swingT), Math.cos(w.swingT));
        if (pose === 'cheer') f.rotation.y = -1.35 * smooth(since * 2.5);
        if (pose === 'stretch' || pose === 'psych') {
            f.rotation.y = this.turn = -Math.PI / 2;
            f.position.y = -(pose === 'stretch' ? stretchAt(since) : psychAt(since)).dip;
        }
        f.rotation.z += this.pitch;
        const prone = pose === 'swim' || pose === 'crawl';
        this.lying += ((prone ? 1 : 0) - this.lying) * Math.min(1, dt * 10);
        if (diving !== null) this.lying = smooth(diving / 0.7);
        this.sitting += ((pose === 'sit' ? 1 : 0) - this.sitting) * Math.min(1, dt * 8);
        if (prone || this.gettingUp(w, sec) || this.seated(w, sec)) {
            const slope = pose === 'swim' ? 0 : crawlSlope(w, sec) * this.lying;
            const up = THREE.MathUtils.lerp(0.95 - this.crouch * smooth(this.squat), pose === 'swim' ? 0.35 : sec?.kind === 'lift' ? PROWL.hip : 0.46, this.lying);
            const hip = this.seated(w, sec) ? THREE.MathUtils.lerp(up, SEAT, this.sitting) : up;
            f.position.copy(v(-Math.sin(slope) * hip, Math.cos(slope) * hip, 0).sub(v(0, 0.95, 0).applyEuler(f.rotation)));
        }
        f.position.x -= this.recoil;
        // 倒れる 向きへ 飛びこんで 見えるよう、足ではなく 腰の 高さで 回す
        if (pose === 'fall') f.position.copy(v(0, 0.95, 0).sub(v(0, 0.95, 0).applyEuler(f.rotation)));
    }

    private onRhombus(w: World, sec: Section | undefined): boolean {
        return sec?.kind === 'diamond' && w.body.pose === 'walk';
    }

    /** まるたの おかで すわって いるか、腰を 上げきる 前か */
    private seated(w: World, sec: Section | undefined): boolean {
        return sec?.kind === 'hill' && w.body.pose !== 'crawl' && this.sitting > 0.02;
    }

    /** はった 姿勢から すわりなおすか 立ちあがる 間か */
    private gettingUp(w: World, sec: Section | undefined): boolean {
        return (sec?.kind === 'hill' || sec?.kind === 'lift') && w.body.pose !== 'crawl' && this.lying > 0.02;
    }

    private bend(w: World, sec: Section | undefined) {
        const { body } = w;
        if (body.pose === 'balance' || this.onRhombus(w, sec)) {
            this.keep(this.arms);
            for (const arm of this.arms) {
                const lift = body.tilt * arm.side * 0.7;
                const wave = Math.sin(w.pt * 6 + arm.side) * 0.06;
                aimBone(arm.upper, v(0.1, -0.05 - lift + wave, arm.side).applyAxisAngle(v(0, 1, 0), this.turn), 0.95);
                aimBone(arm.lower, v(0.15, 0.1 - lift + wave, arm.side).applyAxisAngle(v(0, 1, 0), this.turn), 0.95);
            }
            return;
        }
        if (sec && this.perching > 0) return this.stepOver(w, sec, smooth(this.perching));
        if (onSeesaw(w, sec)) {
            // 真横から 写すので、横へ 広げた 腕は 重なって 見えない
            this.keep(this.arms);
            for (const arm of this.arms) {
                const lift = Math.sin(w.t * 6 + arm.side) * 0.06 - w.reach * arm.side * 0.5;
                aimBone(arm.upper, v(arm.side, lift - 0.05, arm.side * 0.35), 0.95);
                aimBone(arm.lower, v(arm.side, lift + 0.1, arm.side * 0.2), 0.95);
            }
            return;
        }
        if (sec && onPlate(w, sec) && body.pose === 'idle') {
            this.keep(this.legs);
            const leg = this.legs[leadsRight(sec, w.n) ? 1 : 0];
            reachLimb(leg, v(body.x + 0.08, body.y + ANKLE, body.z + leg.side * 0.06), v(1, 0.2, 0), smooth(body.since / 0.12));
            return;
        }
        if (body.pose === 'stretch') return this.stretch(w);
        if (body.pose === 'psych') return this.psych(w);
        if (body.pose === 'rope') return this.hangOnRope(w);
        if (body.pose === 'glide') return this.glide(w);
        if (body.pose === 'climb') return this.climb(w);
        if (body.pose === 'ladder' && sec?.kind === 'ladder') return this.hangOnBar(w, sec);
        if (body.pose === 'cliff' && sec) return this.hangOnEdge(w, sec);
        if (body.pose === 'spider' && sec?.kind === 'spider') return this.brace(w);
        if (body.pose === 'swim') return this.swim(w);
        if (sec?.kind === 'lift' && (body.pose === 'crawl' || this.gettingUp(w, sec))) return this.prowl(w, sec, body.pose === 'crawl' ? 1 : this.lying);
        if (body.pose === 'crawl') return this.crawl(w, sec, this.armBlend);
        if (this.gettingUp(w, sec)) this.crawl(w, sec, this.lying);
        if (this.seated(w, sec)) return this.scoot(w, sec!, this.sitting);
        if (this.squat > 0 && (sec?.kind === 'hoist' || sec?.kind === 'lift')) return this.hoist(w, sec, smooth(this.squat));
        if (body.pose === 'run' && (sec?.kind === 'hoist' || sec?.kind === 'lift')) return this.clearFace(w, sec);
        if (body.pose === 'hang') return this.drapeOverArm(w);
        if (body.pose === 'hug') return this.hug(w);
        if (body.pose === 'board' && sec) return this.grab(w, sec);
        if (body.pose === 'ledge' && sec) return this.pullUp(w, sec);
        if (body.pose === 'wallrun' && w.phase === 'scale' && w.n) {
            const k = smooth(w.pt / 0.6 - 0.25);
            this.keep(this.arms);
            for (const arm of this.arms) reachLimb(arm, v(sec!.end + 0.05, sec!.endY + 0.02, arm.side * 0.24), v(-0.3, -0.4, arm.side), k);
        }
        if (sec?.kind === 'screw' && (w.phase === 'watch' || w.phase === 'dash')) this.pressButton(w, sec);
        if (body.pose === 'air' && (w.arc?.then === 'hang' || w.arc?.then === 'cling') && sec?.kind !== 'spider') {
            const k = smooth(w.arc.t / w.arc.T);
            this.keep(this.arms);
            const over = sec?.kind === 'screw';
            const aim = (x: number, y: number, z: number) => v(x, y, z).applyAxisAngle(UP, this.turn);
            for (const arm of this.arms) {
                const weight = sec?.kind === 'glider' ? this.grasp[arm.side === 1 ? 'right' : 'left'] : k;
                aimBone(arm.upper, over ? aim(1, 0.7, arm.side * 0.25) : v(0.45, 1, arm.side * 0.15), weight);
                aimBone(arm.lower, over ? aim(1, 0.3, arm.side * 0.1) : v(0.25, 1, 0), weight);
                if (arm.side === 1 && this.clung) this.gripBar(arm, v(body.x, body.y + REACH, 0.27), true, this.clung);
            }
        }
        if (body.pose === 'cheer') {
            this.keep(this.arms);
            for (const arm of this.arms) {
                const wave = Math.sin(w.t * 7) * 0.15;
                aimBone(arm.upper, v(-arm.side * (0.45 + wave), 1, 0.1), 0.9);
                aimBone(arm.lower, v(-arm.side * (0.2 + wave), 1, 0.05), 0.9);
            }
        }
    }

    private stepOver(w: World, sec: Section, weight: number) {
        this.keep([...this.arms, ...this.legs]);
        const k = strideOf(w);
        const swing = smooth(k);
        const leads = (side: number) => (w.n % 2 === 1) === (side === 1);
        const from = perchOf(sec, Math.max(0, w.n - 2));
        const back = perchOf(sec, w.n - 1);
        const to = perchOf(sec, w.n);
        for (const leg of this.legs) {
            const flat = leg.end.getWorldQuaternion(new THREE.Quaternion());
            const foot = leads(leg.side)
                ? v(THREE.MathUtils.lerp(from.x, to.x, swing), THREE.MathUtils.lerp(from.y, to.y, swing) + Math.sin(k * Math.PI) * 0.16, 0)
                : v(back.x, back.y, 0);
            foot.add(v(-0.05, ANKLE, leg.side * 0.07));
            // 関節の 角度で なじませると、とちゅうで 足が 足場に めりこむ
            reachLimb(leg, leg.end.getWorldPosition(new THREE.Vector3()).lerp(foot, weight), v(1, 0.2, 0), Math.min(1, weight * 5));
            setWorldRotation(leg.end, flat, 1);
        }
        for (const arm of this.arms) {
            // 前後へ 大きく 開くと、体の 前と うしろを とおる ほねに 腕が つきぬける
            const ahead = (2 * swing - 1) * (leads(arm.side) ? -0.3 : 0.3);
            const sway = Math.sin(w.t * 4) * arm.side * 0.08;
            aimBone(arm.upper, v(ahead, sway - 0.2, arm.side), 0.95 * weight);
            aimBone(arm.lower, v(ahead, sway + 0.2, arm.side), 0.95 * weight);
        }
    }

    /** 前・上・右を、いま むいて いる 向きに 合わせた 世界の 向きに する */
    private facing(ahead: number, up: number, right: number) {
        return v(ahead, up, right).applyAxisAngle(UP, this.turn);
    }

    private leanSpine(ahead: number, right: number) {
        this.lean(this.spine, ahead, right);
    }

    private lean(bone: THREE.Object3D, ahead: number, right: number) {
        this.posed.push({ bone, rest: bone.quaternion.clone() });
        const lean = new THREE.Quaternion().setFromAxisAngle(this.facing(1, 0, 0), right)
            .multiply(new THREE.Quaternion().setFromAxisAngle(this.facing(0, 0, 1), -ahead));
        setWorldRotation(bone, lean.multiply(bone.getWorldQuaternion(new THREE.Quaternion())), 1);
    }

    /** 体を dip だけ しずめても、足を もとの 地面に つけた ままに する */
    private bendKnees(dip: number) {
        if (dip <= 0) return;
        for (const leg of this.legs) {
            const flat = leg.end.getWorldQuaternion(new THREE.Quaternion());
            const foot = leg.end.getWorldPosition(new THREE.Vector3()).addScaledVector(UP, dip);
            reachLimb(leg, foot, this.facing(1, 0.1, leg.side * 0.25));
            setWorldRotation(leg.end, flat, 1);
        }
    }

    private makeFist(arm: Limb, weight: number) {
        const suffix = arm.side === 1 ? 'r' : 'l';
        const bone = (name: string) => arm.end.getObjectByName(`${name}_${suffix}`)!;
        const at = (o: THREE.Object3D) => o.getWorldPosition(v(0, 0, 0));
        const along = at(bone('middle_01')).sub(at(arm.end)).normalize();
        const palm = at(bone('index_01')).sub(at(bone('pinky_01'))).cross(along).multiplyScalar(arm.side).normalize();
        for (const finger of ['index', 'middle', 'ring', 'pinky']) for (const [i, rad] of [1.3, 2.7, 3.7].entries()) {
            const joint = bone(`${finger}_0${i + 1}`);
            this.posed.push({ bone: joint, rest: joint.quaternion.clone() });
            aimBone(joint, along.clone().multiplyScalar(Math.cos(rad)).addScaledVector(palm, Math.sin(rad)), weight);
        }
    }

    private stretch(w: World) {
        const { overhead, lean, cross, squat, dip } = stretchAt(w.body.since);
        this.keep([...this.arms, ...this.legs]);
        this.leanSpine(squat * 0.55, lean);
        this.bendKnees(dip);
        const top = this.head.getWorldPosition(v(0, 0, 0)).add(this.facing(0.02, 0.5, 0).applyAxisAngle(this.facing(1, 0, 0), lean));
        for (const arm of this.arms) {
            if (overhead) {
                reachLimb(arm, top.clone().add(this.facing(0, 0, arm.side * 0.05)), this.facing(-0.1, 0, arm.side), overhead);
                aimBone(arm.end, this.facing(0, 1, -arm.side * 0.5), overhead);
            }
            if (squat) {
                const knee = this.legs.find((leg) => leg.side === arm.side)!.lower.getWorldPosition(v(0, 0, 0));
                reachLimb(arm, knee.add(this.facing(0.02, 0.13, arm.side * 0.03)), this.facing(-0.3, 0, arm.side), squat);
                aimBone(arm.end, this.facing(0.6, -0.8, 0), squat);
            }
        }
        if (!cross) return;
        const [hook, pulled] = this.arms;
        aimBone(pulled.upper, this.facing(0.75, -0.12, -0.85), cross);
        aimBone(pulled.lower, this.facing(0.2, -0.05, -1), cross);
        aimBone(pulled.end, this.facing(0.1, 0, -1), cross);
        const elbow = pulled.lower.getWorldPosition(v(0, 0, 0)).add(this.facing(0.08, -0.08, -0.08));
        reachLimb(hook, elbow, this.facing(0.3, -1, hook.side * 0.6), cross);
        aimBone(hook.end, this.facing(-0.5, 0.6, 0.6), cross);
    }

    private psych(w: World) {
        const { slap, apart, load, burst, dip } = psychAt(w.body.since);
        this.keep([...this.arms, ...this.legs]);
        this.leanSpine(0.3 * load * (1 - burst) - 0.1 * burst, 0);
        this.bendKnees(dip);
        const head = this.head.getWorldPosition(v(0, 0, 0));
        const pump = Math.sin(w.body.since * 16) * 0.05 * burst;
        for (const arm of this.arms) {
            if (slap) {
                reachLimb(arm, head.clone().add(this.facing(0.09, -0.06, arm.side * (0.13 + apart))), this.facing(0.4, -1, arm.side * 0.7), slap);
                aimBone(arm.end, this.facing(0, 1, -arm.side * 0.15), slap);
            }
            if (!load) continue;
            aimBone(arm.upper, this.facing(-0.35, -1, arm.side * 0.45), load);
            aimBone(arm.lower, this.facing(0.9, 0.35, arm.side * 0.05), load);
            aimBone(arm.end, this.facing(0.9, 0.4, 0), load);
            if (arm.side === 1 && burst) {
                aimBone(arm.upper, this.facing(0.15, 1, 0.35 + pump), burst);
                aimBone(arm.lower, this.facing(0.05, 1, 0.05 + pump), burst);
                aimBone(arm.end, this.facing(0, 1, 0), burst);
            }
            this.makeFist(arm, load);
        }
    }

    private lookUp(rad: number) {
        this.posed.push({ bone: this.head, rest: this.head.quaternion.clone() });
        const turn = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), rad);
        setWorldRotation(this.head, turn.multiply(this.head.getWorldQuaternion(new THREE.Quaternion())), 1);
    }

    private swim(w: World) {
        this.keep([...this.arms, ...this.legs]);
        this.lookUp(0.5);
        const { x, y } = w.body;
        const k = smooth(w.beat / 0.24);
        for (const arm of this.arms) {
            const pulling = (w.n % 2 === 1) === (arm.side === -1);
            const angle = pulling ? k * Math.PI : Math.PI * (1 + k);
            reachLimb(arm, v(x + 0.48 + Math.cos(angle) * 0.52, y + 0.4 - Math.sin(angle) * 0.42, arm.side * 0.24), v(0, 0.4, arm.side), this.armBlend);
        }
        for (const leg of this.legs) {
            const kick = Math.sin(w.t * 13 + (leg.side > 0 ? 0 : Math.PI)) * 0.26;
            aimBone(leg.upper, v(-1, kick, leg.side * 0.05), 0.9);
            aimBone(leg.lower, v(-1, kick * 0.5 + 0.12, 0), 0.9);
            aimBone(leg.end, v(-1, -0.2, 0), 0.7);
        }
    }

    private crawl(w: World, sec: Section | undefined, weight: number) {
        this.keep([...this.arms, ...this.legs]);
        this.lookUp(0.7 * weight);
        const { x } = w.body;
        const k = smooth(w.beat / (sec?.kind === 'hill' ? 0.25 : 0.12));
        const run = Math.cos(crawlSlope(w, sec));
        for (const [limbs, at, height] of [[this.arms, CRAWL_HALF, 0.05], [this.legs, -CRAWL_HALF, ANKLE]] as const) {
            for (const limb of limbs) {
                const ahead = (w.n % 2 === 1) === (limb.side === -1) === (limbs === this.arms);
                const step = (ahead ? 2 * k - 1 : 1 - 2 * k) * 0.15;
                const lift = ahead ? Math.sin(k * Math.PI) * 0.1 : 0;
                const reach = x + (at + step) * run;
                reachLimb(limb, v(reach, groundAt(w, sec, reach) + height + lift, limb.side * 0.22), limbs === this.arms ? v(-0.4, 0, limb.side) : v(1, -0.6, limb.side * 0.5), weight);
            }
        }
    }

    /** 地面 すれすれに ふせ、前の 手を 遠くへ のばし、はんたいの ひざを わきへ 引きつけて、けりのばす */
    private prowl(w: World, sec: Section, weight: number) {
        this.keep([...this.arms, ...this.legs]);
        const { x, y, z } = w.body;
        const k = smooth(w.beat / PROWL.sec);
        const settled = w.phase === 'duck' ? smooth(w.pt / CRAWLING.duck) : 1;
        const lead = w.hops % 2 ? 1 : -1;
        const turned = new THREE.Quaternion().setFromAxisAngle(UP, lead * (2 * k - 1) * PROWL.twist * weight * settled);
        this.posed.push({ bone: this.spine, rest: this.spine.quaternion.clone() });
        setWorldRotation(this.spine, turned.multiply(this.spine.getWorldQuaternion(new THREE.Quaternion())), 1);
        // もちあげて いた ときの 前かがみを いちどに ほどくと、体が はね起きて 見える
        if (settled < 1) this.leanSpine(THREE.MathUtils.lerp(0.75, 0.02, this.raised) * (1 - settled), 0);
        this.lookUp(weight * settled);
        this.clearFace(w, sec);
        const place = (limb: Limb, target: THREE.Vector3) => (settled < 1 ? this.bracedAt(limb, w).lerp(target, settled) : target);
        for (const arm of this.arms) {
            const reaching = arm.side === lead;
            const out = reaching ? k : 1 - k;
            const lift = reaching ? Math.sin(k * Math.PI) * 0.12 : 0;
            const hand = v(x + THREE.MathUtils.lerp(PROWL.hand[0], PROWL.hand[1], out), y + 0.05 + lift, z + arm.side * THREE.MathUtils.lerp(0.34, 0.2, out));
            reachLimb(arm, place(arm, hand), v(-0.5, 0.7, arm.side), weight);
            this.turnPalm(arm, v(1, 0, 0), DOWN, weight * settled);
        }
        for (const leg of this.legs) {
            const kicking = leg.side === lead;
            const out = kicking ? k : 1 - k;
            const lift = kicking ? 0 : Math.sin(k * Math.PI) * 0.06;
            const foot = v(x + THREE.MathUtils.lerp(PROWL.foot[0], PROWL.foot[1], out), y + PROWL.heel + lift, z + leg.side * THREE.MathUtils.lerp(0.42, 0.16, out));
            const at = leg.end.getWorldPosition(new THREE.Vector3()).lerp(place(leg, foot), weight);
            // 腰が 上がりきる 前に 走りの 足を かさねると、足が 地面に めりこむ
            at.y = Math.max(at.y, y + ANKLE + (PROWL.heel - ANKLE) * weight * settled);
            reachLimb(leg, at, v(0.6, 0.1, leg.side * weight));
            aimBone(leg.end, v(0.35, -1, leg.side * 0.3 * (1 - out)), weight * settled);
        }
    }

    private scoot(w: World, sec: Section, weight: number) {
        this.keep([...this.arms, ...this.legs]);
        this.lookUp(-0.45 * weight);
        const { probe, rest, hand } = scootOf(w);
        const on = (d: number, height: number, z: number) => v(sec.start + d, sec.y + hillHeight(d) + height, z);
        const probing = w.hops % 2 ? 1 : -1;
        for (const leg of this.legs) {
            const d = leg.side === probing ? probe : rest;
            const next = Math.abs(d - Math.round((d - logOf(0)) / LOG_STEP) * LOG_STEP - logOf(0)) / LOG_STEP;
            reachLimb(leg, on(d, ANKLE + next * 0.18, leg.side * 0.17), v(0.5, 1, leg.side * 0.25), weight);
        }
        for (const arm of this.arms) reachLimb(arm, on(hand, 0.04, arm.side * 0.34), v(-1, 0.1, arm.side * 0.6), weight);
    }

    /** こしを おとし、またを ひらいて かべを もちあげ、ささえた まま かわるがわる 足を ずらして 下へ 進む */
    private hoist(w: World, sec: Section, weight: number) {
        const { x, y, z } = w.body;
        const holding = w.body.pose === 'hoist';
        const lifting = holding && w.phase !== 'under';
        if (holding) this.duck = lifting ? 0 : smooth(w.pt / HOISTING.duck);
        const { duck, stoop } = this;
        if (lifting) this.raised = smooth(w.lift);
        const up = this.raised;
        const hold = weight * (1 - duck);
        const grip = lifting ? weight : w.phase === 'under' ? weight * (1 - smooth(w.pt / 0.26)) : 0;
        const strain = lifting ? Math.sin(w.t * 47) * 0.014 * w.power : 0;
        const feet = this.legs.map(({ end }) => ({
            flat: end.getWorldQuaternion(new THREE.Quaternion()),
            rest: end.getWorldPosition(new THREE.Vector3()).addScaledVector(UP, this.crouch * weight),
        }));
        this.keep([...this.arms, ...this.legs]);
        this.lean(this.pelvis, (0.25 * duck + 0.3 * stoop) * weight, 0);
        this.leanSpine(THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.75, 0.02, up) + 0.38 * stoop, 0.55, duck) * weight + strain, 0);
        this.lookUp(THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.55, 0.15, up), 0.25, duck) * weight);
        this.clearFace(w, sec);

        const passing = w.phase === 'pass';
        const step = passing ? 1 : smooth((w.lift - 0.45) / 0.4);
        this.legs.forEach((leg, i) => {
            const left = leg.side === -1;
            if (lifting) {
                const foot = v(hoistOf(sec, w.n) + HOIST.from, y + ANKLE, z + leg.side * THREE.MathUtils.lerp(0.42, 0.3, step));
                if (left) foot.add(v(HOIST.step * step, Math.sin(step * Math.PI) * 0.06, 0));
                const shuffle = shuffled(Math.max(0, w.lead), left);
                // 「もちあげ」の lead は くぐる ための 体の 位置で、足まで ずらすと 飛びこむ しゅんかんに 足が うしろへ とぶ
                const drift = sec.kind === 'lift' ? 0 : w.lead;
                foot.add(passing ? v(shuffle.x, shuffle.y, 0) : v(drift, 0, 0));
                this.braced.set(leg, foot.sub(w.body));
            }
            const { rest } = feet[i];
            // しずめた 腰より かかとが 高く 上がると、ひざが 体に めりこむ
            rest.y -= Math.max(0, rest.y - y - ANKLE) * 0.4 * duck * weight;
            // 地面の 位置に 残すと、走りだした 体に ひきずられて 足が のびきる
            const foot = rest.lerp(this.bracedAt(leg, w), hold);
            const line = foot.clone().sub(leg.upper.getWorldPosition(v(0, 0, 0))).normalize();
            // むきを 決めうちに すると、足が うしろへ のびた ときに ひざの 曲がる むきが 1コマで 入れかわる
            reachLimb(leg, foot, v(-line.y, line.x, 0).lerp(v(0.55, 0.15, leg.side), hold));
            setWorldRotation(leg.end, new THREE.Quaternion().setFromAxisAngle(UP, -leg.side * 0.55 * hold).multiply(feet[i].flat), 1);
        });

        for (const arm of this.arms) {
            const rest = arm.end.getWorldPosition(new THREE.Vector3());
            if (lifting) {
                const wall = hoistOf(sec, w.n);
                const half = HOIST.thick / 2 + THREE.MathUtils.lerp(0.06, 0, up);
                const hand = v(THREE.MathUtils.clamp(x + 0.08, wall - half, wall + half), y + HOIST.foot + w.lift * HOIST.rise - 0.035, z + arm.side * THREE.MathUtils.lerp(0.24, 0.32, up));
                this.braced.set(arm, hand.sub(w.body));
            }
            reachLimb(arm, rest.lerp(this.bracedAt(arm, w), grip), v(-0.2, -0.5, arm.side), smooth(grip * 2));
            this.turnPalm(arm, v(1, 0, arm.side * up), UP, grip);
        }
    }

    /** 顔が おもかべの 面より 先へ 出る ぶんだけ、体を うしろへ ひく。手足を のばす 前に よぶ */
    private clearFace(w: World, sec: Section) {
        if (!['approach', 'heave', 'lock', 'duck'].includes(w.phase) || w.n >= HOIST.count) return;
        const head = this.head.getWorldPosition(v(0, 0, 0));
        if (head.y + FACE.top < w.body.y + HOIST.foot + w.lift * HOIST.rise) return;
        const over = head.x + FACE.front - (hoistOf(sec, w.n) - HOIST.thick / 2);
        if (over <= 0) return;
        this.recoil += over;
        this.figure.position.x -= over;
        this.figure.updateWorldMatrix(true, true);
    }

    private bracedAt(limb: Limb, w: World) {
        return this.braced.get(limb)!.clone().add(w.body);
    }

    private turnPalm(arm: Limb, along: THREE.Vector3, toward: THREE.Vector3, weight: number) {
        aimBone(arm.end, along, weight);
        const suffix = arm.side === 1 ? 'r' : 'l';
        const at = (name: string) => arm.end.getObjectByName(`${name}_${suffix}`)!.getWorldPosition(v(0, 0, 0));
        const palm = at('index_01').sub(at('pinky_01')).cross(along).multiplyScalar(arm.side).normalize();
        const world = arm.end.getWorldQuaternion(new THREE.Quaternion());
        setWorldRotation(arm.end, new THREE.Quaternion().setFromUnitVectors(palm, toward).multiply(world), weight);
    }

    private pressButton(w: World, sec: Section) {
        const pushed = w.phase === 'dash';
        // 押してから 手を 動かしはじめると、ぼうが 先に 回りだして 見えるので、待つ 間から かざして おく
        const weight = pushed ? 1 - smooth((w.pt - 0.2) / 0.2) : smooth(w.pt / 0.25);
        if (weight === 0) return;
        this.keep(this.arms);
        const { x, y, z } = buttonOf(sec);
        const down = pushed ? Math.min(1, w.pt / BUTTON.sec) : 0;
        const [arm] = this.arms;
        reachLimb(arm, v(x, y + THREE.MathUtils.lerp(0.2, 0.04 - BUTTON.sink, down), z - 0.08), v(-arm.side, 0.3, -0.5), weight);
        aimBone(arm.end, v(0, -0.25, 1), weight);
    }

    private drapeOverArm(w: World) {
        this.keep([...this.arms, ...this.legs]);
        const { x, y, z } = w.body;
        const facing = v(Math.sin(w.swingT), 0, Math.cos(w.swingT));
        const across = v(-Math.cos(w.swingT), 0, Math.sin(w.swingT));
        for (const arm of this.arms) {
            const hand = v(x, y + DRIVER.chest + 0.1, z).addScaledVector(facing, DRIVER.r + 0.05).addScaledVector(across, arm.side * 0.24);
            reachLimb(arm, hand, UP, this.armBlend);
            aimBone(arm.end, facing.clone().multiplyScalar(0.3).setY(-1), this.armBlend);
        }
        const sway = Math.sin(w.pt * 5) * 0.08;
        for (const leg of this.legs) {
            const trail = (ahead: number) => facing.clone().multiplyScalar(ahead).addScaledVector(across, 0.15 + leg.side * 0.06).setY(-1);
            aimBone(leg.upper, trail(0.25 + sway), 0.9);
            aimBone(leg.lower, trail(sway - 0.1), 0.9);
        }
    }

    private hug(w: World) {
        this.keep([...this.arms, ...this.legs]);
        const { x, y, z } = w.body;
        const ahead = v(Math.cos(w.swingT), 0, -Math.sin(w.swingT));
        const across = v(Math.sin(w.swingT), 0, Math.cos(w.swingT));
        const out = (side: number) => across.clone().multiplyScalar(side).addScaledVector(ahead, -0.2);
        const on = (depth: number, side: number, height: number) => v(x, y + height, z).addScaledVector(ahead, depth).addScaledVector(across, side);
        for (const arm of this.arms) reachLimb(arm, on(0.72, arm.side * 0.34, 1.35 + arm.side * 0.06), out(arm.side), this.armBlend);
        for (const leg of this.legs) reachLimb(leg, on(0.58, leg.side * 0.36, 0.45), out(leg.side), this.armBlend);
    }

    private grab(w: World, sec: Section) {
        this.keep([...this.arms, ...this.legs]);
        this.lookUp(0.4);
        const { x, y } = w.body;
        const wall = x + 0.36;
        const k = smooth(w.pt / BOARD_SEC);
        for (const arm of this.arms) {
            const mine = (i: number) => i >= 0 && (w.letters[i] === 'B') === (arm.side === 1);
            const heightOf = (from: number) => {
                let i = from;
                while (i >= 0 && !mine(i)) i -= 1;
                return Math.max(y + 0.95, i < 0 ? 0 : sec.y + gripY(i));
            };
            const height = mine(w.n - 1) ? THREE.MathUtils.lerp(heightOf(w.n - 2), heightOf(w.n - 1), k) : heightOf(w.n - 1);
            reachLimb(arm, v(wall, height, arm.side * GRIP_Z), v(-0.5, -0.5, arm.side), this.armBlend);
        }
        for (const leg of this.legs) {
            const step = ((w.n % 2 === 1) === (leg.side === 1) ? k : 1 - k) * 0.28;
            reachLimb(leg, v(wall - 0.08, y + 0.2 + step, leg.side * 0.2), v(0.3, 0.4, leg.side), this.armBlend);
        }
    }

    private hangOnRope(w: World) {
        this.keep([...this.arms, ...this.legs]);
        const angle = swingAngle(w);
        const along = v(-Math.sin(angle), Math.cos(angle), 0);
        const hand = v(w.body.x, w.body.y + REACH, 0);
        const forward = v(Math.cos(angle), Math.sin(angle), 0);
        const kick = Math.sin(angle * 1.4) * 0.5;
        for (const arm of this.arms) reachLimb(arm, hand.clone().addScaledVector(along, arm.side * 0.07 - 0.12).setZ(arm.side * 0.03), v(0, -0.3, arm.side), this.armBlend);
        for (const leg of this.legs) {
            aimBone(leg.upper, along.clone().multiplyScalar(-1).addScaledVector(forward, 0.75 + kick).setZ(leg.side * 0.1), 0.9);
            aimBone(leg.lower, along.clone().multiplyScalar(-1).addScaledVector(forward, -0.55 + kick).setZ(-leg.side * 0.1), 0.9);
        }
    }

    private glide(w: World) {
        this.keep([...this.arms, ...this.legs]);
        this.lookUp(0.15);
        const { x, y, tilt } = w.body;
        for (const arm of this.arms) this.gripBar(arm, v(x, y + REACH, arm.side * 0.27), arm.side === 1, arm.side === 1 ? Math.max(this.clung, this.armBlend) : this.armBlend);
        for (const leg of this.legs) {
            aimBone(leg.upper, v(0.45 + tilt * 1.5, -1, leg.side * 0.05), 0.9);
            aimBone(leg.lower, v(-0.35 + tilt, -1, 0), 0.9);
            aimBone(leg.end, v(0.35, -1, 0), 0.7);
        }
    }

    /** over なら 手のひらを 前へ むける 順手、そうでなければ 手前へ むける 逆手で、横に わたした バーを にぎる */
    private gripBar(arm: Limb, bar: THREE.Vector3, over: boolean, weight: number) {
        const palm = over ? 1 : -1;
        reachLimb(arm, bar.clone().add(v(-palm * GRIP.back, -GRIP.below, 0)), v(-0.3, -0.5, arm.side), weight);
        aimBone(arm.end, v(palm * 0.1, 1, 0), weight);
        const suffix = arm.side === 1 ? 'r' : 'l';
        const bone = (name: string) => arm.end.getObjectByName(`${name}_${suffix}`)!;
        const across = bone('index_01').getWorldPosition(v(0, 0, 0)).sub(bone('pinky_01').getWorldPosition(v(0, 0, 0)));
        const inward = -palm * arm.side;
        const twist = Math.atan2(across.x, across.z) - (inward > 0 ? 0 : Math.PI);
        const turn = -Math.atan2(Math.sin(twist), Math.cos(twist));
        const turned = (bone: THREE.Object3D, axis: THREE.Vector3, rad: number) => setWorldRotation(bone, new THREE.Quaternion().setFromAxisAngle(axis, rad).multiply(bone.getWorldQuaternion(new THREE.Quaternion())), weight);
        // 手首だけで 回すと 皮が ねじ切れて 見える
        const forearm = arm.end.getWorldPosition(v(0, 0, 0)).sub(arm.lower.getWorldPosition(v(0, 0, 0))).normalize();
        turned(arm.lower, forearm, turn / 2);
        turned(arm.end, UP, turn / 2);
        const curl = (name: string, dir: THREE.Vector3) => {
            const joint = bone(name);
            this.posed.push({ bone: joint, rest: joint.quaternion.clone() });
            aimBone(joint, dir, weight);
        };
        for (const finger of ['index', 'middle', 'ring', 'pinky']) for (const [i, rad] of GRIP.curl.entries()) curl(`${finger}_0${i + 1}`, v(palm * Math.sin(rad), Math.cos(rad), 0));
        for (const [i, rad] of GRIP.thumb.entries()) curl(`thumb_0${i + 1}`, v(palm * Math.sin(rad), Math.cos(rad), inward * 0.3));
    }

    private hangOnBar(w: World, sec: Section & { kind: 'ladder' }) {
        this.keep([...this.arms, ...this.legs]);
        this.lookUp(0.35);
        const bar = barOf(sec, w.n);
        for (const arm of this.arms) this.gripBar(arm, v(bar.x - w.apart, w.body.y + REACH - Math.sin(barLean(w)) * arm.side * 0.34, arm.side * 0.34), true, this.armBlend);
        const tuck = this.kip * 1.9;
        for (const leg of this.legs) {
            aimBone(leg.upper, v(Math.sin(0.12 + tuck), -Math.cos(0.12 + tuck), leg.side * 0.05), 0.9);
            aimBone(leg.lower, v(-0.3 - this.kip * 0.5, -1, 0), 0.9);
            aimBone(leg.end, v(0.35, -1, 0), 0.7);
        }
    }

    private hangOnEdge(w: World, sec: Section) {
        this.keep([...this.arms, ...this.legs]);
        this.lookUp(0);
        const k = w.n ? Math.min(1, w.pt / cliffSec(w)) : 1;
        const from = holdOf(sec, Math.max(0, w.n - 1));
        const to = holdOf(sec, w.n);
        for (const arm of this.arms) {
            const at = smooth(k * 1.7 - (arm.side === 1 ? 0 : 0.7));
            const lift = Math.sin(at * Math.PI) * 0.08;
            reachLimb(arm, v(THREE.MathUtils.lerp(from.x, to.x, at) + arm.side * 0.17, THREE.MathUtils.lerp(from.y, to.y, at) - 0.02 + lift, -0.2), v(arm.side, -0.4, 0.4), this.armBlend);
        }
        const sway = Math.sin(k * Math.PI) * 0.35 + Math.sin(w.t * 5) * 0.12 * (1 - w.grip);
        for (const leg of this.legs) {
            aimBone(leg.upper, v(leg.side * 0.08 - sway, -1, -0.12), 0.9);
            aimBone(leg.lower, v(-sway * 1.3, -1, 0.35), 0.9);
        }
    }

    private brace(w: World) {
        this.keep([...this.arms, ...this.legs]);
        const planted = w.body.x + SPIDER_STEP * w.n - w.lead;
        // 待機の 姿勢は 右肩が うしろに あり、左と 同じ 位置では 手が 壁に とどかない
        const rear = this.arms.find((arm) => arm.side === 1);
        for (const [limbs, ahead, base] of [[this.arms, 0, 1.3], [this.legs, 0.1, 0.28]] as const) {
            for (const limb of limbs) {
                const front = (w.n % 2 === 1) === (limb.side === -1) === (limbs === this.arms);
                const x = planted + ahead - (limb === rear ? 0.13 : 0) + (front ? SPIDER_STEP / 2 : SPIDER_STEP * (2 * smooth(w.reach) - 0.5));
                const off = this.tucked * 0.16 + (front ? 0 : Math.sin(w.reach * Math.PI) * 0.16 + (w.charge > 0 ? 0.08 : 0));
                const target = v(x, w.body.y + base + (limbs === this.arms ? 0.05 : 0.18) * this.tucked, limb.side * (SPIDER_HALF + (limbs === this.arms ? 0.02 - PRESS.off : -0.05) - off));
                reachLimb(limb, target, limbs === this.arms ? v(-0.2, -1, 0) : v(1, 0.5, 0), this.armBlend);
                if (limbs === this.legs) aimBone(limb.end, v(0.6, -0.4, limb.side * 0.5), 0.6);
                else this.pressPalm(limb, this.armBlend);
            }
        }
    }

    /** 体の 横の 壁に、指を 上へ ひらいて 手のひらを 当てる */
    private pressPalm(arm: Limb, weight: number) {
        const suffix = arm.side === 1 ? 'r' : 'l';
        const bone = (name: string) => arm.end.getObjectByName(`${name}_${suffix}`)!;
        const at = (o: THREE.Object3D) => o.getWorldPosition(v(0, 0, 0));
        const frame = (up: THREE.Vector3, across: THREE.Vector3) => {
            const y = up.clone().normalize();
            const z = across.clone().cross(y).normalize();
            return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
        };
        const now = frame(at(bone('middle_01')).sub(at(arm.end)), at(bone('index_01')).sub(at(bone('pinky_01'))));
        const turn = frame(v(PRESS.hand[0], PRESS.hand[1], 0), v(1, 0, 0)).multiply(now.invert());
        const flat = turn.clone().multiply(arm.end.getWorldQuaternion(new THREE.Quaternion()));
        // 手首だけで 回すと 皮が ねじ切れて 見える
        const forearm = at(arm.end).sub(at(arm.lower)).normalize();
        const twist = 2 * Math.atan2(forearm.dot(v(turn.x, turn.y, turn.z)), turn.w);
        const roll = new THREE.Quaternion().setFromAxisAngle(forearm, Math.atan2(Math.sin(twist), Math.cos(twist)) / 2);
        setWorldRotation(arm.lower, roll.multiply(arm.lower.getWorldQuaternion(new THREE.Quaternion())), weight);
        setWorldRotation(arm.end, flat, weight);
        for (const [finger, [ahead, up]] of Object.entries(PRESS.fingers)) for (const i of [1, 2, 3]) {
            const joint = bone(`${finger}_0${i}`);
            this.posed.push({ bone: joint, rest: joint.quaternion.clone() });
            aimBone(joint, v(ahead, up, 0), weight);
        }
    }

    private climb(w: World) {
        this.keep([...this.arms, ...this.legs]);
        this.lookUp(0.4);
        const rope = w.body.x + 0.3;
        for (const [limbs, base, bend] of [[this.arms, 1.62, v(-0.5, -0.5, 0)], [this.legs, 0.42, v(1, 0.2, 0)]] as const) {
            for (const limb of limbs) {
                const upper = (w.n % 2 === 1) === (limb.side === -1);
                const k = smooth(w.beat / 0.14);
                const high = limbs === this.arms ? 0.22 : 0.14;
                const offset = upper ? -high + 2 * high * k : high - 2 * high * k;
                const target = v(rope, w.body.y + base + offset, limb.side * (limbs === this.arms ? 0.03 : 0.08));
                reachLimb(limb, target, bend.clone().setZ(limb.side * (limbs === this.arms ? 1 : 0.7)), this.armBlend);
            }
        }
    }

    private pullUp(w: World, sec: Section) {
        this.keep([...this.arms, ...this.legs]);
        const ledge = ledgeOf(w, sec);
        const hand = (side: number) => v(ledge.x + 0.08, ledge.y + 0.03, w.body.z + side * (0.24 + k * 0.08));
        const k = THREE.MathUtils.clamp((w.body.y - (ledge.y - REACH)) / REACH, 0, 1);
        const fade = 1 - smooth((k - 0.75) / 0.25);
        for (const arm of this.arms) reachLimb(arm, hand(arm.side), v(-0.7, 0.2, arm.side * 0.6), this.armBlend * fade);
        for (const leg of this.legs) {
            const dangling = sec.kind === 'diamond';
            const step = Math.sin((dangling ? w.reach * 16 : w.n * 2.2) + (leg.side > 0 ? 0 : Math.PI)) * 0.16;
            const foot = w.body.y + 0.3 + step;
            reachLimb(leg, v(dangling ? w.body.x + step * 0.8 : wallAt(sec, foot) - 0.1, foot, w.body.z + leg.side * 0.13), v(0.2, 0.6, leg.side), 0.85 * fade);
        }
        this.posed.push({ bone: this.spine, rest: this.spine.quaternion.clone() });
        const lean = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -0.7 * Math.sin(k * Math.PI));
        setWorldRotation(this.spine, lean.multiply(this.spine.getWorldQuaternion(new THREE.Quaternion())), 1);
        // 背骨を 倒すと 肩が 動いて 手が 縁から 外れるため、腕だけ もう一度 合わせる
        for (const arm of this.arms) reachLimb(arm, hand(arm.side), v(-0.7, 0.2, arm.side * 0.6), fade);
    }
}
