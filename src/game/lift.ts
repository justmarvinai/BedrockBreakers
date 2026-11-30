import { TICK_DT, TILE } from '../config';
import { LIFT_IDLE_SECONDS, LIFT_UNLOAD_SECONDS } from './balance';
import type { World } from './world';

export type LiftPhase = 'docked' | 'rising' | 'unloading' | 'descending';

export type LiftEvent = { type: 'depart' } | { type: 'sale'; amount: number; gems: number } | { type: 'dock' };

/**
 * The lift cage. It hangs in the two center columns and can go down exactly
 * as far as those columns are dug. Gems fly into it; when it is full, or has
 * waited a while with a partial load, it rides to the surface, sells, and
 * comes back. `y` is the world pixel of the cage floor.
 */
export class Lift {
  phase: LiftPhase = 'docked';
  y = 0;
  prevY = 0;
  /** Gems on board, and gems already flying toward the cage. */
  load = 0;
  reserved = 0;
  /** Cash value on board. */
  value = 0;
  /** Seconds since the last gem arrived (while docked). */
  idle = 0;
  private timer = 0;
  /** Ticks of "squash" left after something landed in the cage or it stopped. */
  squash = 0;
  private restRow = -1;

  constructor(readonly cols: number) {}

  /** The two columns the cage travels in. */
  get col0(): number {
    return Math.floor(this.cols / 2) - 1;
  }

  /** World x of the middle of the cage. */
  get centerX(): number {
    return (this.col0 + 1) * TILE;
  }

  /** Deepest row the cage can reach: both center cells open all the way down to it. */
  private findRestRow(world: World): number {
    let r = Math.max(-1, this.restRow);
    // the shaft above only ever gets more open, so the search can resume where it stopped
    while (r + 1 < world.rows && world.isOpen(this.col0, r + 1) && world.isOpen(this.col0 + 1, r + 1)) r++;
    this.restRow = r;
    return r;
  }

  /** World y of the cage floor when it is parked at the bottom. */
  restY(world: World): number {
    return (this.findRestRow(world) + 1) * TILE;
  }

  /** True while gems may fly in. */
  get accepting(): boolean {
    return this.phase === 'docked';
  }

  /** A gem landed in the cage. */
  receive(value: number): void {
    this.reserved = Math.max(0, this.reserved - 1);
    this.load++;
    this.value += value;
    this.idle = 0;
    this.squash = 7;
  }

  /**
   * One tick. `speed` is in pixels per second, `capacity` in gems.
   * Returns what happened, if anything.
   */
  update(world: World, speed: number, capacity: number): LiftEvent | null {
    this.prevY = this.y;
    if (this.squash > 0) this.squash--;
    const rest = this.restY(world);
    const step = speed * TICK_DT;

    switch (this.phase) {
      case 'docked': {
        if (this.y < rest) {
          // the shaft got deeper under us: follow it down
          this.y = Math.min(rest, this.y + step);
          if (this.y === rest) this.squash = 5;
          return null;
        }
        this.idle += TICK_DT;
        const full = this.load >= capacity;
        if (this.reserved === 0 && this.load > 0 && (full || this.idle >= LIFT_IDLE_SECONDS)) {
          this.phase = 'rising';
          return { type: 'depart' };
        }
        return null;
      }
      case 'rising':
        this.y = Math.max(0, this.y - step);
        if (this.y === 0) {
          this.phase = 'unloading';
          this.timer = LIFT_UNLOAD_SECONDS;
          const sale: LiftEvent = { type: 'sale', amount: this.value, gems: this.load };
          this.load = 0;
          this.value = 0;
          this.squash = 7;
          return sale;
        }
        return null;
      case 'unloading':
        this.timer -= TICK_DT;
        if (this.timer <= 0) this.phase = rest > 0 ? 'descending' : 'docked';
        return null;
      case 'descending':
        this.y = Math.min(rest, this.y + step);
        if (this.y >= rest) {
          this.y = rest;
          this.phase = 'docked';
          this.idle = 0;
          this.squash = 7;
          return { type: 'dock' };
        }
        return null;
    }
  }

  /** Puts the cage at the bottom of the shaft at once (after loading a save). */
  park(world: World): void {
    this.restRow = -1;
    this.y = this.prevY = this.restY(world);
    this.phase = 'docked';
    this.load = 0;
    this.reserved = 0;
    this.value = 0;
    this.idle = 0;
  }
}
