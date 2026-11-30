import { FOLLOW_AT, SURFACE_AT, TICK_DT, TILE } from '../config';
import type { World } from '../game/world';

const LOOK_ROWS_PER_NOTCH = 3;
const LOOK_HOLD_SECONDS = 3;

/**
 * Vertical camera: follows the deepest dug row. The shaft is always fully
 * visible, so there is no horizontal movement. `y` is the world pixel at the
 * top of the view; `prevY` lets the renderer interpolate between ticks.
 */
export class Camera {
  y = 0;
  prevY = 0;
  private lookRows = 0;
  private lookTimer = 0;
  private started = false;

  constructor(private readonly world: World) {}

  private minY(viewH: number): number {
    return -Math.round(viewH * SURFACE_AT);
  }

  private maxY(viewH: number): number {
    return this.world.rows * TILE - viewH + 2 * TILE;
  }

  /** Camera y that keeps the dig front at FOLLOW_AT of the view height. */
  followY(viewH: number): number {
    const y = (this.world.deepestDug + 1) * TILE - Math.round(viewH * FOLLOW_AT);
    return Math.min(this.maxY(viewH), Math.max(this.minY(viewH), y));
  }

  update(viewH: number, wheel: number): void {
    const follow = this.followY(viewH);
    if (!this.started) {
      this.started = true;
      this.y = follow;
    }
    this.prevY = this.y;
    if (wheel !== 0) {
      this.lookRows += wheel * LOOK_ROWS_PER_NOTCH;
      this.lookTimer = LOOK_HOLD_SECONDS;
    }
    const minLook = Math.floor((this.minY(viewH) - follow) / TILE);
    this.lookRows = Math.min(8, Math.max(minLook, this.lookRows));
    if (this.lookTimer > 0) {
      this.lookTimer -= TICK_DT;
      if (this.lookTimer <= 0) this.lookRows = 0;
    }
    const target = Math.min(this.maxY(viewH), Math.max(this.minY(viewH), follow + this.lookRows * TILE));
    const dy = target - this.y;
    this.y = Math.abs(dy) < 0.05 ? target : this.y + dy * 0.12;
  }

  /** Cancels free look, e.g. when the player digs. */
  resetLook(): void {
    this.lookRows = 0;
    this.lookTimer = 0;
  }

  /** Jumps straight to the follow position (new world, load, debug). */
  snap(viewH: number): void {
    this.lookRows = 0;
    this.y = this.followY(viewH);
    this.prevY = this.y;
    this.started = true;
  }

  /** Interpolated position for rendering. */
  at(alpha: number): number {
    return this.prevY + (this.y - this.prevY) * alpha;
  }
}
