import type { SpriteName } from '../sprites';

/** Tile ids are stored one byte per cell. 0 is always open space. */
export const Tile = {
  Air: 0,
  Grass: 1,
  Dirt: 2,
  Rock: 3,
  /** Indestructible shaft wall: everything outside the world bounds. */
  Wall: 255,
} as const;

export type TileId = number;

export interface TileDef {
  id: TileId;
  name: string;
  /**
   * 3-4 sprite variants; the world picks one per cell with a seeded hash.
   * A name may repeat to make that variant more common.
   */
  variants: SpriteName[];
  /** Material hardness: multiplies the depth-based HP. */
  hp: number;
  breakable: boolean;
}

const DEFS: TileDef[] = [
  { id: Tile.Air, name: 'Air', variants: [], hp: 0, breakable: false },
  { id: Tile.Grass, name: 'Grass', variants: ['grass_0', 'grass_1', 'grass_2'], hp: 1, breakable: true },
  { id: Tile.Dirt, name: 'Dirt', variants: ['dirt_0', 'dirt_1', 'dirt_3', 'dirt_0', 'dirt_1', 'dirt_3', 'dirt_2'], hp: 1, breakable: true },
  { id: Tile.Rock, name: 'Rock', variants: ['rock_0', 'rock_1', 'rock_2', 'rock_3'], hp: 2.5, breakable: true },
  { id: Tile.Wall, name: 'Shaft wall', variants: ['wall_0', 'wall_0', 'wall_1', 'wall_2'], hp: Infinity, breakable: false },
];

const BY_ID = new Map<TileId, TileDef>(DEFS.map((d) => [d.id, d]));

export const TILE_DEFS: ReadonlyArray<TileDef> = DEFS;

export function tileDef(id: TileId): TileDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown tile id ${id}`);
  return def;
}
