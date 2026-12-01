import { ABYSS_TOP, BIOME_ROWS, HEART_TOP, MAIN_ROWS, SLAB_ROWS, WORLD_COLS, WORLD_ROWS } from '../config';
import { hash2, valueNoise } from '../engine/rng';
import {
  CACHE_EVERY,
  CACHE_FIRST_ROW,
  CRYSTAL_BLOCK_CHANCE,
  FIND_MARGIN_ROWS,
  FIRST_SEAM_ROW,
  FOSSIL_EVERY,
  GEODE_EVERY,
  ORE_COMMON_AT,
  ORE_RARE_AT,
  ORE_RICHER_BELOW,
  LAVA_POCKET_BLOCK,
  LAVA_POCKET_CHANCE,
  RELIC_CHANCE,
  RUIN_ARCH_CHANCE,
  RUIN_ROOM_CHANCE,
  RUNE_LOCK_COLS,
  RUNE_STONE_EVERY,
  SEAM_GAP_MIN,
  SEAM_GAP_SPREAD,
  SEAM_VEIN_BONUS,
  SEAM_VEIN_ROWS,
} from './balance';
import { BIOMES, biomeForRow, biomeIndexForRow } from './biomes';
import { oresOfBiome } from './ores';
import { ORE_TILE, Tile, tileDef, type TileId } from './tiles';

/** How far a seam reaches across the shaft. */
export const Seam = { None: 0, Full: 1, Left: 2, Right: 3 } as const;

/**
 * How a world is made beyond its seed. Shift cards and the tree's Mother
 * Lode change it; a world keeps the rules it was made with (they are saved
 * with the run, so a loaded world is made the same way).
 */
export interface WorldRules {
  /** Narrow Shaft: the outer column on each side is casing. */
  narrow: boolean;
  /** Finds come this many times as often. */
  finds: number;
  /** Added to how rich ore veins are (their thresholds go down by it); negative: leaner. */
  ore: number;
  /** Factor on every tile's HP; rubble's HP has a factor of its own on top. */
  hp: number;
  rubble: number;
  /** Factor on every slab's pool. */
  slab: number;
  /** The Heart lies in its chamber (not in worlds made after it was broken). */
  heart: boolean;
  /** Mother Lode: one giant vein of each biome's rare ore. */
  motherLode: boolean;
}

export const PLAIN_RULES: Readonly<WorldRules> = { narrow: false, finds: 1, ore: 0, hp: 1, rubble: 1, slab: 1, heart: true, motherLode: false };

/** The Heart's chamber: a cavern under a three-row ceiling, on a three-row floor. */
export const HEART_CHAMBER_TOP = HEART_TOP + 3;
const CHAMBER_TOP = HEART_CHAMBER_TOP;
const CHAMBER_ROWS = 6;
/** The Heart's tiles: two lobes on top, the point down on the floor, in the middle of the chamber. */
const HEART_MASK: readonly (readonly number[])[] = [
  [9, 10, 13, 14],
  [9, 10, 11, 12, 13, 14],
  [9, 10, 11, 12, 13, 14],
  [10, 11, 12, 13],
  [11, 12],
];
/** (col, row) of every tile of the Heart. */
export const HEART_CELLS: readonly (readonly [number, number])[] = HEART_MASK.flatMap((cols, k) => cols.map((c): [number, number] => [c, CHAMBER_TOP + 1 + k]));

/** The chamber at a cell: the Heart, open space, or -1 for ground as usual. */
function chamberAt(col: number, row: number, heart: boolean): number {
  if (row < CHAMBER_TOP || row >= CHAMBER_TOP + CHAMBER_ROWS) return -1;
  if (heart && HEART_MASK[row - CHAMBER_TOP - 1]?.includes(col)) return Tile.Heart;
  const dx = (col + 0.5 - WORLD_COLS / 2) / 9.6;
  const dy = (row + 0.5 - (CHAMBER_TOP + CHAMBER_ROWS / 2)) / 3.4;
  return dx * dx + dy * dy <= 1 ? Tile.Air : -1;
}

/** Mother Lode: is this cell in the giant vein of its biome (a wide oval somewhere in its middle)? */
function inMotherLode(seed: number, col: number, row: number, biome: number): boolean {
  if (row >= MAIN_ROWS) return false;
  const h = hash2(seed + 701, biome, 3);
  const cx = 3.5 + (h % 18);
  const cy = biome * BIOME_ROWS + 20.5 + ((h >>> 8) % 55);
  return Math.hypot((col + 0.5 - cx) / 1.5, row + 0.5 - cy) <= 3.2;
}

const seamCache = new Map<number, Uint8Array>();

/**
 * Soft seams: thin, weak layers every ten to sixteen meters. They are the
 * natural place to cut a block of rock loose, so they are what makes the
 * ground "invite" a cave-in. The first one is always at the same depth and
 * runs wall to wall: it is the one the tutorial points at.
 */
function seams(seed: number): Uint8Array {
  let rows = seamCache.get(seed);
  if (rows) return rows;
  rows = new Uint8Array(WORLD_ROWS);
  let row = FIRST_SEAM_ROW;
  let first = true;
  while (row < WORLD_ROWS) {
    const inBiome = row % BIOME_ROWS;
    // keep clear of the biome border, of the slab that will end each biome, and of the Heart's chamber
    const nearHeart = row >= HEART_TOP - 3 && row < ABYSS_TOP + 3;
    if (inBiome >= 3 && inBiome < BIOME_ROWS - SLAB_ROWS - 3 && !nearHeart) {
      const h = hash2(seed + 77, row, 5) % 10;
      rows[row] = first || h < 6 ? Seam.Full : h < 8 ? Seam.Left : Seam.Right;
      first = false;
    }
    row += SEAM_GAP_MIN + (hash2(seed + 78, row, 9) % SEAM_GAP_SPREAD);
  }
  if (seamCache.size > 8) seamCache.clear();
  seamCache.set(seed, rows);
  return rows;
}

/** The seam a row carries (Seam.None for most rows). */
export function seamAt(seed: number, row: number): number {
  return row >= 0 && row < WORLD_ROWS ? seams(seed)[row] : Seam.None;
}

function inSeam(kind: number, col: number): boolean {
  const mid = WORLD_COLS / 2;
  // half seams overlap the lift column, so they always connect to a central shaft
  return kind === Seam.Full || (kind === Seam.Left && col <= mid) || (kind === Seam.Right && col >= mid - 1);
}

/** The ground at a cell before ore is placed. */
function ground(seed: number, col: number, row: number): TileId {
  const biome = biomeIndexForRow(row);
  if (biome === 0) {
    // Topsoil: dirt, with rock patches that get more common towards the stone below.
    const rockiness = Math.max(0, (row - 12) / 88); // 0 at 12 m -> 1 at 100 m
    const n = valueNoise(seed + 101, col, row, 4);
    if (n > 0.9 - rockiness * 0.22) return Tile.Rock;
    return Tile.Dirt;
  }
  return biomeForRow(row).baseTile;
}

/** Is this row part of a slab? The last SLAB_ROWS rows of every biome are its slab. */
export function isSlabRow(row: number): boolean {
  return row >= 0 && row < MAIN_ROWS && row % BIOME_ROWS >= BIOME_ROWS - SLAB_ROWS;
}

/** First row of the slab that ends biome `biome`. */
export function slabTopRow(biome: number): number {
  return biome * BIOME_ROWS + BIOME_ROWS - SLAB_ROWS;
}

/**
 * A find, if the ground at this cell holds one: a buried cache in Topsoil
 * dirt, a geode in Stone, a fossil in the Fossil Beds, a crystal cluster in
 * the Crystal Caves. 0 for none. `base` is the ground the cell would be.
 */
function findTile(seed: number, col: number, row: number, biome: number, base: TileId, often = 1): TileId {
  const inBiome = row % BIOME_ROWS;
  if (row >= MAIN_ROWS || inBiome < FIND_MARGIN_ROWS || inBiome >= BIOME_ROWS - SLAB_ROWS - FIND_MARGIN_ROWS) return 0;
  // Shift cards make finds more (or less) common: one in N becomes one in N / often
  const every = (n: number): number => Math.max(1, Math.round(n / often));
  switch (biome) {
    case 0:
      return row >= CACHE_FIRST_ROW && base === Tile.Dirt && hash2(seed + 501, col, row) % every(CACHE_EVERY) === 0 ? Tile.Cache : 0;
    case 1:
      return base === Tile.Rock && hash2(seed + 511, col, row) % every(GEODE_EVERY) === 0 ? Tile.Geode : 0;
    case 2:
      return base === Tile.Sandstone && hash2(seed + 521, col, row) % every(FOSSIL_EVERY) === 0 ? Tile.Fossil : 0;
    case 3: {
      // one chance per block of 4 x 5 cells, at a place of its own: the light is spread over the biome
      const bx = Math.floor(col / 4);
      const by = Math.floor(row / 5);
      const h = hash2(seed + 541, bx, by);
      if ((h % 1000) / 1000 >= Math.min(0.95, CRYSTAL_BLOCK_CHANCE * often)) return 0;
      return col === bx * 4 + ((h >>> 10) & 3) && row === by * 5 + ((h >>> 12) % 5) ? Tile.Crystal : 0;
    }
    case 4: {
      // lava pockets: small round blobs, one chance per block
      const s = LAVA_POCKET_BLOCK;
      const bx = Math.floor(col / s);
      const by = Math.floor(row / s);
      const h = hash2(seed + 551, bx, by);
      if ((h % 1000) / 1000 >= Math.min(0.95, LAVA_POCKET_CHANCE * often)) return 0;
      const cx = bx * s + 1.5 + ((h >>> 10) % (s - 3));
      const cy = by * s + 1.5 + ((h >>> 14) % (s - 3));
      const radius = 0.75 + ((h >>> 18) & 3) * 0.35;
      return Math.hypot(col + 0.5 - cx, row + 0.5 - cy) <= radius ? Tile.LavaPocket : 0;
    }
    case 5:
      return base === Tile.Ruin && hash2(seed + 561, col, row) % every(RUNE_STONE_EVERY) === 0 ? Tile.RuneStone : 0;
    default:
      return 0;
  }
}

/** Rows of a Ruins block, and the columns of its two lanes beside the lift shaft. */
const RUIN_BLOCK_ROWS = 10;
const RUIN_LANES: readonly [number, number][] = [
  [0, 9],
  [14, 23],
];

/**
 * The built part of the Ruins: beside the lift shaft, a block of 10 x 10
 * cells may hold a room (masonry walls round a floor of rubble, a relic
 * chest on it, rune stones in the walls) or an arch (masonry pillars and an
 * arch stone span with a keystone in the middle, rubble under the span).
 * Returns 0 where nothing is built. Pure: one cell at a time.
 */
function ruinAt(seed: number, col: number, row: number): TileId {
  const inBiome = row % BIOME_ROWS;
  if (inBiome < FIND_MARGIN_ROWS + 1 || inBiome >= BIOME_ROWS - SLAB_ROWS - FIND_MARGIN_ROWS - 1) return 0;
  const lane = RUIN_LANES.findIndex(([a, b]) => col >= a && col <= b);
  if (lane < 0) return 0;
  const lc = col - RUIN_LANES[lane][0];
  const block = Math.floor((inBiome - FIND_MARGIN_ROWS - 1) / RUIN_BLOCK_ROWS);
  const lr = inBiome - FIND_MARGIN_ROWS - 1 - block * RUIN_BLOCK_ROWS;
  const h = hash2(seed + 601, lane, block);
  const roll = (h % 1000) / 1000;
  if (roll < RUIN_ROOM_CHANCE) {
    const w = 7 + ((h >>> 10) & 1);
    const ht = 6;
    const x = lc - ((h >>> 11) % (11 - w));
    const y = lr - ((h >>> 14) % (RUIN_BLOCK_ROWS - ht + 1));
    if (x < 0 || x >= w || y < 0 || y >= ht) return 0;
    const wall = x === 0 || x === w - 1 || y === 0 || y === ht - 1;
    if (wall) {
      // two rune stones in the side walls
      const r1 = 1 + ((h >>> 17) % (ht - 2));
      const r2 = 1 + ((h >>> 20) % (ht - 2));
      if ((x === 0 && y === r1) || (x === w - 1 && y === r2)) return Tile.RuneStone;
      return Tile.Masonry;
    }
    const relic = ((h >>> 23) % 1000) / 1000 < RELIC_CHANCE;
    if (relic && y === ht - 2 && x === 1 + ((h >>> 26) % (w - 2))) return Tile.Relic;
    return Tile.RubbleRuin;
  }
  if (roll < RUIN_ROOM_CHANCE + RUIN_ARCH_CHANCE) {
    const w = 7;
    const ht = 7;
    const x = lc - ((h >>> 11) % (11 - w));
    const y = lr - ((h >>> 14) % (RUIN_BLOCK_ROWS - ht + 1));
    if (x < 0 || x >= w || y < 0 || y >= ht) return 0;
    if (y === 0) return x === 3 ? Tile.Keystone : Tile.Arch;
    if (y === 1) return x <= 1 || x >= 5 ? Tile.Arch : Tile.RubbleRuin;
    return x === 0 || x === w - 1 ? Tile.Arch : Tile.RubbleRuin;
  }
  return 0;
}

/**
 * The tile that naturally exists at (col, row) for a seed. Pure and
 * deterministic.
 *
 * Ore sits in blobby veins (smooth noise above a threshold): a common and a
 * rare ore per biome, a little richer in the lower half and in the rows
 * right above a soft seam (the rock a seam cut brings down), and only inside
 * the kind of ground that hosts it. `rich` lowers the thresholds further
 * (Rich Veins): the same veins, grown larger.
 */
export function generateTile(seed: number, col: number, row: number, rich = 0, rules: Readonly<WorldRules> = PLAIN_RULES): TileId {
  // Narrow Shaft: casing where the outer columns were
  if (rules.narrow && (col === 0 || col === WORLD_COLS - 1)) return Tile.Wall;
  if (row === 0) return Tile.Grass;
  const biome = biomeIndexForRow(row);
  if (isSlabRow(row)) {
    // the Sealed Floor carries four rune locks in its top row
    if (biome === 5 && row === slabTopRow(5) && RUNE_LOCK_COLS.includes(col)) return Tile.RuneLock;
    return BIOMES[biome].slabTile;
  }
  if (row >= HEART_TOP && row < ABYSS_TOP) {
    const room = chamberAt(col, row, rules.heart);
    if (room >= 0) return room;
  }
  if (biome === 5) {
    const built = ruinAt(seed, col, row);
    if (built) return built;
  }
  if (rules.motherLode && inMotherLode(seed, col, row, biome)) return ORE_TILE[oresOfBiome(biome)[1]];
  const seamRows = seams(seed);
  if (row < WORLD_ROWS && inSeam(seamRows[row], col)) return biome === 0 ? Tile.Sand : Tile.Shale;

  const base = ground(seed, col, row);
  const find = findTile(seed, col, row, biome, base, rules.finds);
  if (find) return find;
  const [common, rare] = oresOfBiome(biome);
  const host = tileDef(base).material;
  const deep = (row % BIOME_ROWS) / BIOME_ROWS; // 0 at the top of the biome, 1 at the bottom
  const richer = deep * ORE_RICHER_BELOW;
  let overSeam = 0;
  for (let k = 1; k <= SEAM_VEIN_ROWS && row + k < WORLD_ROWS; k++) {
    if (inSeam(seamRows[row + k], col)) {
      overSeam = SEAM_VEIN_BONUS;
      break;
    }
  }

  const rareTile = ORE_TILE[rare];
  if (
    tileDef(rareTile).material === host &&
    valueNoise(seed + 301 + biome * 7, col, row, 2.3) > ORE_RARE_AT - richer - (overSeam + rich + rules.ore) * 0.5
  ) {
    return rareTile;
  }
  const commonTile = ORE_TILE[common];
  if (tileDef(commonTile).material === host) {
    if (valueNoise(seed + 201 + biome * 7, col, row, 3.1) > ORE_COMMON_AT - richer - overSeam - rich - rules.ore) return commonTile;
    // a sure handful of coal right under the grass, so the first minute pays
    if (row >= 1 && row <= 4 && hash2(seed + 9, col, row) % 8 === 0) return commonTile;
  }
  return base;
}
