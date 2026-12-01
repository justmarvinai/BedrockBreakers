import { TICK_DT, TILE } from '../config';
import { OVERDRIVE_COOLDOWN, OVERDRIVE_MULT, SPARK_BIT_SHARE } from './balance';
import type { Lift } from './lift';
import type { World } from './world';

/** What the drill needs from the game around it. */
export interface DrillHost {
  /** The bit grinds a tile. */
  drillHit(col: number, row: number, damage: number): void;
}

/** Pixels per second the rig slides down when the shaft below it opens (more when it is far behind). */
const DESCEND_SPEED = 120;

/**
 * The drill rig: a machine at the bottom of the lift shaft that bores the
 * shaft deeper on its own. It stands in the deepest open row of the two lift
 * columns, so the cage parks on top of it, and grinds the row below,
 * `width` columns wide. When that row is open it lowers itself. If the
 * player digs the shaft deeper by hand, it simply follows.
 */
export class Drill {
  installed = false;
  /** Row the rig stands in (-1: on the surface, the shaft is not started). */
  row = -1;
  /** World y of the rig's top edge, now and one tick ago. */
  y = -TILE;
  prevY = -TILE;
  /** Columns the bit covers (2 to 4). */
  width = 2;
  /** Ticks of Overdrive left, and ticks until the next Overdrive can start. */
  overdrive = 0;
  cooldown = 0;
  /** The bit touched rock this tick (animation, effects and sound follow it). */
  working = false;
  /** Seconds of grinding so far: the animation phase of the bit. */
  spin = 0;
  /** Share of OVERDRIVE_COOLDOWN an Overdrive waits after it (Tight Schedule shortens it). */
  cooldownScale = 1;

  /** First and last column of the bit: the two lift columns, widened by one on the left, then the right. */
  span(liftCol: number): [number, number] {
    return [liftCol - (this.width >= 3 ? 1 : 0), liftCol + 1 + (this.width >= 4 ? 1 : 0)];
  }

  get overdriving(): boolean {
    return this.overdrive > 0;
  }

  /** Starts an Overdrive if one is ready. */
  activate(seconds: number): boolean {
    if (!this.installed || this.cooldown > 0) return false;
    this.overdrive = Math.round(seconds / TICK_DT);
    this.cooldown = Math.round((OVERDRIVE_COOLDOWN * this.cooldownScale) / TICK_DT);
    return true;
  }

  /** Puts the rig straight into its row (after loading). */
  park(world: World, lift: Lift): void {
    this.row = lift.restRow(world);
    this.y = this.prevY = this.row * TILE;
  }

  /**
   * One tick. `dps` is the damage per second to every tile under the bit.
   * Returns true when the rig moved down to a new row.
   */
  update(world: World, lift: Lift, dps: number, host: DrillHost, sparkBit: boolean): boolean {
    this.prevY = this.y;
    this.working = false;
    if (this.overdrive > 0) this.overdrive--;
    if (this.cooldown > 0) this.cooldown--;
    if (!this.installed) return false;

    const row = lift.restRow(world);
    const moved = row > this.row;
    this.row = row;
    const target = row * TILE;
    const speed = Math.max(DESCEND_SPEED, (target - this.y) * 2);
    this.y = this.y < target ? Math.min(target, this.y + speed * TICK_DT) : target;
    // the bit only bites once the rig has settled in its row
    if (this.y < target || dps <= 0) return moved;

    const damage = dps * TICK_DT * (this.overdrive > 0 ? OVERDRIVE_MULT : 1);
    const bitRow = row + 1;
    if (bitRow >= world.rows) return moved;
    const [c0, c1] = this.span(lift.col0);
    for (let c = c0; c <= c1; c++) {
      const side = c !== lift.col0 && c !== lift.col0 + 1;
      // a side column may still lag behind in the two rows above: finish it on the way
      for (let r = side ? Math.max(0, row - 1) : bitRow; r <= bitRow; r++) {
        if (!world.isSolid(c, r)) continue;
        host.drillHit(c, r, damage);
        this.working = true;
      }
      if (sparkBit && bitRow + 1 < world.rows && world.isSolid(c, bitRow + 1)) host.drillHit(c, bitRow + 1, damage * SPARK_BIT_SHARE);
    }
    if (this.working) this.spin += TICK_DT * (this.overdrive > 0 ? 3 : 1);
    return moved;
  }
}
