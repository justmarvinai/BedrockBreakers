import { BIOME_COUNT, BIOME_ROWS } from '../config';
import { C, type ColorIndex } from '../palette';
import type { SpriteName } from '../sprites';
import { Tile, type TileId } from './tiles';

export interface BiomeDef {
  id: string;
  name: string;
  /** Signature color: depth-meter segment, banner, HUD label. */
  color: ColorIndex;
  /** The bulk material of the biome. */
  baseTile: TileId;
  /** Back-wall sprites shown where tiles were dug out. */
  bg: SpriteName[];
  /** False while the biome still borrows placeholder art (until milestone 4). */
  artReady: boolean;
}

export const BIOMES: ReadonlyArray<BiomeDef> = [
  { id: 'topsoil', name: 'Topsoil', color: C.dirt, baseTile: Tile.Dirt, bg: ['bg_dirt_0', 'bg_dirt_1', 'bg_dirt_2'], artReady: true },
  { id: 'stone', name: 'Stone', color: C.steel, baseTile: Tile.Rock, bg: ['bg_rock_0', 'bg_rock_1', 'bg_rock_2'], artReady: true },
  { id: 'fossil', name: 'Fossil Beds', color: C.cream, baseTile: Tile.Rock, bg: ['bg_rock_0', 'bg_rock_1', 'bg_rock_2'], artReady: false },
  { id: 'crystal', name: 'Crystal Caves', color: C.cyan, baseTile: Tile.Rock, bg: ['bg_rock_0', 'bg_rock_1', 'bg_rock_2'], artReady: false },
  { id: 'magma', name: 'Magma', color: C.orange, baseTile: Tile.Rock, bg: ['bg_rock_0', 'bg_rock_1', 'bg_rock_2'], artReady: false },
  { id: 'ruins', name: 'Ancient Ruins', color: C.green, baseTile: Tile.Rock, bg: ['bg_rock_0', 'bg_rock_1', 'bg_rock_2'], artReady: false },
  { id: 'core', name: 'Core', color: C.hot, baseTile: Tile.Rock, bg: ['bg_rock_0', 'bg_rock_1', 'bg_rock_2'], artReady: false },
];

/** Index of the biome a row belongs to (rows above ground count as biome 0). */
export function biomeIndexForRow(row: number): number {
  return Math.min(BIOME_COUNT - 1, Math.max(0, Math.floor(row / BIOME_ROWS)));
}

export function biomeForRow(row: number): BiomeDef {
  return BIOMES[biomeIndexForRow(row)];
}
