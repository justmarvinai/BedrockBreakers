import { BIOME_ROWS, SLAB_ROWS, WORLD_COLS, WORLD_ROWS } from '../config';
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
    // keep clear of the biome border and of the slab that will end each biome
    if (inBiome >= 3 && inBiome < BIOME_ROWS - SLAB_ROWS - 3) {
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
  return row >= 0 && row < WORLD_ROWS && row % BIOME_ROWS >= BIOME_ROWS - SLAB_ROWS;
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
function findTile(seed: number, col: number, row: number, biome: number, base: TileId): TileId {
  const inBiome = row % BIOME_ROWS;
  if (inBiome < FIND_MARGIN_ROWS || inBiome >= BIOME_ROWS - SLAB_ROWS - FIND_MARGIN_ROWS) return 0;
  switch (biome) {
    case 0:
      return row >= CACHE_FIRST_ROW && base === Tile.Dirt && hash2(seed + 501, col, row) % CACHE_EVERY === 0 ? Tile.Cache : 0;
    case 1:
      return base === Tile.Rock && hash2(seed + 511, col, row) % GEODE_EVERY === 0 ? Tile.Geode : 0;
    case 2:
      return base === Tile.Sandstone && hash2(seed + 521, col, row) % FOSSIL_EVERY === 0 ? Tile.Fossil : 0;
    case 3: {
      // one chance per block of 4 x 5 cells, at a place of its own: the light is spread over the biome
      const bx = Math.floor(col / 4);
      const by = Math.floor(row / 5);
      const h = hash2(seed + 541, bx, by);
      if ((h % 1000) / 1000 >= CRYSTAL_BLOCK_CHANCE) return 0;
      return col === bx * 4 + ((h >>> 10) & 3) && row === by * 5 + ((h >>> 12) % 5) ? Tile.Crystal : 0;
    }
    default:
      return 0;
  }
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
export function generateTile(seed: number, col: number, row: number, rich = 0): TileId {
  if (row === 0) return Tile.Grass;
  const biome = biomeIndexForRow(row);
  if (isSlabRow(row)) return BIOMES[biome].slabTile;
  const seamRows = seams(seed);
  if (row < WORLD_ROWS && inSeam(seamRows[row], col)) return biome === 0 ? Tile.Sand : Tile.Shale;

  const base = ground(seed, col, row);
  const find = findTile(seed, col, row, biome, base);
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
    valueNoise(seed + 301 + biome * 7, col, row, 2.3) > ORE_RARE_AT - richer - (overSeam + rich) * 0.5
  ) {
    return rareTile;
  }
  const commonTile = ORE_TILE[common];
  if (tileDef(commonTile).material === host) {
    if (valueNoise(seed + 201 + biome * 7, col, row, 3.1) > ORE_COMMON_AT - richer - overSeam - rich) return commonTile;
    // a sure handful of coal right under the grass, so the first minute pays
    if (row >= 1 && row <= 4 && hash2(seed + 9, col, row) % 8 === 0) return commonTile;
  }
  return base;
}
