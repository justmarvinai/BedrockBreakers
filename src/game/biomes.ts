import { Mat, type MatId } from '../art/materials';
import { BIOME_LOOKS, type Color } from '../art/ramps';
import { BIOME_COUNT, BIOME_ROWS } from '../config';
import { Tile, type TileId } from './tiles';

export interface BiomeDef {
  id: string;
  name: string;
  /** Signature color: depth gauge, labels, banners. */
  color: Color;
  /** The bulk material of the biome. */
  baseTile: TileId;
  /** Material of the back wall behind dug-out tiles. */
  wall: MatId;
  /** False while the biome still borrows Stone art (until its milestone). */
  artReady: boolean;
}

const def = (i: number, id: string, name: string, baseTile: TileId, wall: MatId, artReady: boolean): BiomeDef => ({
  id,
  name,
  color: BIOME_LOOKS[i].key,
  baseTile,
  wall,
  artReady,
});

export const BIOMES: ReadonlyArray<BiomeDef> = [
  def(0, 'topsoil', 'Topsoil', Tile.Dirt, Mat.Soil, true),
  def(1, 'stone', 'Stone', Tile.Rock, Mat.Rock, true),
  def(2, 'fossil', 'Fossil Beds', Tile.Rock, Mat.Rock, false),
  def(3, 'crystal', 'Crystal Caves', Tile.Rock, Mat.Rock, false),
  def(4, 'magma', 'Magma', Tile.Rock, Mat.Rock, false),
  def(5, 'ruins', 'Ancient Ruins', Tile.Rock, Mat.Rock, false),
  def(6, 'core', 'Core', Tile.Rock, Mat.Rock, false),
];

/** Index of the biome a row belongs to (rows above ground count as biome 0). */
export function biomeIndexForRow(row: number): number {
  return Math.min(BIOME_COUNT - 1, Math.max(0, Math.floor(row / BIOME_ROWS)));
}

export function biomeForRow(row: number): BiomeDef {
  return BIOMES[biomeIndexForRow(row)];
}
