import { valueNoise } from '../engine/rng';
import { biomeForRow, biomeIndexForRow } from './biomes';
import { Tile, type TileId } from './tiles';

/**
 * The tile that naturally exists at (col, row) for a seed. Pure and
 * deterministic: saves store only the seed and which cells were dug.
 */
export function generateTile(seed: number, col: number, row: number): TileId {
  if (row === 0) return Tile.Grass;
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
