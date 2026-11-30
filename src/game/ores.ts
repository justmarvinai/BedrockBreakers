import { Mat, type MatId } from '../art/materials';
import { ORE_LOOKS, type OreLook } from '../art/ore';

export const Ore = { None: 0, Coal: 1, Copper: 2, Iron: 3, Silver: 4 } as const;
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
];

export function oreDef(id: OreId): OreDef {
  return ORES[id] ?? ORES[0];
}

/** The common and the rare ore of a biome. Biomes without art yet borrow Stone's. */
export function oresOfBiome(biome: number): readonly [OreId, OreId] {
  return biome === 0 ? [Ore.Coal, Ore.Copper] : [Ore.Iron, Ore.Silver];
}
