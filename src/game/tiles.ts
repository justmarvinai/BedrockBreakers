import { Find } from '../art/finds';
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
  /** The bulk rock of the Fossil Beds and of the Crystal Caves. */
  Sandstone: 6,
  Indigo: 7,
  Coal: 10,
  Copper: 11,
  Iron: 12,
  Silver: 13,
  Amber: 14,
  Gold: 15,
  Amethyst: 16,
  Sapphire: 17,
  /** Rubble: what a cave-in leaves behind. Loose, soft, keeps the ore of the rock it was. */
  RubbleSoil: 20,
  RubbleCoal: 21,
  RubbleCopper: 22,
  RubbleRock: 23,
  RubbleIron: 24,
  RubbleSilver: 25,
  RubbleSandstone: 26,
  RubbleAmber: 27,
  RubbleGold: 28,
  RubbleIndigo: 29,
  RubbleAmethyst: 30,
  RubbleSapphire: 31,
  /** Finds: a buried chest, a geode, a fossil, a crystal cluster. */
  Cache: 40,
  Geode: 41,
  Fossil: 42,
  Crystal: 43,
  /** The slab at the bottom of each biome: one shared HP pool, never falls (game/slabs.ts). */
  SlabHardpan: 50,
  SlabGranite: 51,
  SlabBone: 52,
  SlabMirror: 53,
  SlabBasalt: 54,
  SlabSealed: 55,
  SlabBedrock: 56,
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
  /** A find (chest, geode, fossil, crystal) and which kind; Find.None for plain ground. */
  find: number;
  /** The biome whose slab this tile belongs to, or -1. */
  slab: number;
  /** Factor on the chance to shatter when it falls (brittle rock shatters more). */
  brittle: number;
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
  [Tile.Sandstone, 'Sandstone', Mat.Sandstone, 2.5, Ore.None, Tile.RubbleSandstone],
  [Tile.Amber, 'Amber', Mat.Sandstone, 3.75, Ore.Amber, Tile.RubbleAmber],
  [Tile.Gold, 'Gold', Mat.Sandstone, 3.75, Ore.Gold, Tile.RubbleGold],
  [Tile.Indigo, 'Indigo rock', Mat.Indigo, 2.5, Ore.None, Tile.RubbleIndigo],
  [Tile.Amethyst, 'Amethyst', Mat.Indigo, 3.75, Ore.Amethyst, Tile.RubbleAmethyst],
  [Tile.Sapphire, 'Sapphire', Mat.Indigo, 3.75, Ore.Sapphire, Tile.RubbleSapphire],
];

// id, name, material, hardness, find, rubble it leaves (a find that falls always cracks open instead)
const FINDS: [TileId, string, MatId, number, number, TileId][] = [
  [Tile.Cache, 'Buried cache', Mat.Soil, 2, Find.Cache, Tile.RubbleSoil],
  [Tile.Geode, 'Geode', Mat.Rock, 5, Find.Geode, Tile.RubbleRock],
  [Tile.Fossil, 'Fossil', Mat.Sandstone, 3, Find.Fossil, Tile.RubbleSandstone],
  [Tile.Crystal, 'Crystal cluster', Mat.Indigo, 3, Find.Crystal, Tile.RubbleIndigo],
];

// id, name, material, biome, rubble its unbroken part leaves when it breaks
const SLABS: [TileId, string, MatId, number, TileId][] = [
  [Tile.SlabHardpan, 'Hardpan', Mat.Hardpan, 0, Tile.RubbleSoil],
  [Tile.SlabGranite, 'Granite Shelf', Mat.Granite, 1, Tile.RubbleRock],
  [Tile.SlabBone, 'Bone Plate', Mat.Bone, 2, Tile.RubbleSandstone],
  [Tile.SlabMirror, 'Mirror Plate', Mat.Mirror, 3, Tile.RubbleIndigo],
  [Tile.SlabBasalt, 'Basalt Cap', Mat.Basalt, 4, Tile.RubbleRock],
  [Tile.SlabSealed, 'Sealed Floor', Mat.Basalt, 5, Tile.RubbleRock],
  [Tile.SlabBedrock, 'The Bedrock', Mat.Basalt, 6, Tile.RubbleRock],
];

/** The slab tile of each biome, by biome index. */
export const SLAB_TILES: readonly TileId[] = SLABS.map((s) => s[0]);

// id, name, material, hardness of the rock it came from, ore
const RUBBLE: [TileId, string, MatId, number, OreId][] = [
  [Tile.RubbleSoil, 'Loose earth', Mat.SoilRubble, 1, Ore.None],
  [Tile.RubbleCoal, 'Loose earth with coal', Mat.SoilRubble, 1.5, Ore.Coal],
  [Tile.RubbleCopper, 'Loose earth with copper', Mat.SoilRubble, 1.5, Ore.Copper],
  [Tile.RubbleRock, 'Rubble', Mat.Rubble, 2.5, Ore.None],
  [Tile.RubbleIron, 'Rubble with iron', Mat.Rubble, 3.75, Ore.Iron],
  [Tile.RubbleSilver, 'Rubble with silver', Mat.Rubble, 3.75, Ore.Silver],
  [Tile.RubbleSandstone, 'Sandstone rubble', Mat.SandstoneRubble, 2.5, Ore.None],
  [Tile.RubbleAmber, 'Sandstone rubble with amber', Mat.SandstoneRubble, 3.75, Ore.Amber],
  [Tile.RubbleGold, 'Sandstone rubble with gold', Mat.SandstoneRubble, 3.75, Ore.Gold],
  [Tile.RubbleIndigo, 'Indigo rubble', Mat.IndigoRubble, 2.5, Ore.None],
  [Tile.RubbleAmethyst, 'Indigo rubble with amethyst', Mat.IndigoRubble, 3.75, Ore.Amethyst],
  [Tile.RubbleSapphire, 'Indigo rubble with sapphire', Mat.IndigoRubble, 3.75, Ore.Sapphire],
];

/** Fossil Beds rock is brittle: it shatters twice as often when it falls. */
const BRITTLE = new Set<number>([Tile.Sandstone, Tile.Amber, Tile.Gold, Tile.Fossil]);

const plain = { find: Find.None, slab: -1, brittle: 1 };
const DEFS: TileDef[] = [
  { id: Tile.Air, name: 'Air', material: Mat.Soil, hp: 0, breakable: false, ore: Ore.None, loose: false, rubble: Tile.Air, ...plain },
  ...ROCKS.map(([id, name, material, hp, ore, rubble]) => ({
    id, name, material, hp, breakable: true, ore, loose: false, rubble, ...plain, brittle: BRITTLE.has(id) ? 2 : 1,
  })),
  ...RUBBLE.map(([id, name, material, hp, ore]) => ({
    id, name, material, hp: hp * RUBBLE_HP, breakable: true, ore, loose: true, rubble: id, ...plain,
  })),
  ...FINDS.map(([id, name, material, hp, find, rubble]) => ({
    id, name, material, hp, breakable: true, ore: Ore.None, loose: false, rubble, find, slab: -1, brittle: BRITTLE.has(id) ? 2 : 1,
  })),
  // a slab's own HP is never used: damage to it goes into the shared pool
  ...SLABS.map(([id, name, material, biome, rubble]) => ({
    id, name, material, hp: 1, breakable: true, ore: Ore.None, loose: false, rubble, find: Find.None, slab: biome, brittle: 1,
  })),
  { id: Tile.Wall, name: 'Casing', material: Mat.Rock, hp: Infinity, breakable: false, ore: Ore.None, loose: false, rubble: Tile.Wall, ...plain },
];

/** The tile that carries each ore. */
export const ORE_TILE: Readonly<Record<OreId, TileId>> = {
  [Ore.Coal]: Tile.Coal,
  [Ore.Copper]: Tile.Copper,
  [Ore.Iron]: Tile.Iron,
  [Ore.Silver]: Tile.Silver,
  [Ore.Amber]: Tile.Amber,
  [Ore.Gold]: Tile.Gold,
  [Ore.Amethyst]: Tile.Amethyst,
  [Ore.Sapphire]: Tile.Sapphire,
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
/** SLAB: 1 + the biome of the slab a tile belongs to (0 = not a slab). FIND: the kind of find. */
export const SLAB = new Uint8Array(256);
export const FIND = new Uint8Array(256);
for (const d of DEFS) {
  if (d.id === Tile.Air || d.id === Tile.Wall) continue;
  if (d.loose) LOOSE[d.id] = 1;
  else RIGID[d.id] = 1;
  if (d.slab >= 0) SLAB[d.id] = 1 + d.slab;
  FIND[d.id] = d.find;
}
