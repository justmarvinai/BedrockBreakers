import { COLLECTION_SETS } from './finds';
import { completeSets, piecesOwned } from './museum';
import type { Stats } from './sim';

/**
 * Sixty achievements in seven groups. Each is a number the game already
 * keeps and a goal for it, so progress can be shown; each gives a trophy
 * that adds 1 % to a stat (TROPHY_STEP), forever. Secret ones are not
 * named until they are earned. The ids are stable: they are what the
 * Steam build will map to its own achievements.
 */

export type AchievementGroup = 'depth' | 'wealth' | 'caveIns' | 'bosses' | 'machines' | 'museum' | 'secrets';
export const ACHIEVEMENT_GROUPS: readonly AchievementGroup[] = ['depth', 'wealth', 'caveIns', 'bosses', 'machines', 'museum', 'secrets'];

/** What a trophy improves. */
export type TrophyStat = 'pick' | 'sale' | 'collapse' | 'slab' | 'machines' | 'ore' | 'luck';

/** What the checks read. The simulation is one. */
export interface AchievementSource {
  readonly depth: number;
  readonly earned: number;
  readonly stats: Stats;
  readonly slabs: { readonly broken: number };
  readonly blueprints: ReadonlySet<string>;
  readonly levels: { readonly headcount: number; readonly drillPower: number };
  readonly collection: ReadonlyMap<string, number>;
  readonly perks: { readonly level: number };
  /** Cave-ins over every run, this one included. */
  readonly caveInsEver: number;
}

export interface AchievementDef {
  /** Stable id: `ach.<id>` and `ach.<id>.text` in the string table. */
  id: string;
  group: AchievementGroup;
  stat: TrophyStat;
  /** The number that has to reach `goal`. */
  value: (s: AchievementSource) => number;
  goal: number;
  secret: boolean;
}

const GROUP_STAT: Record<AchievementGroup, TrophyStat> = {
  depth: 'pick',
  wealth: 'sale',
  caveIns: 'collapse',
  bosses: 'slab',
  machines: 'machines',
  museum: 'ore',
  secrets: 'luck',
};

const def = (id: string, group: AchievementGroup, value: (s: AchievementSource) => number, goal: number): AchievementDef => ({
  id,
  group,
  stat: GROUP_STAT[group],
  value,
  goal,
  secret: group === 'secrets',
});

const depth = (s: AchievementSource): number => s.depth;
const earned = (s: AchievementSource): number => s.earned;
const slab = (b: number) => (s: AchievementSource): number => ((s.slabs.broken >> b) & 1);
const sets = (s: AchievementSource): number => completeSets(s.collection).length;
const pieces = (s: AchievementSource): number => piecesOwned(s.collection);

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  // depth (10)
  def('depth25', 'depth', depth, 25),
  def('depth50', 'depth', depth, 50),
  def('depth100', 'depth', depth, 100),
  def('depth150', 'depth', depth, 150),
  def('depth200', 'depth', depth, 200),
  def('depth300', 'depth', depth, 300),
  def('depth400', 'depth', depth, 400),
  def('depth500', 'depth', depth, 500),
  def('depth600', 'depth', depth, 600),
  def('depth697', 'depth', depth, 697),
  // wealth (8)
  def('earned1k', 'wealth', earned, 1e3),
  def('earned100k', 'wealth', earned, 1e5),
  def('earned10m', 'wealth', earned, 1e7),
  def('earned1b', 'wealth', earned, 1e9),
  def('earned100b', 'wealth', earned, 1e11),
  def('earned10t', 'wealth', earned, 1e13),
  def('bigSale', 'wealth', (s) => s.stats.bestSale, 1e6),
  def('bigBounty', 'wealth', (s) => s.stats.bestBounty, 1e6),
  // cave-ins (10)
  def('caveIn1', 'caveIns', (s) => s.stats.caveIns, 1),
  def('caveIn10', 'caveIns', (s) => s.stats.caveIns, 10),
  def('caveIn100', 'caveIns', (s) => s.stats.caveIns, 100),
  // (a run brings down about a hundred: the thousand is over every run)
  def('caveIn1000', 'caveIns', (s) => s.caveInsEver, 1000),
  def('fall50', 'caveIns', (s) => s.stats.biggestTiles, 50),
  def('fall150', 'caveIns', (s) => s.stats.biggestTiles, 150),
  def('fall400', 'caveIns', (s) => s.stats.biggestTiles, 400),
  def('chain3', 'caveIns', (s) => s.stats.bestChain, 3),
  def('chain6', 'caveIns', (s) => s.stats.bestChain, 6),
  def('quake1', 'caveIns', (s) => s.stats.quakes, 1),
  // bosses (7)
  def('slabHardpan', 'bosses', slab(0), 1),
  def('slabGranite', 'bosses', slab(1), 1),
  def('slabBone', 'bosses', slab(2), 1),
  def('slabMirror', 'bosses', slab(3), 1),
  def('slabBasalt', 'bosses', slab(4), 1),
  def('slabSealed', 'bosses', slab(5), 1),
  def('slabBedrock', 'bosses', slab(6), 1),
  // machines (8)
  def('rig', 'machines', (s) => Math.min(1, s.levels.drillPower), 1),
  def('overdrive10', 'machines', (s) => s.stats.overdrives, 10),
  def('mole1', 'machines', (s) => s.levels.headcount, 1),
  def('mole8', 'machines', (s) => s.levels.headcount, 8),
  def('blast1', 'machines', (s) => s.stats.blasts, 1),
  def('blast100', 'machines', (s) => s.stats.blasts, 100),
  def('galleries25', 'machines', (s) => s.stats.galleries, 25),
  def('blueprints10', 'machines', (s) => s.blueprints.size, 10),
  // museum (7)
  def('piece1', 'museum', pieces, 1),
  def('pieces20', 'museum', pieces, 20),
  def('pieces40', 'museum', pieces, COLLECTION_SETS.reduce((n, s) => n + s.pieces.length, 0)),
  def('set1', 'museum', sets, 1),
  def('set3', 'museum', sets, 3),
  def('set6', 'museum', sets, 6),
  def('set9', 'museum', sets, COLLECTION_SETS.length),
  // secrets (10)
  def('overheat10', 'secrets', (s) => s.stats.overheats, 10),
  def('archFall', 'secrets', (s) => s.stats.arches, 1),
  def('quench', 'secrets', (s) => s.stats.quenches, 1),
  def('regrow100', 'secrets', (s) => s.stats.regrown, 100),
  def('doubleCrit', 'secrets', (s) => s.stats.doubleCrits, 1),
  def('lucky100', 'secrets', (s) => s.stats.lucky, 100),
  def('shatter1000', 'secrets', (s) => s.stats.shattered, 1000),
  def('flares25', 'secrets', (s) => s.stats.flares, 25),
  def('lostCart', 'secrets', (s) => s.stats.carts, 1),
  def('level30', 'secrets', (s) => s.perks.level, 30),
];

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function achievementDef(id: string): AchievementDef | undefined {
  return BY_ID.get(id);
}

/** Progress toward an achievement, 0..1. */
export function achievementProgress(a: AchievementDef, s: AchievementSource): number {
  return Math.max(0, Math.min(1, a.value(s) / a.goal));
}

/** Achievements newly earned (not in `have`). */
export function newlyEarned(s: AchievementSource, have: ReadonlySet<string>): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.value(s) >= a.goal);
}

/** Trophies per stat among the achievements in `have`. */
export function trophyCounts(have: ReadonlySet<string>): Record<TrophyStat, number> {
  const out: Record<TrophyStat, number> = { pick: 0, sale: 0, collapse: 0, slab: 0, machines: 0, ore: 0, luck: 0 };
  for (const id of have) {
    const a = BY_ID.get(id);
    if (a) out[a.stat]++;
  }
  return out;
}
