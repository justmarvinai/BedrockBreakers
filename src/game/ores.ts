import { Mat, type MatId } from '../art/materials';
import { ORE_LOOKS, type OreLook } from '../art/ore';
import { oreValue } from './balance';

export const Ore = {
  None: 0,
  Coal: 1,
  Copper: 2,
  Iron: 3,
  Silver: 4,
  Amber: 5,
  Gold: 6,
  Amethyst: 7,
  Sapphire: 8,
  Obsidian: 9,
  Ruby: 10,
  Jade: 11,
  SunGold: 12,
  CoreOre: 13,
  StarDiamond: 14,
} as const;
export type OreId = number;

/** An ore: how it looks (OreLook, defined with the art) plus what it is worth and where it lives. */
export interface OreDef extends OreLook {
  id: OreId;
  /** Stable id; its name is `ore.<key>` in the string table. */
  key: string;
  /** Index of the biome it belongs to. */
  biome: number;
  rare: boolean;
  /** Cash for one whole ore tile in its home biome, before upgrades. */
  value: number;
  /** The ground it is found in. */
  host: MatId;
}

export const ORES: readonly OreDef[] = [
  { ...ORE_LOOKS[Ore.None], key: '', biome: 0, rare: false, value: 0, host: Mat.Soil },
  { ...ORE_LOOKS[Ore.Coal], key: 'coal', biome: 0, rare: false, value: oreValue(0, false), host: Mat.Soil },
  { ...ORE_LOOKS[Ore.Copper], key: 'copper', biome: 0, rare: true, value: oreValue(0, true), host: Mat.Soil },
  { ...ORE_LOOKS[Ore.Iron], key: 'iron', biome: 1, rare: false, value: oreValue(1, false), host: Mat.Rock },
  { ...ORE_LOOKS[Ore.Silver], key: 'silver', biome: 1, rare: true, value: oreValue(1, true), host: Mat.Rock },
  { ...ORE_LOOKS[Ore.Amber], key: 'amber', biome: 2, rare: false, value: oreValue(2, false), host: Mat.Sandstone },
  { ...ORE_LOOKS[Ore.Gold], key: 'gold', biome: 2, rare: true, value: oreValue(2, true), host: Mat.Sandstone },
  { ...ORE_LOOKS[Ore.Amethyst], key: 'amethyst', biome: 3, rare: false, value: oreValue(3, false), host: Mat.Indigo },
  { ...ORE_LOOKS[Ore.Sapphire], key: 'sapphire', biome: 3, rare: true, value: oreValue(3, true), host: Mat.Indigo },
  { ...ORE_LOOKS[Ore.Obsidian], key: 'obsidian', biome: 4, rare: false, value: oreValue(4, false), host: Mat.Magma },
  { ...ORE_LOOKS[Ore.Ruby], key: 'ruby', biome: 4, rare: true, value: oreValue(4, true), host: Mat.Magma },
  { ...ORE_LOOKS[Ore.Jade], key: 'jade', biome: 5, rare: false, value: oreValue(5, false), host: Mat.Ruin },
  { ...ORE_LOOKS[Ore.SunGold], key: 'sunGold', biome: 5, rare: true, value: oreValue(5, true), host: Mat.Ruin },
  { ...ORE_LOOKS[Ore.CoreOre], key: 'coreOre', biome: 6, rare: false, value: oreValue(6, false), host: Mat.Core },
  { ...ORE_LOOKS[Ore.StarDiamond], key: 'starDiamond', biome: 6, rare: true, value: oreValue(6, true), host: Mat.Core },
];

export function oreDef(id: OreId): OreDef {
  return ORES[id] ?? ORES[0];
}

const BIOME_ORES: readonly (readonly [OreId, OreId])[] = [
  [Ore.Coal, Ore.Copper],
  [Ore.Iron, Ore.Silver],
  [Ore.Amber, Ore.Gold],
  [Ore.Amethyst, Ore.Sapphire],
  [Ore.Obsidian, Ore.Ruby],
  [Ore.Jade, Ore.SunGold],
  [Ore.CoreOre, Ore.StarDiamond],
];

/** The common and the rare ore of a biome. */
export function oresOfBiome(biome: number): readonly [OreId, OreId] {
  return BIOME_ORES[Math.max(0, Math.min(BIOME_ORES.length - 1, biome))];
}
