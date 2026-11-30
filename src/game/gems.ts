import { TICK_DT, TILE } from '../config';
import { MAX_GEMS } from './balance';
import type { OreId } from './ores';
import type { World } from './world';

export const GemState = {
  /** In the air or rolling: gravity and bounces apply. */
  Loose: 0,
  /** Lying still on something solid. */
  Resting: 1,
  /** On its way into the cage; ignores terrain. */
  Flying: 2,
} as const;

const GRAVITY = 520;
const BOUNCE = 0.42;
const SETTLE_SPEED = 46;

/**
 * Loose ore on the ground: a pool of small bodies that bounce, settle, and
 * later fly to the lift cage. Structure-of-arrays so hundreds stay cheap.
 * Pure logic: the view only reads the arrays.
 */
export class Gems {
  readonly capacity = MAX_GEMS;
  count = 0;
  readonly x = new Float32Array(MAX_GEMS);
  readonly y = new Float32Array(MAX_GEMS);
  /** Position one tick ago, for interpolated drawing. */
  readonly px = new Float32Array(MAX_GEMS);
  readonly py = new Float32Array(MAX_GEMS);
  readonly vx = new Float32Array(MAX_GEMS);
  readonly vy = new Float32Array(MAX_GEMS);
  readonly value = new Float64Array(MAX_GEMS);
  readonly ore = new Uint8Array(MAX_GEMS);
  readonly state = new Uint8Array(MAX_GEMS);
  /** Marked for collection (by the magnet or the pointer); flies when the cage has room. */
  readonly tagged = new Uint8Array(MAX_GEMS);
  /** Seconds since it appeared. */
  readonly age = new Float32Array(MAX_GEMS);
  /** Which of the ore's sprites it uses. */
  readonly variant = new Uint8Array(MAX_GEMS);

  /** Adds a gem. Returns its index, or -1 when the pool is full. */
  spawn(x: number, y: number, vx: number, vy: number, ore: OreId, value: number, variant: number): number {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    this.x[i] = this.px[i] = x;
    this.y[i] = this.py[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.value[i] = value;
    this.ore[i] = ore;
    this.state[i] = GemState.Loose;
    this.tagged[i] = 0;
    this.age[i] = 0;
    this.variant[i] = variant;
    return i;
  }

  /** Removes a gem by moving the last one into its slot. */
  remove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.px[i] = this.px[last];
    this.py[i] = this.py[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.value[i] = this.value[last];
    this.ore[i] = this.ore[last];
    this.state[i] = this.state[last];
    this.tagged[i] = this.tagged[last];
    this.age[i] = this.age[last];
    this.variant[i] = this.variant[last];
  }

  /** Index of the oldest gem that is not already flying, or -1. */
  oldestIdle(): number {
    let best = -1;
    let age = -1;
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] !== GemState.Flying && this.age[i] > age) {
        age = this.age[i];
        best = i;
      }
    }
    return best;
  }

  /** Total value lying around or in flight. */
  totalValue(): number {
    let sum = 0;
    for (let i = 0; i < this.count; i++) sum += this.value[i];
    return sum;
  }

  /** One tick of falling, bouncing and settling for every gem that is not flying. */
  physics(world: World): void {
    const dt = TICK_DT;
    for (let i = 0; i < this.count; i++) {
      this.age[i] += dt;
      const state = this.state[i];
      if (state === GemState.Flying) continue;
      this.px[i] = this.x[i];
      this.py[i] = this.y[i];
      if (state === GemState.Resting) {
        // the ground it lay on may have been dug away
        if (!world.isSolid(Math.floor(this.x[i] / TILE), Math.floor((this.y[i] + 2) / TILE))) this.state[i] = GemState.Loose;
        continue;
      }
      this.vy[i] += GRAVITY * dt;
      let nx = this.x[i] + this.vx[i] * dt;
      let ny = this.y[i] + this.vy[i] * dt;
      if (world.isSolid(Math.floor(nx / TILE), Math.floor(this.y[i] / TILE))) {
        this.vx[i] *= -BOUNCE;
        nx = this.x[i];
      }
      if (world.isSolid(Math.floor(nx / TILE), Math.floor(ny / TILE))) {
        if (this.vy[i] > 0) {
          // landing: sit exactly on top of the tile
          ny = Math.floor(ny / TILE) * TILE - 0.01;
          if (this.vy[i] < SETTLE_SPEED) {
            this.vy[i] = 0;
            this.vx[i] *= 0.6;
            if (Math.abs(this.vx[i]) < 6) {
              this.vx[i] = 0;
              this.state[i] = GemState.Resting;
            }
          } else {
            this.vy[i] *= -BOUNCE;
            this.vx[i] *= 0.72;
          }
        } else {
          // bumped a ceiling
          this.vy[i] = Math.abs(this.vy[i]) * 0.3;
          ny = this.y[i];
        }
      }
      this.x[i] = nx;
      this.y[i] = ny;
    }
  }
}
