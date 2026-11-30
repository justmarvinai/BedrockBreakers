import { DOCK_MAX_W, DOCK_MIN_W, RAIL_W, SHAFT_W } from '../config';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Where everything sits for a given art-pixel view size:
 *
 *   | rail |          play area (shaft centered)          |   dock   |
 *
 * The shaft is always SHAFT_W wide and fully visible. Extra width goes to
 * the dock first, then to the ground on both sides of the shaft.
 */
export interface Layout {
  w: number;
  h: number;
  rail: Rect;
  dock: Rect;
  play: Rect;
  /** Screen x of world x = 0 (the shaft's left edge). */
  shaftX: number;
}

export function computeLayout(w: number, h: number): Layout {
  const spare = Math.max(0, w - RAIL_W - SHAFT_W - DOCK_MIN_W);
  const dockW = Math.min(DOCK_MAX_W, DOCK_MIN_W + Math.floor(spare * 0.35));
  const rail: Rect = { x: 0, y: 0, w: RAIL_W, h };
  const dock: Rect = { x: w - dockW, y: 0, w: dockW, h };
  const play: Rect = { x: RAIL_W, y: 0, w: w - RAIL_W - dockW, h };
  const shaftX = play.x + Math.floor((play.w - SHAFT_W) / 2);
  return { w, h, rail, dock, play, shaftX };
}

export function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}
