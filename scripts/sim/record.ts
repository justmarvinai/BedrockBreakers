import { TICK_HZ } from '../../src/config';
import { SHIFT_FROM_M, oreTileValue } from '../../src/game/balance';
import { oreDef } from '../../src/game/ores';
import type { BreakCause, Sim } from '../../src/game/sim';
import { atBoss, type ProfileName } from './player';

/** Depth marks a run reports (meters): the first minutes, then every slab. */
export const MARKS: readonly number[] = [25, 50, 100, 200, 300, 400, 500, 600, 700];

/** Where the cash of a run came from. */
export type Source = 'sales' | 'caveIns' | 'flags' | 'slabs' | 'finds' | 'contracts' | 'golden' | 'heart' | 'other';
export const SOURCES: readonly Source[] = ['sales', 'caveIns', 'flags', 'slabs', 'finds', 'contracts', 'golden', 'heart', 'other'];

/** Who broke the ore of a run, by its worth: the pick, falling rock, or the machines. */
export type Breaker = 'pick' | 'falls' | 'machines';
const BREAKER: Readonly<Record<BreakCause, Breaker>> = {
  pick: 'pick',
  splinter: 'pick',
  spark: 'pick',
  shatter: 'falls',
  impact: 'falls',
  quake: 'falls',
  arch: 'falls',
  crumble: 'falls',
  drill: 'machines',
  mole: 'machines',
  blast: 'machines',
  burn: 'machines',
  magnet: 'machines',
  drone: 'machines',
};

/** What the run looked like when it reached a depth mark. */
export interface Snapshot {
  depth: number;
  minute: number;
  cash: number;
  earned: number;
  pickPower: number;
  pickTier: number;
  level: number;
  /** Shop levels bought so far, over all lines. */
  levels: number;
  cores: number;
  /** What the pick's damage a second is made of: swings a second, crits, reach, the tier's factor. */
  rate: number;
  critChance: number;
  critMult: number;
  reach: number;
  /** The pick's damage a second on one tile (power x rate x the crits' average). */
  pickDps: number;
  drillDps: number;
  moleDps: number;
  /** Ore value factor of the biome being dug, and the sale price factor. */
  oreMult: number;
  market: number;
  achievements: number;
  factory: Record<string, number>;
  /** Cash a second, the game's own moving average. */
  income: number;
}

export interface SlabFight {
  biome: number;
  /** Minutes into the run when the slab was met and when it broke (null: still standing). */
  met: number;
  broke: number | null;
}

export interface HeartFight {
  met: number;
  broke: number | null;
  /** The Heart's pools dealt and healed while the run lasted. */
  dealt: number;
  healed: number;
  lowest: number;
}

/** Everything one run of one player on one seed comes to. */
export interface RunResult {
  seed: number;
  profile: ProfileName;
  /** 1 for a first run; n for the run after n - 1 Tectonic Shifts. */
  run: number;
  minutes: number;
  /** Minutes to each depth mark reached. */
  marks: Record<number, number>;
  snapshots: Snapshot[];
  firsts: { sale: number | null; buy: number | null; caveIn: number | null; level: number | null };
  slabs: SlabFight[];
  core: number | null;
  heart: HeartFight | null;
  caveIns: number;
  biggestCaveIn: number;
  income: Record<Source, number>;
  /** Cash earned in this run (what `income` splits up). */
  earned: number;
  ore: Record<Breaker, number>;
  /**
   * Purchases of every kind (shop levels, blueprints, floors, perk cards,
   * tree nodes), and the waits between them up to the Core (after it a run
   * is only deciding when to Shift).
   */
  purchases: number;
  longestGap: number;
  /** Where the longest wait ended: minute of the run and depth. */
  longestGapAt: [number, number];
  /** Share of the time to the Core spent in waits of more than a minute without a purchase. */
  deadShare: number;
  perkLevel: number;
  shards: number;
  depth: number;
  /** One line a minute: [minute, depth, cash, earned, pick power, drill damage a second, tier, level]. */
  trace: number[][];
  /** The run's own counters at its end, for the trophies that count within a run. */
  counts: { caveIns: number; shattered: number; flares: number; blasts: number };
}

const minutes = (ticks: number): number => ticks / (TICK_HZ * 60);

/** Watches one run tick by tick; `result()` sums it up. */
export class Recorder {
  private ticks = 0;
  private readonly marks: Record<number, number> = {};
  private readonly snapshots: Snapshot[] = [];
  private readonly firsts: RunResult['firsts'] = { sale: null, buy: null, caveIn: null, level: null };
  private readonly slabs = new Map<number, SlabFight>();
  private core: number | null = null;
  private heart: HeartFight | null = null;
  private caveIns = 0;
  private biggest = 0;
  private readonly income: Record<Source, number> = { sales: 0, caveIns: 0, flags: 0, slabs: 0, finds: 0, contracts: 0, golden: 0, heart: 0, other: 0 };
  private readonly ore: Record<Breaker, number> = { pick: 0, falls: 0, machines: 0 };
  private purchases = 0;
  private lastPurchase = 0;
  private longestGap = 0;
  private longestGapAt: [number, number] = [0, 0];
  private deadTicks = 0;
  private earnedBefore: number;
  private readonly earnedAtStart: number;
  private readonly trace: number[][] = [];

  constructor(
    private readonly sim: Sim,
    private readonly seed: number,
    private readonly profile: ProfileName,
    private readonly run: number,
  ) {
    this.earnedBefore = sim.earned;
    this.earnedAtStart = sim.earned;
  }

  get elapsed(): number {
    return this.ticks;
  }

  /** Call after every `sim.step`. */
  tick(): void {
    const sim = this.sim;
    this.ticks++;
    const now = minutes(this.ticks);
    let explained = 0;
    let bought = false;
    for (const e of sim.events) {
      switch (e.type) {
        case 'sale':
          this.income.sales += e.amount;
          explained += e.amount;
          if (this.firsts.sale === null) this.firsts.sale = now;
          break;
        case 'cavein':
          this.income.caveIns += e.bounty;
          explained += e.bounty;
          if (e.tiles >= 6) {
            this.caveIns++;
            if (this.firsts.caveIn === null) this.firsts.caveIn = now;
          }
          this.biggest = Math.max(this.biggest, e.tiles);
          break;
        case 'flag':
          this.income.flags += e.reward;
          explained += e.reward;
          break;
        case 'slabMet':
          if (!this.slabs.has(e.biome)) this.slabs.set(e.biome, { biome: e.biome, met: now, broke: null });
          break;
        case 'slabBreak': {
          this.income.slabs += e.cash;
          explained += e.cash;
          const f = this.slabs.get(e.biome) ?? { biome: e.biome, met: now, broke: null };
          f.broke = now;
          this.slabs.set(e.biome, f);
          break;
        }
        case 'find':
          this.income.finds += e.cash;
          explained += e.cash;
          break;
        case 'piece':
          this.income.finds += e.cash;
          explained += e.cash;
          break;
        case 'contractDone':
          this.income.contracts += e.contract.cash;
          explained += e.contract.cash;
          break;
        case 'goldenHit':
          this.income.golden += e.value;
          explained += e.value;
          break;
        case 'heartBreak':
          this.income.heart += e.cash;
          explained += e.cash;
          if (this.heart) this.heart.broke = now;
          break;
        case 'heartMet':
          if (!this.heart) this.heart = { met: now, broke: null, dealt: 0, healed: 0, lowest: 1 };
          break;
        case 'heartHit':
          if (this.heart) this.heart.dealt += e.damage / sim.heart.max;
          break;
        case 'heartBeat':
          if (this.heart) this.heart.healed += e.heal / sim.heart.max;
          break;
        case 'shiftOpen':
          if (this.core === null) this.core = now;
          break;
        case 'levelUp':
          if (this.firsts.level === null) this.firsts.level = now;
          break;
        case 'buy':
          bought = true;
          this.purchases += e.count;
          if (this.firsts.buy === null) this.firsts.buy = now;
          break;
        case 'blueprint':
        case 'floor':
        case 'perk':
        case 'node':
          bought = true;
          this.purchases++;
          break;
        case 'break':
          if (e.ore > 0) {
            const def = oreDef(e.ore);
            this.ore[BREAKER[e.by]] += oreTileValue(def.value, def.biome, e.row);
          }
          break;
        default:
          break;
      }
    }
    // what no event accounts for (Pocket Change, Scrap Dealer, a lucky sale's extra and the like)
    const gained = sim.earned - this.earnedBefore;
    this.earnedBefore = sim.earned;
    if (gained - explained > 1e-9) this.income.other += gained - explained;
    if (this.heart) this.heart.lowest = Math.min(this.heart.lowest, sim.heart.hp / sim.heart.max);
    // the rhythm of purchases up to the Core: the longest wait, and the time spent waiting more than a minute
    if (bought && this.core === null) {
      const gap = this.ticks - this.lastPurchase;
      if (gap > this.longestGap) {
        this.longestGap = gap;
        this.longestGapAt = [Math.round(now * 10) / 10, sim.depth];
      }
      if (gap > 60 * TICK_HZ) this.deadTicks += gap - 60 * TICK_HZ;
      this.lastPurchase = this.ticks;
    }
    // a boss fight is something to do: the wait for the next purchase stands still meanwhile
    if (atBoss(sim)) this.lastPurchase++;
    if (this.ticks % (60 * TICK_HZ) === 0) {
      this.trace.push([Math.round(now), sim.depth, sim.cash, sim.earned, sim.power, sim.drillDps, sim.pickTier, sim.perks.level]);
    }
    // depth marks
    for (const m of MARKS) {
      if (this.marks[m] === undefined && sim.depth >= m) {
        this.marks[m] = now;
        this.snapshots.push(this.snapshot(m));
      }
    }
  }

  private snapshot(depth: number): Snapshot {
    const sim = this.sim;
    let levels = 0;
    for (const v of Object.values(sim.levels)) levels += v;
    const biome = Math.min(sim.oreMult.length - 1, Math.floor(Math.max(0, sim.world.deepestDug) / 100));
    return {
      depth,
      minute: minutes(this.ticks),
      cash: sim.cash,
      earned: sim.earned,
      pickPower: sim.power,
      pickTier: sim.pickTier,
      level: sim.perks.level,
      levels,
      cores: sim.cores,
      rate: sim.rate,
      critChance: sim.critChance,
      critMult: sim.critMult,
      reach: sim.reach,
      pickDps: sim.power * sim.rate * (1 + sim.critChance * (sim.critMult - 1)),
      drillDps: sim.drillDps,
      moleDps: sim.crewSkills.dps * sim.crewSkills.count,
      oreMult: sim.oreMult[biome],
      market: sim.marketMult,
      achievements: sim.achievements.size,
      factory: { ...sim.factory.levels },
      income: sim.incomeRate,
    };
  }

  result(): RunResult {
    const sim = this.sim;
    // (a run that never reached the Core is still waiting at its end)
    const end = this.core === null ? this.ticks : Math.round(this.core * 60 * TICK_HZ);
    const open = Math.max(0, end - this.lastPurchase);
    const longest = Math.max(this.longestGap, open);
    const dead = this.deadTicks + Math.max(0, open - 60 * TICK_HZ);
    return {
      seed: this.seed,
      profile: this.profile,
      run: this.run,
      minutes: minutes(this.ticks),
      marks: { ...this.marks },
      snapshots: this.snapshots,
      firsts: { ...this.firsts },
      slabs: [...this.slabs.values()].sort((a, b) => a.biome - b.biome),
      core: this.core,
      heart: this.heart ? { ...this.heart } : null,
      caveIns: this.caveIns,
      biggestCaveIn: this.biggest,
      income: { ...this.income },
      earned: sim.earned - this.earnedAtStart,
      ore: { ...this.ore },
      purchases: this.purchases,
      longestGap: longest / TICK_HZ,
      longestGapAt: longest === open && open > this.longestGap ? [Math.round(minutes(end) * 10) / 10, this.core === null ? sim.depth : SHIFT_FROM_M] : this.longestGapAt,
      deadShare: end > 0 ? dead / end : 0,
      perkLevel: sim.perks.level,
      shards: sim.shiftOpen ? sim.shardsNow : 0,
      depth: sim.depth,
      trace: this.trace,
      counts: { caveIns: sim.stats.caveIns, shattered: sim.stats.shattered, flares: sim.stats.flares, blasts: sim.stats.blasts },
    };
  }
}
