import { Mat, type MatId } from '../art/materials';
import { Ore, type OreId } from './ores';

/** Tile ids are stored one byte per cell. 0 is always open space. */
export const Tile = {
  Air: 0,
  Grass: 1,
  Dirt: 2,
  Rock: 3,
  Coal: 10,
  Copper: 11,
  Iron: 12,
  Silver: 13,
  /** Indestructible: the shaft casing and everything outside the world. */
  Wall: 255,
} as const;

export type TileId = number;

export interface TileDef {
  id: TileId;
  name: string;
  /** Which procedural material draws this tile. */
  material: MatId;
  /** Material hardness: multiplies the depth-based HP. */
  hp: number;
  breakable: boolean;
  /** The ore embedded in this tile, or Ore.None. */
  ore: OreId;
}

const DEFS: TileDef[] = [
  { id: Tile.Air, name: 'Air', material: Mat.Soil, hp: 0, breakable: false, ore: Ore.None },
  { id: Tile.Grass, name: 'Grass', material: Mat.Soil, hp: 1, breakable: true, ore: Ore.None },
  { id: Tile.Dirt, name: 'Dirt', material: Mat.Soil, hp: 1, breakable: true, ore: Ore.None },
  { id: Tile.Rock, name: 'Rock', material: Mat.Rock, hp: 2.5, breakable: true, ore: Ore.None },
  { id: Tile.Coal, name: 'Coal', material: Mat.Soil, hp: 1.5, breakable: true, ore: Ore.Coal },
  { id: Tile.Copper, name: 'Copper', material: Mat.Soil, hp: 1.5, breakable: true, ore: Ore.Copper },
  { id: Tile.Iron, name: 'Iron', material: Mat.Rock, hp: 3.75, breakable: true, ore: Ore.Iron },
  { id: Tile.Silver, name: 'Silver', material: Mat.Rock, hp: 3.75, breakable: true, ore: Ore.Silver },
  { id: Tile.Wall, name: 'Casing', material: Mat.Rock, hp: Infinity, breakable: false, ore: Ore.None },
];

/** The tile that carries each ore. */
export const ORE_TILE: Readonly<Record<OreId, TileId>> = {
  [Ore.Coal]: Tile.Coal,
  [Ore.Copper]: Tile.Copper,
  [Ore.Iron]: Tile.Iron,
  [Ore.Silver]: Tile.Silver,
};

const BY_ID = new Map<TileId, TileDef>(DEFS.map((d) => [d.id, d]));

export const TILE_DEFS: ReadonlyArray<TileDef> = DEFS;

export function tileDef(id: TileId): TileDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown tile id ${id}`);
  return def;
}
