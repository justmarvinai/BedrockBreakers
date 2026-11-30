import { BIOME_ROWS } from '../config';
import { CACHE_CASH, CACHE_CORES, FIND_RARITY_WEIGHTS, GEODE_GEMS } from './balance';

/** How good a find is. Every rarity has its own color, beam and sound. */
export const Rarity = { Common: 0, Rare: 1, Epic: 2, Legendary: 3 } as const;
export type RarityId = (typeof Rarity)[keyof typeof Rarity];
export const RARITY_KEYS = ['common', 'rare', 'epic', 'legendary'] as const;

/**
 * Rolls a rarity by the weights in FIND_RARITY_WEIGHTS, never below
 * `floor`. `twice` rolls two and keeps the better (Lucky Crack).
 */
export function rollRarity(random: () => number, floor = 0, twice = false): RarityId {
  const one = (): number => {
    let total = 0;
    for (let r = floor; r < FIND_RARITY_WEIGHTS.length; r++) total += FIND_RARITY_WEIGHTS[r];
    let x = random() * total;
    for (let r = floor; r < FIND_RARITY_WEIGHTS.length; r++) {
      x -= FIND_RARITY_WEIGHTS[r];
      if (x < 0) return r;
    }
    return FIND_RARITY_WEIGHTS.length - 1;
  };
  const a = one();
  return (twice ? Math.max(a, one()) : a) as RarityId;
}

/** Cash in a cache, in tiles' worth of the biome's common ore. */
export function cacheTiles(rarity: RarityId): number {
  return CACHE_CASH[rarity];
}

/** Plate Cores in a cache. */
export function cacheCores(rarity: RarityId): number {
  return CACHE_CORES[rarity];
}

/** Gems a geode bursts into, before Geode Cracker. */
export function geodeGems(rarity: RarityId): number {
  return GEODE_GEMS[rarity];
}

// ------------------------------------------------------------ fossils

/** A fossil collection: one set per half of the Fossil Beds. */
export interface FossilSet {
  /** Stable id: its name is `set.<id>` in the string table. */
  id: string;
  /** Stable ids of its pieces: `fossil.<id>` and `fossil.<id>.text` in the string table. */
  pieces: readonly string[];
}

export const FOSSIL_SETS: readonly FossilSet[] = [
  { id: 'seaFloor', pieces: ['ammonite', 'trilobite', 'crinoid', 'sharkTooth'] },
  { id: 'thunderLizard', pieces: ['skull', 'claw', 'vertebra', 'rib', 'femur', 'egg'] },
];

export const FOSSIL_IDS: readonly string[] = FOSSIL_SETS.flatMap((s) => s.pieces);

/**
 * The piece a fossil tile holds: shells from the sea floor in the upper
 * half of the Fossil Beds, the bones of a thunder lizard below. Decided by
 * the cell, so a world's fossils are fixed by its seed.
 */
export function fossilPiece(hash: number, row: number): string {
  const set = FOSSIL_SETS[row % BIOME_ROWS < BIOME_ROWS / 2 ? 0 : 1];
  return set.pieces[hash % set.pieces.length];
}

export function fossilSetOf(piece: string): FossilSet {
  return FOSSIL_SETS.find((s) => s.pieces.includes(piece)) ?? FOSSIL_SETS[0];
}
