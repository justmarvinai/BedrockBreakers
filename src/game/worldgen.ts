import { BIOME_ROWS } from '../config';
import { hash2, valueNoise } from '../engine/rng';
import { ORE_COMMON_AT, ORE_RARE_AT, ORE_RICHER_BELOW } from './balance';
import { biomeForRow, biomeIndexForRow } from './biomes';
import { oresOfBiome } from './ores';
import { ORE_TILE, Tile, tileDef, type TileId } from './tiles';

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

/**
 * The tile that naturally exists at (col, row) for a seed. Pure and
 * deterministic: saves store only the seed and which cells were dug.
 *
 * Ore sits in blobby veins (smooth noise above a threshold): a common and a
 * rare ore per biome, a little richer in the lower half, and only inside the
 * kind of ground that hosts it.
 */
export function generateTile(seed: number, col: number, row: number): TileId {
  if (row === 0) return Tile.Grass;
  const base = ground(seed, col, row);
  const biome = biomeIndexForRow(row);
  const [common, rare] = oresOfBiome(biome);
  const host = tileDef(base).material;
  const deep = (row % BIOME_ROWS) / BIOME_ROWS; // 0 at the top of the biome, 1 at the bottom
  const richer = deep * ORE_RICHER_BELOW;

  const rareTile = ORE_TILE[rare];
  if (tileDef(rareTile).material === host && valueNoise(seed + 301 + biome * 7, col, row, 2.3) > ORE_RARE_AT - richer) {
    return rareTile;
  }
  const commonTile = ORE_TILE[common];
  if (tileDef(commonTile).material === host) {
    if (valueNoise(seed + 201 + biome * 7, col, row, 3.1) > ORE_COMMON_AT - richer) return commonTile;
    // a sure handful of coal right under the grass, so the first minute pays
    if (row >= 1 && row <= 4 && hash2(seed + 9, col, row) % 8 === 0) return commonTile;
  }
  return base;
}
