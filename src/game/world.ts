import { WORLD_COLS, WORLD_ROWS } from '../config';
import { tileHp } from './balance';
import { Tile, tileDef, type TileId } from './tiles';
import { generateTile } from './worldgen';

export interface DamageResult {
  /** The tile took damage. */
  hit: boolean;
  /** The tile was destroyed by this hit. */
  broken: boolean;
  /** What the tile was before the hit. */
  tile: TileId;
}

const NO_HIT: DamageResult = { hit: false, broken: false, tile: Tile.Air };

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

  constructor(
    readonly seed: number,
    readonly cols: number = WORLD_COLS,
    readonly rows: number = WORLD_ROWS,
  ) {
    this.tiles = new Uint8Array(cols * rows);
    this.hp = new Float64Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = generateTile(seed, c, r);
        const i = r * cols + c;
        this.tiles[i] = t;
        this.hp[i] = t === Tile.Air ? 0 : tileHp(tileDef(t).hp, r);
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

  /** Full HP of the tile at a cell (0 for open space). */
  maxHpAt(col: number, row: number): number {
    const t = this.tileAt(col, row);
    return t === Tile.Air ? 0 : tileHp(tileDef(t).hp, row);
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

  /** Applies damage to a cell. Ignores open space and unbreakable tiles. */
  damage(col: number, row: number, amount: number): DamageResult {
    if (!this.inBounds(col, row) || amount <= 0) return NO_HIT;
    const i = row * this.cols + col;
    const tile = this.tiles[i];
    if (tile === Tile.Air || !tileDef(tile).breakable) return NO_HIT;
    this.hp[i] -= amount;
    if (this.hp[i] > 0) return { hit: true, broken: false, tile };
    this.hp[i] = 0;
    this.tiles[i] = Tile.Air;
    this.tilesBroken++;
    if (row > this.deepestDug) this.deepestDug = row;
    return { hit: true, broken: true, tile };
  }

  /** Which cells are open, one bit per cell, row-major (for saving). */
  dugBits(): Uint8Array {
    const n = this.cols * this.rows;
    const bits = new Uint8Array(Math.ceil(n / 8));
    for (let i = 0; i < n; i++) if (this.tiles[i] === Tile.Air) bits[i >> 3] |= 1 << (i & 7);
    return bits;
  }

  /**
   * Opens every cell marked in `bits` (from `dugBits`). Returns false when
   * the data does not belong to a world of this size.
   */
  applyDug(bits: Uint8Array): boolean {
    const n = this.cols * this.rows;
    if (bits.length !== Math.ceil(n / 8)) return false;
    for (let i = 0; i < n; i++) {
      if ((bits[i >> 3] & (1 << (i & 7))) === 0 || this.tiles[i] === Tile.Air) continue;
      this.tiles[i] = Tile.Air;
      this.hp[i] = 0;
      const row = Math.floor(i / this.cols);
      if (row > this.deepestDug) this.deepestDug = row;
    }
    return true;
  }
}
