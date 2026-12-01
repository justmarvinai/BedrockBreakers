import {
  CART_MIN_RUN,
  EVENT_FIRST_SECONDS,
  EVENT_MAX_SECONDS,
  EVENT_MIN_SECONDS,
  EVENT_WEIGHTS,
  GOLDEN_CELLS,
} from './balance';
import { TICK_DT, TILE } from '../config';
import { POOLED } from './tiles';
import type { World } from './world';

/**
 * Random events, one every few minutes, each announced by a banner:
 *
 * - Golden Vein: a few tiles near the dig front turn to gold for a while;
 *   each one broken in time pays many times its worth.
 * - Gem Rain: gems fall from above for a few seconds; sweep them up.
 * - Lost Cart: a mine cart rolls along a floor near the dig front; hit it
 *   before it is gone, for a chest.
 * - Tremor: every damaged tile near the dig front breaks.
 *
 * This holds the state and finds the places; the simulation does the rest.
 */

export type EventKind = 'goldenVein' | 'gemRain' | 'lostCart' | 'tremor';
export const EVENT_KINDS: readonly EventKind[] = ['goldenVein', 'gemRain', 'lostCart', 'tremor'];

export interface Cart {
  x: number;
  prevX: number;
  /** World y of the floor it rolls on. */
  y: number;
  dir: number;
  /** World x where it leaves. */
  endX: number;
}

export class RandomEvents {
  /** Ticks until the next event. */
  timer = Math.round(EVENT_FIRST_SECONDS / TICK_DT);
  /** The event running (Golden Vein and Gem Rain last a while), and ticks it has left. */
  active: EventKind | null = null;
  ticks = 0;
  /** Golden Vein: its cells. */
  readonly golden = new Set<number>();
  cart: Cart | null = null;

  /** Picks the next event by EVENT_WEIGHTS. */
  pick(random: () => number): EventKind {
    let total = 0;
    for (const w of EVENT_WEIGHTS) total += w;
    let x = random() * total;
    for (let i = 0; i < EVENT_KINDS.length; i++) {
      x -= EVENT_WEIGHTS[i];
      if (x < 0) return EVENT_KINDS[i];
    }
    return EVENT_KINDS[0];
  }

  /** Sets the time to the next event. */
  schedule(random: () => number): void {
    this.timer = Math.round((EVENT_MIN_SECONDS + random() * (EVENT_MAX_SECONDS - EVENT_MIN_SECONDS)) / TICK_DT);
  }

  /** Ends whatever is running. */
  end(): void {
    this.active = null;
    this.ticks = 0;
    this.golden.clear();
    this.cart = null;
  }
}

/**
 * A golden vein: a wandering line of solid, breakable tiles from an
 * exposed one near the dig front, GOLDEN_CELLS long (or fewer if the rock
 * runs out). Empty when there is no place for one.
 */
export function findVein(world: World, random: () => number): number[] {
  const front = Math.max(0, world.deepestDug);
  const ok = (c: number, r: number): boolean =>
    world.inBounds(c, r) && r <= world.lockedBelow && world.isSolid(c, r) && !POOLED[world.tileAt(c, r)] && world.tileAt(c, r) !== 255;
  const starts: number[] = [];
  for (let r = Math.max(1, front - 10); r <= front + 1; r++) {
    for (let c = 0; c < world.cols; c++) if (ok(c, r) && world.isExposed(c, r)) starts.push(r * world.cols + c);
  }
  if (starts.length === 0) return [];
  const cells = [starts[Math.floor(random() * starts.length)]];
  const steps: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let tries = 0; cells.length < GOLDEN_CELLS && tries < GOLDEN_CELLS * 6; tries++) {
    const from = cells[Math.floor(random() * cells.length)];
    const c0 = from % world.cols;
    const r0 = (from - c0) / world.cols;
    const [dc, dr] = steps[Math.floor(random() * steps.length)];
    const c = c0 + dc;
    const r = r0 + dr;
    const i = r * world.cols + c;
    if (ok(c, r) && !cells.includes(i)) cells.push(i);
  }
  return cells;
}

/**
 * A floor for the cart: a run of at least CART_MIN_RUN open cells in a
 * row with solid ground under every one, near the dig front, away from the
 * lift's columns. Returns where it starts and ends in world pixels, or null.
 */
export function findRun(world: World, liftCol: number, random: () => number): Cart | null {
  const front = Math.max(0, world.deepestDug);
  const runs: { row: number; c0: number; c1: number }[] = [];
  for (let r = Math.max(1, front - 18); r <= front; r++) {
    let start = -1;
    for (let c = 0; c <= world.cols; c++) {
      const good = c < world.cols && c !== liftCol && c !== liftCol + 1 && world.isOpen(c, r) && world.isSolid(c, r + 1);
      if (good && start < 0) start = c;
      if (!good && start >= 0) {
        if (c - start >= CART_MIN_RUN) runs.push({ row: r, c0: start, c1: c - 1 });
        start = -1;
      }
    }
  }
  if (runs.length === 0) return null;
  const run = runs[Math.floor(random() * runs.length)];
  const dir = random() < 0.5 ? 1 : -1;
  const left = run.c0 * TILE + 6;
  const right = (run.c1 + 1) * TILE - 6;
  const x = dir > 0 ? left : right;
  return { x, prevX: x, y: (run.row + 1) * TILE, dir, endX: dir > 0 ? right : left };
}
