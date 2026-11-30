import { CAMERA_FOLLOW_Y, SKY_ROWS, TICK_DT, TILE, VIEW_H, VIEW_W, VIEW_X } from '../config';
import type { Input } from '../engine/input';
import type { World } from './world';

/** Pixels near the view's left/right edge where the sideways pan is already maxed out. */
const PAN_MARGIN = 28;
const PAN_SPEED = 2; // px per tick
const LOOK_ROWS_PER_NOTCH = 3;
const LOOK_HOLD_SECONDS = 3;

/**
 * Follows the deepest dug row vertically. Horizontally the shaft is wider
 * than the view, so the camera pans with the pointer: far left of the view
 * shows the left wall, far right shows the right wall.
 *
 * Positions are kept as floats for smooth easing, but everything reads the
 * rounded `px` / `py`, so nothing is ever drawn between pixels.
 */
export class Camera {
  x: number;
  y: number;
  /** Mouse-wheel free look, in rows relative to the follow position. */
  private lookRows = 0;
  private lookTimer = 0;

  constructor(private readonly world: World) {
    this.x = this.maxX / 2;
    this.y = this.minY;
  }

  get maxX(): number {
    return Math.max(0, this.world.cols * TILE - VIEW_W);
  }

  get minY(): number {
    return -SKY_ROWS * TILE;
  }

  get maxY(): number {
    return this.world.rows * TILE - VIEW_H + 2 * TILE;
  }

  get px(): number {
    return Math.round(this.x);
  }

  get py(): number {
    return Math.round(this.y);
  }

  /** Camera y that keeps the deepest dug row at CAMERA_FOLLOW_Y on screen. */
  followY(): number {
    const y = (this.world.deepestDug + 1) * TILE - CAMERA_FOLLOW_Y;
    return Math.min(this.maxY, Math.max(this.minY, y));
  }

  update(input: Input, pointerInView: boolean): void {
    // sideways pan
    if (pointerInView && this.maxX > 0) {
      const t = (input.x - VIEW_X - PAN_MARGIN) / (VIEW_W - PAN_MARGIN * 2);
      const target = Math.round(Math.min(1, Math.max(0, t)) * this.maxX);
      const dx = target - this.x;
      this.x += Math.min(PAN_SPEED, Math.max(-PAN_SPEED, dx));
    }
    this.x = Math.min(this.maxX, Math.max(0, this.x));

    // vertical follow + wheel free look
    const follow = this.followY();
    if (pointerInView && input.wheel !== 0) {
      this.lookRows += input.wheel * LOOK_ROWS_PER_NOTCH;
      this.lookTimer = LOOK_HOLD_SECONDS;
    }
    const minLook = Math.floor((this.minY - follow) / TILE);
    this.lookRows = Math.min(6, Math.max(minLook, this.lookRows));
    if (this.lookTimer > 0) {
      this.lookTimer -= TICK_DT;
      if (this.lookTimer <= 0) this.lookRows = 0;
    }
    const target = Math.min(this.maxY, Math.max(this.minY, follow + this.lookRows * TILE));
    const dy = target - this.y;
    this.y = Math.abs(dy) < 0.5 ? target : this.y + dy * 0.12;
  }

  /** Cancels free look, e.g. when the player digs. */
  resetLook(): void {
    this.lookRows = 0;
    this.lookTimer = 0;
  }

  /** Jumps straight to the follow position (new world, load, debug). */
  snap(): void {
    this.lookRows = 0;
    this.y = this.followY();
  }
}
