import { UPGRADES, type Levels, type UpgradeGroup } from './shop';
import { Sim } from './sim';
import { cardOffer, type CardId } from './prestige';
import { treeNode } from './tree';

/**
 * The Tectonic Shift (prestige). Once a run has reached the Core, the
 * player may end it: its Core Shards go into the legacy, one of three Shift
 * cards is taken for good, and a new run starts in a new world with what
 * the tree hands every run. Museum, trophies, shards, the tree and the cards
 * stay; cash, shop levels, Plate Cores, blueprints, perks and contracts go.
 */

/** The shop groups Clockwork counts as machines. */
const MACHINE_GROUPS: readonly UpgradeGroup[] = ['drills', 'crew', 'explosives'];

/** What Clockwork keeps of the machines' levels through a Shift (none without it). */
export function clockworkLevels(sim: Sim): Partial<Levels> {
  if (!sim.legacy.has('clockwork')) return {};
  const keep = treeNode('clockwork').value;
  const out: Partial<Levels> = {};
  for (const u of UPGRADES) {
    const level = Math.floor(sim.levels[u.id] * keep);
    if (MACHINE_GROUPS.includes(u.group) && level > 0) out[u.id] = level;
  }
  return out;
}

/** The cards this run's Shift offers. */
export function shiftOffer(sim: Sim): CardId[] {
  return cardOffer(sim.world.seed, sim.legacy.shifts);
}

/**
 * Ends `sim` with a Tectonic Shift and returns the next run, in the world
 * of `seed`. `card` must be one of `shiftOffer(sim)` (anything else takes
 * no card). Returns null when the run has not reached the Core.
 */
export function tectonicShift(sim: Sim, card: CardId | null, seed: number): Sim | null {
  if (!sim.shiftOpen) return null;
  const lg = sim.legacy;
  const shards = sim.shardsNow;
  const kept = clockworkLevels(sim);
  const taken = card !== null && shiftOffer(sim).includes(card) ? card : null;
  lg.shards += shards;
  lg.shardsEarned += shards;
  lg.shifts++;
  lg.pastEarned += sim.earned;
  lg.caveIns += sim.stats.caveIns;
  lg.bestDepth = Math.max(lg.bestDepth, sim.depth);
  if (taken) lg.cards.push(taken);
  const next = new Sim(seed, undefined, lg);
  // the first cave-in's lesson is not taught twice
  next.tutorial = sim.tutorial;
  next.beginRun(kept);
  return next;
}
