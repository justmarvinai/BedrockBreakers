import { TICK_HZ } from '../config';
import { CAVE_IN_MIN_TILES, FIRST_SEAM_ROW } from '../game/balance';
import { FLOORS } from '../game/factory';
import type { Sim } from '../game/sim';
import { tileDef } from '../game/tiles';
import { t, type StringId } from './strings';

/** Where the tutorial points: a world cell and which way the arrow faces. */
export interface Pointer {
  col: number;
  row: number;
  sprite: 'point_left' | 'point_right' | 'point_down';
  /** Drawn inside the tile rather than above it (the cage may hang just above). */
  inside?: boolean;
}

/**
 * The guided start, saved in `sim.onboarding`: the four first steps, then
 * (with the cave-in prompts in between) the factory's prompt.
 */
export const Onboard = { Dig: 0, Ore: 1, Sell: 2, Shop: 3, Basics: 4, Factory: 5, Done: 6 } as const;

/** Prompts in the numbered sequence: the four first steps, then the three of the first cave-in. */
const STEPS = 7;
const CAVE_DONE = 5;
/** Depth at which the first cave-in prompt appears: the player has dug a little and knows the pick. */
const START_DEPTH = 4;
const LAST_PROMPT_SECONDS = 14;
/** The factory's prompt goes away by itself after this long. */
const FACTORY_PROMPT_SECONDS = 40;
/** Tiles broken before "dig" counts as learned. */
const DUG_TILES = 4;

/**
 * Teaching by watching. It never takes control: it looks at what the
 * player has done and says the next thing when it fits.
 *
 * First steps (`sim.onboarding` 0-3):
 *   1  dig                                   (an arrow at the shaft's floor)
 *   2  ore bursts into gems: sweep them up   (an arrow at the nearest ore)
 *   3  the cage rides up and sells
 *   4  spend it in the shop                  (an arrow at Pick Power)
 *
 * The first cave-in (`sim.tutorial` 1-4, numbered 5-7 on screen):
 *   5  dig along the sand seam toward a wall
 *   6  keep going until one tile holds the block (and: that tile is a keystone, while it is hovered)
 *   7  what a cave-in leaves behind
 *
 * Then, once the ground is deep enough, the factory's prompt (an arrow at
 * its tab, then at the Smelter). A player who already did a thing is not
 * told it: every step is done as soon as its goal is met, whatever the
 * order. Saves from before the guided start begin after its basics.
 */
export class Tutorial {
  /** The prompt on screen ('' = none), its place in the sequence ('3/7', or '' for the factory's), and an icon in its place. */
  text = '';
  label = '';
  icon = '';
  /** The interface control the prompt points at ('' = none). */
  control = '';
  /** The cave-in prompt on screen (0 = none; 3 is prompt 2 while a keystone is hovered). */
  private cave = 0;
  private lastTicks = 0;
  private factoryTicks = 0;
  private shown = true;

  /** The first cave-in's prompt on screen (0 = none; 3 is prompt 2 while a keystone is hovered). */
  get caveStep(): number {
    return this.cave;
  }

  /**
   * Call once per simulation tick. `tab`: the dock tab that is open.
   * `show`: the player wants the prompts (Settings, Game); without them
   * the steps still count as they are done, but nothing is said.
   */
  update(sim: Sim, tab: string, show = true): void {
    let o = sim.onboarding;
    if (o === Onboard.Dig && sim.world.tilesBroken >= DUG_TILES) o = Onboard.Ore;
    if (o === Onboard.Ore && (sim.lift.load > 0 || sim.trips > 0)) o = Onboard.Sell;
    if (o === Onboard.Sell && sim.trips > 0) o = Onboard.Shop;
    if (o === Onboard.Shop && Object.values(sim.levels).some((l) => l > 0)) o = Onboard.Basics;
    // (a shop line bought before the first sale finishes the first steps too)
    if (o < Onboard.Basics && Object.values(sim.levels).some((l) => l > 0) && sim.trips > 0) o = Onboard.Basics;

    this.cave = o >= Onboard.Basics ? this.advanceCave(sim) : 0;
    if (o === Onboard.Basics && this.cave === 0 && sim.depth >= FLOORS[0].opensAt) o = Onboard.Factory;
    if (o === Onboard.Factory && (sim.factory.built('smelter') || ++this.factoryTicks > FACTORY_PROMPT_SECONDS * TICK_HZ)) o = Onboard.Done;
    sim.onboarding = o;

    this.text = '';
    this.label = '';
    this.icon = '';
    this.control = '';
    this.shown = show;
    if (!show) return;
    if (o < Onboard.Basics) {
      this.text = t(`onboard.${o + 1}` as StringId);
      this.label = t('tutorial.step', o + 1, STEPS);
      if (o === Onboard.Shop) this.control = tab === 'shop' ? 'shop:pickPower' : 'tab:shop';
    } else if (this.cave > 0) {
      this.text = t(`tutorial.${this.cave}` as StringId);
      this.label = t('tutorial.step', Math.min(STEPS, 4 + (this.cave >= 3 ? this.cave - 1 : this.cave)), STEPS);
    } else if (o === Onboard.Factory) {
      this.text = t('onboard.factory', FLOORS[0].opensAt);
      this.icon = 'icon_factory';
      this.control = tab === 'factory' ? 'floor:smelter' : 'tab:factory';
    }
  }

  /** Moves the first cave-in's prompts on; returns the one to show (0 = none). */
  private advanceCave(sim: Sim): number {
    let s = sim.tutorial;
    if (s >= CAVE_DONE) return 0;
    if (s < 4 && sim.stats.caveIns > 0) {
      s = 4;
      this.lastTicks = 0;
    } else if (s === 0 && sim.depth >= START_DEPTH) {
      s = 1;
    } else if (s === 1 && this.seamCells(sim) >= 2) {
      s = 2;
    }
    if (s === 4 && ++this.lastTicks > LAST_PROMPT_SECONDS * TICK_HZ) s = CAVE_DONE;
    sim.tutorial = s;
    return s === 2 && sim.preview.tiles >= CAVE_IN_MIN_TILES ? 3 : s >= CAVE_DONE ? 0 : s;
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

  /**
   * Arrows in the world: at the shaft's floor (dig), at the nearest ore
   * (sweep), and for the first cave-in down the shaft until it reaches the
   * seam, then at the next seam tile on each side of it.
   */
  pointers(sim: Sim): Pointer[] {
    if (!this.shown) return [];
    const o = sim.onboarding;
    const w = sim.world;
    const mid = sim.lift.col0;
    if (o === Onboard.Dig) return [{ col: mid, row: w.deepestDug + 1, sprite: 'point_down', inside: true }];
    if (o === Onboard.Ore) {
      const ore = this.nearestOre(sim);
      return ore ? [ore] : [];
    }
    if (this.cave !== 1 && this.cave !== 2) return [];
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

  /** The ore tile nearest the shaft's floor, within a few rows of it: where to dig for gems. */
  private nearestOre(sim: Sim): Pointer | null {
    const w = sim.world;
    const front = Math.max(0, w.deepestDug);
    const mid = sim.lift.col0 + 0.5;
    let best: Pointer | null = null;
    let bestD = Infinity;
    for (let r = Math.max(0, front - 4); r <= Math.min(w.rows - 1, front + 4); r++) {
      for (let c = 0; c < w.cols; c++) {
        if (!tileDef(w.tiles[r * w.cols + c]).ore) continue;
        const d = Math.abs(c - mid) + Math.abs(r - front) * 1.5;
        if (d < bestD) {
          bestD = d;
          best = { col: c, row: r, sprite: 'point_down' };
        }
      }
    }
    return best;
  }
}
