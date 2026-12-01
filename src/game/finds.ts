import { BIOME_ROWS } from '../config';
import { Find } from '../art/finds';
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

// ------------------------------------------------------- collections

/** A collection set: the museum's nine. */
export interface CollectionSet {
  /** Stable id: its name is `set.<id>` and its bonus `set.<id>.bonus` in the string table. */
  id: string;
  /** The kind of find that holds its pieces (art/finds.ts `Find`); Find.None: star diamond ore. */
  find: number;
  /** The biome its pieces come from (the museum's order). */
  biome: number;
  /** Stable ids of its pieces: `piece.<id>` and `piece.<id>.text` in the string table, `icon_piece_<id>`. */
  pieces: readonly string[];
}

export const COLLECTION_SETS: readonly CollectionSet[] = [
  { id: 'topsoilOddities', find: Find.Cache, biome: 0, pieces: ['oldCoin', 'pocketWatch', 'tinSoldier', 'lostKey'] },
  { id: 'minersKit', find: Find.Geode, biome: 1, pieces: ['carbideLamp', 'hardHat', 'canaryCage', 'oldPick'] },
  { id: 'seaFloor', find: Find.Fossil, biome: 2, pieces: ['ammonite', 'trilobite', 'crinoid', 'sharkTooth'] },
  { id: 'thunderLizard', find: Find.Fossil, biome: 2, pieces: ['skull', 'claw', 'vertebra', 'rib', 'femur', 'egg'] },
  { id: 'crystalGarden', find: Find.Crystal, biome: 3, pieces: ['twinQuartz', 'moonstone', 'prism', 'starCluster'] },
  { id: 'fireGlass', find: Find.Lava, biome: 4, pieces: ['obsidianMirror', 'emberGlass', 'magmaPearl', 'ashRose'] },
  { id: 'lostTablets', find: Find.Rune, biome: 5, pieces: ['sunTablet', 'moonTablet', 'starTablet', 'riverTablet', 'kingTablet'] },
  { id: 'royalRegalia', find: Find.Relic, biome: 5, pieces: ['crown', 'scepter', 'signet', 'chalice', 'mask'] },
  { id: 'heartOfTheWorld', find: Find.None, biome: 6, pieces: ['heartShard', 'pulseStone', 'worldRoot', 'firstLight'] },
];

/** The fossil sets: one per half of the Fossil Beds. */
export const FOSSIL_SETS: readonly CollectionSet[] = COLLECTION_SETS.filter((s) => s.find === Find.Fossil);

export const FOSSIL_IDS: readonly string[] = FOSSIL_SETS.flatMap((s) => s.pieces);
/** Every piece of every set. */
export const PIECE_IDS: readonly string[] = COLLECTION_SETS.flatMap((s) => s.pieces);

/**
 * The piece a fossil tile holds: shells from the sea floor in the upper
 * half of the Fossil Beds, the bones of a thunder lizard below. Decided by
 * the cell, so a world's fossils are fixed by its seed.
 */
export function fossilPiece(hash: number, row: number): string {
  const set = FOSSIL_SETS[row % BIOME_ROWS < BIOME_ROWS / 2 ? 0 : 1];
  return set.pieces[hash % set.pieces.length];
}

/**
 * The piece a rune stone or a relic chest holds: the first of its set the
 * collection lacks, so every one of them is news until the set is whole;
 * after that a piece by `hash` (which sells).
 */
export function nextPiece(find: number, owned: ReadonlyMap<string, number>, hash: number): string {
  const set = COLLECTION_SETS.find((s) => s.find === find) ?? COLLECTION_SETS[0];
  return nextPieceOf(set, owned, hash);
}

/** The first piece of `set` the collection lacks, else one by `hash`. */
export function nextPieceOf(set: CollectionSet, owned: ReadonlyMap<string, number>, hash: number): string {
  return set.pieces.find((id) => (owned.get(id) ?? 0) === 0) ?? set.pieces[hash % set.pieces.length];
}

export function collectionSet(id: string): CollectionSet {
  return COLLECTION_SETS.find((s) => s.id === id) ?? COLLECTION_SETS[0];
}

export function setOf(piece: string): CollectionSet {
  return COLLECTION_SETS.find((s) => s.pieces.includes(piece)) ?? COLLECTION_SETS[0];
}
