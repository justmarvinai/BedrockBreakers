import { Mat, type MatId } from '../art/materials';
import { RUBBLE_HP } from './balance';
import { Ore, type OreId } from './ores';

/** Tile ids are stored one byte per cell. 0 is always open space. */
export const Tile = {
  Air: 0,
  Grass: 1,
  Dirt: 2,
  Rock: 3,
  /** Soft seams: thin layers that are quick to cut through. */
  Sand: 4,
  Shale: 5,
  Coal: 10,
  Copper: 11,
  Iron: 12,
  Silver: 13,
  /** Rubble: what a cave-in leaves behind. Loose, soft, keeps the ore of the rock it was. */
  RubbleSoil: 20,
  RubbleCoal: 21,
  RubbleCopper: 22,
  RubbleRock: 23,
  RubbleIron: 24,
  RubbleSilver: 25,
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
  /** Loose material (rubble): needs no support, falls and pours, never hangs. */
  loose: boolean;
  /** What this tile turns into when it comes down in a cave-in. */
  rubble: TileId;
}

type Row = [TileId, string, MatId, number, OreId, TileId];

// id, name, material, hardness, ore, rubble it leaves
const ROCKS: Row[] = [
  [Tile.Grass, 'Grass', Mat.Soil, 1, Ore.None, Tile.RubbleSoil],
  [Tile.Dirt, 'Dirt', Mat.Soil, 1, Ore.None, Tile.RubbleSoil],
  [Tile.Rock, 'Rock', Mat.Rock, 2.5, Ore.None, Tile.RubbleRock],
  [Tile.Sand, 'Sand seam', Mat.Sand, 0.35, Ore.None, Tile.RubbleSoil],
  [Tile.Shale, 'Shale seam', Mat.Shale, 0.9, Ore.None, Tile.RubbleRock],
  [Tile.Coal, 'Coal', Mat.Soil, 1.5, Ore.Coal, Tile.RubbleCoal],
  [Tile.Copper, 'Copper', Mat.Soil, 1.5, Ore.Copper, Tile.RubbleCopper],
  [Tile.Iron, 'Iron', Mat.Rock, 3.75, Ore.Iron, Tile.RubbleIron],
  [Tile.Silver, 'Silver', Mat.Rock, 3.75, Ore.Silver, Tile.RubbleSilver],
];

// id, name, material, hardness of the rock it came from, ore
const RUBBLE: [TileId, string, MatId, number, OreId][] = [
  [Tile.RubbleSoil, 'Loose earth', Mat.SoilRubble, 1, Ore.None],
  [Tile.RubbleCoal, 'Loose earth with coal', Mat.SoilRubble, 1.5, Ore.Coal],
  [Tile.RubbleCopper, 'Loose earth with copper', Mat.SoilRubble, 1.5, Ore.Copper],
  [Tile.RubbleRock, 'Rubble', Mat.Rubble, 2.5, Ore.None],
  [Tile.RubbleIron, 'Rubble with iron', Mat.Rubble, 3.75, Ore.Iron],
  [Tile.RubbleSilver, 'Rubble with silver', Mat.Rubble, 3.75, Ore.Silver],
];

const DEFS: TileDef[] = [
  { id: Tile.Air, name: 'Air', material: Mat.Soil, hp: 0, breakable: false, ore: Ore.None, loose: false, rubble: Tile.Air },
  ...ROCKS.map(([id, name, material, hp, ore, rubble]) => ({ id, name, material, hp, breakable: true, ore, loose: false, rubble })),
  ...RUBBLE.map(([id, name, material, hp, ore]) => ({ id, name, material, hp: hp * RUBBLE_HP, breakable: true, ore, loose: true, rubble: id })),
  { id: Tile.Wall, name: 'Casing', material: Mat.Rock, hp: Infinity, breakable: false, ore: Ore.None, loose: false, rubble: Tile.Wall },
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

/**
 * Lookup tables by tile id for the hot loops of the support and collapse code.
 * RIGID: solid rock that must be held up. LOOSE: rubble.
 */
export const RIGID = new Uint8Array(256);
export const LOOSE = new Uint8Array(256);
for (const d of DEFS) {
  if (d.id === Tile.Air || d.id === Tile.Wall) continue;
  if (d.loose) LOOSE[d.id] = 1;
  else RIGID[d.id] = 1;
}
