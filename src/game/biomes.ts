import { Mat, type MatId } from '../art/materials';
import { BIOME_LOOKS, type Color } from '../art/ramps';
import { BIOME_COUNT, BIOME_ROWS } from '../config';
import { SLAB_TILES, Tile, type TileId } from './tiles';

export interface BiomeDef {
  /** Stable id; its name is `biome.<id>` in the string table. */
  id: string;
  /** Signature color: depth gauge, labels, banners. */
  color: Color;
  /** The bulk material of the biome. */
  baseTile: TileId;
  /** Material of the back wall behind dug-out tiles. */
  wall: MatId;
  /** False while the biome still borrows Stone art (until its milestone). */
  artReady: boolean;
  /** The slab that ends the biome. */
  slabTile: TileId;
}

const def = (i: number, id: string, baseTile: TileId, wall: MatId, artReady: boolean): BiomeDef => ({
  id,
  color: BIOME_LOOKS[i].key,
  baseTile,
  wall,
  artReady,
  slabTile: SLAB_TILES[i],
});

export const BIOMES: ReadonlyArray<BiomeDef> = [
  def(0, 'topsoil', Tile.Dirt, Mat.Soil, true),
  def(1, 'stone', Tile.Rock, Mat.Rock, true),
  def(2, 'fossil', Tile.Sandstone, Mat.Sandstone, true),
  def(3, 'crystal', Tile.Indigo, Mat.Indigo, true),
  def(4, 'magma', Tile.Magma, Mat.Magma, true),
  def(5, 'ruins', Tile.Ruin, Mat.Ruin, true),
  def(6, 'core', Tile.Core, Mat.Core, true),
];

/** Biome indices, top to bottom. */
export const Biome = { Topsoil: 0, Stone: 1, Fossil: 2, Crystal: 3, Magma: 4, Ruins: 5, Core: 6 } as const;

/** Index of the biome a row belongs to (rows above ground count as biome 0). */
export function biomeIndexForRow(row: number): number {
  return Math.min(BIOME_COUNT - 1, Math.max(0, Math.floor(row / BIOME_ROWS)));
}

export function biomeForRow(row: number): BiomeDef {
  return BIOMES[biomeIndexForRow(row)];
}
