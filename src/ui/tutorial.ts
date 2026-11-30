import { TICK_HZ } from '../config';
import { CAVE_IN_MIN_TILES, FIRST_SEAM_ROW } from '../game/balance';
import type { Sim } from '../game/sim';
import { t, type StringId } from './strings';

/** Where the tutorial points: a world cell and which way the arrow faces. */
export interface Pointer {
  col: number;
  row: number;
  sprite: 'point_left' | 'point_right' | 'point_down';
}

const DONE = 5;
/** Depth at which the first prompt appears: the player has dug a little and knows the pick. */
const START_DEPTH = 4;
const LAST_PROMPT_SECONDS = 14;

/**
 * The first cave-in, in four prompts. It never takes control: it watches
 * what the player does and says the next thing when it fits.
 *
 *   1  dig along the sand seam toward a wall
 *   2  keep going until one tile holds the block
 *   3  that tile is a keystone: break it          (while it is hovered)
 *   4  what a cave-in leaves behind
 *
 * Progress lives in `sim.tutorial` so it is saved with the game:
 * 0 = not started, 1, 2 and 4 = that prompt, 5 = done. Prompt 3 is prompt 2
 * while a keystone is under the pointer. A player who causes a cave-in
 * before being told how skips straight to prompt 4.
 */
export class Tutorial {
  /** The prompt on screen right now (0 = none). */
  step = 0;
  private lastTicks = 0;

  /** Call once per simulation tick. */
  update(sim: Sim): void {
    let s = sim.tutorial;
    if (s >= DONE) {
      this.step = 0;
      return;
    }
    if (s < 4 && sim.stats.caveIns > 0) {
      s = 4;
      this.lastTicks = 0;
    } else if (s === 0 && sim.depth >= START_DEPTH) {
      s = 1;
    } else if (s === 1 && this.seamCells(sim) >= 2) {
      s = 2;
    }
    if (s === 4 && ++this.lastTicks > LAST_PROMPT_SECONDS * TICK_HZ) s = DONE;
    sim.tutorial = s;
    this.step = s === 2 && sim.preview.tiles >= CAVE_IN_MIN_TILES ? 3 : s >= DONE ? 0 : s;
  }

  /** Open cells in the first seam, not counting the lift columns. */
  private seamCells(sim: Sim): number {
    const w = sim.world;
    let n = 0;
    for (let c = 0; c < w.cols; c++) {
      if (c !== sim.lift.col0 && c !== sim.lift.col0 + 1 && w.isOpen(c, FIRST_SEAM_ROW)) n++;
    }
    return n;
  }

  get text(): string {
    return this.step === 0 ? '' : t(`tutorial.${this.step}` as StringId);
  }

  /**
   * Arrows for prompts 1 and 2: down the shaft until it reaches the seam,
   * then at the next seam tile on each side of it.
   */
  pointers(sim: Sim): Pointer[] {
    if (this.step !== 1 && this.step !== 2) return [];
    const w = sim.world;
    const mid = sim.lift.col0;
    const row = FIRST_SEAM_ROW;
    if (w.deepestDug < row - 1) return [{ col: mid, row: w.deepestDug + 1, sprite: 'point_down' }];
    // the shaft stands on the seam: start by digging into it
    if (!w.isOpen(mid, row) && !w.isOpen(mid + 1, row)) return [{ col: mid, row, sprite: 'point_down' }];
    const out: Pointer[] = [];
    let c = mid;
    while (c >= 0 && w.isOpen(c, row)) c--;
    if (c >= 0 && c < mid + 1) out.push({ col: c, row, sprite: 'point_left' });
    c = mid + 1;
    while (c < w.cols && w.isOpen(c, row)) c++;
    if (c < w.cols && c > mid) out.push({ col: c, row, sprite: 'point_right' });
    return out;
  }
}
