import { Mat, type MatId } from '../art/materials';

/** Tile ids are stored one byte per cell. 0 is always open space. */
export const Tile = {
  Air: 0,
  Grass: 1,
  Dirt: 2,
  Rock: 3,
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
}

const DEFS: TileDef[] = [
  { id: Tile.Air, name: 'Air', material: Mat.Soil, hp: 0, breakable: false },
  { id: Tile.Grass, name: 'Grass', material: Mat.Soil, hp: 1, breakable: true },
  { id: Tile.Dirt, name: 'Dirt', material: Mat.Soil, hp: 1, breakable: true },
  { id: Tile.Rock, name: 'Rock', material: Mat.Rock, hp: 2.5, breakable: true },
  { id: Tile.Wall, name: 'Casing', material: Mat.Rock, hp: Infinity, breakable: false },
];

const BY_ID = new Map<TileId, TileDef>(DEFS.map((d) => [d.id, d]));

export const TILE_DEFS: ReadonlyArray<TileDef> = DEFS;

export function tileDef(id: TileId): TileDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown tile id ${id}`);
  return def;
}
