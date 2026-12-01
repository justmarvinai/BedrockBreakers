import { TICK_DT, TILE } from '../config';
import { OVERDRIVE_COOLDOWN, OVERDRIVE_MULT, SPARK_BIT_SHARE } from './balance';
import type { Lift } from './lift';
import { POOLED } from './tiles';
import type { World } from './world';

/** What the drill needs from the game around it. */
export interface DrillHost {
  /** The bit grinds a tile. */
  drillHit(col: number, row: number, damage: number): void;
}

/** Pixels per second the rig slides down when the shaft below it opens (more when it is far behind). */
const DESCEND_SPEED = 120;

/**
 * The drill rig: a machine that bores a shaft of its own, the two columns
 * right of the lift's, so the rig and the cage never share a way down. It
 * stands in the deepest open row of its lane and grinds the row below; when
 * that row is open it lowers itself, and if the player digs its lane deeper
 * by hand, it simply follows. A reamer on its side cuts the lift's two
 * columns down to the rig's own row as it goes (with the same force as the
 * bit, on top of it), so the cage follows the rig down without riding
 * through it. A wider bit widens the lane away from the lift.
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
  /** The reamer cut a lift column this tick (its grit), and where. */
  reamCol = -1;
  reamRow = -1;
  /** Share of OVERDRIVE_COOLDOWN an Overdrive waits after it (Tight Schedule shortens it). */
  cooldownScale = 1;

  /** Left column of the rig's own lane: two columns right of the lift's. */
  lane(liftCol: number): number {
    return liftCol + 2;
  }

  /** First and last column of the bit: the rig's lane, widened away from the lift (one more column at width 3, two at 4). */
  span(liftCol: number): [number, number] {
    const lane = this.lane(liftCol);
    return [lane, lane + 1 + Math.max(0, Math.min(2, this.width - 2))];
  }

  /**
   * The deepest row where both columns of the rig's lane are open, looking
   * down from where it stands (up first, if something filled its row).
   */
  private restRow(world: World, liftCol: number): number {
    const c = this.lane(liftCol);
    const open = (r: number): boolean => world.isOpen(c, r) && world.isOpen(c + 1, r);
    let r = Math.min(this.row, world.rows - 1);
    while (r >= 0 && !open(r)) r--;
    while (r + 1 < world.rows && open(r + 1)) r++;
    return r;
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
    this.row = -1;
    this.row = this.restRow(world, lift.col0);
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

    const row = this.restRow(world, lift.col0);
    const moved = row > this.row;
    this.row = row;
    const target = row * TILE;
    const speed = Math.max(DESCEND_SPEED, (target - this.y) * 2);
    this.y = this.y < target ? Math.min(target, this.y + speed * TICK_DT) : target;
    // the bit only bites once the rig has settled in its row
    if (this.y < target || dps <= 0) return moved;

    const damage = dps * TICK_DT * (this.overdrive > 0 ? OVERDRIVE_MULT : 1);
    this.ream(world, lift, row, damage, host);
    const bitRow = row + 1;
    if (bitRow >= world.rows) return moved;
    const [c0, c1] = this.span(lift.col0);
    const lane = this.lane(lift.col0);
    for (let c = c0; c <= c1; c++) {
      const side = c !== lane && c !== lane + 1;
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

  /**
   * The reamer: cuts the lift's two columns from just below where the cage
   * can reach down to the rig's own row, so the cage's way follows the rig.
   * It never touches a slab or the Heart (the rig's bit has those).
   */
  private ream(world: World, lift: Lift, row: number, damage: number, host: DrillHost): void {
    this.reamCol = -1;
    if (row < 0) return;
    const top = Math.max(0, lift.restRow(world) + 1);
    for (let r = top; r <= row; r++) {
      for (const c of [lift.col0, lift.col0 + 1]) {
        if (!world.isSolid(c, r) || POOLED[world.tileAt(c, r)]) continue;
        host.drillHit(c, r, damage);
        this.reamCol = c;
        this.reamRow = r;
      }
      // one row at a time: the deepest open row of the lift's way is where the cage stands
      if (this.reamCol >= 0) return;
    }
  }
}
