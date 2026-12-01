import { BIOME_ROWS, WORLD_COLS, WORLD_ROWS } from '../config';
import { tileHp } from './balance';
import { LOOSE, POOLED, Tile, tileDef, type TileId } from './tiles';
import { PLAIN_RULES, generateTile, type WorldRules } from './worldgen';

export interface DamageResult {
  /** The tile took damage. */
  hit: boolean;
  /** The tile was destroyed by this hit. */
  broken: boolean;
  /** What the tile was before the hit. */
  tile: TileId;
}

const NO_HIT: DamageResult = { hit: false, broken: false, tile: Tile.Air };
/** The change list stops growing here; whoever reads it then rebuilds from scratch. */
const MAX_CHANGES = 20000;

/**
 * The shaft: a cols x rows grid of tiles. Row 0 is the grass surface, each
 * row is one meter. Pure logic with no rendering, so it runs in unit tests.
 */
export class World {
  readonly tiles: Uint8Array;
  /** Remaining HP per cell. */
  readonly hp: Float64Array;
  /** Deepest row with at least one dug cell, or -1 when nothing is dug. */
  deepestDug = -1;
  tilesBroken = 0;
  /** Goes up whenever a tile changes; lets caches know they are stale. */
  version = 0;
  /**
   * Cells (row * cols + col) whose tile changed. A view empties the list
   * when it has redrawn them. `changesLost` means it overflowed.
   */
  readonly changes: number[] = [];
  changesLost = false;
  /** Factor on the HP of loose tiles (the Loose Ground upgrade). */
  looseScale = 1;
  /** Biomes (bit per index) whose untouched ground has been regrown with Rich Veins. */
  richMask = 0;
  /**
   * Nothing below this row can be damaged: the bottom of the first slab that
   * is still whole (set by game/slabs.ts). A slab is broken from above, never
   * dug around or blasted through.
   */
  lockedBelow: number;

  constructor(
    readonly seed: number,
    readonly cols: number = WORLD_COLS,
    readonly rows: number = WORLD_ROWS,
    /** How this world was made (Shift cards); kept for regrowing ground the same way. */
    readonly rules: Readonly<WorldRules> = PLAIN_RULES,
  ) {
    this.tiles = new Uint8Array(cols * rows);
    this.hp = new Float64Array(cols * rows);
    this.lockedBelow = rows - 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = generateTile(seed, c, r, 0, rules);
        const i = r * cols + c;
        this.tiles[i] = t;
        this.hp[i] = this.hpOf(t, r);
      }
    }
  }

  inBounds(col: number, row: number): boolean {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
  }

  /** Tile id at a cell. Above ground is open sky; outside the shaft is wall. */
  tileAt(col: number, row: number): TileId {
    if (col < 0 || col >= this.cols || row >= this.rows) return Tile.Wall;
    if (row < 0) return Tile.Air;
    return this.tiles[row * this.cols + col];
  }

  /**
   * Rubble tiles in rows r0..r1 (tests and the smoke test count what
   * cave-ins left; the Ruins' rooms are generated full of rubble).
   */
  countLoose(r0 = 0, r1 = this.rows - 1): number {
    let n = 0;
    const end = (Math.min(this.rows - 1, r1) + 1) * this.cols;
    for (let i = Math.max(0, r0) * this.cols; i < end; i++) if (LOOSE[this.tiles[i]]) n++;
    return n;
  }

  isOpen(col: number, row: number): boolean {
    return this.tileAt(col, row) === Tile.Air;
  }

  isSolid(col: number, row: number): boolean {
    return this.tileAt(col, row) !== Tile.Air;
  }

  /** A solid, breakable tile that touches open space: only these can be dug. */
  isExposed(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return false;
    const t = this.tiles[row * this.cols + col];
    if (t === Tile.Air || !tileDef(t).breakable) return false;
    return (
      this.isOpen(col, row - 1) || this.isOpen(col, row + 1) || this.isOpen(col - 1, row) || this.isOpen(col + 1, row)
    );
  }

  /** Full HP a tile has at a row. */
  hpOf(tile: TileId, row: number): number {
    if (tile === Tile.Air) return 0;
    const def = tileDef(tile);
    return tileHp(def.hp * (def.loose ? this.looseScale * this.rules.rubble : 1) * this.rules.hp, row);
  }

  /** Full HP of the tile at a cell (0 for open space). */
  maxHpAt(col: number, row: number): number {
    return this.hpOf(this.tileAt(col, row), row);
  }

  hpAt(col: number, row: number): number {
    return this.inBounds(col, row) ? this.hp[row * this.cols + col] : 0;
  }

  /** Damage stage: 0 = pristine, 1..4 = increasingly cracked (quarters of lost HP). */
  crackStage(col: number, row: number): number {
    if (!this.inBounds(col, row) || this.isOpen(col, row)) return 0;
    const lost = 1 - this.hpAt(col, row) / this.maxHpAt(col, row);
    if (lost <= 0) return 0;
    // (0, 1/4] -> 1 ... above 3/4 -> 4; the epsilon absorbs float error at the boundaries
    return Math.min(4, 1 + Math.floor(lost * 4 - 1e-9));
  }

  private touched(i: number): void {
    this.version++;
    if (this.changes.length < MAX_CHANGES) this.changes.push(i);
    else this.changesLost = true;
  }

  /**
   * Applies damage to a cell. Ignores open space, unbreakable tiles, pooled
   * tiles (slabs and the Heart: their damage goes into a shared pool, see
   * game/slabs.ts and game/heart.ts) and everything below a whole slab.
   */
  damage(col: number, row: number, amount: number): DamageResult {
    if (!this.inBounds(col, row) || amount <= 0 || row > this.lockedBelow) return NO_HIT;
    const i = row * this.cols + col;
    const tile = this.tiles[i];
    if (tile === Tile.Air || POOLED[tile] || !tileDef(tile).breakable) return NO_HIT;
    this.hp[i] -= amount;
    if (this.hp[i] > 0) return { hit: true, broken: false, tile };
    this.hp[i] = 0;
    this.tiles[i] = Tile.Air;
    this.tilesBroken++;
    if (row > this.deepestDug) this.deepestDug = row;
    this.touched(i);
    return { hit: true, broken: true, tile };
  }

  /**
   * Puts a tile into a cell at full HP, or empties it with Tile.Air. This is
   * how rock leaves a cell to fall and how rubble arrives; it is not digging,
   * so it does not count as a broken tile or as depth reached.
   */
  setTile(col: number, row: number, tile: TileId): void {
    if (!this.inBounds(col, row)) return;
    const i = row * this.cols + col;
    if (this.tiles[i] === tile) return;
    this.tiles[i] = tile;
    this.hp[i] = this.hpOf(tile, row);
    this.touched(i);
  }

  /** Changes the HP factor of loose tiles; rubble that already lies around keeps the share of HP it has left. */
  setLooseScale(scale: number): void {
    if (scale === this.looseScale) return;
    const old = this.looseScale;
    const n = Math.min(this.rows, this.deepestDug + 2) * this.cols;
    for (let i = 0; i < n; i++) {
      const tile = this.tiles[i];
      if (!LOOSE[tile]) continue;
      const row = Math.floor(i / this.cols);
      const hp = tileDef(tile).hp;
      // tile HP is rounded, so the new value is worked out again rather than multiplied
      const k = hp * this.rules.hp * this.rules.rubble;
      this.hp[i] = (this.hp[i] / tileHp(k * old, row)) * tileHp(k * scale, row);
    }
    this.looseScale = scale;
  }

  /**
   * Rich Veins for a biome: its ground below the dig front, still exactly as
   * generated, is generated again with larger veins. Deterministic, so a
   * loaded game regrows the same ground. Rows the player has already seen
   * (down to one below the dig front) keep what they had.
   */
  enrich(biome: number, bonus: number): void {
    if (this.richMask & (1 << biome)) return;
    this.richMask |= 1 << biome;
    const first = Math.max(this.deepestDug + 2, biome * BIOME_ROWS);
    const last = Math.min(this.rows - 1, (biome + 1) * BIOME_ROWS - 1);
    for (let r = first; r <= last; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = r * this.cols + c;
        const plain = generateTile(this.seed, c, r, 0, this.rules);
        if (this.tiles[i] !== plain || this.hp[i] !== this.hpOf(plain, r)) continue;
        const rich = generateTile(this.seed, c, r, bonus, this.rules);
        if (rich === plain) continue;
        this.tiles[i] = rich;
        this.hp[i] = this.hpOf(rich, r);
      }
    }
    this.version++;
  }

  /**
   * The grid down to just below the deepest dug row, run-length encoded as
   * (count, tile) byte pairs. Everything below that is still as generated.
   */
  encodeGrid(): { rows: number; data: Uint8Array } {
    const rows = Math.min(this.rows, this.deepestDug + 2);
    const n = rows * this.cols;
    const out: number[] = [];
    let i = 0;
    while (i < n) {
      const t = this.tiles[i];
      let run = 1;
      while (i + run < n && run < 255 && this.tiles[i + run] === t) run++;
      out.push(run, t);
      i += run;
    }
    return { rows, data: Uint8Array.from(out) };
  }

  /**
   * Restores the top `rows` rows from `encodeGrid` data. All tiles are at
   * full HP afterwards. Returns false when the data does not fit this world
   * or names a tile this version does not know.
   */
  decodeGrid(rows: number, data: Uint8Array): boolean {
    if (!Number.isInteger(rows) || rows < 0 || rows > this.rows || data.length % 2 !== 0) return false;
    const n = rows * this.cols;
    const tiles = new Uint8Array(n);
    let i = 0;
    for (let k = 0; k < data.length; k += 2) {
      const run = data[k];
      const t = data[k + 1];
      if (run === 0 || i + run > n) return false;
      try {
        tileDef(t);
      } catch {
        return false;
      }
      tiles.fill(t, i, i + run);
      i += run;
    }
    if (i !== n) return false;
    // casing only where a narrow shaft has it
    for (let j = 0; j < n; j++) {
      if (tiles[j] !== Tile.Wall) continue;
      const col = j % this.cols;
      if (!this.rules.narrow || (col !== 0 && col !== this.cols - 1)) return false;
    }
    this.tiles.set(tiles);
    // the save covers one row below the dig front: open cells there were never dug (the Heart's chamber)
    const scan = rows === this.rows ? n : Math.max(0, rows - 1) * this.cols;
    let deepest = -1;
    for (let j = 0; j < n; j++) {
      const row = Math.floor(j / this.cols);
      this.hp[j] = this.hpOf(tiles[j], row);
      if (j < scan && tiles[j] === Tile.Air) deepest = row;
    }
    this.deepestDug = Math.max(deepest, rows - 2);
    this.version++;
    this.changesLost = true;
    return true;
  }

  /** Which cells are open, one bit per cell, row-major (the version 1 save format). */
  dugBits(rows = this.rows): Uint8Array {
    const n = this.cols * Math.min(rows, this.rows);
    const bits = new Uint8Array(Math.ceil(n / 8));
    for (let i = 0; i < n; i++) if (this.tiles[i] === Tile.Air) bits[i >> 3] |= 1 << (i & 7);
    return bits;
  }

  /**
   * Opens every cell marked in `bits` (from `dugBits` of a world with `rows`
   * rows: older worlds were shallower). Returns false when the data does not
   * belong to a world of that size.
   */
  applyDug(bits: Uint8Array, rows = this.rows): boolean {
    if (!Number.isInteger(rows) || rows < 0 || rows > this.rows) return false;
    const n = this.cols * rows;
    if (bits.length !== Math.ceil(n / 8)) return false;
    for (let i = 0; i < n; i++) {
      if ((bits[i >> 3] & (1 << (i & 7))) === 0 || this.tiles[i] === Tile.Air) continue;
      this.tiles[i] = Tile.Air;
      this.hp[i] = 0;
      const row = Math.floor(i / this.cols);
      if (row > this.deepestDug) this.deepestDug = row;
    }
    this.version++;
    this.changesLost = true;
    return true;
  }
}
