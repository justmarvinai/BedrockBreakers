import {
  CRYSTAL_GARDEN_LIGHT,
  FIRE_GLASS_HEAT,
  HEART_SHARDS,
  MINERS_KIT_WINCH,
  ODDITIES_PICK,
  REGALIA_ORE,
  SEA_FLOOR_ORE,
  TABLETS_COLLAPSE,
  THUNDER_LIZARD_MOLES,
} from './balance';
import { COLLECTION_SETS, type CollectionSet } from './finds';

/**
 * The museum: nine sets of pieces found in the ground (fossils, rune
 * stones, relics, and a chance in caches, geodes, crystal clusters, lava
 * pockets and star diamond ore). A whole set gives its bonus; the Miner's
 * Kit counts piece by piece. The museum is meant to outlast a Tectonic
 * Shift (milestone 8): nothing here depends on the run.
 */

export type Collection = ReadonlyMap<string, number>;

export function owns(collection: Collection, piece: string): boolean {
  return (collection.get(piece) ?? 0) > 0;
}

/** Pieces of `set` in the collection. */
export function piecesOf(collection: Collection, set: CollectionSet): number {
  let n = 0;
  for (const id of set.pieces) if (owns(collection, id)) n++;
  return n;
}

export function setComplete(collection: Collection, set: CollectionSet): boolean {
  return piecesOf(collection, set) === set.pieces.length;
}

/** Ids of the sets that are whole. */
export function completeSets(collection: Collection): string[] {
  return COLLECTION_SETS.filter((s) => setComplete(collection, s)).map((s) => s.id);
}

/** Different pieces owned, over all sets. */
export function piecesOwned(collection: Collection): number {
  let n = 0;
  for (const set of COLLECTION_SETS) n += piecesOf(collection, set);
  return n;
}

/** What the museum adds to the run, from the sets that are whole (and the Miner's Kit piece by piece). */
export interface MuseumBonus {
  pick: number;
  winchLevels: number;
  fossilOre: number;
  moles: number;
  light: number;
  heat: number;
  ore: number;
  collapse: number;
  shards: number;
}

export function museumBonus(collection: Collection): MuseumBonus {
  const done = (id: string): boolean => {
    const set = COLLECTION_SETS.find((s) => s.id === id);
    return set !== undefined && setComplete(collection, set);
  };
  const kit = COLLECTION_SETS.find((s) => s.id === 'minersKit');
  return {
    pick: done('topsoilOddities') ? ODDITIES_PICK : 1,
    winchLevels: kit ? piecesOf(collection, kit) * MINERS_KIT_WINCH : 0,
    fossilOre: done('seaFloor') ? SEA_FLOOR_ORE : 1,
    moles: done('thunderLizard') ? THUNDER_LIZARD_MOLES : 0,
    light: done('crystalGarden') ? CRYSTAL_GARDEN_LIGHT : 1,
    heat: done('fireGlass') ? FIRE_GLASS_HEAT : 1,
    ore: done('royalRegalia') ? REGALIA_ORE : 1,
    collapse: done('lostTablets') ? TABLETS_COLLAPSE : 1,
    shards: done('heartOfTheWorld') ? HEART_SHARDS : 1,
  };
}
