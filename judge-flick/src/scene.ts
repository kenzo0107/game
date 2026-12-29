import * as THREE from 'three';
import { GLTFLoader, SkeletonUtils } from './addons';
import type { Quality } from './quality';
import { alignSkeletons, cloneWithSharedSkeletons } from './skeletonShare';
import { CAMERA_LEAD, framingFor, overviewFor, toWorld, type Framing } from './framing';
import type { PlayerDef, Stage, Vec } from './types';
import { BALL_RADIUS, NET_DEPTH_M } from './goalNet';
import kickLongLeft from './clips/kick-long-left.json';
import kickLongRight from './clips/kick-long-right.json';
import kickShortLeft from './clips/kick-short-left.json';
import kickShortRight from './clips/kick-short-right.json';
import kickShotLeft from './clips/kick-shot-left.json';
import kickShotRight from './clips/kick-shot-right.json';
import { DIVE, divePose, KICKS, RECOVER_S, kickEnded, nearFoot, type KickFoot, type KickStyle } from './kick';
import { BACK_RUN, BACK_STEP, DASH, SHOULDER_CHECK, SIDE_ON, TRAP_CATCH_S, TRAP_S, backRunBounce, backRunFeet, backStepBounce, backStepFeet, sideStepFeet, SIDE_STEP, curveDashes, dashCenters, trapMotion } from './motion';

const FIELD = { width: 68, length: 105 };
const GOAL_SIZE = { width: 7.32, height: 2.44 };
const PX_PER_M = 12;
const COLORS = { home: 0x1e63d6, away: 0xf5b400, keeper: 0x2fa84f, skin: 0xf1c7a0, shorts: 0x1b1b2a };
const BALL_DETAIL = 14;
const PENTAGON_RADIUS = 0.36;
const PLAYER_SCALE = 1.35;
const LOOK_YAW = 0.5;
const LOOK_SHIFT = 9;
const SIGHT_RADIUS = 13;
const SIGHT_HALF_RAD = 0.95;
/** 首を ふる 選手を 画面の 外へ 出さずに、向きだけ 変わって 見える 量 */
const SIGHT_SHIFT = 3;
const SIGHT_ZOOM = { portrait: 1.8, landscape: 1.1 };
const SIGHT_OPACITY = { idle: 0.16, looking: 0.5 };
const GHOST_OPACITY = 0.14;
const FADE_PER_SEC = 2.5;
const HOLDER_COLOR = 0xffffff;
const HOLDER_RING_OPACITY = 0.9;
const BASE_OPACITY = 0.3;
/** チームの色そのままでは、キーパーの緑が芝に溶けて見えないため白に寄せる */
const BASE_WHITEN = 0.5;
const ACTOR_COLOR = 0x5cc8ff;
const ACTOR_RING_OPACITY = 0.65;
const SPOT_COLOR = 0x4fe3ff;
export const ACTOR_RING_RADIUS = 1.6;
const TIMING_RADIUS = { goal: 1.3, start: 4.2 };
const TIMING_COLOR = { wait: 0xffffff, now: 0xffd23f };
const SPOT_RING_RADIUS = 0.95;
const PATH_WIDTH = 0.28;
const MAX_PATH_DASHES = 80;

interface PlannedRun {
  id: string;
  to: Vec;
  /** まっすぐ ではなく、via に 引かれて 曲がって 走る */
  bend?: { from: Vec; via: Vec };
}
const MARKER_COLOR = 0xffb020;
const POINTER_HEIGHT = 3.9;
const POINTER_BOB = 0.35;
const POINTER_SPIN = 3;
/** 味方は 足元の 下、相手は 頭の 上に 出して、張り付いた 二人の 名札が 重ならないようにする。横に 出すと まわりの 選手を 隠す */
const TAG_BELOW = 1.25;
const TAG_ABOVE = -0.15;
const HEAD_HEIGHT = 2.5;
/** 画面の 高さに 対する 割合だと 縦画面で 大きく 横画面で 小さく なりすぎるため、px で 決める */
export const TAG_HEIGHT_PX = 26;
const TAG_RING_OPACITY = 0.75;
/** 相手が 気づいた しるし。名札より 大きく、黄色で 出す */
export const NOTICE_MARK = '！';
const NOTICE_SCALE = 2.2;
export const TAG_COLORS = { home: 0x1e63d6, away: 0xc07a00 };
const FOOT_MARK_COLOR = 0x3ee08f;
const FOOT_MARK_RADIUS = 0.55;
const RUN_COLOR = 0xffd23f;
const SHUT_COLOR = 0xff5a4f;
const RUN_STOP_SHORT = 1.2;
const CARRY_DASH_M = 1.3;
const ARROW_TAIL = 1;
const ARROW_HEAD = 1.6;
const OPENING_COLOR = 0x8ff7ff;
const OPENING_OPACITY = 0.42;
const LIGHT_RADIUS = 2.2;
const OPENING_CLOSE_PER_SEC = 2.5;
const NET_CELLS_PER_M = 4;
const NET_MESH_M = 0.4;
const NET_BULGE_M = 0.75;
/** ポストと バーに 結ばれた 網は 動かないので、ラインから この きょりまでは のびを おさえる */
const NET_PIN_M = 0.5;
const NET_SWAY = { rate: 13, damping: 2.6 };
const WAVE_S = 0.6;
const BURST_S = 0.7;

function tagSprite(text: string, above: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '600 56px system-ui, "Hiragino Sans", sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 24;
  canvas.height = 84;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2 + 2);
  ctx.fillStyle = text === NOTICE_MARK ? '#ffd23f' : '#ffffff';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, sizeAttenuation: false }));
  sprite.userData.aspect = canvas.width / canvas.height;
  sprite.userData.size = text === NOTICE_MARK ? NOTICE_SCALE : 1;
  sprite.center.set(0.5, above ? TAG_ABOVE / sprite.userData.size : TAG_BELOW);
  sprite.renderOrder = 10;
  return sprite;
}

function pointerMesh(): THREE.Mesh {
  const geometry = new THREE.ConeGeometry(0.9, 1.5, 3);
  geometry.rotateX(Math.PI);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: ACTOR_COLOR, emissive: ACTOR_COLOR, emissiveIntensity: 0.3, flatShading: true }));
  mesh.visible = false;
  return mesh;
}

function fieldTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const margin = 6;
  canvas.width = (FIELD.width + margin * 2) * PX_PER_M;
  canvas.height = (FIELD.length + margin * 2) * PX_PER_M;
  const ctx = canvas.getContext('2d')!;
  const stripe = 5.25 * PX_PER_M;
  for (let y = 0; y < canvas.height; y += stripe) {
    ctx.fillStyle = Math.round(y / stripe) % 2 === 0 ? '#2f8f3a' : '#37a043';
    ctx.fillRect(0, y, canvas.width, stripe);
  }
  const m = (v: number) => v * PX_PER_M;
  const fx = (x: number) => m(x + FIELD.width / 2 + margin);
  const fy = (y: number) => m(FIELD.length / 2 - y + margin);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = m(0.14);
  ctx.strokeRect(fx(-FIELD.width / 2), fy(FIELD.length / 2), m(FIELD.width), m(FIELD.length));
  ctx.beginPath();
  ctx.moveTo(fx(-FIELD.width / 2), fy(0));
  ctx.lineTo(fx(FIELD.width / 2), fy(0));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(fx(0), fy(0), m(9.15), 0, Math.PI * 2);
  ctx.stroke();
  for (const side of [1, -1]) {
    const line = (side * FIELD.length) / 2;
    ctx.strokeRect(fx(-20.16), side > 0 ? fy(line) : fy(line + 16.5), m(40.32), m(16.5));
    ctx.strokeRect(fx(-9.16), side > 0 ? fy(line) : fy(line + 5.5), m(18.32), m(5.5));
    ctx.beginPath();
    ctx.arc(fx(0), fy(line - side * 11), m(0.25), 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** 透明な 絵の 上に 線を 引くと、縮小した ときに 透明部分の 黒が まざって 網が 暗く 消えるため、濃さだけを 持たせる */
function netAlpha(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 9;
  ctx.strokeRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function paneledBallGeometry(): THREE.BufferGeometry {
  const centers = pentagonCenters();
  const geometry = new THREE.IcosahedronGeometry(BALL_RADIUS, BALL_DETAIL);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const centroid = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    centroid.copy(a).add(b).add(c).normalize();
    const shade = insidePentagon(centroid, centers) ? 0.08 : 0.95;
    colors.fill(shade, i * 3, i * 3 + 9);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function pentagonCenters(): { center: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3 }[] {
  const ico = new THREE.IcosahedronGeometry(1, 0).getAttribute('position');
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < ico.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(ico, i).normalize();
    if (!points.some((q) => q.distanceTo(p) < 1e-4)) points.push(p);
  }
  return points.map((center) => {
    const neighbor = points.filter((p) => p !== center).sort((p, q) => q.dot(center) - p.dot(center))[0];
    const u = neighbor.clone().sub(center.clone().multiplyScalar(neighbor.dot(center))).normalize();
    return { center, u, v: new THREE.Vector3().crossVectors(center, u) };
  });
}

function insidePentagon(dir: THREE.Vector3, centers: ReturnType<typeof pentagonCenters>): boolean {
  const sector = (Math.PI * 2) / 5;
  return centers.some(({ center, u, v }) => {
    const angle = Math.acos(THREE.MathUtils.clamp(dir.dot(center), -1, 1));
    if (angle > PENTAGON_RADIUS) return false;
    const phi = Math.atan2(dir.dot(v), dir.dot(u));
    const offset = ((phi % sector) + sector) % sector - sector / 2;
    return angle <= (PENTAGON_RADIUS * Math.cos(sector / 2)) / Math.cos(offset);
  });
}

class Net {
  readonly group = new THREE.Group();
  private readonly panels: { mesh: THREE.Mesh; rest: THREE.Vector3[] }[];
  private readonly center = new THREE.Vector3();
  private readonly push = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private pressed = false;
  private touched = false;

  constructor() {
    const { width, height } = GOAL_SIZE;
    const material = new THREE.MeshBasicMaterial({ alphaMap: netAlpha(), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const plane = (w: number, h: number) => {
      const geometry = new THREE.PlaneGeometry(w, h, Math.ceil(w * NET_CELLS_PER_M), Math.ceil(h * NET_CELLS_PER_M));
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / NET_MESH_M, (uv.getY(i) * h) / NET_MESH_M);
      return geometry;
    };
    const back = plane(width, height).translate(0, height / 2, -NET_DEPTH_M);
    const top = plane(width, NET_DEPTH_M).rotateX(Math.PI / 2).translate(0, height, -NET_DEPTH_M / 2);
    const sides = [-1, 1].map((s) => plane(NET_DEPTH_M, height).rotateY(Math.PI / 2).translate((s * width) / 2, height / 2, -NET_DEPTH_M / 2));
    this.panels = [back, top, ...sides].map((geometry) => {
      const mesh = new THREE.Mesh(geometry, material);
      const position = geometry.getAttribute('position');
      const rest = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
      this.group.add(mesh);
      return { mesh, rest };
    });
  }

  reset(): void {
    this.push.setScalar(0);
    this.velocity.setScalar(0);
    this.touched = false;
    this.shape();
  }

  pressIsFirstTouch(center: THREE.Vector3, push: THREE.Vector3): boolean {
    const first = !this.touched;
    // 転がって 軽く ふれただけの ボールで、まだ ゆれている 網を 急に 止めない
    if (push.length() < this.push.length() * 0.5 && !this.pressed) return first;
    this.touched = this.pressed = true;
    this.center.copy(center);
    this.push.copy(push);
    this.velocity.setScalar(0);
    return first;
  }

  update(dt: number): void {
    if (this.push.lengthSq() === 0) return;
    if (!this.pressed) {
      this.velocity.addScaledVector(this.push, -(NET_SWAY.rate ** 2) * dt).multiplyScalar(Math.exp(-NET_SWAY.damping * dt));
      this.push.addScaledVector(this.velocity, dt);
    }
    this.pressed = false;
    this.shape();
  }

  private shape(): void {
    const p = new THREE.Vector3();
    for (const { mesh, rest } of this.panels) {
      const position = mesh.geometry.getAttribute('position');
      rest.forEach((at, i) => {
        const spread = Math.exp(-at.distanceToSquared(this.center) / (2 * NET_BULGE_M ** 2));
        const free = THREE.MathUtils.smoothstep(-at.z, 0, NET_PIN_M);
        p.copy(at).addScaledVector(this.push, spread * free);
        position.setXYZ(i, p.x, p.y, p.z);
      });
      position.needsUpdate = true;
    }
  }
}

class GroundArrow {
  readonly group = new THREE.Group();
  private readonly shaft: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly dashes = new THREE.Group();
  private readonly material: THREE.MeshBasicMaterial;

  constructor(color: number, opacity: number) {
    this.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    this.shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1), this.material);
    this.shaft.rotation.x = -Math.PI / 2;
    const tip = new THREE.Shape([new THREE.Vector2(-1, 0), new THREE.Vector2(1, 0), new THREE.Vector2(0, 1.6)]);
    this.head = new THREE.Mesh(new THREE.ShapeGeometry(tip), this.material);
    this.head.rotation.x = -Math.PI / 2;
    this.dashes.visible = false;
    this.group.add(this.shaft, this.dashes, this.head);
    this.group.visible = false;
  }

  show(from: Vec | null, dir: Vec | null, length: number, height: number): void {
    if (!from || !dir || Math.hypot(dir.x, dir.y) < 1e-3) {
      this.group.visible = false;
      return;
    }
    const len = Math.max(2, length);
    this.group.visible = true;
    this.group.position.copy(toWorld(from, height));
    this.group.rotation.y = Math.atan2(-dir.x, dir.y);
    this.shaft.scale.y = len;
    this.shaft.position.set(0, 0, -len / 2 - 1);
    this.head.position.set(0, 0, -len - 1);
  }

  /** 運ぶ 道は とぎれた 線、蹴る 道は つながった 線に して、色だけに たよらず 見分けられるように する */
  setDashed(on: boolean): void {
    this.shaft.visible = !on;
    this.dashes.visible = on;
    if (!on) return;
    const count = Math.max(1, Math.round(this.shaft.scale.y / CARRY_DASH_M));
    const step = this.shaft.scale.y / count;
    while (this.dashes.children.length < count) {
      const dash = new THREE.Mesh(this.shaft.geometry, this.material);
      dash.rotation.x = -Math.PI / 2;
      this.dashes.add(dash);
    }
    this.dashes.children.forEach((dash, i) => {
      dash.visible = i < count;
      dash.scale.set(1.8, step * 0.55, 1);
      dash.position.z = -1 - step * (i + 0.5);
    });
  }

  setColor(color: number): void {
    this.material.color.setHex(color);
  }

  dispose(): void {
    this.material.dispose();
    this.shaft.geometry.dispose();
    this.head.geometry.dispose();
  }

  setOpacity(opacity: number): void {
    this.material.opacity = opacity;
  }
}

export interface PlayerAsset {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

const KICK_CLIPS = [kickShortRight, kickShortLeft, kickLongRight, kickLongLeft, kickShotRight, kickShotLeft].map((clip) => THREE.AnimationClip.parse(clip as THREE.AnimationClipJSON));

export async function loadPlayerAsset(url: string): Promise<PlayerAsset | null> {
  try {
    const gltf = await new GLTFLoader().loadAsync(url);
    alignSkeletons(gltf.scene);
    return { scene: gltf.scene, animations: [...gltf.animations, ...KICK_CLIPS] };
  } catch (error) {
    console.error('選手モデルの読み込みエラー:', error);
    return null;
  }
}

type Gait = 'Idle' | 'Walk' | 'Jog' | 'Sprint';
export type Reaction = 'Hit' | 'Roll';
type Clip = Gait | Reaction | `Kick-${KickStyle}-${KickFoot}` | 'Ready' | 'JumpStart' | 'JumpLand';
const ONE_SHOT: Clip[] = ['Hit', 'Roll', 'JumpStart', 'JumpLand', 'Kick-short-right', 'Kick-short-left', 'Kick-long-right', 'Kick-long-left', 'Kick-shot-right', 'Kick-shot-left'];
const CLIPS: Clip[] = ['Idle', 'Walk', 'Jog', 'Sprint', 'Ready', ...ONE_SHOT];

/** 各モーションで足が地面を蹴る速さ（m/s、表示サイズ換算）。移動の速さとの比で再生速度を決め、足が滑って見えないようにする */
const GAIT_SPEED: Record<Exclude<Gait, 'Idle'>, number> = { Walk: 1.4, Jog: 3.6, Sprint: 4.8 };
/** 切り替えの境目で小刻みに往復しないよう、上げるときと下げるときの速さに差をつける */
const GAIT_UP = { Walk: 0.5, Jog: 2.6, Sprint: 5.6 };
const GAIT_DOWN = { Walk: 0.3, Jog: 2.1, Sprint: 4.8 };
const CROSS_FADE_S = 0.18;
const TURN_RATE = 14;
const TELEPORT_M = 4;
/** 持ち主の位置にボールを置いているので、体を少し後ろへずらしてボールと重ならないようにする */
const HOLDER_BACK_M = 0.55;
/** 横へ ステップする あいだ、ボールを 体の ほうへ 引き寄せる きょり。体の 真下まで 引くと ボールを 前に 見て 運べず、引かないと 体から はなれて 見えるため、つま先の 少し 前に とどめる */
export const SIDE_STEP_BALL_PULL_M = HOLDER_BACK_M * PLAYER_SCALE - 0.42;
/** 素材の Hit_Chest は 0.33 秒しかなく、引きのカメラでは何が起きたか見えないため遅く再生する */
const HIT_TIME_SCALE = 0.55;
const JUMP_CROUCH_S = 0.25;
const JUMP_AIR_S = 0.42;
/** 着地の沈み込みが最も深くなる時刻。ここで次の踏み切りにつなぐと、沈んで跳ぶ一連の動きになる */
const JUMP_REBOUND_S = 0.18;
/** 素材のジャンプは腰の高さが変わらない（根の移動なし）ため、体ごと持ち上げる */
const JUMP_HEIGHT_M = 0.45;

/** 頭の 上に かかげた ボールの 高さ（地面に ある ときを 0 とする） */
export const THROW_BALL_HEIGHT_M = 2.45;
const THROW_S = 0.6;
const THROW_SWING_S = 0.28;
const THROW_SWING_RAD = 1.9;
/** 選手の 表示倍率を かける 前の 寸法 */
const THROW_SHOULDER_Y = 1.45;
const THROW_REACH = 0.5;
const THROW_HAND_X = 0.2;

const KICK_FADE_S = 0.12;

/** 選手の 表示倍率を かける 前の 寸法 */
const BACK_STEP_POSE = { width: 0.21, ankleY: 0.1, lift: 0.24, rise: 0.06, bounce: 0.17, fadeS: 0.2 };
const SIDE_STEP_POSE = { width: 0.36, lift: 0.2 };
const BACK_RUN_POSE = { width: 0.13, lift: 0.26, sink: 0.45, bounce: 0.25, armSwing: 0.55 };

export type StepStyle = 'back' | 'side' | 'run';

interface Limb {
  upper: THREE.Object3D;
  lower: THREE.Object3D;
  end: THREE.Object3D;
}

interface Arm extends Limb {
  side: number;
}

interface DiveState {
  dir: Vec;
  time: number;
  /** 起き上がってから 喜んで とぶ 回数 */
  cheers: number;
}

interface TrapState {
  side: number;
  time: number;
  /** 受け始めに 体が あった 所。ここから ボールへ 踏みこむ */
  back: number;
  /** 選手の 位置から 体を どれだけ 下げて 受けるか */
  shift: number;
  ball: () => THREE.Vector3;
}

interface FendState {
  /** ボールを ふむ 足の 側。腕は 反対側を のばす */
  side: number;
  weight: number;
  releasing: boolean;
  ball: () => THREE.Vector3;
  chest: () => THREE.Vector3;
}

interface KickState {
  style: KickStyle;
  dir: Vec | null;
  time: number;
  /** 蹴り始めに 体が あった 所。ここから ボールの 横へ 踏み込む */
  back: number;
}

function setWorldRotation(bone: THREE.Object3D, world: THREE.Quaternion, weight: number): void {
  const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.slerp(parent.invert().multiply(world), weight);
  bone.updateWorldMatrix(false, true);
}

function aimBone(bone: THREE.Object3D, dir: THREE.Vector3, weight: number): void {
  const world = bone.getWorldQuaternion(new THREE.Quaternion());
  const along = new THREE.Vector3(0, 1, 0).applyQuaternion(world);
  const aimed = new THREE.Quaternion().setFromUnitVectors(along, dir).multiply(world);
  setWorldRotation(bone, aimed, weight);
}

/** 付け根と 先の 位置から、ひじ・ひざを outward へ 出した 形で 曲げる */
function reachLimb({ upper, lower, end }: Limb, target: THREE.Vector3, outward: THREE.Vector3, weight: number): THREE.Vector3 {
  const shoulder = upper.getWorldPosition(new THREE.Vector3());
  const elbow = lower.getWorldPosition(new THREE.Vector3());
  const a = shoulder.distanceTo(elbow);
  const b = elbow.distanceTo(end.getWorldPosition(new THREE.Vector3()));
  const line = target.clone().sub(shoulder);
  const d = THREE.MathUtils.clamp(line.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
  line.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const bend = Math.sqrt(Math.max(0, a * a - along * along));
  const side = outward.clone().addScaledVector(line, -outward.dot(line)).normalize();
  const upperDir = line.clone().multiplyScalar(along).addScaledVector(side, bend).normalize();
  const lowerDir = line.clone().multiplyScalar(d - along).addScaledVector(side, -bend).normalize();
  aimBone(upper, upperDir, weight);
  aimBone(lower, lowerDir, weight);
  return lowerDir;
}

interface JumpState {
  phase: 'crouch' | 'air' | 'land';
  time: number;
  left: number;
}

function capsuleFigure(shirt: number): THREE.Mesh[] {
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.75, 4, 12), new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.6 }));
  body.position.y = 1.05;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.62, 10), new THREE.MeshStandardMaterial({ color: COLORS.shorts }));
  legs.position.y = 0.31;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), new THREE.MeshStandardMaterial({ color: COLORS.skin }));
  head.position.y = 1.78;
  return [body, legs, head];
}

/** 選手の 表示倍率を かける 前の 寸法。x は 受ける 足の ほうが プラス、z は 前が マイナス */
const TRAP_POSE = {
  back: 0.05,
  drop: 0.09,
  leanRad: 0.2,
  headRad: 0.35,
  ankleY: 0.15,
  /** 足が ボールに ふれる 側（ボールの 中心から 見た 向き） */
  touch: { x: 0.5, z: 0.85 },
  ankleGap: 0.06,
  /** ボールが まだ 遠い うちに 足を のばしきらない ための 前への 限り */
  maxReach: 0.55,
  plant: { x: -0.15, y: 0.08, z: 0 },
};
/** 選手の 表示倍率を かける 前の 寸法。x は ボールを ふむ 足の ほうが プラス、z は 前が マイナス */
const FEND_POSE = {
  releaseS: 0.15,
  drop: 0.07,
  /** 胸の 骨から、手を 当てる 体の 表面まで */
  chestDepth: 0.2,
  /** ボールの 上に 足の 裏を のせた ときの、ボールの 中心から 見た 足首 */
  ankle: { y: 0.33, z: 0.12 },
  plant: { x: -0.16, y: 0.08, z: 0.02 },
};
const GAZE = { radius: 4, halfRad: 0.95, opacity: 0.45 };
const PERIPHERY = { radius: 6, opacity: 0.3 };
/** 首だけで うしろまで 回すと 人の 首に 見えないため、肩から 順に 分けて ひねる */
const LOOK_SHARES = [
  ['spine_03', 0.25],
  ['neck_01', 0.3],
  ['Head', 0.45],
] as const;

class PlayerView {
  readonly group = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly base: THREE.Mesh;
  private readonly alert: THREE.Mesh;
  private readonly gaze: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly periphery: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly meshes: THREE.Mesh[] = [];
  private readonly materials: THREE.MeshStandardMaterial[] = [];
  private readonly ownsGeometry: boolean;
  private readonly figure = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<Clip, THREE.AnimationAction>();
  private readonly restClip: Clip;
  private active: THREE.AnimationAction | null = null;
  private gait: Gait = 'Idle';
  private speed = 0;
  private last: Vec | null = null;
  private yaw = 0;
  private kicking: KickState | null = null;
  private trapping: TrapState | null = null;
  private fending: FendState | null = null;
  private readonly legs: Arm[] = [];
  private head: THREE.Object3D | null = null;
  private readonly twistBones: { bone: THREE.Object3D; share: number }[] = [];
  private spine: THREE.Object3D | null = null;
  private chest: THREE.Object3D | null = null;
  private readonly posed: { bone: THREE.Object3D; rest: THREE.Quaternion }[] = [];
  private lookYaw = 0;
  private stepping: StepStyle | null = null;
  private stepStyle: StepStyle = 'back';
  private velocity: Vec = { x: 0, y: 0 };
  private stepPhase = 0;
  private stepWeight = 0;
  private readonly showsGaze: boolean;
  private dive: DiveState | null = null;
  /** 飛びこんで 進んだ 分。起きた あとも 残さないと、元の 所へ 瞬間移動して 見える */
  private dived: Vec = { x: 0, y: 0 };
  private readonly arms: Arm[] = [];
  private raised = false;
  private throwTime = -1;
  private busy = 0;
  private pending: { kind: Reaction; delay: number } | null = null;
  private jump: JumpState | null = null;
  private holding = false;
  private alertTime = 0;
  private presence = 1;
  private presenceTarget = 1;

  constructor(def: PlayerDef, asset: PlayerAsset | null) {
    const shirt = def.keeper ? COLORS.keeper : COLORS[def.team];
    this.ownsGeometry = !asset;
    this.showsGaze = def.team === 'home';
    this.restClip = def.keeper ? 'Ready' : 'Idle';
    if (asset) {
      const model = cloneWithSharedSkeletons(asset.scene, SkeletonUtils.clone);
      model.rotation.y = Math.PI;
      model.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        const own = (mesh.material as THREE.MeshStandardMaterial).clone();
        if (own.name === 'Shirt') own.color.setHex(shirt);
        if (own.name === 'Shorts') own.color.setHex(COLORS.shorts);
        if (own.name === 'Socks') own.color.setHex(shirt);
        mesh.material = own;
        mesh.frustumCulled = false;
        this.meshes.push(mesh);
      });
      for (const s of ['l', 'r']) {
        const [upper, lower, end] = ['upperarm', 'lowerarm', 'hand'].map((name) => model.getObjectByName(`${name}_${s}`));
        // モデルは 後ろ向きに 読み込んで 半回転させているので、左手が マイナス側に 来る
        if (upper && lower && end) this.arms.push({ upper, lower, end, side: s === 'l' ? -1 : 1 });
        const [hip, knee, foot] = ['thigh', 'calf', 'foot'].map((name) => model.getObjectByName(`${name}_${s}`));
        if (hip && knee && foot) this.legs.push({ upper: hip, lower: knee, end: foot, side: s === 'l' ? -1 : 1 });
      }
      this.head = model.getObjectByName('Head') ?? null;
      this.spine = model.getObjectByName('spine_01') ?? null;
      this.chest = model.getObjectByName('spine_03') ?? null;
      for (const [name, share] of LOOK_SHARES) {
        const bone = model.getObjectByName(name);
        if (bone) this.twistBones.push({ bone, share });
      }
      const mixer = new THREE.AnimationMixer(model);
      for (const name of CLIPS) {
        const clip = THREE.AnimationClip.findByName(asset.animations, name);
        if (!clip) continue;
        const action = mixer.clipAction(clip);
        if (ONE_SHOT.includes(name)) {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        this.actions.set(name, action);
      }
      this.mixer = mixer;
      this.play(this.restClip, 0, 1);
      mixer.update(Math.random() * 2);
      this.figure.add(model);
    } else {
      for (const mesh of capsuleFigure(shirt)) {
        this.meshes.push(mesh);
        this.figure.add(mesh);
      }
    }
    this.group.add(this.figure);
    for (const mesh of this.meshes) {
      mesh.castShadow = true;
      this.materials.push(mesh.material as THREE.MeshStandardMaterial);
    }
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1, 32),
      new THREE.MeshBasicMaterial({ color: HOLDER_COLOR, transparent: true, opacity: HOLDER_RING_OPACITY, depthWrite: false }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.03;
    this.ring.visible = false;
    this.base = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(shirt).lerp(new THREE.Color(0xffffff), BASE_WHITEN), transparent: true, opacity: BASE_OPACITY, depthWrite: false }),
    );
    this.base.rotation.x = -Math.PI / 2;
    this.base.position.y = 0.02;
    this.alert = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.3, 32),
      new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.alert.rotation.x = -Math.PI / 2;
    this.alert.position.y = 0.04;
    const sector = (radius: number, halfRad: number) => {
      const mesh = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 24, Math.PI / 2 - halfRad, halfRad * 2).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x8ff7ff, transparent: true, opacity: 0, depthWrite: false }),
      );
      mesh.position.y = 0.05;
      mesh.visible = false;
      return mesh;
    };
    this.gaze = sector(GAZE.radius, GAZE.halfRad);
    this.periphery = sector(PERIPHERY.radius, SIDE_ON.sightRad);
    this.group.add(this.base, this.ring, this.alert, this.gaze, this.periphery);
    this.group.scale.setScalar(PLAYER_SCALE);
  }

  setHolder(on: boolean): void {
    this.ring.visible = on;
    this.holding = on;
  }

  get present(): boolean {
    return this.presenceTarget === 1;
  }

  // 見えていない相手を消してしまうと、場面の切り替えや首振りのたびに 急に消えたり現れたりして見えるため、うっすら残して濃淡で表す
  setPresent(on: boolean, instant = false): void {
    this.presenceTarget = on ? 1 : GHOST_OPACITY;
    if (instant) this.presence = this.presenceTarget;
    this.applyPresence();
  }

  private applyPresence(): void {
    const solid = this.presence >= 0.999;
    for (const mat of this.materials) {
      if (mat.transparent === solid) {
        mat.transparent = !solid;
        mat.needsUpdate = true;
      }
      mat.opacity = this.presence;
      mat.depthWrite = solid;
    }
    for (const mesh of this.meshes) mesh.castShadow = this.presence > 0.6;
    (this.ring.material as THREE.MeshBasicMaterial).opacity = HOLDER_RING_OPACITY * this.presence;
    (this.base.material as THREE.MeshBasicMaterial).opacity = BASE_OPACITY * this.presence;
  }

  flashAlert(): void {
    this.alertTime = 1.2;
  }

  kick(style: KickStyle, dir: Vec | null): void {
    if (!this.mixer) return;
    this.stopFending();
    this.trapping = null;
    this.busy = 0;
    this.jump = null;
    this.figure.position.y = 0;
    this.kicking = { style, dir, time: 0, back: this.figure.position.z };
    const foot = dir ? nearFoot({ x: -Math.sin(this.yaw), y: Math.cos(this.yaw) }, dir) : 'right';
    this.play(`Kick-${style}-${foot}`, KICK_FADE_S, 1, true);
  }

  diveHeader(dir: Vec): void {
    if (!this.mixer) return;
    this.trapping = null;
    this.busy = 0;
    this.jump = null;
    this.kicking = null;
    const length = Math.hypot(dir.x, dir.y);
    this.dive = { dir: { x: dir.x / length, y: dir.y / length }, time: 0, cheers: 0 };
    this.play(this.restClip, 0.1, 1);
  }

  private updateDive(dive: DiveState, dt: number): void {
    const rising = dive.time >= DIVE.rise;
    dive.time += dt;
    const { pitch, lift, travel } = divePose(dive.time);
    this.figure.rotation.x = -pitch;
    this.figure.position.y = lift / PLAYER_SCALE;
    this.dived = { x: dive.dir.x * travel, y: dive.dir.y * travel };
    if (!rising && dive.time >= DIVE.rise) this.play('JumpLand', 0.2, 1, true);
    if (dive.time < DIVE.end) return;
    this.dive = null;
    this.gait = 'Idle';
    if (dive.cheers > 0) this.celebrate(dive.cheers);
    else this.play(this.restClip, 0.3, 1);
  }

  private poseDive(): void {
    if (!this.dive) return;
    const { time } = this.dive;
    const weight = THREE.MathUtils.smoothstep(time, 0, DIVE.impact * 0.7) * (1 - THREE.MathUtils.smoothstep(time, DIVE.rise, DIVE.end - 0.2));
    this.group.updateWorldMatrix(true, true);
    const facing = this.figure.getWorldQuaternion(new THREE.Quaternion());
    const aim = (bone: THREE.Object3D, x: number, y: number, z: number) => aimBone(bone, new THREE.Vector3(x, y, z).normalize().applyQuaternion(facing), weight);
    for (const arm of this.arms) {
      aim(arm.upper, arm.side * 0.9, -0.15, 0.25);
      aim(arm.lower, arm.side * 0.5, 0.8, 0.1);
    }
    this.legs.forEach((leg, i) => {
      aim(leg.upper, 0, -1, i === 0 ? 0.25 : -0.05);
      aim(leg.lower, 0, -0.8, i === 0 ? 0.7 : 0.35);
    });
    // 体と 同じ 向きの ままだと 地面を 見て つむじで 打つ ことに なるため、あごを 上げて 前を 見せる
    if (this.head) aim(this.head, 0, 0.75, 0.65);
  }

  turnHead(yaw: number): void {
    this.lookYaw = yaw;
    this.gaze.visible = this.showsGaze && yaw !== 0;
    this.gaze.rotation.y = yaw;
    this.gaze.material.opacity = GAZE.opacity * Math.min(1, Math.abs(yaw) / SHOULDER_CHECK.maxRad);
  }

  standSideOn(look: number, sight: number, stepping: StepStyle | null): void {
    this.lookYaw = look;
    this.stepping = stepping;
    if (stepping) this.stepStyle = stepping;
    this.periphery.visible = sight > 0;
    this.periphery.material.opacity = PERIPHERY.opacity * sight;
  }

  // mixer は 前の コマと 値が 同じ 骨を 書き直さないので、戻さずに 重ねると ひねりが たまって 回り続ける
  private unpose(): void {
    while (this.posed.length > 0) {
      const { bone, rest } = this.posed.pop()!;
      bone.quaternion.copy(rest);
    }
  }

  private keepRest(...bones: THREE.Object3D[]): void {
    for (const bone of bones) this.posed.push({ bone, rest: bone.quaternion.clone() });
  }

  private poseLook(): void {
    if (this.lookYaw === 0) return;
    this.keepRest(...this.twistBones.map(({ bone }) => bone));
    this.group.updateWorldMatrix(true, true);
    for (const { bone, share } of this.twistBones) {
      const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.lookYaw * share);
      setWorldRotation(bone, turn.multiply(bone.getWorldQuaternion(new THREE.Quaternion())), 1);
    }
  }

  private poseStep(dt: number): void {
    const change = dt / BACK_STEP_POSE.fadeS;
    const before = this.stepWeight;
    this.stepWeight = THREE.MathUtils.clamp(before + (this.stepping ? change : -change), 0, 1);
    if (before === 0 && this.stepWeight === 0) return;
    if (this.trapping || this.kicking || this.jump || this.dive) {
      this.stepWeight = 0;
      if (this.kicking) this.figure.position.y = 0;
      return;
    }
    const weight = this.stepWeight;
    const side = this.stepStyle === 'side';
    const run = this.stepStyle === 'run';
    this.stepPhase += dt / (side ? SIDE_STEP : run ? BACK_RUN : BACK_STEP).periodS;
    const { ankleY, rise, bounce } = BACK_STEP_POSE;
    const { width, lift } = side ? SIDE_STEP_POSE : run ? BACK_RUN_POSE : BACK_STEP_POSE;
    // 横への ステップは 足が 交互に つくので、体を はずませると うかんで 見える。ひざを 曲げた 高さに 保つ
    const height = side ? -1 : run ? BACK_RUN_POSE.bounce * backRunBounce(this.stepPhase) - BACK_RUN_POSE.sink : backStepBounce(this.stepPhase);
    this.figure.position.y = weight * (bounce * height + rise);
    this.group.updateWorldMatrix(true, true);
    const facing = this.group.getWorldQuaternion(new THREE.Quaternion());
    const speed = Math.hypot(this.velocity.x, this.velocity.y);
    const heading = speed > 0 ? toWorld({ x: this.velocity.x / speed, y: this.velocity.y / speed }) : new THREE.Vector3();
    const both = backStepFeet(this.stepPhase, speed);
    const feet = side ? sideStepFeet(this.stepPhase, speed) : run ? backRunFeet(this.stepPhase, speed) : { left: both, right: both };
    for (const leg of this.legs) {
      const foot = leg.side < 0 ? feet.left : feet.right;
      this.keepRest(leg.upper, leg.lower, leg.end);
      const sole = leg.end.getWorldQuaternion(new THREE.Quaternion());
      const target = this.group.localToWorld(new THREE.Vector3(leg.side * width, ankleY + lift * foot.lift, this.figure.position.z)).addScaledVector(heading, foot.along);
      reachLimb(leg, target, new THREE.Vector3(leg.side * 0.25, 0, -1).applyQuaternion(facing), weight);
      setWorldRotation(leg.end, sole, weight);
    }
    // 左右を 逆に 振ると、両足で はねて いても 歩いて 見える
    const together = side || run ? 0 : -0.35 * height;
    for (const arm of this.arms) {
      const swing = run ? arm.side * BACK_RUN_POSE.armSwing * Math.cos(2 * Math.PI * this.stepPhase) : together;
      this.keepRest(arm.upper, arm.lower);
      aimBone(arm.upper, new THREE.Vector3(arm.side * 0.45, -1, 0.15 + swing).normalize().applyQuaternion(facing), weight);
      aimBone(arm.lower, new THREE.Vector3(arm.side * 0.3, -0.35, -0.9 + swing).normalize().applyQuaternion(facing), weight);
    }
  }

  trap(foot: KickFoot, standOff: number, ball: () => THREE.Vector3): void {
    if (!this.mixer) return;
    this.trapping = { side: foot === 'left' ? -1 : 1, time: 0, back: this.figure.position.z, shift: standOff / PLAYER_SCALE, ball };
  }

  private stepToTrap(trap: TrapState, dt: number): void {
    trap.time += dt;
    const { step, plant } = trapMotion(trap.time);
    const from = trap.time < TRAP_S / 2 ? trap.back : HOLDER_BACK_M;
    this.figure.position.z = THREE.MathUtils.lerp(from, TRAP_POSE.back + trap.shift, step);
    this.figure.position.y = -TRAP_POSE.drop * plant;
    if (trap.time >= TRAP_S) this.trapping = null;
  }

  private poseTrap(): void {
    if (!this.trapping) return;
    const { side, time, shift, ball } = this.trapping;
    const { receive, plant, balance } = trapMotion(time);
    this.group.updateWorldMatrix(true, true);
    const facing = this.group.getWorldQuaternion(new THREE.Quaternion());
    const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize().applyQuaternion(facing);
    const pitch = (bone: THREE.Object3D | null, rad: number) => {
      if (!bone) return;
      this.keepRest(bone);
      const turn = new THREE.Quaternion().setFromAxisAngle(dir(1, 0, 0), -rad * balance);
      setWorldRotation(bone, turn.multiply(bone.getWorldQuaternion(new THREE.Quaternion())), 1);
    };
    pitch(this.spine, TRAP_POSE.leanRad);
    pitch(this.head, TRAP_POSE.headRad);
    for (const arm of this.arms) {
      this.keepRest(arm.upper, arm.lower);
      const front = arm.side !== side;
      aimBone(arm.upper, dir(arm.side * 0.8, -0.6, front ? -0.4 : 0.4), balance);
      aimBone(arm.lower, dir(arm.side * 0.65, -0.35, front ? -0.7 : -0.25), balance);
    }
    for (const leg of this.legs) {
      this.keepRest(leg.upper, leg.lower, leg.end);
      if (leg.side !== side) {
        const { x, y, z } = TRAP_POSE.plant;
        reachLimb(leg, this.group.localToWorld(new THREE.Vector3(side * x, y, z + shift)), dir(leg.side * 0.2, 0, -1), plant);
        aimBone(leg.end, dir(leg.side * 0.25, -0.45, -1), plant);
        continue;
      }
      const { touch, ankleGap, ankleY, maxReach } = TRAP_POSE;
      const target = this.group.worldToLocal(ball());
      const gap = (BALL_RADIUS / PLAYER_SCALE + ankleGap) / Math.hypot(touch.x, touch.z);
      target.set(target.x + side * touch.x * gap, ankleY, Math.max(shift - maxReach, target.z + touch.z * gap));
      reachLimb(leg, this.group.localToWorld(target), dir(side * 0.7, 0, -0.7), receive);
      aimBone(leg.end, dir(side * 0.8, -0.1, -0.6), receive);
    }
  }

  /** from の ほうを 向いた、胸の 表面 */
  chestToward(from: THREE.Vector3): THREE.Vector3 {
    const at = this.chest ? this.chest.getWorldPosition(new THREE.Vector3()) : this.group.localToWorld(new THREE.Vector3(0, 1.3, 0));
    const out = from.clone().sub(at).setY(0).normalize();
    return at.addScaledVector(out, FEND_POSE.chestDepth * PLAYER_SCALE);
  }

  fendOff(foot: KickFoot, ball: () => THREE.Vector3, chest: () => THREE.Vector3): void {
    if (!this.mixer) return;
    this.trapping = null;
    this.fending = { side: foot === 'left' ? -1 : 1, weight: 0, releasing: false, ball, chest };
  }

  stopFending(): void {
    if (this.fending) this.fending.releasing = true;
  }

  private poseFend(dt: number): void {
    const fend = this.fending;
    if (!fend) return;
    fend.weight = THREE.MathUtils.clamp(fend.weight + (fend.releasing ? -dt / FEND_POSE.releaseS : dt / TRAP_CATCH_S), 0, 1);
    const weight = THREE.MathUtils.smoothstep(fend.weight, 0, 1);
    this.figure.position.y = -FEND_POSE.drop * weight;
    if (fend.releasing && fend.weight === 0) {
      this.fending = null;
      return;
    }
    this.group.updateWorldMatrix(true, true);
    const facing = this.group.getWorldQuaternion(new THREE.Quaternion());
    const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize().applyQuaternion(facing);
    for (const leg of this.legs) {
      this.keepRest(leg.upper, leg.lower, leg.end);
      if (leg.side !== fend.side) {
        const { x, y, z } = FEND_POSE.plant;
        reachLimb(leg, this.group.localToWorld(new THREE.Vector3(fend.side * x, y, this.figure.position.z + z)), dir(leg.side * 0.3, 0, -1), weight);
        aimBone(leg.end, dir(leg.side * 0.25, -0.45, -1), weight);
        continue;
      }
      const target = this.group.worldToLocal(fend.ball());
      // ボールが まだ 遠い うちに 足を のばしきらない ように、前への 限りを 決める
      target.set(THREE.MathUtils.clamp(target.x, -0.2, 0.2), target.y + FEND_POSE.ankle.y, Math.max(this.figure.position.z - TRAP_POSE.maxReach, target.z + FEND_POSE.ankle.z));
      reachLimb(leg, this.group.localToWorld(target), dir(leg.side * 0.3, 0, -1), weight);
      aimBone(leg.end, dir(leg.side * 0.1, -0.15, -1), weight);
    }
    for (const arm of this.arms) {
      this.keepRest(arm.upper, arm.lower, arm.end);
      if (arm.side === fend.side) {
        aimBone(arm.upper, dir(arm.side * 0.7, -0.7, 0.1), weight);
        aimBone(arm.lower, dir(arm.side * 0.6, -0.3, -0.6), weight);
        continue;
      }
      reachLimb(arm, fend.chest(), dir(0, -1, 0.3), weight);
      aimBone(arm.end, dir(arm.side * 0.35, 1, 0), weight);
    }
  }

  raiseBall(on: boolean): void {
    this.raised = on;
    if (on) this.throwTime = -1;
  }

  throwBall(): void {
    this.raised = false;
    this.throwTime = 0;
  }

  private poseThrow(dt: number): void {
    if (this.throwTime >= 0) {
      this.throwTime += dt;
      if (this.throwTime >= THROW_S) this.throwTime = -1;
    }
    if (!this.raised && this.throwTime < 0) return;
    const time = Math.max(0, this.throwTime);
    const angle = THROW_SWING_RAD * Math.min(1, time / THROW_SWING_S);
    const weight = 1 - THREE.MathUtils.smoothstep(time, THROW_SWING_S, THROW_S);
    this.group.updateWorldMatrix(true, true);
    const facing = this.group.getWorldQuaternion(new THREE.Quaternion());
    for (const arm of this.arms) {
      const target = new THREE.Vector3(arm.side * THROW_HAND_X, THROW_SHOULDER_Y + THROW_REACH * Math.cos(angle), -THROW_REACH * Math.sin(angle));
      const forearm = reachLimb(arm, this.group.localToWorld(target), new THREE.Vector3(arm.side, 0, -0.4).applyQuaternion(facing), weight);
      aimBone(arm.end, forearm, weight);
    }
  }

  react(kind: Reaction, delay: number): void {
    this.stopFending();
    this.kicking = null;
    this.jump = null;
    this.figure.position.y = 0;
    this.trapping = null;
    this.pending = { kind, delay };
  }

  celebrate(jumps: number): void {
    if (this.dive) {
      this.dive.cheers = jumps;
      return;
    }
    this.pending = null;
    this.busy = 0;
    this.kicking = null;
    this.trapping = null;
    this.stopFending();
    this.jump = { phase: 'crouch', time: 0, left: jumps };
    this.play('JumpStart', 0.15, 0, true);
  }

  /** 読み込んだモデルのジオメトリは全選手で共有しているので残す */
  dispose(): void {
    this.mixer?.stopAllAction();
    this.figure.traverse((child) => {
      const mesh = child as THREE.SkinnedMesh;
      if (mesh.isSkinnedMesh) mesh.skeleton.dispose();
    });
    for (const mat of this.materials) mat.dispose();
    if (this.ownsGeometry) for (const mesh of this.meshes) mesh.geometry.dispose();
    for (const mark of [this.ring, this.base, this.alert, this.gaze, this.periphery]) {
      mark.geometry.dispose();
      (mark.material as THREE.Material).dispose();
    }
  }

  private play(clip: Clip, fade: number, timeScale: number, restart = false): void {
    const next = this.actions.get(clip);
    if (!next) return;
    next.timeScale = timeScale;
    if (next === this.active && !restart) return;
    next.reset().setEffectiveWeight(1).play();
    if (this.active && this.active !== next) {
      // crossFadeTo は 前の 動きを 重み 1 から 下げ、さらに 前の 動きは 残したままに するため、切り替えの 途中で 重ねると 姿勢が 飛ぶ
      for (const other of this.actions.values()) {
        const weight = other.getEffectiveWeight();
        if (other !== next && other.isScheduled() && weight > 0) other.setEffectiveWeight(weight).fadeOut(fade);
      }
      next.fadeIn(fade);
    }
    this.active = next;
  }

  private nextGait(): Gait {
    const order: Gait[] = ['Idle', 'Walk', 'Jog', 'Sprint'];
    let i = order.indexOf(this.gait);
    while (i < 3 && this.speed > GAIT_UP[order[i + 1] as keyof typeof GAIT_UP]) i++;
    while (i > 0 && this.speed < GAIT_DOWN[order[i] as keyof typeof GAIT_DOWN]) i--;
    return order[i];
  }

  private startReaction(kind: Reaction): void {
    const action = this.actions.get(kind);
    if (!action) return;
    this.kicking = null;
    const timeScale = kind === 'Hit' ? HIT_TIME_SCALE : 1;
    this.busy = action.getClip().duration / timeScale;
    this.play(kind, 0.08, timeScale, true);
  }

  private updateKick(kick: KickState, dt: number): void {
    kick.time += dt;
    this.figure.position.z = kick.back * (1 - THREE.MathUtils.smoothstep(kick.time, 0, KICKS[kick.style].impact));
    this.gait = 'Idle';
    const running = this.nextGait() !== 'Idle';
    if (!kickEnded(kick.style, kick.time, running)) return;
    this.kicking = null;
    if (!running) this.play(this.restClip, RECOVER_S, 1);
  }

  private updateJump(jump: JumpState, dt: number): void {
    jump.time += dt;
    const takeOff = () => {
      jump.phase = 'air';
      jump.time = 0;
      jump.left--;
    };
    if (jump.phase === 'crouch' && jump.time >= JUMP_CROUCH_S) {
      takeOff();
      this.play('JumpStart', 0, 1);
    } else if (jump.phase === 'air' && jump.time >= JUMP_AIR_S) {
      jump.phase = 'land';
      jump.time = 0;
      this.play('JumpLand', 0.06, 1, true);
    } else if (jump.phase === 'land' && jump.left > 0 && jump.time >= JUMP_REBOUND_S) {
      takeOff();
      this.play('JumpStart', 0.08, 1, true);
    } else if (jump.phase === 'land' && jump.left === 0 && jump.time >= this.actions.get('JumpLand')!.getClip().duration) {
      this.jump = null;
      this.gait = 'Idle';
      this.play(this.restClip, 0.3, 1);
    }
    this.figure.position.y = jump.phase === 'air' ? JUMP_HEIGHT_M * Math.sin((Math.PI * Math.min(jump.time, JUMP_AIR_S)) / JUMP_AIR_S) : 0;
  }

  private animate(dt: number): void {
    if (!this.mixer) return;
    if (this.pending && (this.pending.delay -= dt) <= 0) {
      this.startReaction(this.pending.kind);
      this.pending = null;
    }
    if (this.dive) {
      this.updateDive(this.dive, dt);
    } else if (this.jump) {
      this.updateJump(this.jump, dt);
    } else if (this.busy > 0) {
      this.busy -= dt;
      if (this.busy <= 0) this.gait = 'Idle';
    } else if (this.kicking) {
      this.updateKick(this.kicking, dt);
    } else {
      this.gait = this.nextGait();
      const rate = this.gait === 'Idle' ? 1 : THREE.MathUtils.clamp(this.speed / (GAIT_SPEED[this.gait] * PLAYER_SCALE), 0.6, 1.8);
      // Walk を 逆に 回すと 棒立ちで 歩いて 見え、横へ 開いた ときに 足も すべるため、足は poseStep で 動かす
      if (this.stepping) this.play(this.restClip, CROSS_FADE_S, 1);
      else this.play(this.gait === 'Idle' ? this.restClip : this.gait, CROSS_FADE_S, rate);
    }
    this.mixer.update(dt);
  }

  place(p: Vec, toward: Vec | null, dt: number): void {
    const facing = this.dive?.dir ?? this.kicking?.dir ?? toward;
    const jump = this.last ? Math.hypot(p.x - this.last.x, p.y - this.last.y) : Infinity;
    const teleported = jump > TELEPORT_M;
    if (!teleported && dt > 0) this.speed += (jump / dt - this.speed) * Math.min(1, dt * 10);
    if (teleported) this.speed = 0;
    if (this.last && !teleported && dt > 0) {
      const k = Math.min(1, dt * 10);
      this.velocity.x += ((p.x - this.last.x) / dt - this.velocity.x) * k;
      this.velocity.y += ((p.y - this.last.y) / dt - this.velocity.y) * k;
    } else this.velocity = { x: 0, y: 0 };
    this.last = { ...p };
    if (facing && Math.hypot(facing.x, facing.y) > 1e-3) {
      const target = Math.atan2(-facing.x, facing.y);
      const delta = Math.atan2(Math.sin(target - this.yaw), Math.cos(target - this.yaw));
      this.yaw = teleported ? target : this.yaw + delta * Math.min(1, TURN_RATE * dt);
      this.group.rotation.y = this.yaw;
    }
    if (this.presence !== this.presenceTarget) {
      const step = FADE_PER_SEC * dt;
      this.presence = this.presence < this.presenceTarget ? Math.min(this.presenceTarget, this.presence + step) : Math.max(this.presenceTarget, this.presence - step);
      this.applyPresence();
    }
    const back = this.holding && !this.raised ? HOLDER_BACK_M : 0;
    if (this.trapping) this.stepToTrap(this.trapping, dt);
    else if (!this.kicking) this.figure.position.z += (back - this.figure.position.z) * Math.min(1, dt * 8);
    this.unpose();
    this.animate(dt);
    this.group.position.copy(toWorld({ x: p.x + this.dived.x, y: p.y + this.dived.y }));
    this.poseThrow(dt);
    this.poseStep(dt);
    this.poseTrap();
    this.poseFend(dt);
    this.poseDive();
    this.poseLook();
    if (this.alertTime > 0) {
      this.alertTime = Math.max(0, this.alertTime - dt);
      const mat = this.alert.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(1, this.alertTime) * (0.6 + 0.4 * Math.sin(this.alertTime * 20));
    }
  }
}

function dist2(a: Vec, b: Vec): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

export class Pitch {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.2);
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.5, 400);
  private readonly ball: THREE.Mesh;
  private readonly net = new Net();
  private readonly aim = new GroundArrow(0xffffff, 0.85);
  private readonly guide = new GroundArrow(0x3ee08f, 0.9);
  private guidePulse = 0;
  private readonly stageObjects = new THREE.Group();
  private props: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
  private readonly views = new Map<string, PlayerView>();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly raycaster = new THREE.Raycaster();
  private readonly camTarget = new THREE.Vector3();
  private yaw = 0;
  private yawTarget = 0;
  private lookTimer = 0;
  private lookShift = LOOK_SHIFT;
  private ballSpin = 0;
  ballPos: Vec = { x: 0, y: 0 };
  ballHeight = 0;
  framing = 1;
  private focusPoints: Vec[] | null = null;
  private overview: { actor: Vec; points: Vec[] } | null = null;
  private zoom = 1;
  private focusX = 0;
  private lead = CAMERA_LEAD;
  private framingKey = '';
  private framingCache: Framing | null = null;
  private readonly probeCamera = new THREE.PerspectiveCamera(50, 1, 0.5, 400);
  private readonly actorMaterial = new THREE.MeshBasicMaterial({ color: ACTOR_COLOR, transparent: true, opacity: 0, depthWrite: false });
  private readonly timingMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false });
  private readonly timingRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 48), this.timingMaterial);
  private readonly timingGoal = new THREE.Mesh(new THREE.RingGeometry(TIMING_RADIUS.goal - 0.12, TIMING_RADIUS.goal + 0.12, 48), this.timingMaterial);
  private readonly actorRing = new THREE.Mesh(new THREE.RingGeometry(1.1, ACTOR_RING_RADIUS, 32), this.actorMaterial);
  private readonly spotMaterial = new THREE.MeshBasicMaterial({ color: SPOT_COLOR, transparent: true, opacity: 0, depthWrite: false });
  private readonly spotRings = [0, 1].map(() => new THREE.Mesh(new THREE.RingGeometry(0.6, SPOT_RING_RADIUS, 32), this.spotMaterial));
  private readonly pathMaterial = new THREE.MeshBasicMaterial({ color: SPOT_COLOR, transparent: true, opacity: 0.75, depthWrite: false });
  private readonly pathDashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(PATH_WIDTH, DASH.length).rotateX(-Math.PI / 2), this.pathMaterial, MAX_PATH_DASHES);
  private runs: PlannedRun[] = [];
  private readonly sights = [-1, 1].map((yaw) => ({
    yaw,
    mesh: new THREE.Mesh(
      new THREE.CircleGeometry(SIGHT_RADIUS, 32, (yaw < 0 ? Math.PI : 0) - SIGHT_HALF_RAD, SIGHT_HALF_RAD * 2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: ACTOR_COLOR, transparent: true, opacity: 0, depthWrite: false }),
    ),
  }));
  private sightOf: string | null = null;
  private sightAt: Vec | null = null;
  private readonly actorPointer = pointerMesh();
  private pointed: string | null = null;
  private readonly trail = new THREE.Group();
  private readonly trailDot = new THREE.CircleGeometry(0.2, 12);
  private readonly trailMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  private readonly teams = new Map<string, PlayerDef['team']>();
  private tags: { id: string; above: boolean; sprite: THREE.Sprite; ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> }[] = [];
  private feet: { sprite: THREE.Sprite; ring: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial> }[] = [];
  private runArrows: GroundArrow[] = [];
  private readonly lightMaterial = new THREE.MeshBasicMaterial({ color: OPENING_COLOR, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly lights = [0, 1].map(() => new THREE.Mesh(new THREE.CircleGeometry(LIGHT_RADIUS, 48), this.lightMaterial));
  private readonly openingMaterial = new THREE.MeshBasicMaterial({ color: OPENING_COLOR, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly openingDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.openingMaterial);
  private readonly waveMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  private readonly openingWave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), this.waveMaterial);
  private opening: { at: Vec; radius: number } | null = null;
  private openingGrow = 0;
  private openingFade = 1;
  private openingClosing = false;
  private onBallInOpening: (() => void) | null = null;
  private waveTime = -1;
  private burstTime = -1;

  constructor(canvas: HTMLCanvasElement, private readonly playerAsset: PlayerAsset | null, quality: Quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene.background = new THREE.Color(0x8fc6ef);
    this.scene.fog = new THREE.Fog(0x8fc6ef, 90, 220);

    this.scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x3a6b2a, 1.6));
    const { sun } = this;
    sun.position.set(-30, 60, 20);
    Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 70, bottom: -70, near: 1, far: 200 });
    this.scene.add(sun);
    this.setQuality(quality);

    const field = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.width + 12, FIELD.length + 12), new THREE.MeshStandardMaterial({ map: fieldTexture(), roughness: 0.95 }));
    field.rotation.x = -Math.PI / 2;
    field.receiveShadow = true;
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x2a7a33 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.02;
    this.scene.add(outer, field, this.buildGoal(), this.stageObjects);

    this.ball = new THREE.Mesh(paneledBallGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
    this.ball.castShadow = true;
    this.scene.add(this.ball);

    this.scene.add(this.aim.group, this.guide.group);
    for (const ring of [this.actorRing, this.timingRing, this.timingGoal, ...this.spotRings]) {
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.scene.add(ring);
    }
    // 位置を 毎フレーム 書きかえるので、最初の 範囲の ままで 画面外と 判定されて 消えないようにする
    this.pathDashes.frustumCulled = false;
    this.pathDashes.count = 0;
    this.showSight(null);
    this.scene.add(this.pathDashes, this.actorPointer, this.trail, ...this.sights.map(({ mesh }) => mesh));
    for (const mesh of [this.openingDisc, this.openingWave, ...this.lights]) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
    }
  }

  /** 弧を 描いて 走った 選手の 通り道に 点を 残す */
  addTrail(p: Vec): void {
    const dot = new THREE.Mesh(this.trailDot, this.trailMaterial);
    dot.rotation.x = -Math.PI / 2;
    dot.position.copy(toWorld(p, 0.03));
    this.trail.add(dot);
  }

  private buildGoal(): THREE.Group {
    const goal = new THREE.Group();
    const post = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const r = 0.06;
    for (const x of [-GOAL_SIZE.width / 2, GOAL_SIZE.width / 2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, GOAL_SIZE.height, 10), post);
      p.position.set(x, GOAL_SIZE.height / 2, 0);
      p.castShadow = true;
      goal.add(p);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, GOAL_SIZE.width, 10), post);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = GOAL_SIZE.height;
    goal.add(bar);
    goal.add(this.net.group);
    goal.position.z = -FIELD.length / 2;
    return goal;
  }

  setStage(stage: Stage): void {
    for (const view of this.views.values()) view.dispose();
    for (const prop of this.props) {
      prop.geometry.dispose();
      prop.material.dispose();
    }
    this.props = [];
    this.stageObjects.clear();
    this.trail.clear();
    this.net.reset();
    this.views.clear();
    this.teams.clear();
    this.setMarks({}, []);
    this.setOpening(null);
    for (const def of stage.players) {
      this.teams.set(def.id, def.team);
      const view = new PlayerView(def, this.playerAsset);
      this.views.set(def.id, view);
      this.stageObjects.add(view.group);
    }
    for (const cone of stage.cones ?? []) {
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0xff7a1a }));
      mesh.position.copy(toWorld(cone, 0.3));
      mesh.castShadow = true;
      this.props.push(mesh);
      this.stageObjects.add(mesh);
    }
    // 受け手が 上に立つ 目印なので、角の コーンと 同じ 形にすると 足元に 刺さって見える
    for (const marker of stage.markers ?? []) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), new THREE.MeshStandardMaterial({ color: MARKER_COLOR }));
      mesh.position.copy(toWorld(marker, 0.03));
      this.props.push(mesh);
      this.stageObjects.add(mesh);
    }
    this.setRuns([]);
    this.lightUp([]);
    this.pointAt(null);
    this.showSight(null);
    this.showTiming(null);
    this.showFeet([]);
  }

  /** タップする しゅん間を、at の 足元の 円へ 外から 縮んで 重なる 円で 見せる。left は 1 から 0 へ 減る */
  showTiming(at: Vec | null, left = 0, now = false): void {
    this.timingRing.visible = this.timingGoal.visible = at !== null;
    if (!at) return;
    this.timingRing.position.copy(toWorld(at, 0.07));
    this.timingGoal.position.copy(toWorld(at, 0.07));
    this.timingRing.scale.setScalar(TIMING_RADIUS.goal + (TIMING_RADIUS.start - TIMING_RADIUS.goal) * left);
    this.timingMaterial.color.setHex(now ? TIMING_COLOR.now : TIMING_COLOR.wait);
  }

  /** 次に動かす選手の頭上に三角、足元に輪を出す。受ける位置は、動きで受ける場面だけ setRuns で出す */
  pointAt(id: string | null): void {
    this.pointed = id;
    this.actorPointer.visible = id !== null;
    this.actorRing.visible = id !== null;
  }

  /** 役割の 名前を 足元に、場面の 前に 走ってきた 道を 地面の 矢印に 出す */
  showFeet(marks: { at: Vec; text: string; label: Vec }[]): void {
    for (const { sprite, ring } of this.feet) {
      sprite.material.map?.dispose();
      sprite.material.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
      this.scene.remove(sprite, ring);
    }
    this.feet = marks.map(({ at, text, label }) => {
      const sprite = tagSprite(text, false);
      const ring = new THREE.Mesh(new THREE.CircleGeometry(FOOT_MARK_RADIUS, 32), new THREE.MeshBasicMaterial({ color: FOOT_MARK_COLOR, transparent: true, opacity: 0.8, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(toWorld(at, 0.06));
      if (label.x !== 0) sprite.center.set(0.5 - label.x * 0.85, 0.5);
      sprite.position.copy(toWorld(at, 0));
      this.scene.add(sprite, ring);
      return { sprite, ring };
    });
  }

  setMarks(tags: Record<string, string>, runs: { from: Vec; to: Vec; shut?: boolean }[]): void {
    for (const { sprite, ring } of this.tags) {
      sprite.material.map?.dispose();
      sprite.material.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
      this.scene.remove(sprite, ring);
    }
    for (const arrow of this.runArrows) {
      arrow.dispose();
      this.scene.remove(arrow.group);
    }
    this.tags = Object.entries(tags).map(([id, text]) => {
      const above = this.teams.get(id) === 'away';
      const color = above ? TAG_COLORS.away : TAG_COLORS.home;
      const sprite = tagSprite(text, above);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.45, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: TAG_RING_OPACITY, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      this.scene.add(sprite, ring);
      return { id, above, sprite, ring };
    });
    this.runArrows = runs.map(({ from, to, shut }) => {
      const arrow = new GroundArrow(shut ? SHUT_COLOR : RUN_COLOR, 0.85);
      const dir = { x: to.x - from.x, y: to.y - from.y };
      arrow.show(from, dir, Math.hypot(dir.x, dir.y) - ARROW_TAIL - ARROW_HEAD - RUN_STOP_SHORT, 0.04);
      if (shut) arrow.setDashed(true);
      this.scene.add(arrow.group);
      return arrow;
    });
  }

  setOpening(opening: { at: Vec; radius: number } | null): void {
    this.opening = opening;
    this.openingGrow = 0;
    this.openingFade = 1;
    this.openingClosing = false;
    this.onBallInOpening = null;
    this.waveTime = -1;
    this.burstTime = -1;
    this.openingDisc.visible = opening !== null;
    this.openingWave.visible = false;
    if (opening) {
      this.openingDisc.position.copy(toWorld(opening.at, 0.04));
      this.openingWave.position.copy(toWorld(opening.at, 0.05));
    }
  }

  /** 0 から 1 へ、スペースが あいていく 度合い */
  growOpening(level: number): void {
    this.openingGrow = Math.min(1, Math.max(0, level));
  }

  /** あききった 合図に、白い 輪を 一度 広げる */
  waveOpening(): void {
    if (this.opening) this.waveTime = 0;
  }

  /** ボールが スペースに 入ったら はじけさせる */
  armOpening(onEnter: () => void): void {
    if (!this.opening || this.burstTime >= 0) return;
    this.openingClosing = false;
    this.onBallInOpening = onEnter;
  }

  closeOpening(): void {
    if (this.burstTime < 0) this.openingClosing = true;
    this.onBallInOpening = null;
  }

  private renderOpening(dt: number): void {
    const o = this.opening;
    if (!o) return;
    if (this.onBallInOpening && dist2(this.ballPos, o.at) < o.radius ** 2) {
      this.onBallInOpening();
      this.onBallInOpening = null;
      this.burstTime = 0;
      this.waveTime = 0;
    }
    let scale = o.radius * (0.35 + 0.65 * this.openingGrow);
    let opacity = OPENING_OPACITY * this.openingGrow * (0.8 + 0.2 * Math.sin(this.guidePulse * 5));
    if (this.burstTime >= 0) {
      this.burstTime += dt;
      const k = this.burstTime / BURST_S;
      if (k >= 1) {
        this.setOpening(null);
        return;
      }
      scale = o.radius * (1 + k * 0.8);
      opacity = (OPENING_OPACITY + 0.4) * (1 - k);
    } else if (this.openingClosing) {
      this.openingFade -= dt * OPENING_CLOSE_PER_SEC;
      if (this.openingFade <= 0) {
        this.setOpening(null);
        return;
      }
      opacity *= this.openingFade;
    }
    this.openingDisc.scale.setScalar(scale);
    this.openingMaterial.opacity = opacity;
    if (this.waveTime >= 0) {
      this.waveTime += dt;
      const k = this.waveTime / WAVE_S;
      this.openingWave.visible = k < 1;
      this.openingWave.scale.setScalar(o.radius * (1 + k * 0.7));
      this.waveMaterial.opacity = 0.9 * (1 - k);
      if (k >= 1) this.waveTime = -1;
    }
  }

  /** 走る 選手から 行き先への 点線と、行き先の 輪を 出す */
  setRuns(runs: PlannedRun[]): void {
    this.runs = runs;
    this.spotRings.forEach((ring, i) => {
      ring.visible = i < runs.length;
      if (ring.visible) ring.position.copy(toWorld(runs[i].to, 0.06));
    });
  }

  /** だれも いない マーカーを 光らせる */
  lightUp(places: Vec[]): void {
    this.lights.forEach((light, i) => {
      light.visible = i < places.length;
      if (light.visible) light.position.copy(toWorld(places[i], 0.04));
    });
  }

  private renderPaths(): void {
    const matrix = new THREE.Matrix4();
    let n = 0;
    const dash = (p: Vec, dir: Vec) => {
      if (n >= MAX_PATH_DASHES) return;
      matrix.makeRotationY(Math.atan2(-dir.x, dir.y));
      this.pathDashes.setMatrixAt(n++, matrix.setPosition(toWorld(p, 0.045)));
    };
    for (const { id, to, bend } of this.runs) {
      const view = this.views.get(id);
      if (!view) continue;
      const from = { x: view.group.position.x, y: -view.group.position.z };
      if (bend) for (const d of curveDashes(bend.from, bend.via, to, from, ACTOR_RING_RADIUS, SPOT_RING_RADIUS)) dash(d.at, d.dir);
      else for (const p of dashCenters(from, to, ACTOR_RING_RADIUS, SPOT_RING_RADIUS)) dash(p, { x: to.x - from.x, y: to.y - from.y });
    }
    this.pathDashes.count = n;
    this.pathDashes.instanceMatrix.needsUpdate = true;
  }

  placePlayer(id: string, p: Vec, facing: Vec | null, dt: number): void {
    this.views.get(id)?.place(p, facing, dt);
  }

  kick(id: string, style: KickStyle, dir: Vec | null): void {
    this.views.get(id)?.kick(style, dir);
  }

  diveHeader(id: string, dir: Vec): void {
    this.views.get(id)?.diveHeader(dir);
  }

  /** id の 選手の 顔を、体の 向きから yaw だけ そらす */
  turnHead(id: string, yaw: number): void {
    this.views.get(id)?.turnHead(yaw);
  }

  /** id の 選手の 顔を 体の 向きから look だけ そらし、目の はしで 見えている 範囲を sight の 割合の 濃さで 出す */
  standSideOn(id: string, look: number, sight: number, stepping: StepStyle | null): void {
    this.views.get(id)?.standSideOn(look, sight, stepping);
  }

  /** ボールが 選手の 位置 そのものに 収まる ときは、その 手前に 立てるよう standOff で 体を 下げる */
  trap(id: string, foot: KickFoot, standOff = 0): void {
    this.views.get(id)?.trap(foot, standOff, () => toWorld(this.ballPos, BALL_RADIUS));
  }

  /** id の 選手が、foot の 裏で ボールを ふみ、反対の 腕で rival の 胸を おさえる。蹴るか stopFending まで 続ける */
  fendOff(id: string, foot: KickFoot, rival: string): void {
    const [me, other] = [this.views.get(id), this.views.get(rival)];
    if (!me || !other) return;
    me.fendOff(foot, () => toWorld(this.ballPos, BALL_RADIUS), () => other.chestToward(me.chestToward(other.group.position)));
  }

  stopFending(id: string): void {
    this.views.get(id)?.stopFending();
  }

  /** id の 選手に ボールを 頭の 上へ かかげさせ、ほかの 選手は 下ろす */
  raiseBall(id: string | null): void {
    for (const [pid, view] of this.views) view.raiseBall(pid === id);
  }

  throwBall(id: string): void {
    this.views.get(id)?.throwBall();
  }

  react(id: string, kind: Reaction, delay = 0): void {
    this.views.get(id)?.react(kind, delay);
  }

  celebrate(id: string, jumps = 3): void {
    this.views.get(id)?.celebrate(jumps);
  }

  setVisible(id: string, visible: boolean, instant = false): void {
    this.views.get(id)?.setPresent(visible, instant);
  }

  isVisible(id: string): boolean {
    return this.views.get(id)?.present ?? false;
  }

  alert(id: string): void {
    this.views.get(id)?.flashAlert();
  }

  pushNetIsFirstTouch(ball: { x: number; depth: number; height: number }, push: { x: number; depth: number }): boolean {
    return this.net.pressIsFirstTouch(new THREE.Vector3(ball.x, ball.height + BALL_RADIUS, -Math.min(ball.depth, NET_DEPTH_M)), new THREE.Vector3(push.x, 0, -push.depth));
  }

  setHolder(id: string | null): void {
    for (const [pid, view] of this.views) view.setHolder(pid === id);
  }

  look(side: 'left' | 'right'): void {
    this.yawTarget = side === 'left' ? -1 : 1;
    this.lookTimer = 0.8;
  }

  showAim(from: Vec | null, dir: Vec | null, length = 8, color = 0xffffff, dashed = false): void {
    this.aim.show(from, dir, length, 0.06);
    this.aim.setDashed(dashed);
    this.aim.setColor(color);
  }

  /** 首を ふる 選手の 足元から、左右の 見える 範囲を 扇形で 出す */
  showSight(id: string | null, at: Vec | null = null): void {
    this.sightOf = id;
    this.sightAt = at;
    for (const { mesh } of this.sights) mesh.visible = id !== null;
  }

  private renderSight(): void {
    const view = this.sightOf ? this.views.get(this.sightOf) : undefined;
    if (!view) return;
    for (const { mesh, yaw } of this.sights) {
      mesh.position.set(view.group.position.x, 0.035, view.group.position.z);
      mesh.material.opacity = this.yawTarget === yaw ? SIGHT_OPACITY.looking : SIGHT_OPACITY.idle + 0.06 * Math.sin(this.guidePulse * 5);
    }
  }

  showGuide(from: Vec | null, dir: Vec | null, length = 8): void {
    this.guide.show(from, dir, length, 0.05);
  }

  screenToField(clientX: number, clientY: number): Vec | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.ground, hit)) return null;
    return { x: hit.x, y: -hit.z };
  }

  setQuality({ maxPixelRatio, shadowSize }: Quality): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, maxPixelRatio));
    const { shadow } = this.sun;
    this.sun.castShadow = shadowSize > 0;
    if (shadowSize > 0) shadow.mapSize.set(shadowSize, shadowSize);
    // 影の 画像は 一度 作ると 大きさを 変えても 作り直されないため、捨てて 次の 描画で 作らせる
    shadow.map?.dispose();
    shadow.map = null;
  }

  resize(): void {
    const canvas = this.renderer.domElement;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 58 : 45;
    this.camera.updateProjectionMatrix();
  }

  toScreen(p: Vec, height = 0): Vec {
    const canvas = this.renderer.domElement;
    const ndc = toWorld(p, height).project(this.camera);
    return { x: ((ndc.x + 1) / 2) * canvas.clientWidth, y: ((1 - ndc.y) / 2) * canvas.clientHeight };
  }

  private hover(pointer: THREE.Mesh, view: PlayerView): void {
    pointer.position.set(view.group.position.x, POINTER_HEIGHT + POINTER_BOB * Math.sin(this.guidePulse * 4), view.group.position.z);
    pointer.rotation.y = this.guidePulse * POINTER_SPIN;
  }

  render(dt: number, ballRolling: number): void {
    this.ball.position.copy(toWorld(this.ballPos, BALL_RADIUS + this.ballHeight));
    this.guidePulse += dt;
    this.guide.setOpacity(0.55 + 0.35 * Math.sin(this.guidePulse * 5));
    this.lightMaterial.opacity = OPENING_OPACITY + 0.15 * Math.sin(this.guidePulse * 5);
    this.spotMaterial.opacity = 0.7 + 0.3 * Math.sin(this.guidePulse * 6);
    this.renderPaths();
    this.renderSight();
    const pointedView = this.pointed ? this.views.get(this.pointed) : undefined;
    if (pointedView) {
      this.actorRing.position.set(pointedView.group.position.x, 0.05, pointedView.group.position.z);
      this.actorMaterial.opacity = ACTOR_RING_OPACITY + 0.08 * Math.sin(this.guidePulse * 6);
      this.hover(this.actorPointer, pointedView);
    }
    const tagScale = (TAG_HEIGHT_PX * 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / this.renderer.domElement.clientHeight;
    for (const { sprite } of this.feet) sprite.scale.set(tagScale * sprite.userData.aspect, tagScale, 1);
    for (const { id, above, sprite, ring } of this.tags) {
      const view = this.views.get(id);
      if (!view) continue;
      const size = tagScale * sprite.userData.size;
      sprite.scale.set(size * sprite.userData.aspect, size, 1);
      sprite.position.set(view.group.position.x, above ? HEAD_HEIGHT : 0, view.group.position.z);
      ring.position.set(view.group.position.x, 0.05, view.group.position.z);
      ring.material.opacity = TAG_RING_OPACITY + 0.2 * Math.sin(this.guidePulse * 6);
    }
    this.renderOpening(dt);
    this.net.update(dt);
    this.ballSpin += ballRolling;
    this.ball.rotation.x = -this.ballSpin / BALL_RADIUS;

    if (this.lookTimer > 0) {
      this.lookTimer -= dt;
      if (this.lookTimer <= 0) this.yawTarget = 0;
    }
    this.yaw += (this.yawTarget - this.yaw) * Math.min(1, dt * 7);
    const want = this.cachedFraming();
    this.focusX += (want.x - this.focusX) * Math.min(1, dt * 4);
    this.lead += (want.lead - this.lead) * Math.min(1, dt * 3);
    this.zoom += (want.zoom - this.zoom) * Math.min(1, dt * 3);
    const scale = this.framing * this.zoom;
    const focus = toWorld({ x: this.focusX, y: this.ballPos.y + this.lead });
    this.camTarget.lerp(focus, Math.min(1, dt * 4));
    this.lookShift += ((this.sightAt ? SIGHT_SHIFT : LOOK_SHIFT) - this.lookShift) * Math.min(1, dt * 4);
    const look = this.camTarget.clone().add(new THREE.Vector3(this.yaw * this.lookShift, 0, 0));
    const angle = this.yaw * LOOK_YAW;
    const dist = 19 * scale;
    const height = 19 * scale;
    this.camera.position.set(look.x - Math.sin(angle) * dist, height, look.z + Math.cos(angle) * dist);
    this.camera.lookAt(look);
    this.renderer.render(this.scene, this.camera);
  }

  private cachedFraming(): Framing {
    // ボールを 追うと、だれの 左右を 見るのか わからないため、首を ふる あいだは その 選手を 中央に 置く
    if (this.sightAt) return { x: this.sightAt.x, lead: this.sightAt.y - this.ballPos.y, zoom: this.camera.aspect < 1 ? SIGHT_ZOOM.portrait : SIGHT_ZOOM.landscape, fits: true };
    const key = JSON.stringify([this.ballPos.x, this.ballPos.y, this.focusPoints, this.overview, this.framing, this.camera.aspect]);
    if (key !== this.framingKey) {
      this.framingKey = key;
      const overview = this.overview && overviewFor(this.ballPos, this.overview.actor, this.overview.points, this.framing, this.camera, this.probeCamera);
      this.framingCache = overview?.fits ? overview : framingFor(this.ballPos, this.focusPoints, this.framing, this.camera, this.probeCamera);
    }
    return this.framingCache!;
  }

  snapCamera(): void {
    this.focusPoints = null;
    this.overview = null;
    this.zoom = 1;
    this.focusX = this.ballPos.x * 0.85;
    this.lead = CAMERA_LEAD * this.framing;
    this.camTarget.copy(toWorld({ x: this.focusX, y: this.ballPos.y + this.lead }));
    this.yaw = this.yawTarget = 0;
  }

  /** パスを選ぶ場面で、選べる味方が画面の外にいると いるかどうかも分からないため、ボールと一緒に収まるよう引いて写す */
  setFocus(points: Vec[] | null, overview: { actor: Vec; points: Vec[] } | null = null): void {
    this.focusPoints = points;
    this.overview = overview;
  }


}
