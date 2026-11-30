import { BIOME_COUNT, SLAB_ROWS, TICK_DT, TILE } from '../config';
import {
  SLAB_ARMOR,
  SLAB_BLAST_MULT,
  SLAB_IMPACT_MULT,
  SLAB_REGROW_AFTER,
  SLAB_REGROW_RATE,
  slabPool,
} from './balance';
import { BIOMES } from './biomes';
import { SLAB, SLAB_TILES, Tile, tileDef } from './tiles';
import type { World } from './world';
import { slabTopRow } from './worldgen';

/** The rule a slab adds to the fight. */
export const SlabRule = { None: 0, Regrows: 1, Armored: 2, Mirror: 3 } as const;

export interface SlabDef {
  /** Stable id: its name is `slab.<id>` and its rule `slab.<id>.rule` in the string table. */
  id: string;
  biome: number;
  rule: number;
  /** Plate Cores it drops. */
  cores: number;
}

/**
 * The slabs, top to bottom. The last three get their own rules (and looks)
 * with their biomes in milestone 6; until then they are plain plates.
 */
export const SLAB_DEFS: readonly SlabDef[] = [
  { id: 'hardpan', biome: 0, rule: SlabRule.None, cores: 3 },
  { id: 'granite', biome: 1, rule: SlabRule.Regrows, cores: 3 },
  { id: 'bone', biome: 2, rule: SlabRule.Armored, cores: 4 },
  { id: 'mirror', biome: 3, rule: SlabRule.Mirror, cores: 4 },
  { id: 'basalt', biome: 4, rule: SlabRule.None, cores: 5 },
  { id: 'sealed', biome: 5, rule: SlabRule.None, cores: 5 },
  { id: 'bedrock', biome: 6, rule: SlabRule.None, cores: 6 },
];

/** What hit a slab. Falling rock and dynamite are what slabs fear. */
export type SlabCause = 'pick' | 'impact' | 'blast' | 'other';

/** Why a hit did nothing, or less than it would have. */
export type SlabBlock = 'armor' | 'unlit' | null;

/** What the slabs need from the game around them. */
export interface SlabHost {
  /** Is world pixel (x, y) lit well enough for the Mirror Plate? */
  litAt(x: number, y: number): boolean;
}

/** The result of the last hit (module-level to avoid allocation). */
export const slabHitResult = { damage: 0, blocked: null as SlabBlock, broke: false };

/**
 * The boss layer at the bottom of every biome: a wall-to-wall plate three
 * rows thick with one shared HP pool. A hit on any of its tiles goes into
 * the pool, changed by what hit it (falling rock x3, dynamite x2) and by the
 * slab's rule. It never falls and is never dug around: the world refuses
 * damage below the first slab that is still whole (`World.lockedBelow`).
 * When the pool runs out, the plate breaks: where the shaft came down onto
 * it, it opens; the rest turns to rubble.
 */
export class Slabs {
  readonly hp = new Float64Array(BIOME_COUNT);
  readonly max = new Float64Array(BIOME_COUNT);
  /** Bit per biome: the slab is broken. */
  broken = 0;
  /** Bit per biome: the slab has been uncovered (its call-out has played). */
  met = 0;
  /** Ticks since each slab last took damage (Granite Shelf regrows after a pause). */
  readonly idle = new Int32Array(BIOME_COUNT);

  constructor(private readonly world: World) {
    for (let b = 0; b < BIOME_COUNT; b++) {
      this.max[b] = slabPool(slabTopRow(b));
      this.hp[b] = this.max[b];
    }
    this.settle();
  }

  /**
   * A slab whose plate is not in the ground counts as broken: the rows of a
   * save from before slabs existed, or a hand-made test world. What is left
   * of such a plate below the saved rows becomes the biome's plain rock.
   */
  private settle(): void {
    const w = this.world;
    for (let b = 0; b < BIOME_COUNT; b++) {
      const top = slabTopRow(b);
      let whole = false;
      if (top < w.rows) for (let c = 0; c < w.cols && !whole; c++) if (SLAB[w.tiles[top * w.cols + c]]) whole = true;
      if (whole) continue;
      this.broken |= 1 << b;
      this.met |= 1 << b;
      this.hp[b] = 0;
      for (let r = top; r < top + SLAB_ROWS && r < w.rows; r++) {
        for (let c = 0; c < w.cols; c++) if (SLAB[w.tiles[r * w.cols + c]]) w.setTile(c, r, BIOMES[b].baseTile);
      }
    }
    this.sync();
  }

  /** The first slab that is still whole, or -1 when all are broken. */
  get current(): number {
    for (let b = 0; b < BIOME_COUNT; b++) if (!(this.broken & (1 << b))) return b;
    return -1;
  }

  isBroken(b: number): boolean {
    return (this.broken & (1 << b)) !== 0;
  }

  /** Locks the world below the first whole slab. Call after anything changes `broken`. */
  sync(): void {
    const b = this.current;
    const w = this.world;
    w.lockedBelow = b < 0 ? w.rows - 1 : Math.min(w.rows - 1, slabTopRow(b) + SLAB_ROWS - 1);
  }

  /** Share of the pool already gone, 0..1 (for cracks drawn across the plate). */
  lost(b: number): number {
    return this.max[b] > 0 ? 1 - this.hp[b] / this.max[b] : 0;
  }

  /**
   * A hit on slab tile (col, row) of biome `b`. Returns the damage the pool
   * took; `slabHitResult` also tells whether the rule blocked part of it
   * and whether this hit broke the slab (the caller then calls `breakSlab`).
   */
  hit(b: number, col: number, row: number, damage: number, cause: SlabCause, host: SlabHost): number {
    const r = slabHitResult;
    r.damage = 0;
    r.blocked = null;
    r.broke = false;
    if (this.isBroken(b) || damage <= 0) return 0;
    let d = damage;
    if (cause === 'impact') d *= SLAB_IMPACT_MULT;
    else if (cause === 'blast') d *= SLAB_BLAST_MULT;
    const rule = SLAB_DEFS[b].rule;
    if (rule === SlabRule.Armored && cause !== 'impact') {
      d *= SLAB_ARMOR;
      r.blocked = 'armor';
    } else if (rule === SlabRule.Mirror && !host.litAt(col * TILE + TILE / 2, row * TILE + TILE / 2)) {
      r.blocked = 'unlit';
      return 0;
    }
    d = Math.min(d, this.hp[b]);
    this.hp[b] -= d;
    this.idle[b] = 0;
    r.damage = d;
    r.broke = this.hp[b] <= 1e-9;
    return d;
  }

  /**
   * One tick: a resting Granite Shelf regrows, and a slab that has just been
   * uncovered is reported (its id, once). Returns the slab met this tick, or -1.
   */
  update(): number {
    const b = this.current;
    if (b < 0) return -1;
    this.idle[b]++;
    if (SLAB_DEFS[b].rule === SlabRule.Regrows && this.idle[b] * TICK_DT >= SLAB_REGROW_AFTER && this.hp[b] < this.max[b]) {
      this.hp[b] = Math.min(this.max[b], this.hp[b] + this.max[b] * SLAB_REGROW_RATE * TICK_DT);
    }
    if (this.met & (1 << b)) return -1;
    const w = this.world;
    const top = slabTopRow(b);
    if (top - 1 > w.deepestDug + 1) return -1;
    for (let c = 0; c < w.cols; c++) {
      if (top > 0 && w.isOpen(c, top - 1)) {
        this.met |= 1 << b;
        return b;
      }
    }
    return -1;
  }

  /**
   * Breaks slab `b`: under the shaft (wherever the row above it is open) the
   * plate opens all the way through; the rest turns to rubble, which still
   * carries the rock standing on it. Returns the columns that opened.
   */
  breakSlab(b: number): number[] {
    const w = this.world;
    this.hp[b] = 0;
    this.broken |= 1 << b;
    this.met |= 1 << b;
    const top = slabTopRow(b);
    const rubble = tileDef(SLAB_TILES[b]).rubble;
    const breach: number[] = [];
    for (let c = 0; c < w.cols; c++) if (top === 0 || w.isOpen(c, top - 1)) breach.push(c);
    for (let r = top; r < top + SLAB_ROWS && r < w.rows; r++) {
      for (let c = 0; c < w.cols; c++) w.setTile(c, r, breach.includes(c) ? Tile.Air : rubble);
    }
    if (breach.length > 0) {
      w.deepestDug = Math.max(w.deepestDug, Math.min(w.rows - 1, top + SLAB_ROWS - 1));
      w.tilesBroken += breach.length * SLAB_ROWS;
    }
    this.sync();
    return breach;
  }
}
