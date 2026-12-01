import { TICK_DT, TILE } from '../config';
import {
  CAVE_IN_MIN_TILES,
  FALL_ROWS_MAX,
  IMPACT_THROUGH_RUBBLE,
  LOOSE_IMPACT,
  RUBBLE_HP,
  RUBBLE_SLIDES,
  SHATTER_MIN,
  SPLASH_SHARE,
  TREMBLE_SECONDS,
  chainBonus,
  magnitude,
  tileHp,
} from './balance';
import { Support } from './support';
import { FIND, LOOSE, POOLED, RIGID, Tile, tileDef, type TileId } from './tiles';
import type { World } from './world';

const TREMBLE_TICKS = Math.round(TREMBLE_SECONDS / TICK_DT);
const GRAVITY = 1100; // px/s^2
const MAX_SPEED = 620; // px/s, under one tile per tick so nothing tunnels
/** Ticks a tile takes to slide one cell down a slope, and how long it hesitates first. */
const SLIDE_TICKS = 6;
const SLIDE_DELAY = 5;
const MAX_BODIES = 16384;

export const BodyState = { Falling: 0, Sliding: 1 } as const;

/** One cave-in, as reported when the rock lets go. */
export interface CaveIn {
  tiles: number;
  /** Total HP of the rock that fell. */
  mass: number;
  magnitude: number;
  /** Links before this one in the current chain (0 = the first). */
  chain: number;
  /** False for a crumble of a few tiles: no magnitude, no chain, no seismograph. */
  big: boolean;
  /** Bounding box in cells, and the middle of the mass in world pixels. */
  col0: number;
  col1: number;
  row0: number;
  row1: number;
  x: number;
  y: number;
}

/** What the collapse code needs from the game around it, and what it reports back. */
export interface CollapseHost {
  /** Impact energy per row fallen. */
  readonly collapsePower: number;
  /** Radius in tiles of the damage around an impact (0 = one tile). */
  readonly aftershock: number;
  /** Chain window in ticks. */
  readonly chainTicks: number;
  /** Value factor for ore that a cave-in frees (1 + Gravity Dividend). */
  readonly gravityBonus: number;
  /** Splash: an impact also hits the tiles beside the piece that landed. */
  readonly splash: boolean;
  /** Added to the chance that a landing piece shatters (Hollow Earth). */
  readonly shatterBonus: number;
  /** Factor on the energy of a fall of this many rows (Undercut: short falls hit harder). */
  fallBonus(rows: number): number;
  /** Seeded random number in 0..1. */
  random(): number;
  /** Rock lost its support and started to tremble. (col, row): the middle of it. */
  trembling(tiles: number, col: number, row: number): void;
  caveIn(info: CaveIn): void;
  /** Falling rock came down in a column this tick. `row`: where the lowest piece stopped. */
  landed(col: number, row: number, energy: number, count: number, shattered: number, tile: TileId): void;
  /** A tile was destroyed by falling rock: shattered on landing, or smashed by what fell on it. */
  destroyed(col: number, row: number, tile: TileId, by: 'shatter' | 'impact', mult: number): void;
  /** Falling rock struck a slab tile or the Heart: its pool takes it (game/slabs.ts, game/heart.ts). */
  slabStrike(col: number, row: number, damage: number): void;
}

/**
 * Bodies in the air: rock that let go and rubble on the move. Structure of
 * arrays, kept in release order, which is bottom first within a cave-in.
 */
export class Bodies {
  count = 0;
  readonly uid = new Int32Array(MAX_BODIES);
  readonly col = new Int16Array(MAX_BODIES);
  /** Top-left corner in world pixels, and where it was one tick ago. */
  readonly x = new Float32Array(MAX_BODIES);
  readonly y = new Float32Array(MAX_BODIES);
  readonly px = new Float32Array(MAX_BODIES);
  readonly py = new Float32Array(MAX_BODIES);
  readonly vy = new Float32Array(MAX_BODIES);
  readonly tile = new Uint8Array(MAX_BODIES);
  /** Cell it came out of (what it looks like), and the row this fall started at (how far it fell). */
  readonly origin = new Int32Array(MAX_BODIES);
  readonly fromRow = new Int16Array(MAX_BODIES);
  /** 1 = solid rock on its first fall; 0 = rubble on the move again. */
  readonly rigid = new Uint8Array(MAX_BODIES);
  /** Sideways slides it has left. */
  readonly slack = new Uint8Array(MAX_BODIES);
  readonly state = new Uint8Array(MAX_BODIES);
  readonly timer = new Uint8Array(MAX_BODIES);
  readonly dir = new Int8Array(MAX_BODIES);
  /** Value factor for the ore it carries, should it shatter. */
  readonly mult = new Float32Array(MAX_BODIES);
  /** Which cave-in it belongs to (0 = none: rubble that moved by itself). */
  readonly event = new Int32Array(MAX_BODIES);

  move(from: number, to: number): void {
    this.uid[to] = this.uid[from];
    this.col[to] = this.col[from];
    this.x[to] = this.x[from];
    this.y[to] = this.y[from];
    this.px[to] = this.px[from];
    this.py[to] = this.py[from];
    this.vy[to] = this.vy[from];
    this.tile[to] = this.tile[from];
    this.origin[to] = this.origin[from];
    this.fromRow[to] = this.fromRow[from];
    this.rigid[to] = this.rigid[from];
    this.slack[to] = this.slack[from];
    this.state[to] = this.state[from];
    this.timer[to] = this.timer[from];
    this.dir[to] = this.dir[from];
    this.mult[to] = this.mult[from];
    this.event[to] = this.event[from];
  }
}

/**
 * Cave-ins. Each tick:
 *
 *  1. If the ground changed, ask Support which rock hangs in the air. New
 *     finds start to tremble; rock that found support again calms down.
 *  2. Rock whose trembling is over lets go: it leaves the grid and becomes a
 *     falling body. Everything that goes in the same tick is one cave-in.
 *  3. Rubble with nothing under it drops; fresh rubble on a ledge slides off
 *     (a few times at most, so piles settle and never flow forever).
 *  4. Bodies fall. Where one lands it hits what is below, then either
 *     shatters (its ore is freed on the spot) or stays as rubble.
 *
 * Rubble never enters the two lift columns from the side, so the cage's
 * shaft stays clear. Pure logic: the host turns the callbacks into events.
 */
export class Collapse {
  readonly support: Support;
  readonly bodies = new Bodies();
  /** Ticks until a cell of unsupported rock lets go (0 = stable). */
  readonly unstable: Uint8Array;
  unstableCount = 0;
  /** Links in the running chain of cave-ins, and ticks left to continue it. */
  chain = 0;
  chainTimer = 0;

  /**
   * What happened to bodies this tick, for the view: triples of
   * (uid, cell, tile) for bodies that appeared, and (uid, cell, kept) for
   * bodies that came to rest (`kept` 1 = lies there as rubble, 0 = shattered).
   */
  readonly released = new Int32Array(MAX_BODIES * 3);
  releasedCount = 0;
  readonly landed = new Int32Array(MAX_BODIES * 3);
  landedCount = 0;

  private readonly list: Int32Array;
  private readonly batch: Int32Array;
  private readonly stamp: Int32Array;
  private gen = 0;
  private seen = -1;
  private tick = 0;
  private nextUid = 1;
  private nextEvent = 1;
  /** Per column: the cave-in whose rock is landing there, and how far its first piece fell. */
  private readonly gapEvent: Int32Array;
  private readonly gapRows: Int16Array;
  /** Sideways slides a resting rubble tile still has. */
  private readonly slack: Uint8Array;
  // rubble to look at again: two buffers, swapped every tick
  private wakeCell: Int32Array;
  private wakeDue: Int32Array;
  private spareCell: Int32Array;
  private spareDue: Int32Array;
  private wakeCount = 0;
  /** 0 = not queued, 1 = queued, 2 = queued and done hesitating (slides next). */
  private readonly queued: Uint8Array;
  // what landed in each column this tick
  private readonly hitEnergy: Float32Array;
  private readonly hitRow: Int16Array;
  private readonly hitCount: Uint16Array;
  private readonly hitShattered: Uint16Array;
  private readonly hitTile: Uint8Array;

  /** More columns rubble never slides into (the drill rig's lane, while there is a rig). */
  clearCols: readonly number[] = [];

  constructor(
    private readonly world: World,
    private readonly host: CollapseHost,
    /** Left of the two columns the lift travels in. */
    private readonly liftCol: number,
  ) {
    const n = world.cols * world.rows;
    this.support = new Support(world);
    this.unstable = new Uint8Array(n);
    this.list = new Int32Array(n);
    this.batch = new Int32Array(n);
    this.stamp = new Int32Array(n);
    this.slack = new Uint8Array(n);
    this.queued = new Uint8Array(n);
    this.wakeCell = new Int32Array(n);
    this.wakeDue = new Int32Array(n);
    this.spareCell = new Int32Array(n);
    this.spareDue = new Int32Array(n);
    this.gapEvent = new Int32Array(world.cols);
    this.gapRows = new Int16Array(world.cols);
    this.hitEnergy = new Float32Array(world.cols);
    this.hitRow = new Int16Array(world.cols);
    this.hitCount = new Uint16Array(world.cols);
    this.hitShattered = new Uint16Array(world.cols);
    this.hitTile = new Uint8Array(world.cols);
  }

  /** True while anything trembles, falls or still has to settle. */
  get busy(): boolean {
    return this.unstableCount > 0 || this.bodies.count > 0 || this.wakeCount > 0;
  }

  /** Tell the collapse code that a cell became open (dug, smashed, or left by falling rock). */
  opened(col: number, row: number): void {
    this.wake(col, row - 1);
    this.wake(col - 1, row - 1);
    this.wake(col + 1, row - 1);
    this.wake(col - 1, row);
    this.wake(col + 1, row);
  }

  /** One tick. */
  update(): void {
    this.releasedCount = 0;
    this.landedCount = 0;
    this.tick++;
    if (this.world.version !== this.seen) {
      this.seen = this.world.version;
      this.rescan();
    }
    if (this.unstableCount > 0) this.countdown();
    if (this.wakeCount > 0) this.relax();
    if (this.bodies.count > 0) this.fall();
    if (this.chainTimer > 0 && --this.chainTimer === 0) this.chain = 0;
  }

  // -------------------------------------------------------------- support

  private rescan(): void {
    const cols = this.world.cols;
    const n = this.support.analyze();
    const loose = this.support.loose;
    const gen = ++this.gen;
    let fresh = 0;
    let sumCol = 0;
    let sumRow = 0;
    for (let k = 0; k < n; k++) {
      const i = loose[k];
      this.stamp[i] = gen;
      if (this.unstable[i] !== 0) continue;
      this.unstable[i] = TREMBLE_TICKS;
      this.list[this.unstableCount++] = i;
      fresh++;
      sumCol += i % cols;
      sumRow += Math.floor(i / cols);
    }
    // rock that is held again (rubble came to rest under it) calms down
    let keep = 0;
    for (let k = 0; k < this.unstableCount; k++) {
      const i = this.list[k];
      if (this.stamp[i] === gen) this.list[keep++] = i;
      else this.unstable[i] = 0;
    }
    this.unstableCount = keep;
    if (fresh > 0) this.host.trembling(fresh, sumCol / fresh, sumRow / fresh);
  }

  private countdown(): void {
    let keep = 0;
    let go = 0;
    for (let k = 0; k < this.unstableCount; k++) {
      const i = this.list[k];
      if (--this.unstable[i] > 0) this.list[keep++] = i;
      else this.batch[go++] = i;
    }
    this.unstableCount = keep;
    if (go > 0) this.release(go);
  }

  /** The rock in `batch` lets go: one cave-in. */
  private release(n: number): void {
    const w = this.world;
    const cols = w.cols;
    const cells = this.batch.subarray(0, n).sort();
    const big = n >= CAVE_IN_MIN_TILES;
    if (big) {
      this.chain = this.chainTimer > 0 ? this.chain + 1 : 0;
      this.chainTimer = this.host.chainTicks;
    }
    const mult = this.host.gravityBonus * chainBonus(this.chain);
    const event = this.nextEvent++;
    let tiles = 0;
    let mass = 0;
    let col0 = cols;
    let col1 = -1;
    let row0 = w.rows;
    let row1 = -1;
    let sumCol = 0;
    let sumRow = 0;
    // bottom row first, so every column's bodies are in landing order
    for (let k = n - 1; k >= 0; k--) {
      const i = cells[k];
      const tile = w.tiles[i];
      if (!RIGID[tile]) continue;
      const col = i % cols;
      const row = (i - col) / cols;
      mass += w.hpOf(tile, row);
      tiles++;
      sumCol += col;
      sumRow += row;
      if (col < col0) col0 = col;
      if (col > col1) col1 = col;
      if (row < row0) row0 = row;
      if (row > row1) row1 = row;
      w.setTile(col, row, Tile.Air);
      this.spawn(col, row, tile, event, RUBBLE_SLIDES, mult, 0);
      this.opened(col, row);
    }
    if (tiles === 0) return;
    this.host.caveIn({
      tiles,
      mass,
      magnitude: magnitude(mass),
      chain: big ? this.chain : 0,
      big,
      col0,
      col1,
      row0,
      row1,
      x: (sumCol / tiles + 0.5) * TILE,
      y: (sumRow / tiles + 0.5) * TILE,
    });
  }

  // --------------------------------------------------------------- bodies

  /** `event`: the cave-in this rock belongs to, or 0 for rubble that moves by itself. */
  private spawn(col: number, row: number, tile: TileId, event: number, slack: number, mult: number, dir: number): void {
    const b = this.bodies;
    const cell = row * this.world.cols + col;
    if (b.count >= MAX_BODIES) {
      // no room to animate it: let it arrive at once
      let r = row;
      while (r + 1 < this.world.rows && this.world.tiles[(r + 1) * this.world.cols + col] === Tile.Air) r++;
      this.world.setTile(col, r, tileDef(tile).rubble);
      return;
    }
    const i = b.count++;
    b.uid[i] = this.nextUid++;
    b.col[i] = col;
    b.x[i] = b.px[i] = col * TILE;
    b.y[i] = b.py[i] = row * TILE;
    b.vy[i] = 0;
    b.tile[i] = tile;
    b.origin[i] = cell;
    b.fromRow[i] = row;
    b.rigid[i] = event > 0 ? 1 : 0;
    b.event[i] = event;
    b.slack[i] = slack;
    b.state[i] = dir === 0 ? BodyState.Falling : BodyState.Sliding;
    b.timer[i] = dir === 0 ? 0 : SLIDE_TICKS;
    b.dir[i] = dir;
    b.mult[i] = mult;
    const k = this.releasedCount++ * 3;
    this.released[k] = b.uid[i];
    this.released[k + 1] = cell;
    this.released[k + 2] = tile;
  }

  private wake(col: number, row: number, delay = 0, armed = false): void {
    const w = this.world;
    if (col < 0 || col >= w.cols || row < 0 || row >= w.rows) return;
    const i = row * w.cols + col;
    if (!LOOSE[w.tiles[i]] || this.queued[i]) return;
    this.queued[i] = armed ? 2 : 1;
    this.wakeCell[this.wakeCount] = i;
    this.wakeDue[this.wakeCount++] = this.tick + delay;
  }

  /** Which way a rubble tile at (col, row) can slide: -1, +1, or 0 for nowhere. */
  private slideDir(col: number, row: number): number {
    const w = this.world;
    if (row + 1 >= w.rows) return 0;
    const first = (col + row + this.tick) & 1 ? 1 : -1;
    for (let k = 0; k < 2; k++) {
      const d = k === 0 ? first : -first;
      const c = col + d;
      if (c < 0 || c >= w.cols || c === this.liftCol || c === this.liftCol + 1 || this.clearCols.includes(c)) continue;
      if (w.tiles[row * w.cols + c] === Tile.Air && w.tiles[(row + 1) * w.cols + c] === Tile.Air) return d;
    }
    return 0;
  }

  /** Looks again at rubble whose surroundings changed: drop it, slide it, or leave it. */
  private relax(): void {
    const w = this.world;
    const cols = w.cols;
    // work on a snapshot: dropping a tile wakes others, which go into the fresh list
    const cells = this.wakeCell;
    const dues = this.wakeDue;
    const n = this.wakeCount;
    this.wakeCell = this.spareCell;
    this.wakeDue = this.spareDue;
    this.spareCell = cells;
    this.spareDue = dues;
    this.wakeCount = 0;
    for (let k = 0; k < n; k++) {
      const i = cells[k];
      if (dues[k] > this.tick) {
        this.wakeCell[this.wakeCount] = i;
        this.wakeDue[this.wakeCount++] = dues[k];
        continue;
      }
      const armed = this.queued[i] === 2;
      this.queued[i] = 0;
      const tile = w.tiles[i];
      if (!LOOSE[tile]) continue;
      const col = i % cols;
      const row = (i - col) / cols;
      if (row + 1 < w.rows && w.tiles[i + cols] === Tile.Air) {
        this.letGo(col, row, 0);
        continue;
      }
      if (this.slack[i] === 0) continue;
      const d = this.slideDir(col, row);
      if (d === 0) continue;
      if (armed) this.letGo(col, row, d);
      else this.wake(col, row, SLIDE_DELAY + (i & 3), true);
    }
  }

  /** A rubble tile leaves its cell: straight down (dir 0) or sliding to one side. */
  private letGo(col: number, row: number, dir: number): void {
    const w = this.world;
    const i = row * w.cols + col;
    const tile = w.tiles[i];
    const slack = this.slack[i];
    this.slack[i] = 0;
    w.setTile(col, row, Tile.Air);
    this.spawn(col, row, tile, 0, dir === 0 ? slack : slack - 1, this.host.gravityBonus * chainBonus(this.chain), dir);
    this.opened(col, row);
  }

  private fall(): void {
    const w = this.world;
    const cols = w.cols;
    const b = this.bodies;
    this.hitCount.fill(0);
    let keep = 0;
    for (let i = 0; i < b.count; i++) {
      b.px[i] = b.x[i];
      b.py[i] = b.y[i];
      let alive = true;
      if (b.state[i] === BodyState.Sliding) {
        b.x[i] += (b.dir[i] * TILE) / SLIDE_TICKS;
        b.y[i] += TILE / SLIDE_TICKS;
        if (--b.timer[i] === 0) {
          b.col[i] += b.dir[i];
          b.x[i] = b.col[i] * TILE;
          b.y[i] = Math.round(b.y[i] / TILE) * TILE;
          b.state[i] = BodyState.Falling;
          b.vy[i] = (TILE / SLIDE_TICKS) / TICK_DT;
        }
      } else {
        b.vy[i] = Math.min(MAX_SPEED, b.vy[i] + GRAVITY * TICK_DT);
        b.y[i] += b.vy[i] * TICK_DT;
        const below = Math.floor((b.y[i] + TILE) / TILE);
        if (below >= w.rows || (below >= 0 && w.tiles[below * cols + b.col[i]] !== Tile.Air)) {
          this.land(i, below - 1);
          alive = false;
        }
      }
      if (alive) {
        if (keep !== i) b.move(i, keep);
        keep++;
      }
    }
    b.count = keep;
    for (let c = 0; c < cols; c++) {
      if (this.hitCount[c] > 0) this.host.landed(c, this.hitRow[c], this.hitEnergy[c], this.hitCount[c], this.hitShattered[c], this.hitTile[c]);
    }
  }

  /** Body `i` has come down on something. It hits it, then shatters or stays as rubble. */
  private land(i: number, row: number): void {
    const w = this.world;
    const b = this.bodies;
    const cols = w.cols;
    const col = b.col[i];
    // another body may have taken the spot in the same tick: stack on top of it
    while (row >= 0 && w.tiles[row * cols + col] !== Tile.Air) row--;
    const tile = b.tile[i];
    const def = tileDef(tile);
    const rigid = b.rigid[i] === 1;
    const fell = Math.max(0, row - b.fromRow[i]);
    const at = Math.max(0, row);
    // measured against the rock it is made of; rubble's own HP is only a share of that
    const rockHp = rigid ? w.hpOf(tile, at) : tileHp(def.hp / RUBBLE_HP, at);
    const power = this.host.collapsePower;
    let energy: number;
    let chance: number;
    if (rigid) {
      // Every piece of a cave-in counts as having fallen the height of the gap
      // under its column. Without this, each tile that shatters would let the
      // ones above it fall further and shatter too, and whole columns would vanish.
      if (this.gapEvent[col] !== b.event[i]) {
        this.gapEvent[col] = b.event[i];
        this.gapRows[col] = Math.max(1, Math.min(FALL_ROWS_MAX, fell));
      }
      energy = power * this.gapRows[col];
      chance = Math.min(1, Math.max(SHATTER_MIN, energy / rockHp) + this.host.shatterBonus);
      energy *= this.host.fallBonus(this.gapRows[col]);
      // a long fall keeps the chain open until it is over
      if (this.chainTimer > 0) this.chainTimer = Math.max(this.chainTimer, this.host.chainTicks);
    } else {
      energy = power * Math.min(FALL_ROWS_MAX, fell) * LOOSE_IMPACT;
      chance = fell >= 2 ? Math.min(1, energy / rockHp) : 0;
    }
    // heavy rock (the Magma's) hits harder; it does not shatter more for it
    energy *= def.weight;
    const mult = b.mult[i];
    if (energy > 0 && row + 1 < w.rows) this.impact(col, row + 1, energy, mult);
    if (energy > 0 && this.host.splash && row >= 0) {
      this.strike(col - 1, row, energy * SPLASH_SHARE, mult);
      this.strike(col + 1, row, energy * SPLASH_SHARE, mult);
    }

    // brittle rock shatters more; a find that falls always cracks open
    const shattered = row < 0 || FIND[tile] !== 0 || this.host.random() < chance * def.brittle;
    if (this.hitCount[col] === 0) {
      this.hitRow[col] = at;
      this.hitEnergy[col] = 0;
      this.hitShattered[col] = 0;
      this.hitTile[col] = tile;
    }
    this.hitCount[col]++;
    this.hitEnergy[col] += energy;
    const k = this.landedCount++ * 3;
    this.landed[k] = b.uid[i];
    this.landed[k + 1] = at * cols + col;
    this.landed[k + 2] = shattered ? 0 : 1;
    if (shattered) {
      this.hitShattered[col]++;
      this.host.destroyed(col, at, tile, 'shatter', mult);
      return;
    }
    w.setTile(col, row, def.rubble);
    this.slack[row * cols + col] = b.slack[i];
    // it may sit on a ledge, or on something the impact just broke
    this.wake(col, row);
  }

  /** A blow of `energy` on the cell at (col, row), coming from above. */
  private impact(col: number, row: number, energy: number, mult: number): void {
    const w = this.world;
    // it travels down through loose rubble, losing strength, to the first rock
    while (row < w.rows && LOOSE[w.tiles[row * w.cols + col]]) {
      energy *= IMPACT_THROUGH_RUBBLE;
      row++;
    }
    if (row >= w.rows || energy < 0.01) return;
    const radius = this.host.aftershock;
    if (radius <= 0) {
      this.strike(col, row, energy, mult);
      return;
    }
    const reach = Math.floor(radius);
    const r2 = radius * radius + 1e-6;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) this.strike(col + dx, row + dy, energy * (1 - (0.5 * Math.sqrt(d2)) / radius), mult);
      }
    }
  }

  private strike(col: number, row: number, damage: number, mult: number): void {
    if (POOLED[this.world.tileAt(col, row)]) {
      this.host.slabStrike(col, row, damage);
      return;
    }
    const res = this.world.damage(col, row, damage);
    if (!res.broken) return;
    this.host.destroyed(col, row, res.tile, 'impact', mult);
    this.opened(col, row);
  }
}
