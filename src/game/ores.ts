import { Mat, type MatId } from '../art/materials';
import { ORE_LOOKS, type OreLook } from '../art/ore';

export const Ore = { None: 0, Coal: 1, Copper: 2, Iron: 3, Silver: 4, Amber: 5, Gold: 6, Amethyst: 7, Sapphire: 8 } as const;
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
  { ...ORE_LOOKS[Ore.Coal], key: 'coal', biome: 0, rare: false, value: 3, host: Mat.Soil },
  { ...ORE_LOOKS[Ore.Copper], key: 'copper', biome: 0, rare: true, value: 15, host: Mat.Soil },
  { ...ORE_LOOKS[Ore.Iron], key: 'iron', biome: 1, rare: false, value: 36, host: Mat.Rock },
  { ...ORE_LOOKS[Ore.Silver], key: 'silver', biome: 1, rare: true, value: 180, host: Mat.Rock },
  { ...ORE_LOOKS[Ore.Amber], key: 'amber', biome: 2, rare: false, value: 432, host: Mat.Sandstone },
  { ...ORE_LOOKS[Ore.Gold], key: 'gold', biome: 2, rare: true, value: 2160, host: Mat.Sandstone },
  { ...ORE_LOOKS[Ore.Amethyst], key: 'amethyst', biome: 3, rare: false, value: 5184, host: Mat.Indigo },
  { ...ORE_LOOKS[Ore.Sapphire], key: 'sapphire', biome: 3, rare: true, value: 25920, host: Mat.Indigo },
];

export function oreDef(id: OreId): OreDef {
  return ORES[id] ?? ORES[0];
}

/** The common and the rare ore of a biome. Biomes without art yet (milestone 6) borrow Stone's. */
export function oresOfBiome(biome: number): readonly [OreId, OreId] {
  if (biome === 0) return [Ore.Coal, Ore.Copper];
  if (biome === 2) return [Ore.Amber, Ore.Gold];
  if (biome === 3) return [Ore.Amethyst, Ore.Sapphire];
  return [Ore.Iron, Ore.Silver];
}
