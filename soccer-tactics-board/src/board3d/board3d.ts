import * as THREE from 'three';
import { RoomEnvironment } from './addons';
import { Canvas } from '../canvas';
import type { DragDrop } from '../dragdrop';
import type { State } from '../state';
import { isAnnotation, type GameObject, type Position } from '../types';
import { BOARD_WORLD_DEPTH, BOARD_WORLD_WIDTH, toLogical } from './geometry';
import { BallPiece, MarkerPiece, Piece, PlayerPiece, loadPieceAssets, type Celebration, type PieceAssets } from './pieces';
import { createStadium } from './stadium';
import { createFieldTexture, createRingTexture, createSkyTexture } from './textures';

const DEFAULT_AZIMUTH = 0;
const DEFAULT_ELEVATION = 55;
const MIN_ELEVATION = 10;
const MAX_ELEVATION = 88;
const MIN_DISTANCE = 1.6;
const MAX_DISTANCE = 14;
const OVERLAY_PIXELS_PER_UNIT = 2;
const TAP_SLOP_PX = 6;

interface Orbit {
  azimuth: number;
  elevation: number;
  distance: number;
  target: THREE.Vector3;
}

type Gesture =
  | { kind: 'none' }
  | { kind: 'orbit'; startX: number; startY: number; moved: boolean; button: number }
  | { kind: 'pinch'; distance: number; midX: number; midY: number }
  | { kind: 'piece'; id: string; offset: Position }
  | { kind: 'quiz'; last: Position };

export interface Board3DOptions {
  host: HTMLElement;
  board: Canvas;
  state: State;
  dragDrop: DragDrop;
  baseUrl: string;
  onDoubleClickPlayer: (player: GameObject) => void;
}

export class Board3D {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);
  private readonly timer = new THREE.Timer();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private readonly field: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private fieldBackground: string | null = null;
  private readonly overlayCtx: CanvasRenderingContext2D;
  private readonly overlayTexture: THREE.CanvasTexture;
  private overlayKey = '';

  private readonly pieces = new Map<string, Piece>();
  private readonly pieceLayer = new THREE.Group();
  private readonly selectionTexture = createRingTexture('#ffd23f');

  private orbit: Orbit = { azimuth: DEFAULT_AZIMUTH, elevation: DEFAULT_ELEVATION, distance: 6, target: new THREE.Vector3() };
  private cameraTouched = false;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private gesture: Gesture = { kind: 'none' };
  private running = false;
  private frame = 0;

  private constructor(
    private readonly options: Board3DOptions,
    private readonly assets: PieceAssets,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'board3d-canvas';
    options.host.appendChild(this.canvas);

    this.setupScene();
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.field = new THREE.Mesh(
      new THREE.PlaneGeometry(BOARD_WORLD_WIDTH, BOARD_WORLD_DEPTH),
      new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }),
    );
    this.field.rotation.x = -Math.PI / 2;
    this.field.receiveShadow = true;
    this.scene.add(this.field);
    this.syncField(anisotropy);

    const overlay = document.createElement('canvas');
    overlay.width = Canvas.BASE_WIDTH * OVERLAY_PIXELS_PER_UNIT;
    overlay.height = Canvas.BASE_HEIGHT * OVERLAY_PIXELS_PER_UNIT;
    const ctx = overlay.getContext('2d');
    if (!ctx) throw new Error('2D context is not available');
    this.overlayCtx = ctx;
    this.overlayTexture = new THREE.CanvasTexture(overlay);
    this.overlayTexture.colorSpace = THREE.SRGBColorSpace;
    this.overlayTexture.anisotropy = anisotropy;
    const overlayMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(BOARD_WORLD_WIDTH, BOARD_WORLD_DEPTH),
      new THREE.MeshBasicMaterial({ map: this.overlayTexture, transparent: true, depthWrite: false, toneMapped: false }),
    );
    overlayMesh.rotation.x = -Math.PI / 2;
    overlayMesh.position.y = 0.006;
    overlayMesh.renderOrder = 2;
    this.scene.add(overlayMesh);
    this.scene.add(this.pieceLayer);

    this.setupInput();
    new ResizeObserver(() => this.resize()).observe(options.host);
    this.resize();
  }

  static async create(options: Board3DOptions): Promise<Board3D> {
    const assets = await loadPieceAssets(options.baseUrl);
    return new Board3D(options, assets);
  }

  private get state(): State {
    return this.options.state;
  }

  private setupScene(): void {
    this.scene.background = createSkyTexture();
    this.scene.fog = new THREE.Fog('#d6ebff', 11, 26);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.25;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight('#d9ecff', '#2f5d34', 0.55));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.4);
    sun.position.set(2.6, 6, 3.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const reach = 3.4;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 14 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.015;
    this.scene.add(sun);

    this.scene.add(createStadium(this.renderer.capabilities.getMaxAnisotropy()));
  }

  private syncField(anisotropy = this.renderer.capabilities.getMaxAnisotropy()): void {
    if (this.fieldBackground === this.state.background) return;
    this.fieldBackground = this.state.background;
    this.field.material.map?.dispose();
    this.field.material.map = createFieldTexture(this.options.board, anisotropy);
    this.field.material.needsUpdate = true;
  }

  show(): void {
    this.canvas.classList.add('visible');
    this.resize();
    if (this.running) return;
    this.running = true;
    this.timer.reset();
    this.frame = requestAnimationFrame(this.tick);
  }

  hide(): void {
    this.canvas.classList.remove('visible');
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.pointers.clear();
    this.gesture = { kind: 'none' };
  }

  resetCamera(): void {
    this.cameraTouched = false;
    this.frameField();
  }

  celebrate(kind: Celebration, seconds = 3): void {
    for (const piece of this.pieces.values()) {
      if (piece instanceof PlayerPiece) piece.celebrate(kind, seconds);
    }
  }

  private readonly tick = (time: number): void => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.tick);
    this.timer.update(time);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    this.syncField();
    this.syncPieces(dt, this.timer.getElapsed());
    this.syncOverlay();
    this.applyCamera();
    this.renderer.render(this.scene, this.camera);
  };

  private syncPieces(dt: number, elapsed: number): void {
    const seen = new Set<string>();
    const selected = new Set(this.state.selectedObjects.map((o) => o.id));
    for (const obj of this.state.objects) {
      if (isAnnotation(obj)) continue;
      seen.add(obj.id);
      let piece = this.pieces.get(obj.id);
      if (piece && piece.type !== obj.type) {
        this.removePiece(piece);
        piece = undefined;
      }
      if (!piece) {
        piece = this.createPiece(obj);
        this.pieces.set(obj.id, piece);
        this.pieceLayer.add(piece.root);
      }
      piece.update(obj, dt, selected.has(obj.id), elapsed);
    }
    for (const piece of this.pieces.values()) {
      if (!seen.has(piece.id)) this.removePiece(piece);
    }
  }

  private createPiece(obj: GameObject): Piece {
    const color = this.options.board.getColorCode(obj.color);
    if (obj.type === 'player') return new PlayerPiece(obj, color, this.assets, this.selectionTexture);
    if (obj.type === 'ball') return new BallPiece(obj, this.assets, this.selectionTexture);
    return new MarkerPiece(obj, color, this.selectionTexture);
  }

  private removePiece(piece: Piece): void {
    this.pieceLayer.remove(piece.root);
    piece.dispose();
    this.pieces.delete(piece.id);
  }

  /** トゥイーン中は毎フレーム状態が変わるが、地面に描く内容 (エリア・軌道・クイズの答え) は変わらないことが多いので描き直しを省く */
  private syncOverlay(): void {
    const state = this.state;
    const quiz = state.quiz;
    const key = JSON.stringify([
      state.isTweening,
      state.currentStepIndex,
      state.isTweening ? null : state.objects.map((o) => [o.x, o.y]),
      state.objects.filter(isAnnotation),
      quiz && [quiz.index, quiz.judge, quiz.tapped, quiz.stroke.length, quiz.showAnswerArea, quiz.showLineGuide],
    ]);
    if (key === this.overlayKey) return;
    this.overlayKey = key;
    this.options.board.renderTo(this.overlayCtx, OVERLAY_PIXELS_PER_UNIT, {
      field: false,
      pieces: false,
      comments: false,
    });
    this.overlayTexture.needsUpdate = true;
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.options.host;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (!this.cameraTouched) this.frameField();
  }

  private applyCamera(): void {
    const { azimuth, elevation, distance, target } = this.orbit;
    const az = THREE.MathUtils.degToRad(azimuth);
    const el = THREE.MathUtils.degToRad(elevation);
    this.camera.position.set(
      target.x + distance * Math.cos(el) * Math.sin(az),
      target.y + distance * Math.sin(el),
      target.z + distance * Math.cos(el) * Math.cos(az),
    );
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
  }

  /** 画面の縦横比によって見切れる向きが変わるので、四隅が画面に収まる距離を二分探索で求める */
  private frameField(): void {
    const halfW = BOARD_WORLD_WIDTH / 2;
    const halfD = BOARD_WORLD_DEPTH / 2;
    const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.Vector3(sx * halfW, 0, sz * halfD)));
    this.orbit = { azimuth: DEFAULT_AZIMUTH, elevation: DEFAULT_ELEVATION, distance: 6, target: new THREE.Vector3(0, 0, 0.12) };
    let low = MIN_DISTANCE;
    let high = MAX_DISTANCE;
    for (let i = 0; i < 24; i++) {
      this.orbit.distance = (low + high) / 2;
      this.applyCamera();
      const fits = corners.every((corner) => {
        const p = corner.clone().project(this.camera);
        return Math.abs(p.x) <= 0.97 && Math.abs(p.y) <= 0.95;
      });
      if (fits) high = this.orbit.distance;
      else low = this.orbit.distance;
    }
    this.orbit.distance = high;
  }

  private rotateBy(dxPx: number, dyPx: number): void {
    this.cameraTouched = true;
    this.orbit.azimuth -= dxPx * 0.3;
    this.orbit.elevation = THREE.MathUtils.clamp(this.orbit.elevation + dyPx * 0.2, MIN_ELEVATION, MAX_ELEVATION);
  }

  private zoomBy(ratio: number): void {
    this.cameraTouched = true;
    this.orbit.distance = THREE.MathUtils.clamp(this.orbit.distance * ratio, MIN_DISTANCE, MAX_DISTANCE);
  }

  private setRay(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
  }

  private pickGround(clientX: number, clientY: number): Position | null {
    this.setRay(clientX, clientY);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, new THREE.Vector3());
    return hit ? toLogical(hit.x, hit.z) : null;
  }

  private pickPiece(clientX: number, clientY: number): GameObject | null {
    this.setRay(clientX, clientY);
    const hits = this.raycaster.intersectObjects([...this.pieces.values()].map((p) => p.hit), false);
    const id = hits[0]?.object.userData.pieceId as string | undefined;
    return id ? (this.state.objects.find((o) => o.id === id) ?? null) : null;
  }

  private setupInput(): void {
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
    canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
    canvas.addEventListener('pointercancel', (e) => this.onPointerUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomBy(Math.exp(e.deltaY * 0.0012));
      },
      { passive: false },
    );
    canvas.addEventListener('dblclick', (e) => {
      if (this.state.quiz) return;
      const obj = this.pickPiece(e.clientX, e.clientY);
      if (obj?.type === 'player') this.options.onDoubleClickPlayer(obj);
    });
  }

  private pinchMetrics(): { distance: number; midX: number; midY: number } {
    const [a, b] = [...this.pointers.values()];
    return { distance: Math.hypot(a.x - b.x, a.y - b.y), midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2 };
  }

  private onPointerDown(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size >= 2) {
      if (this.gesture.kind === 'quiz') this.options.dragDrop.cancelQuizPointer();
      this.gesture = { kind: 'pinch', ...this.pinchMetrics() };
      return;
    }

    const orbit: Gesture = { kind: 'orbit', startX: e.clientX, startY: e.clientY, moved: false, button: e.button };
    if (e.button !== 0 || this.state.isTweening) {
      this.gesture = orbit;
      return;
    }

    if (this.state.quiz) {
      const ground = this.pickGround(e.clientX, e.clientY);
      if (!ground) {
        this.gesture = orbit;
        return;
      }
      this.gesture = { kind: 'quiz', last: ground };
      this.options.dragDrop.quizPointerDown(ground.x, ground.y);
      return;
    }

    const obj = this.pickPiece(e.clientX, e.clientY);
    const ground = this.pickGround(e.clientX, e.clientY);
    if (obj && ground) {
      this.gesture = { kind: 'piece', id: obj.id, offset: { x: ground.x - obj.x, y: ground.y - obj.y } };
      this.state.selectObject(obj.id);
      return;
    }
    this.gesture = orbit;
  }

  private onPointerMove(e: PointerEvent): void {
    const previous = this.pointers.get(e.pointerId);
    if (!previous) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const gesture = this.gesture;

    if (gesture.kind === 'pinch' && this.pointers.size >= 2) {
      const now = this.pinchMetrics();
      if (now.distance > 0) this.zoomBy(gesture.distance / now.distance);
      this.rotateBy(now.midX - gesture.midX, now.midY - gesture.midY);
      this.gesture = { kind: 'pinch', ...now };
    } else if (gesture.kind === 'orbit') {
      if (Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) > TAP_SLOP_PX) gesture.moved = true;
      if (gesture.moved) this.rotateBy(e.clientX - previous.x, e.clientY - previous.y);
    } else if (gesture.kind === 'piece') {
      const ground = this.pickGround(e.clientX, e.clientY);
      const obj = this.state.objects.find((o) => o.id === gesture.id);
      if (!ground || !obj) return;
      const x = THREE.MathUtils.clamp(ground.x - gesture.offset.x, obj.radius, Canvas.BASE_WIDTH - obj.radius);
      const y = THREE.MathUtils.clamp(ground.y - gesture.offset.y, obj.radius, Canvas.BASE_HEIGHT - obj.radius);
      this.state.updateObjectPosition(obj.id, x, y);
    } else if (gesture.kind === 'quiz') {
      const ground = this.pickGround(e.clientX, e.clientY);
      if (!ground) return;
      gesture.last = ground;
      this.options.dragDrop.quizPointerMove(ground.x, ground.y);
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.pointers.delete(e.pointerId)) return;
    const gesture = this.gesture;
    if (gesture.kind === 'pinch') {
      if (this.pointers.size === 0) this.gesture = { kind: 'none' };
      return;
    }
    if (gesture.kind === 'quiz') {
      this.options.dragDrop.quizPointerUp(gesture.last.x, gesture.last.y);
    } else if (gesture.kind === 'orbit' && !gesture.moved && gesture.button === 0 && !this.state.quiz) {
      this.state.deselectObject();
    }
    this.gesture = { kind: 'none' };
  }
}
