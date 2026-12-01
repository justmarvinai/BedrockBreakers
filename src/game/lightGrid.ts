import { WORLD_COLS } from '../config';
import type { World } from './world';

/** Columns of solid ground included on each side of the shaft. */
export const GRID_PAD = 3;
/** Rows of open sky included above the surface. */
export const GRID_SKY = 12;

// How much light survives one step, by direction and medium.
const AIR_DOWN = 0.992;
const AIR_SIDE = 0.9;
const AIR_UP = 0.85;
const INTO_ROCK = 0.5;
const OUT_OF_ROCK = 0.25;
/** Daylight is full down to here, then fades to nothing at DAY_END_M. */
const DAY_FULL_M = 20;
const DAY_END_M = 300;
/**
 * "Work light": every dug-out cell is lit a little so the mine you have
 * opened stays readable. It fades out toward the Crystal Caves, where
 * darkness becomes the biome's mechanic, and comes partly back below them:
 * the deep biomes glow from beneath (lava, runes, the Core).
 */
const CAVE_LIGHT_TOP = 0.7;
const CAVE_LIGHT_DEEP = 0.56;
const CAVE_FADE_FROM_M = 270;
const CAVE_FADE_TO_M = 330;
const CAVE_LIGHT_DARK = 0.3;
const CAVE_RISE_FROM_M = 395;
const CAVE_RISE_TO_M = 415;
const CAVE_LIGHT_BELOW = 0.46;

/** Work-light level 0..1 for open cells at a depth in meters. */
export function caveLight(depthM: number): number {
  if (depthM >= CAVE_RISE_TO_M) return CAVE_LIGHT_BELOW;
  if (depthM >= CAVE_RISE_FROM_M) return CAVE_LIGHT_DARK + ((CAVE_LIGHT_BELOW - CAVE_LIGHT_DARK) * (depthM - CAVE_RISE_FROM_M)) / (CAVE_RISE_TO_M - CAVE_RISE_FROM_M);
  if (depthM >= CAVE_FADE_TO_M) return CAVE_LIGHT_DARK;
  const base = CAVE_LIGHT_TOP + (CAVE_LIGHT_DEEP - CAVE_LIGHT_TOP) * Math.min(1, Math.max(0, depthM / CAVE_FADE_FROM_M));
  if (depthM <= CAVE_FADE_FROM_M) return base;
  const t = (depthM - CAVE_FADE_FROM_M) / (CAVE_FADE_TO_M - CAVE_FADE_FROM_M);
  return base + (CAVE_LIGHT_DARK - base) * t;
}

/**
 * Light per tile, two values per cell:
 *
 *  - daylight: a flood from the open sky down through dug space. Open cells
 *    pass it on (best straight down), solid cells soak it up within a tile or
 *    two. Below DAY_END_M there is none.
 *  - work light: a flat level in every dug-out cell (see caveLight).
 *
 * Both soak one or two tiles into solid rock, so rock is lit on its faces and
 * dim inside, and the mass you have not reached stays in shadow.
 *
 * Pure logic: the renderer uploads `data` as a small two-channel texture.
 */
export class LightGrid {
  readonly w: number;
  readonly h: number;
  /** Two bytes per cell (daylight, work light), row-major. Cell (0,0) is tile (-GRID_PAD, -GRID_SKY). */
  readonly data: Uint8Array;
  private readonly level: Float32Array;
  private readonly cave: Float32Array;
  private readonly queue: Int32Array;

  constructor(private readonly world: World) {
    this.w = world.cols + GRID_PAD * 2;
    this.h = world.rows + GRID_SKY;
    this.data = new Uint8Array(this.w * this.h * 2);
    this.level = new Float32Array(this.w * this.h);
    this.cave = new Float32Array(this.w * this.h);
    this.queue = new Int32Array(this.w * this.h * 4);
  }

  /** Tile column of grid column 0, and tile row of grid row 0. */
  get originCol(): number {
    return -GRID_PAD;
  }
  get originRow(): number {
    return -GRID_SKY;
  }

  private solid(gx: number, gy: number): boolean {
    const row = gy - GRID_SKY;
    if (row < 0) return false;
    const col = gx - GRID_PAD;
    if (col < 0 || col >= WORLD_COLS) return true;
    return this.world.isSolid(col, row);
  }

  /** Recomputes the whole grid. Cheap enough to run whenever tiles change. */
  compute(): void {
    const { w, h, level, queue } = this;
    level.fill(0);
    let head = 0;
    let tail = 0;
    const cap = queue.length;
    // the sky is the light source
    for (let gy = 0; gy < GRID_SKY; gy++) {
      for (let gx = 0; gx < w; gx++) level[gy * w + gx] = 1;
    }
    for (let gx = 0; gx < w; gx++) queue[tail++] = (GRID_SKY - 1) * w + gx;

    const deepest = Math.min(h - 1, this.world.deepestDug + GRID_SKY + 6);
    while (head !== tail) {
      const i = queue[head];
      head = (head + 1) % cap;
      const gx = i % w;
      const gy = (i - gx) / w;
      const light = level[i];
      const fromRock = this.solid(gx, gy);
      for (let k = 0; k < 4; k++) {
        const nx = gx + (k === 0 ? -1 : k === 1 ? 1 : 0);
        const ny = gy + (k === 2 ? -1 : k === 3 ? 1 : 0);
        if (nx < 0 || nx >= w || ny < GRID_SKY || ny > deepest) continue;
        const toRock = this.solid(nx, ny);
        let f: number;
        if (toRock) f = INTO_ROCK;
        else if (fromRock) f = OUT_OF_ROCK;
        else f = k === 3 ? AIR_DOWN : k === 2 ? AIR_UP : AIR_SIDE;
        const v = light * f;
        const j = ny * w + nx;
        if (v > level[j] + 0.004 && v > 0.01) {
          level[j] = v;
          queue[tail] = j;
          tail = (tail + 1) % cap;
        }
      }
    }

    // work light: flat in open cells, soaking two cells into rock
    const cave = this.cave;
    cave.fill(0);
    for (let gy = GRID_SKY; gy <= deepest; gy++) {
      const amb = caveLight(gy - GRID_SKY);
      for (let gx = 0; gx < w; gx++) if (!this.solid(gx, gy)) cave[gy * w + gx] = amb;
    }
    for (let ring = 0; ring < 2; ring++) {
      const factor = ring === 0 ? 0.5 : 0.45;
      const floor = ring === 0 ? 0.2 : 0.02;
      for (let gy = GRID_SKY; gy <= deepest; gy++) {
        for (let gx = 0; gx < w; gx++) {
          const i = gy * w + gx;
          if (cave[i] > 0 || !this.solid(gx, gy)) continue;
          let best = 0;
          if (gx > 0 && cave[i - 1] > floor) best = Math.max(best, cave[i - 1]);
          if (gx < w - 1 && cave[i + 1] > floor) best = Math.max(best, cave[i + 1]);
          if (cave[i - w] > floor) best = Math.max(best, cave[i - w]);
          if (gy < h - 1 && cave[i + w] > floor) best = Math.max(best, cave[i + w]);
          // negative marks "set this ring" so a ring does not feed itself
          if (best > 0) cave[i] = -best * factor;
        }
      }
      for (let i = GRID_SKY * w; i <= deepest * w + w - 1; i++) if (cave[i] < 0) cave[i] = -cave[i];
    }

    const data = this.data;
    for (let gy = 0; gy < h; gy++) {
      const depth = gy - GRID_SKY;
      const t = Math.min(1, Math.max(0, (depth - DAY_FULL_M) / (DAY_END_M - DAY_FULL_M)));
      const day = 1 - t * t * (3 - 2 * t);
      for (let gx = 0; gx < w; gx++) {
        const i = gy * w + gx;
        data[i * 2] = Math.round(level[i] * day * 255);
        data[i * 2 + 1] = Math.round(cave[i] * 255);
      }
    }
  }

  /** Daylight 0..1 at a tile, for game logic and tests. */
  dayAt(col: number, row: number): number {
    const gx = col + GRID_PAD;
    const gy = row + GRID_SKY;
    if (gx < 0 || gx >= this.w || gy < 0 || gy >= this.h) return 0;
    return this.data[(gy * this.w + gx) * 2] / 255;
  }

  /** Work light 0..1 at a tile. */
  caveAt(col: number, row: number): number {
    const gx = col + GRID_PAD;
    const gy = row + GRID_SKY;
    if (gx < 0 || gx >= this.w || gy < 0 || gy >= this.h) return 0;
    return this.data[(gy * this.w + gx) * 2 + 1] / 255;
  }
}
