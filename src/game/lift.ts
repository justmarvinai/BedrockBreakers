import { TICK_DT, TILE } from '../config';
import { LIFT_IDLE_SECONDS, LIFT_UNLOAD_SECONDS } from './balance';
import type { World } from './world';

export type LiftPhase = 'docked' | 'rising' | 'unloading' | 'descending';

/** `y` of a sale: where the cage was when it sold (0 = at the surface). */
export type LiftEvent = { type: 'depart' } | { type: 'sale'; amount: number; gems: number; y: number } | { type: 'dock' };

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
  /** Pixels the cage parks above the floor of the shaft (the drill rig stands there). */
  raise = 0;
  /** How long a partly filled cage waits for more, and how long it takes to unload. */
  waitSeconds = LIFT_IDLE_SECONDS;
  unloadSeconds = LIFT_UNLOAD_SECONDS;
  /** Express Sale: world y at which the cage sells on its way up (null = at the surface). */
  expressY: number | null = null;
  /**
   * Second Cage: a twin on the same rope. While the full cage rides up, the
   * twin comes down, so one cage is always at the bottom except on the way;
   * the one at the top unloads while the other fills. `twinY` is its floor.
   */
  twin = false;
  twinY = 0;
  prevTwinY = 0;
  /** Twin mode: seconds the cage at the top still needs to unload; the one below waits for it. */
  topTimer = 0;
  private restRowCache = -1;

  constructor(readonly cols: number) {}

  /** The two columns the cage travels in. */
  get col0(): number {
    return Math.floor(this.cols / 2) - 1;
  }

  /** World x of the middle of the cage. */
  get centerX(): number {
    return (this.col0 + 1) * TILE;
  }

  /**
   * Deepest row the cage can reach: both center cells open all the way down
   * to it (-1 = not even the first row is open).
   */
  restRow(world: World): number {
    let r = Math.max(-1, this.restRowCache);
    // the shaft above only ever gets more open, so the search can resume where it stopped
    while (r + 1 < world.rows && world.isOpen(this.col0, r + 1) && world.isOpen(this.col0 + 1, r + 1)) r++;
    this.restRowCache = r;
    return r;
  }

  /** World y of the cage floor when it is parked at the bottom. */
  restY(world: World): number {
    return (this.restRow(world) + 1) * TILE - this.raise;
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
    this.prevTwinY = this.twinY;
    if (this.squash > 0) this.squash--;
    if (this.topTimer > 0) this.topTimer -= TICK_DT;
    const rest = this.restY(world);
    const step = speed * TICK_DT;

    switch (this.phase) {
      case 'docked': {
        if (this.y > rest) {
          // the drill rig was set down under the cage: it rides up onto it
          this.y = Math.max(rest, this.y - step);
          return null;
        }
        if (this.y < rest) {
          // the shaft got deeper under us: follow it down
          this.y = Math.min(rest, this.y + step);
          if (this.y === rest) this.squash = 5;
          return null;
        }
        this.idle += TICK_DT;
        if (this.twin) this.twinY = this.prevTwinY = this.top(rest);
        const full = this.load >= capacity;
        // with a twin, the cage at the top has to finish unloading before the rope can move
        if (this.reserved === 0 && this.load > 0 && (full || this.idle >= this.waitSeconds) && this.topTimer <= 0) {
          this.phase = 'rising';
          return { type: 'depart' };
        }
        return null;
      }
      case 'rising': {
        // with Express Sale the cage sells part-way up, if the shaft is deeper than that
        const top = this.top(rest);
        this.y = Math.max(top, this.y - step);
        // the twin hangs on the other end of the rope
        if (this.twin) this.twinY = top + Math.max(0, rest - this.y);
        if (this.y === top) {
          const sale: LiftEvent = { type: 'sale', amount: this.value, gems: this.load, y: top };
          this.load = 0;
          this.value = 0;
          this.squash = 7;
          if (this.twin) {
            // the twin is at the bottom now: it is the cage that fills, and this one unloads up here
            this.y = this.prevY = rest;
            this.twinY = this.prevTwinY = top;
            this.topTimer = this.unloadSeconds;
            this.phase = 'docked';
            this.idle = 0;
            return sale;
          }
          this.phase = 'unloading';
          this.timer = this.unloadSeconds;
          return sale;
        }
        return null;
      }
      case 'unloading':
        this.timer -= TICK_DT;
        if (this.timer <= 0) this.phase = rest > this.y ? 'descending' : 'docked';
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

  /** Where the cage sells: the surface, or with Express Sale part-way up when the shaft is deeper than that. */
  top(rest: number): number {
    return this.expressY !== null && rest > this.expressY + TILE ? this.expressY : 0;
  }

  /** Puts the cage at the bottom of the shaft at once (after loading a save). */
  park(world: World): void {
    this.restRowCache = -1;
    this.twinY = this.prevTwinY = 0;
    this.topTimer = 0;
    this.y = this.prevY = this.restY(world);
    this.phase = 'docked';
    this.load = 0;
    this.reserved = 0;
    this.value = 0;
    this.idle = 0;
  }
}
