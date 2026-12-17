import * as THREE from 'three';
import { GLTFLoader, SkeletonUtils } from './addons';
import type { GameObject } from '../types';
import { createLabelTexture, createRingTexture } from './textures';
import { toWorldX, toWorldZ } from './geometry';

const PLAYER_HEIGHT = 0.34;
const BALL_RADIUS = 0.034;
const RING_SIZE = 0.3;

const ANIMATION = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Jog',
  clap: 'Dance',
  jumpStart: 'JumpStart',
  jumpLand: 'JumpLand',
} as const;
type Gait = 'idle' | 'walk' | 'run';
export type Celebration = 'clap' | 'jump';

/** 論理単位/秒。歩き↔走りを同じ速さで切り替えると、境目の速さで小刻みに往復してしまうため差をつける */
const RUN_ENTER_SPEED = 85;
const RUN_EXIT_SPEED = 55;
const MOVING_SPEED = 3;
/** 止まった瞬間に立ち姿へ戻すと、トゥイーンの合間に 1 フレームだけ止まったときにポーズがちらつくため */
const STOP_DELAY_S = 0.25;
const CROSS_FADE_S = 0.2;
const TURN_RATE = 10;
const JUMP_CROUCH_S = 0.25;
const JUMP_AIR_S = 0.42;
/** 着地の沈み込みが最も深くなる時刻。ここで次の踏み切りにつなぐと、沈んで跳ぶ一連の動きになる */
const JUMP_REBOUND_S = 0.18;
/** 素材のジャンプは腰の高さが変わらない（根の移動なし）ため、体ごと持ち上げる */
const JUMP_HEIGHT = PLAYER_HEIGHT * 0.25;

export interface PieceAssets {
  player: { scene: THREE.Object3D; animations: THREE.AnimationClip[]; scale: number } | null;
  ball: THREE.Object3D | null;
}

export async function loadPieceAssets(baseUrl: string): Promise<PieceAssets> {
  const loader = new GLTFLoader();
  const load = async (file: string) => {
    try {
      return await loader.loadAsync(`${baseUrl}models/${file}`);
    } catch (error) {
      console.error(`3D モデル ${file} の読み込みエラー:`, error);
      return null;
    }
  };
  const [player, ball] = await Promise.all([load('player.glb'), load('ball.glb')]);

  let playerAsset: PieceAssets['player'] = null;
  if (player) {
    player.scene.updateMatrixWorld(true);
    const height = new THREE.Box3().setFromObject(player.scene, true).getSize(new THREE.Vector3()).y;
    playerAsset = { scene: player.scene, animations: player.animations, scale: height > 0 ? PLAYER_HEIGHT / height : 1 };
  }
  return { player: playerAsset, ball: ball?.scene ?? null };
}

function enableShadows(object: THREE.Object3D): void {
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function groundDecal(texture: THREE.Texture, size: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.004;
  mesh.renderOrder = 1;
  return mesh;
}

function hitVolume(radius: number, height: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  mesh.position.y = height / 2;
  return mesh;
}

export abstract class Piece {
  readonly root = new THREE.Group();
  readonly hit: THREE.Mesh;
  protected lastX: number;
  protected lastY: number;
  private readonly selection: THREE.Mesh;

  constructor(
    readonly id: string,
    readonly type: GameObject['type'],
    obj: GameObject,
    hitRadius: number,
    hitHeight: number,
    private readonly selectionTexture: THREE.Texture,
  ) {
    this.lastX = obj.x;
    this.lastY = obj.y;
    this.hit = hitVolume(hitRadius, hitHeight);
    this.hit.userData.pieceId = id;
    this.root.add(this.hit);
    this.selection = groundDecal(selectionTexture, hitRadius * 3.2);
    this.selection.visible = false;
    this.root.add(this.selection);
    this.root.position.set(toWorldX(obj.x), 0, toWorldZ(obj.y));
  }

  update(obj: GameObject, dt: number, selected: boolean, elapsed: number): void {
    const dx = obj.x - this.lastX;
    const dy = obj.y - this.lastY;
    this.lastX = obj.x;
    this.lastY = obj.y;
    this.root.position.set(toWorldX(obj.x), 0, toWorldZ(obj.y));
    this.selection.visible = selected;
    if (selected) this.selection.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.08);
    this.onMove(obj, dx, dy, dt);
  }

  protected abstract onMove(obj: GameObject, dx: number, dy: number, dt: number): void;

  /** 読み込んだモデルのジオメトリと選択リングのテクスチャは全駒で共有しているので残す */
  dispose(): void {
    this.root.traverse((child) => {
      const mesh = child as THREE.Mesh | THREE.Sprite;
      if (!(mesh as THREE.Mesh).isMesh && !(mesh as THREE.Sprite).isSprite) return;
      if ((mesh as THREE.Mesh).isMesh && !mesh.userData.sharedGeometry) mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        const map = (material as THREE.MeshBasicMaterial).map;
        if (map && map !== this.selectionTexture) map.dispose();
        material.dispose();
      }
    });
  }
}

export class PlayerPiece extends Piece {
  private readonly body = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private active: THREE.AnimationAction | null = null;
  private gait: Gait = 'idle';
  private stillFor = 0;
  private speed = 0;
  private yaw: number;
  private celebrating = 0;
  private jump: { phase: 'crouch' | 'air' | 'land'; time: number } | null = null;
  private label: THREE.Sprite;
  private labelKey: string;

  constructor(
    obj: GameObject,
    private readonly color: string,
    assets: PieceAssets,
    selectionTexture: THREE.Texture,
  ) {
    super(obj.id, obj.type, obj, 0.09, PLAYER_HEIGHT, selectionTexture);
    this.yaw = this.targetYaw(obj);
    this.body.rotation.y = this.yaw;
    this.root.add(this.body);

    const model = assets.player ? SkeletonUtils.clone(assets.player.scene) : this.fallbackFigure(color);
    if (assets.player) {
      model.scale.setScalar(assets.player.scale);
      model.rotation.y = Math.PI;
      model.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mesh.material = materials.map((material) => {
          const own = material.clone() as THREE.MeshStandardMaterial;
          if (own.name === 'Shirt' || own.name === 'Shirt2') own.color.set(color);
          if (own.name === 'Socks') own.color.set('#f4f4f4');
          return own;
        });
        if (mesh.material.length === 1) mesh.material = mesh.material[0];
        mesh.userData.sharedGeometry = true;
        mesh.frustumCulled = false;
      });
      const mixer = new THREE.AnimationMixer(model);
      for (const [key, name] of Object.entries(ANIMATION)) {
        const clip = THREE.AnimationClip.findByName(assets.player.animations, name);
        if (!clip) continue;
        const action = mixer.clipAction(clip);
        if (key === 'jumpStart' || key === 'jumpLand') {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        this.actions.set(key, action);
      }
      this.mixer = mixer;
      this.play('idle', 0);
      this.mixer.update(Math.random() * 2);
    }
    enableShadows(model);
    this.body.add(model);

    this.root.add(groundDecal(createRingTexture(color), RING_SIZE));
    this.labelKey = this.labelKeyOf(obj);
    this.label = this.createLabel(obj, color);
    this.root.add(this.label);
  }

  private fallbackFigure(color: string): THREE.Object3D {
    const figure = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const skin = new THREE.MeshStandardMaterial({ color: '#f0c8a0', roughness: 0.7 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 12), shirt);
    torso.position.y = 0.17;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), skin);
    head.position.y = 0.3;
    figure.add(torso, head);
    return figure;
  }

  private labelKeyOf(obj: GameObject): string {
    return `${obj.number ?? ''}|${obj.name ?? ''}`;
  }

  private createLabel(obj: GameObject, color: string): THREE.Sprite {
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: createLabelTexture(color, obj.number, obj.name?.trim() ?? ''), depthTest: false, toneMapped: false }),
    );
    label.scale.set(0.24, 0.12, 1);
    label.position.y = PLAYER_HEIGHT + 0.1;
    label.renderOrder = 10;
    return label;
  }

  private targetYaw(obj: GameObject): number {
    return -THREE.MathUtils.degToRad(obj.direction ?? 0);
  }

  private play(key: string, fade = CROSS_FADE_S, timeScale = 1, restart = false): void {
    const next = this.actions.get(key);
    if (!next) return;
    next.timeScale = timeScale;
    if (next === this.active && !restart) return;
    next.reset().setEffectiveWeight(1).play();
    if (this.active && this.active !== next) this.active.crossFadeTo(next, fade, false);
    this.active = next;
  }

  celebrate(kind: Celebration, seconds: number): void {
    this.celebrating = seconds;
    this.jump = null;
    this.body.position.y = 0;
    if (kind === 'jump' && this.actions.has('jumpStart') && this.actions.has('jumpLand')) {
      this.jump = { phase: 'crouch', time: 0 };
      this.play('jumpStart', 0.15, 0, true);
      return;
    }
    this.play('clap', 0.15);
  }

  private updateJump(jump: NonNullable<PlayerPiece['jump']>, dt: number): void {
    jump.time += dt;
    const landing = this.actions.get('jumpLand')!.getClip().duration;
    const canJumpAgain = this.celebrating > JUMP_AIR_S + landing;
    if (jump.phase === 'crouch' && jump.time >= JUMP_CROUCH_S) {
      Object.assign(jump, { phase: 'air', time: 0 });
      this.play('jumpStart', 0, 1);
    } else if (jump.phase === 'air' && jump.time >= JUMP_AIR_S) {
      Object.assign(jump, { phase: 'land', time: 0 });
      this.play('jumpLand', 0.06, 1, true);
    } else if (jump.phase === 'land' && canJumpAgain && jump.time >= JUMP_REBOUND_S) {
      Object.assign(jump, { phase: 'air', time: 0 });
      this.play('jumpStart', 0.08, 1, true);
    }
    this.body.position.y = jump.phase === 'air' ? JUMP_HEIGHT * Math.sin((Math.PI * Math.min(jump.time, JUMP_AIR_S)) / JUMP_AIR_S) : 0;
  }

  protected onMove(obj: GameObject, dx: number, dy: number, dt: number): void {
    const key = this.labelKeyOf(obj);
    if (key !== this.labelKey) {
      this.labelKey = key;
      this.root.remove(this.label);
      this.label.material.map?.dispose();
      this.label.material.dispose();
      this.label = this.createLabel(obj, this.color);
      this.root.add(this.label);
    }

    const target = this.targetYaw(obj);
    const delta = Math.atan2(Math.sin(target - this.yaw), Math.cos(target - this.yaw));
    this.yaw += delta * Math.min(1, TURN_RATE * dt);
    this.body.rotation.y = this.yaw;

    if (dt > 0) {
      const instant = Math.hypot(dx, dy) / dt;
      this.speed += (instant - this.speed) * Math.min(1, dt * 12);
    }
    if (this.celebrating > 0) {
      this.celebrating -= dt;
      if (this.jump) this.updateJump(this.jump, dt);
      if (this.celebrating <= 0) {
        this.jump = null;
        this.body.position.y = 0;
        this.play('idle', 0.3);
      }
    } else {
      this.updateGait(dt);
    }
    this.mixer?.update(dt);
  }

  private updateGait(dt: number): void {
    const moving = this.speed > MOVING_SPEED;
    this.stillFor = moving ? 0 : this.stillFor + dt;
    let next: Gait = this.gait;
    if (moving) {
      if (this.gait === 'run') next = this.speed < RUN_EXIT_SPEED ? 'walk' : 'run';
      else next = this.speed > RUN_ENTER_SPEED ? 'run' : 'walk';
    } else if (this.stillFor > STOP_DELAY_S) {
      next = 'idle';
    }
    this.gait = next;
    if (next === 'walk') this.play('walk', CROSS_FADE_S, THREE.MathUtils.clamp(this.speed / 45, 0.7, 1.8));
    else if (next === 'run') this.play('run', CROSS_FADE_S, THREE.MathUtils.clamp(this.speed / 110, 0.8, 1.6));
    else this.play('idle');
  }

  override dispose(): void {
    super.dispose();
    this.mixer?.stopAllAction();
  }
}

export class BallPiece extends Piece {
  private readonly ball: THREE.Object3D;

  constructor(obj: GameObject, assets: PieceAssets, selectionTexture: THREE.Texture) {
    super(obj.id, obj.type, obj, 0.06, 0.1, selectionTexture);
    if (assets.ball) {
      const model = assets.ball.clone();
      model.traverse((child) => (child.userData.sharedGeometry = true));
      const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).x;
      model.scale.setScalar(size > 0 ? (BALL_RADIUS * 2) / size : 1);
      this.ball = new THREE.Group().add(model);
    } else {
      this.ball = new THREE.Mesh(
        new THREE.IcosahedronGeometry(BALL_RADIUS, 2),
        new THREE.MeshStandardMaterial({ color: 'white', roughness: 0.4, flatShading: true }),
      );
    }
    this.ball.position.y = BALL_RADIUS;
    enableShadows(this.ball);
    this.root.add(this.ball);
  }

  private readonly axis = new THREE.Vector3();
  private readonly spin = new THREE.Quaternion();

  protected onMove(_obj: GameObject, dx: number, dy: number): void {
    const distance = Math.hypot(dx, dy) * 0.01;
    if (distance <= 0) return;
    this.axis.set(dy, 0, -dx).normalize();
    this.spin.setFromAxisAngle(this.axis, distance / BALL_RADIUS);
    this.ball.quaternion.premultiply(this.spin);
  }
}

export class MarkerPiece extends Piece {
  constructor(obj: GameObject, color: string, selectionTexture: THREE.Texture) {
    super(obj.id, obj.type, obj, 0.06, 0.05, selectionTexture);
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.055, 0.035, 28, 1, true),
      new THREE.MeshStandardMaterial({ color, roughness: 0.45, side: THREE.DoubleSide }),
    );
    cone.position.y = 0.0175;
    enableShadows(cone);
    this.root.add(cone);
  }

  protected onMove(): void {}
}
