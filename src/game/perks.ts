import { LEVEL_MIN_SECONDS, MAX_PENDING_PERKS, PERK_POINTS, PERK_STEP, XP_BASE, XP_GROWTH } from './balance';
import { TICK_DT } from '../config';
import { rollRarity, type RarityId } from './finds';

/**
 * The miner's level and perks. Every broken tile gives XP; every level
 * offers three perks to choose one from, each with a rarity. A perk's
 * rarity decides how many points it adds (PERK_POINTS); a perk can be
 * taken again, and its points add up. What a point does is in
 * `balance.PERK_STEP`; where it acts, in the simulation. Perks last for the
 * run (a Tectonic Shift resets them, milestone 8).
 */

export const PERK_FAMILIES = ['striker', 'engineer', 'gravity', 'fortune'] as const;
export type PerkFamily = (typeof PERK_FAMILIES)[number];

const STRIKER = ['secondWind', 'followThrough', 'deepBite', 'stoneReader', 'ricochet', 'heavyHands', 'buildUp', 'finisher', 'twinPicks'] as const;
const ENGINEER = ['greasedCables', 'spareBit', 'moleWhistle', 'tightSchedule', 'doubleShift', 'shortFuse', 'chainReaction', 'scrapDealer', 'nightCrew'] as const;
const GRAVITY = ['keystoneEye', 'undercut', 'avalanche', 'hollowEarth', 'dustDevil', 'shatterpoint', 'deadWeight', 'roofFall', 'plateHammer'] as const;
const FORTUNE = ['fatVeins', 'appraiser', 'geodeSense', 'pocketChange', 'curator', 'luckySeven', 'hoarder', 'windfall', 'bonanza'] as const;

export type PerkId = (typeof STRIKER)[number] | (typeof ENGINEER)[number] | (typeof GRAVITY)[number] | (typeof FORTUNE)[number];

/** What a perk needs before it is worth offering. */
export type PerkNeed = 'drill' | 'moles' | 'dynamite' | 'caveIn' | null;

export interface PerkDef {
  /** Stable id: `perk.<id>` and `perk.<id>.text` in the string table. */
  id: PerkId;
  family: PerkFamily;
  /** Icon on its card (`icon_<icon>`). */
  icon: string;
  needs: PerkNeed;
}

// icon of each perk (most are the shop's icon for the same thing), and what it needs to matter
const LOOKS: Record<PerkId, [string, PerkNeed]> = {
  secondWind: ['crit', null],
  followThrough: ['speed', null],
  deepBite: ['depth', null],
  stoneReader: ['splinter', null],
  ricochet: ['spark', null],
  heavyHands: ['pick', null],
  buildUp: ['buildup', null],
  finisher: ['finisher', null],
  twinPicks: ['twinpick', null],
  greasedCables: ['winch', null],
  spareBit: ['bit', 'drill'],
  moleWhistle: ['mole', 'moles'],
  tightSchedule: ['clock', 'drill'],
  doubleShift: ['overdrive', 'drill'],
  shortFuse: ['fuse', 'dynamite'],
  chainReaction: ['blast', 'dynamite'],
  scrapDealer: ['rubble', 'caveIn'],
  nightCrew: ['moon', 'drill'],
  keystoneEye: ['eye', 'caveIn'],
  undercut: ['undercut', 'caveIn'],
  avalanche: ['echo', 'caveIn'],
  hollowEarth: ['collapse', 'caveIn'],
  dustDevil: ['dustdevil', 'caveIn'],
  shatterpoint: ['stress', 'caveIn'],
  deadWeight: ['aftershock', 'caveIn'],
  roofFall: ['rooffall', 'caveIn'],
  plateHammer: ['slab', 'caveIn'],
  fatVeins: ['ore', null],
  appraiser: ['market', null],
  geodeSense: ['geode', null],
  pocketChange: ['coin', null],
  curator: ['museum', null],
  luckySeven: ['clover', null],
  hoarder: ['sack', null],
  windfall: ['flagicon', null],
  bonanza: ['star', null],
};

export const PERKS: readonly PerkDef[] = [
  ...STRIKER.map((id): PerkDef => ({ id, family: 'striker', icon: LOOKS[id][0], needs: LOOKS[id][1] })),
  ...ENGINEER.map((id): PerkDef => ({ id, family: 'engineer', icon: LOOKS[id][0], needs: LOOKS[id][1] })),
  ...GRAVITY.map((id): PerkDef => ({ id, family: 'gravity', icon: LOOKS[id][0], needs: LOOKS[id][1] })),
  ...FORTUNE.map((id): PerkDef => ({ id, family: 'fortune', icon: LOOKS[id][0], needs: LOOKS[id][1] })),
];

const BY_ID = new Map(PERKS.map((p) => [p.id, p]));

export function perkDef(id: PerkId): PerkDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown perk ${id}`);
  return def;
}

export function isPerkId(id: string): id is PerkId {
  return BY_ID.has(id as PerkId);
}

/** XP needed to go from `level` to the next. */
export function xpToNext(level: number): number {
  return Math.round(XP_BASE * Math.pow(XP_GROWTH, level));
}

/** One card of a level-up: a perk and the rarity it comes in. */
export interface PerkCard {
  id: PerkId;
  rarity: RarityId;
}

const LEVEL_MIN_TICKS = Math.round(LEVEL_MIN_SECONDS / TICK_DT);

export class Perks {
  level = 0;
  /** XP toward the next level (it can be more than the level needs while a level-up waits its turn). */
  xp = 0;
  /** Tick of the last level-up. */
  levelAt = -Infinity;
  /** Points of every perk taken (missing = 0). */
  readonly points = new Map<PerkId, number>();
  /** Choices waiting, oldest first: three cards each. */
  readonly offers: PerkCard[][] = [];
  /** Rarity is rolled this many times per card and the best kept (Rare Finds, from the tree). */
  rolls = 1;

  /** XP the next level needs. */
  get need(): number {
    return xpToNext(this.level);
  }

  /** Points of a perk. */
  pts(id: PerkId): number {
    return this.points.get(id) ?? 0;
  }

  /** What a perk does now: its points times what a point does (`PERK_STEP`). */
  value(id: PerkId): number {
    const p = this.points.get(id);
    return p ? p * PERK_STEP[id] : 0;
  }

  addXp(amount: number): void {
    if (amount > 0) this.xp += amount;
  }

  /**
   * A level-up, if the XP is there and the last one was at least
   * LEVEL_MIN_SECONDS ago. It deals an offer of three cards (perks the game
   * can use now, by `usable`). Returns whether a level was gained.
   */
  levelUp(tick: number, random: () => number, usable: (def: PerkDef) => boolean): boolean {
    const need = xpToNext(this.level);
    if (this.xp < need || tick - this.levelAt < LEVEL_MIN_TICKS) return false;
    this.xp -= need;
    this.level++;
    this.levelAt = tick;
    if (this.offers.length < MAX_PENDING_PERKS) this.offers.push(this.deal(random, usable));
    return true;
  }

  /** Three different perks, each with a rarity of its own. */
  deal(random: () => number, usable: (def: PerkDef) => boolean): PerkCard[] {
    const pool = PERKS.filter(usable);
    const cards: PerkCard[] = [];
    for (let k = 0; k < 3 && pool.length > 0; k++) {
      const i = Math.floor(random() * pool.length);
      const def = pool.splice(i, 1)[0];
      let rarity = rollRarity(random);
      for (let r = 1; r < this.rolls; r++) rarity = Math.max(rarity, rollRarity(random)) as RarityId;
      cards.push({ id: def.id, rarity });
    }
    return cards;
  }

  /** Takes card `index` of the oldest offer. Returns it, or null if there is no such card. */
  choose(index: number): PerkCard | null {
    const offer = this.offers[0];
    const card = offer?.[index];
    if (!card) return null;
    this.offers.shift();
    this.points.set(card.id, this.pts(card.id) + PERK_POINTS[card.rarity]);
    return card;
  }
}
