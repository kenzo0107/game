import { Canvas, FIELD_METRICS } from '../canvas';
import type { Position } from '../types';

/** 論理座標 (320x510) を Android 版と同じ縮尺でワールドに置く。駒の大きさなどの定数をそのまま使えるようにするため */
export const WORLD_PER_LOGICAL = 0.01;

export const BOARD_WORLD_WIDTH = Canvas.BASE_WIDTH * WORLD_PER_LOGICAL;
export const BOARD_WORLD_DEPTH = Canvas.BASE_HEIGHT * WORLD_PER_LOGICAL;

export function toWorldX(x: number): number {
  return (x - Canvas.BASE_WIDTH / 2) * WORLD_PER_LOGICAL;
}

export function toWorldZ(y: number): number {
  return (y - Canvas.BASE_HEIGHT / 2) * WORLD_PER_LOGICAL;
}

export function toLogical(worldX: number, worldZ: number): Position {
  return {
    x: worldX / WORLD_PER_LOGICAL + Canvas.BASE_WIDTH / 2,
    y: worldZ / WORLD_PER_LOGICAL + Canvas.BASE_HEIGHT / 2,
  };
}

export const FIELD_TOP_Z = toWorldZ(FIELD_METRICS.FIELD_Y);
export const FIELD_BOTTOM_Z = toWorldZ(FIELD_METRICS.FIELD_Y + FIELD_METRICS.FIELD_HEIGHT);
