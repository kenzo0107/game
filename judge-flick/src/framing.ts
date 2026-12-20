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

