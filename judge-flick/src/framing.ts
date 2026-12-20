import * as THREE from 'three';
import type { Vec } from './types';

/** 画面の端・上の説明文・下の操作表示に かからない範囲（NDC） */
export const FOCUS_EDGE = { x: 0.82, top: 0.55, bottom: -0.6 };
export const MAX_ZOOM_OUT = 2.6;
export const CAMERA_HEIGHT = 19;
export const CAMERA_LEAD = 7;
const ZOOM_STEP = 0.05;
const LEAD_STEP = 1;

export function toWorld(p: Vec, height = 0): THREE.Vector3 {
  return new THREE.Vector3(p.x, height, -p.y);
}

export interface View {
  fov: number;
  aspect: number;
}

export function placeCamera(camera: THREE.PerspectiveCamera, x: number, lookY: number, scale: number): void {
  const look = toWorld({ x, y: lookY });
  camera.position.set(look.x, CAMERA_HEIGHT * scale, look.z + CAMERA_HEIGHT * scale);
  camera.lookAt(look);
  camera.updateMatrixWorld();
}

export interface Framing {
  x: number;
  lead: number;
  zoom: number;
  fits: boolean;
}

// 注視点を ボールの前に固定したまま 引くだけだと、後ろへの パスの 受け手が 下の 操作表示に 隠れ続けるため、注視点の 前後も 動かして 探す。
// 最初に 収まった 構図で 止めると、縦長の 画面では 横幅を かせぐために 後ろから 遠く 写して 上に 固まるため、選手の 中心に いちばん 近い 構図を 選ぶ
export function framingFor(
  ball: Vec,
  points: Vec[] | null,
  framing: number,
  view: View,
  probe = new THREE.PerspectiveCamera(),
): Framing {
  if (!points || points.length === 0) return { x: ball.x * 0.85, lead: CAMERA_LEAD * framing, zoom: 1, fits: true };
  const all = [ball, ...points];
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y - ball.y);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const center = toWorld({ x, y: ball.y + ys.reduce((sum, y) => sum + y, 0) / ys.length });
  probe.fov = view.fov;
  probe.aspect = view.aspect;
  probe.updateProjectionMatrix();
  const ndc = new THREE.Vector3();
  let best: Framing | null = null;
  let bestDistance = Infinity;
  for (let zoom = 1; zoom < MAX_ZOOM_OUT; zoom += ZOOM_STEP) {
    const preferred = CAMERA_LEAD * framing * zoom;
    for (let lead = Math.min(...ys) - preferred; lead <= Math.max(...ys) + preferred; lead += LEAD_STEP) {
      placeCamera(probe, x, ball.y + lead, framing * zoom);
      const distance = probe.position.distanceTo(center);
      if (distance >= bestDistance) continue;
      const fits = all.every((p) => {
        ndc.copy(toWorld(p)).project(probe);
        return Math.abs(ndc.x) < FOCUS_EDGE.x && ndc.y > FOCUS_EDGE.bottom && ndc.y < FOCUS_EDGE.top;
      });
      if (fits) {
        best = { x, lead, zoom, fits };
        bestDistance = distance;
      }
    }
  }
  return best ?? { x, lead: CAMERA_LEAD * framing * MAX_ZOOM_OUT, zoom: MAX_ZOOM_OUT, fits: false };
}

/** 次に 動く 選手を 置く 画面中央の 範囲（NDC） */
export const ACTOR_CENTER_BOX = 0.2;
export const MAX_OVERVIEW_ZOOM = 3.6;
const OVERVIEW_ZOOM_STEP = 0.1;
const OVERVIEW_SHIFT_STEP = 1.5;
const OVERVIEW_SHIFT_MAX = 12;

// 全員を 入れることだけを 考えると、次に 動く 選手が 画面の すみに 寄って 目で 追えないため、
// その 選手を 画面中央の 範囲に 置ける 構図の 中から、いちばん 寄った ものを 選ぶ
export function overviewFor(
  ball: Vec,
  actor: Vec,
  points: Vec[],
  framing: number,
  view: View,
  probe = new THREE.PerspectiveCamera(),
): Framing {
  probe.fov = view.fov;
  probe.aspect = view.aspect;
  probe.updateProjectionMatrix();
  const all = [actor, ...points];
  const centerY = (FOCUS_EDGE.top + FOCUS_EDGE.bottom) / 2;
  const ndc = new THREE.Vector3();
  const shifts: number[] = [0];
  for (let s = OVERVIEW_SHIFT_STEP; s <= OVERVIEW_SHIFT_MAX; s += OVERVIEW_SHIFT_STEP) shifts.push(s, -s);
  for (let zoom = 1; zoom <= MAX_OVERVIEW_ZOOM; zoom += OVERVIEW_ZOOM_STEP) {
    let best: Framing | null = null;
    let bestOffset = Infinity;
    for (const dx of shifts) {
      for (const dy of shifts) {
        placeCamera(probe, actor.x + dx, actor.y + dy, framing * zoom);
        ndc.copy(toWorld(actor)).project(probe);
        const offset = Math.hypot(ndc.x, ndc.y - centerY);
        if (Math.abs(ndc.x) > ACTOR_CENTER_BOX || Math.abs(ndc.y - centerY) > ACTOR_CENTER_BOX || offset >= bestOffset) continue;
        const fits = all.every((p) => {
          ndc.copy(toWorld(p)).project(probe);
          return Math.abs(ndc.x) < FOCUS_EDGE.x && ndc.y > FOCUS_EDGE.bottom && ndc.y < FOCUS_EDGE.top;
        });
        if (fits) {
          best = { x: actor.x + dx, lead: actor.y + dy - ball.y, zoom, fits };
          bestOffset = offset;
        }
      }
    }
    if (best) return best;
  }
  return { x: actor.x, lead: actor.y - ball.y, zoom: MAX_OVERVIEW_ZOOM, fits: false };
}
