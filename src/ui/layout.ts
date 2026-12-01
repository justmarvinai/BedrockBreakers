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
 *
 * The dock can be slid away to the right (`hidden` pixels of it are off
 * the screen): the play area takes its place and the shaft stays in the
 * middle of the play area.
 */
export interface Layout {
  w: number;
  h: number;
  rail: Rect;
  /** Where the dock is drawn: off the right edge by `hidden` pixels. */
  dock: Rect;
  play: Rect;
  /** Screen x of world x = 0 (the shaft's left edge). */
  shaftX: number;
  /** How many pixels of the dock are slid off the screen (0: all of it shows; dock.w: it is gone). */
  hidden: number;
}

/** The dock's width for a view `w` art pixels wide. */
export function dockWidth(w: number): number {
  const spare = Math.max(0, w - RAIL_W - SHAFT_W - DOCK_MIN_W);
  return Math.min(DOCK_MAX_W, DOCK_MIN_W + Math.floor(spare * 0.35));
}

export function computeLayout(w: number, h: number, hidden = 0): Layout {
  const dockW = dockWidth(w);
  const off = Math.max(0, Math.min(dockW, Math.round(hidden)));
  const rail: Rect = { x: 0, y: 0, w: RAIL_W, h };
  const dock: Rect = { x: w - dockW + off, y: 0, w: dockW, h };
  const play: Rect = { x: RAIL_W, y: 0, w: w - RAIL_W - dockW + off, h };
  const shaftX = play.x + Math.floor((play.w - SHAFT_W) / 2);
  return { w, h, rail, dock, play, shaftX, hidden: off };
}

export function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}
