import {
  LAVA_COOL_SECONDS,
  LAVA_FLOW_TICKS,
  LAVA_SPREAD,
} from './balance';
import { Tile } from './tiles';
import type { World } from './world';
import { TICK_DT } from '../config';

/** What happened to lava this tick, for effects and sound. */
export type LavaEvent =
  /** Lava rested long enough and set: as slag, or (in the lift shaft) as steam. */
  | { type: 'lavaCool'; col: number; row: number; slag: boolean }
  /** Something landed in molten lava and put it out. */
  | { type: 'lavaQuench'; col: number; row: number };

/**
 * Molten lava, a layer over the open cells of the world: a cell holds lava
 * or not, the tile under it stays Air (so support, digging and light treat
 * it as open space). Lava comes from a broken lava pocket or seeps up
 * through the Basalt Cap. It runs down first, then a few cells along a
 * floor, and when it has lain still for a while it sets into slag, a loose
 * rubble tile. In the lift's own columns it cools to steam instead: the
 * shaft the cage rides in stays clear.
 */
export class Lava {
  /** 1 where a cell holds lava. */
  readonly cells: Uint8Array;
  /** Updates a cell's lava has lain still, and how many cells it may still run sideways. */
  private readonly still: Uint16Array;
  private readonly spread: Uint8Array;
  /** Cells that hold lava, in no particular order. */
  private list: number[] = [];
  private tick = 0;

  constructor(
    private readonly world: World,
    /** Columns where lava never sets into slag (the lift shaft). */
    private readonly keepClear: (col: number) => boolean,
  ) {
    const n = world.cols * world.rows;
    this.cells = new Uint8Array(n);
    this.still = new Uint16Array(n);
    this.spread = new Uint8Array(n);
  }

  get count(): number {
    return this.list.length;
  }

  has(col: number, row: number): boolean {
    const w = this.world;
    return col >= 0 && col < w.cols && row >= 0 && row < w.rows && this.cells[row * w.cols + col] === 1;
  }

  /** Is there lava in one of the four cells around (col, row)? */
  near(col: number, row: number): boolean {
    return this.has(col - 1, row) || this.has(col + 1, row) || this.has(col, row - 1) || this.has(col, row + 1);
  }

  /** Every cell that holds lava (read-only use). */
  get all(): readonly number[] {
    return this.list;
  }

  private free(col: number, row: number): boolean {
    const w = this.world;
    return col >= 0 && col < w.cols && row >= 0 && row < w.rows && w.isOpen(col, row) && this.cells[row * w.cols + col] === 0;
  }

  private put(i: number): void {
    this.cells[i] = 1;
    this.still[i] = 0;
    this.spread[i] = LAVA_SPREAD;
    this.list.push(i);
  }

  /**
   * Pours `units` cells of lava at (col, row): the cell itself if it is
   * open, then the open cells nearest to it (above first, so a pour piles
   * up like a gush). Returns how many cells got lava.
   */
  pour(col: number, row: number, units: number): number {
    const w = this.world;
    let placed = 0;
    const order: [number, number][] = [[0, 0], [0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, -2], [-1, -2], [1, -2]];
    for (const [dc, dr] of order) {
      if (placed >= units) break;
      const c = col + dc;
      const r = row + dr;
      if (!this.free(c, r)) continue;
      this.put(r * w.cols + c);
      placed++;
    }
    return placed;
  }

  /** Removes all lava (a new world, a load). */
  clear(): void {
    for (const i of this.list) this.cells[i] = 0;
    this.list = [];
  }

  /** One tick: lava runs, rests, sets. Events go to `out`. */
  update(out: { push(e: LavaEvent): unknown }): void {
    if (this.list.length === 0) return;
    this.tick++;
    if (this.tick % LAVA_FLOW_TICKS !== 0) return;
    const w = this.world;
    const cols = w.cols;
    const coolAfter = Math.round(LAVA_COOL_SECONDS / (TICK_DT * LAVA_FLOW_TICKS));
    // bottom first, so a column of lava moves down as one
    this.list.sort((a, b) => b - a);
    const next: number[] = [];
    for (const i of this.list) {
      const col = i % cols;
      const row = (i - col) / cols;
      // something solid landed in it (rubble, a falling block): the lava is gone
      if (w.tiles[i] !== Tile.Air) {
        this.cells[i] = 0;
        out.push({ type: 'lavaQuench', col, row });
        continue;
      }
      let to = -1;
      if (this.free(col, row + 1)) to = i + cols;
      else if (this.spread[i] > 0) {
        // along the floor, the way it is not blocked; alternate the first try so pools stay level
        const first = (this.tick / LAVA_FLOW_TICKS + col) % 2 === 0 ? -1 : 1;
        for (const d of [first, -first]) {
          if (this.free(col + d, row)) {
            to = i + d;
            break;
          }
        }
      }
      if (to >= 0) {
        this.cells[i] = 0;
        this.cells[to] = 1;
        this.still[to] = 0;
        this.spread[to] = to === i + cols ? this.spread[i] : this.spread[i] - 1;
        next.push(to);
        continue;
      }
      this.still[i]++;
      if (this.still[i] < coolAfter) {
        next.push(i);
        continue;
      }
      // it has lain still long enough: it sets
      this.cells[i] = 0;
      const slag = !this.keepClear(col);
      if (slag) w.setTile(col, row, Tile.Slag);
      out.push({ type: 'lavaCool', col, row, slag });
    }
    this.list = next;
  }
}
