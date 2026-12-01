import { FOLLOW_AT, SURFACE_AT, TILE } from '../config';
import type { World } from '../game/world';

/** Rows the view moves per notch of the wheel. */
export const ROWS_PER_NOTCH = 3;
/** A dig by the pick below this share of the view's height brings the view down after it... */
const REVEAL_BELOW = 0.82;
/** ...so that the dug row sits here. */
const REVEAL_AT = 0.55;
/** Under the title the surface lies across the middle of the view: the sky for the logo, the ground for the menu. */
export const TITLE_SURFACE_AT = 0.5;

/**
 * The vertical camera, moved by the player: the wheel, the arrow keys (or
 * W and S), Page Up and Down, and Home back to the dig front. It does not
 * follow the dig front by itself; the one exception keeps the pick in view
 * when it digs at the bottom edge (`reveal`). The shaft is always fully
 * visible, so there is no horizontal movement. `y` is the world pixel at
 * the top of the view; `prevY` lets the renderer interpolate between ticks.
 */
export class Camera {
  y = 0;
  prevY = 0;
  /** Where the view is easing to. */
  private target = 0;
  private started = false;
  /** How far above the usual surface view the camera may rise, in pixels (the factory's tower). */
  sky = 0;
  /** The title holds the view where the player could not put it: the surface at this share of the view's height. */
  private pinnedAt: number | null = null;

  constructor(private readonly world: World) {}

  private minY(viewH: number): number {
    return -Math.round(viewH * SURFACE_AT) - this.sky;
  }

  private maxY(viewH: number): number {
    return this.world.rows * TILE - viewH + 2 * TILE;
  }

  private clamp(y: number, viewH: number): number {
    return Math.min(this.maxY(viewH), Math.max(this.minY(viewH), y));
  }

  /** Camera y that puts the dig front at FOLLOW_AT of the view height (the surface for a new mine). */
  followY(viewH: number): number {
    const y = (this.world.deepestDug + 1) * TILE - Math.round(viewH * FOLLOW_AT);
    return Math.min(this.maxY(viewH), Math.max(-Math.round(viewH * SURFACE_AT), y));
  }

  /** Is the dig front far from the view (more than a screen below its bottom, or above its top)? */
  awayFromFront(viewH: number): boolean {
    const front = (this.world.deepestDug + 1) * TILE;
    return front > this.target + viewH * 2 || front < this.target - viewH;
  }

  /** One tick. `rows`: how far the player moved the view this tick (wheel, keys), in rows. */
  update(viewH: number, rows: number): void {
    if (!this.started) {
      this.started = true;
      this.y = this.target = this.followY(viewH);
    }
    this.prevY = this.y;
    this.target = this.pinnedAt !== null ? -Math.round(viewH * this.pinnedAt) : this.clamp(this.target + rows * TILE, viewH);
    const dy = this.target - this.y;
    this.y = Math.abs(dy) < 0.05 ? this.target : this.y + dy * 0.18;
  }

  /** The pick broke a tile in `row`: if that is at the bottom edge of the view, the view comes down to it. */
  reveal(row: number, viewH: number): void {
    const y = row * TILE;
    if (y + TILE <= this.target + viewH * REVEAL_BELOW) return;
    this.target = this.clamp(y + TILE / 2 - Math.round(viewH * REVEAL_AT), viewH);
  }

  /** Back to the dig front, easing (Home; leaving the title). */
  home(viewH: number): void {
    this.pinnedAt = null;
    this.target = this.followY(viewH);
  }

  /** The title's view of the surface, held until `home` or `snap`; at once, or easing. */
  title(viewH: number, instant = false): void {
    this.pinnedAt = TITLE_SURFACE_AT;
    this.target = -Math.round(viewH * TITLE_SURFACE_AT);
    if (instant) {
      this.y = this.prevY = this.target;
      this.started = true;
    }
  }

  /** Jumps straight to the dig front (new world, load, debug). */
  snap(viewH: number): void {
    this.pinnedAt = null;
    this.y = this.prevY = this.target = this.followY(viewH);
    this.started = true;
  }

  /** Interpolated position for rendering. */
  at(alpha: number): number {
    return this.prevY + (this.y - this.prevY) * alpha;
  }
}
