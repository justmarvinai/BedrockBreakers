import { TICK_DT, TILE } from '../config';
import { AFTERMATH_DELAY, AFTERMATH_SHARE, DYNAMITE_FUSE } from './balance';
import type { World } from './world';

/** A stick of dynamite with a burning fuse. (x, y) is its middle in world pixels. */
export interface Stick {
  x: number;
  y: number;
  px: number;
  py: number;
  vy: number;
  /** Seconds left on the fuse. */
  fuse: number;
  /** Stuck into rock (thrown at a buried tile) rather than lying on a floor or falling. */
  planted: boolean;
  /** Blast radius in tiles, and the damage at its center, fixed when it was thrown. */
  radius: number;
  damage: number;
}

/** A blast going off. */
export interface Blast {
  x: number;
  y: number;
  radius: number;
  damage: number;
  /** The smaller blast that follows the first (Aftermath). */
  second: boolean;
}

/** A tile that keeps burning after a blast (Burning Ground). */
export interface Burn {
  cell: number;
  ticks: number;
  /** Damage per second. */
  dps: number;
}

const GRAVITY = 700;

/**
 * Dynamite: charges are made over time and stored; a throw puts a stick
 * where the pointer is (stuck into rock, or falling to the floor); the fuse
 * burns, then it blasts. The blast itself is applied by the simulation,
 * which knows about keystones, gems and moles.
 */
export class Explosives {
  /** Charges in store, and seconds of work on the next one. */
  charges = 0;
  timer = 0;
  /** Free Throw: the next throw costs no charge. */
  freeThrow = false;
  readonly sticks: Stick[] = [];
  readonly burning: Burn[] = [];
  private readonly queued: (Blast & { delay: number })[] = [];

  /** Throws a stick at world pixel (x, y). Returns false when there is nothing to throw. */
  throw(world: World, x: number, y: number, radius: number, damage: number): boolean {
    if (this.freeThrow) this.freeThrow = false;
    else if (this.charges >= 1) this.charges--;
    else return false;
    const planted = world.isSolid(Math.floor(x / TILE), Math.floor(y / TILE)) && y >= 0;
    this.sticks.push({ x, y, px: x, py: y, vy: 0, fuse: DYNAMITE_FUSE, planted, radius, damage });
    return true;
  }

  /** Whether a throw is possible right now. */
  get ready(): boolean {
    return this.freeThrow || this.charges >= 1;
  }

  /**
   * One tick: charges are made, sticks fall and burn down. Returns the
   * blasts that go off now; `charged` is true when a charge was finished.
   */
  update(world: World, chargeTime: number, maxCharges: number, aftermath: boolean): { blasts: Blast[]; charged: boolean } {
    const blasts: Blast[] = [];
    let charged = false;
    if (this.charges < maxCharges) {
      this.timer += TICK_DT;
      if (this.timer >= chargeTime) {
        this.charges++;
        this.timer = 0;
        charged = true;
      }
    } else {
      this.charges = maxCharges;
      this.timer = 0;
    }

    for (let i = this.sticks.length - 1; i >= 0; i--) {
      const s = this.sticks[i];
      s.px = s.x;
      s.py = s.y;
      if (!s.planted) {
        s.vy = Math.min(500, s.vy + GRAVITY * TICK_DT);
        const ny = s.y + s.vy * TICK_DT;
        // it lies down on the first solid tile below it
        const below = Math.floor((ny + 3) / TILE);
        if (world.isSolid(Math.floor(s.x / TILE), below) && below >= 0) {
          s.y = below * TILE - 3;
          s.vy = 0;
        } else {
          s.y = ny;
        }
      }
      s.fuse -= TICK_DT;
      if (s.fuse > 0) continue;
      blasts.push({ x: s.x, y: s.y, radius: s.radius, damage: s.damage, second: false });
      if (aftermath) {
        this.queued.push({ x: s.x, y: s.y, radius: s.radius * AFTERMATH_SHARE, damage: s.damage * AFTERMATH_SHARE, second: true, delay: AFTERMATH_DELAY });
      }
      this.sticks.splice(i, 1);
    }
    for (let i = this.queued.length - 1; i >= 0; i--) {
      const q = this.queued[i];
      q.delay -= TICK_DT;
      if (q.delay > 0) continue;
      blasts.push({ x: q.x, y: q.y, radius: q.radius, damage: q.damage, second: true });
      this.queued.splice(i, 1);
    }
    return { blasts, charged };
  }
}
