import { mulberry32 } from '../engine/rng';
import { SHARDS_BASE, SHARDS_CASH_UNIT, SHARDS_HEART, SHARDS_PER_SLAB, SHIFT_CARDS, type CardEffect } from './balance';
import { TREE, canTake, treeNode, type NodeId } from './tree';
import type { WorldRules } from './worldgen';

/**
 * What outlasts a Tectonic Shift: Core Shards and the Tectonic Tree, the
 * Shift cards taken, the museum, the trophies, whether the Heart is broken,
 * and a few lifetime records. Everything else belongs to the run (cash,
 * shop levels, Plate Cores and blueprints, perks, contracts, the world).
 * One Legacy object is handed from run to run.
 */

export type CardId = keyof typeof SHIFT_CARDS;
export const CARD_IDS = Object.keys(SHIFT_CARDS) as CardId[];

export function isCardId(id: string): id is CardId {
  return id in SHIFT_CARDS;
}

/** Cards offered at a Shift. */
export const CARD_CHOICES = 3;

/** Every card taken, folded into one set of factors (see SHIFT_CARDS). */
export interface CardEffects {
  bounty: number;
  collapse: number;
  lift: number;
  ore: number;
  hp: number;
  rubbleHp: number;
  slabHp: number;
  narrow: boolean;
  /** Seconds between card Tremors (Infinity: none). */
  tremorSeconds: number;
  seismo: number;
  critDamage: number;
  light: number;
  finds: number;
  slabCash: number;
  slabCores: number;
  veins: number;
  pick: number;
}

export function cardEffects(cards: readonly CardId[]): CardEffects {
  const out: CardEffects = {
    bounty: 1,
    collapse: 1,
    lift: 1,
    ore: 1,
    hp: 1,
    rubbleHp: 1,
    slabHp: 1,
    narrow: false,
    tremorSeconds: Infinity,
    seismo: 1,
    critDamage: 1,
    light: 1,
    finds: 1,
    slabCash: 1,
    slabCores: 0,
    veins: 0,
    pick: 1,
  };
  const factors = ['bounty', 'collapse', 'lift', 'ore', 'hp', 'rubbleHp', 'slabHp', 'seismo', 'critDamage', 'light', 'finds', 'slabCash', 'pick'] as const;
  for (const id of cards) {
    const e: CardEffect = SHIFT_CARDS[id];
    for (const k of factors) out[k] *= e[k] ?? 1;
    if (e.narrow) out.narrow = true;
    if (e.tremorSeconds !== undefined) out.tremorSeconds = Math.min(out.tremorSeconds, e.tremorSeconds);
    out.slabCores += e.slabCores ?? 0;
    out.veins += e.veins ?? 0;
  }
  return out;
}

/**
 * The three cards offered at the next Shift. Drawn from the run's seed and
 * the number of Shifts so far, so the same run always offers the same three
 * (closing the game during the choice does not reroll them).
 */
export function cardOffer(seed: number, shifts: number): CardId[] {
  const random = mulberry32((seed ^ 0x51f15e2d) + shifts * 7919);
  const pool = [...CARD_IDS];
  const out: CardId[] = [];
  while (out.length < CARD_CHOICES && pool.length > 0) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}

/** Core Shards for a Shift: a base, a few per slab broken, the square root of the run's cash in trillions, the Heart. */
export function shardsFor(slabsBroken: number, earned: number, heart: boolean, mult: number): number {
  const raw = SHARDS_BASE + SHARDS_PER_SLAB * slabsBroken + Math.floor(Math.sqrt(Math.max(0, earned) / SHARDS_CASH_UNIT)) + (heart ? SHARDS_HEART : 0);
  return Math.floor(raw * mult);
}

export class Legacy {
  /** Core Shards to spend, and all ever earned. */
  shards = 0;
  shardsEarned = 0;
  shifts = 0;
  readonly tree = new Set<NodeId>();
  /** Shift cards taken, in order (a card can come twice; it then counts twice). */
  readonly cards: CardId[] = [];
  /** The Heart has been broken: worlds made from now on have none, and the Abyss is open. */
  heartBroken = false;
  /** Museum pieces (id, count) and achievements: they outlast every Shift. */
  readonly collection = new Map<string, number>();
  readonly achievements = new Set<string>();
  /** Lifetime records: the deepest dig, cash earned in runs before this one, the fastest run to the Core (ticks; 0: none yet). */
  bestDepth = 0;
  pastEarned = 0;
  fastestCore = 0;
  /** Cave-ins brought down in the runs before this one (Master of Collapse counts every run). */
  caveIns = 0;
  private effectsOf: CardId[] = [];
  private effectsCache: CardEffects = cardEffects([]);

  has(id: NodeId): boolean {
    return this.tree.has(id);
  }

  /** What an owned node gives (its value), or `otherwise` when it is not owned. */
  value(id: NodeId, otherwise = 0): number {
    return this.tree.has(id) ? treeNode(id).value : otherwise;
  }

  /** How often a card has been taken. */
  count(id: CardId): number {
    let n = 0;
    for (const c of this.cards) if (c === id) n++;
    return n;
  }

  /** Every card taken, as factors (cached until a card is added). */
  get effects(): CardEffects {
    if (this.effectsOf.length !== this.cards.length) {
      this.effectsOf = [...this.cards];
      this.effectsCache = cardEffects(this.cards);
    }
    return this.effectsCache;
  }

  /** How the next world is made: the cards, Mother Lode, and whether the Heart is still there. */
  rules(): WorldRules {
    const e = this.effects;
    return {
      narrow: e.narrow,
      finds: e.finds,
      ore: e.veins,
      hp: e.hp,
      rubble: e.rubbleHp,
      slab: e.slabHp,
      heart: !this.heartBroken,
      motherLode: this.has('motherLode'),
    };
  }

  /** Buys a node of the tree. Returns false when it cannot be taken. */
  take(id: NodeId): boolean {
    if (!canTake(id, this.tree, this.shards)) return false;
    this.shards -= treeNode(id).cost;
    this.tree.add(id);
    return true;
  }

  /** Shards spent on the tree so far. */
  get spent(): number {
    let sum = 0;
    for (const node of TREE) if (this.tree.has(node.id)) sum += node.cost;
    return sum;
  }
}
