import { BIOME_COUNT, CLICK_MIN_INTERVAL, METERS_PER_TILE, SLAB_ROWS, TICK_DT, TILE } from '../config';
import { Find } from '../art/finds';
import type { MatId } from '../art/materials';
import { hash2, mulberry32 } from '../engine/rng';
import {
  BLAST_RIM,
  BONUS_TRIP_EVERY,
  BURN_SECONDS,
  BURN_SHARE,
  CAVE_IN_BOUNTY_SHARE,
  CAVE_IN_MIN_TILES,
  BLAST_LIGHT_SCALE,
  BLAST_LIGHT_SECONDS,
  CRYSTAL_GEMS,
  CRYSTAL_LIGHT,
  LIFT_LAMP_RADIUS,
  MOLE_LAMP_RADIUS,
  OVERDRIVE_LIGHT_RADIUS,
  RIG_LAMP_RADIUS,
  FOSSIL_DUPLICATE_TILES,
  FOSSIL_DUST_TILES,
  FOSSIL_FIND_CHANCE,
  SLAB_BOUNTY_TILES,
  SLAB_LIT_SHARE,
  CHAIN_MAX_LINKS,
  CRACKLE_DAMAGE,
  DOUBLE_CRIT_MULT,
  CRACK_SUPPORTS_REACH,
  CRACK_SUPPORTS_SHARE,
  DEEP_MAGNET_SECONDS,
  EXPRESS_SALE_M,
  FLAG_EVERY_M,
  GEMS_PER_COMMON,
  GEMS_PER_RARE,
  JACKPOT_CHANCE,
  JACKPOT_MULT,
  LIFT_IDLE_SECONDS,
  LIFT_UNLOAD_SECONDS,
  MOMENTUM_BONUS,
  MOMENTUM_SECONDS,
  QUAKE_CHAIN_BONUS,
  QUAKE_CRACKS,
  QUAKE_CRACK_DAMAGE,
  QUAKE_CRACK_TICKS,
  QUAKE_SECONDS,
  QUAKE_TILES,
  QUAKE_VALUE,
  RADIUS_EDGE_FALLOFF,
  RICH_VEIN_BONUS,
  SELF_SWEEP_SECONDS,
  SPARK_DAMAGE,
  SPARK_REACH,
  SPLINTER_DAMAGE,
  SPLINTER_GENERATIONS,
  SWEEP_RADIUS,
  TRIPLE_SHARE,
  aftershockRadius,
  bitWidth,
  blastDamage,
  blastRadius,
  cageCapacity,
  chainBonus,
  chainWindow,
  chargeSeconds,
  collapsePower,
  critChance,
  critMultiplier,
  drillDps,
  flagReward,
  gravityDividend,
  holdRate,
  liftSpeed,
  looseGround,
  luckChance,
  magnetTiles,
  marketMult,
  maxCharges,
  moleDps,
  moleSpeed,
  noseChance,
  oreTileValue,
  oreValueMult,
  overdriveSeconds,
  pickPower,
  pickReach,
  quickHands,
  shapedCharge,
  splinterChance,
  stressSense,
} from './balance';
import { biomeIndexForRow } from './biomes';
import { Collapse, type CaveIn, type CollapseHost } from './collapse';
import { digTargets, type DigTarget } from './digging';
import { Drill, type DrillHost } from './drill';
import { Explosives, type Blast } from './dynamite';
import { Rarity, cacheCores, cacheTiles, fossilPiece, geodeGems, rollRarity, type RarityId } from './finds';
import { GemState, Gems } from './gems';
import { Lift } from './lift';
import { Crew, type CrewHost, type CrewSkills, type MoleEvent } from './moles';
import { oreDef, oresOfBiome, type OreId } from './ores';
import { UPGRADES, bulkCost, costOf, freshLevels, upgradeDef, type ExtraId, type Levels, type UpgradeId } from './shop';
import { SLAB_DEFS, Slabs, slabHitResult, type SlabBlock, type SlabCause, type SlabHost } from './slabs';
import { FIND, LOOSE, SLAB, tileDef, type TileId } from './tiles';
import {
  CRIT_FLASH_RADIUS,
  CRIT_FLASH_SECONDS,
  IRON_BEHIND,
  PICK_TIER_MULT,
  RUNE_EVERY,
  blueprintDef,
  canBuild,
  pickTier,
  type BlueprintId,
} from './workshop';
import { World } from './world';
import { slabTopRow } from './worldgen';

/** Levels to buy of one line. `count` Infinity buys as many as the cash allows. */
export interface BuyOrder {
  id: UpgradeId;
  count: number;
}

/** What the player did this tick. The simulation knows nothing about mice or screens. */
export interface SimInput {
  /** Pointer in world pixels while it is over the shaft, otherwise null. */
  pointer: { x: number; y: number } | null;
  /** The button went down this tick / is held. */
  pressed: boolean;
  down: boolean;
  /** Upgrade lines the player asked to buy this tick (a plain id buys one level). */
  buy: readonly (UpgradeId | BuyOrder)[];
  /** Throw a stick of dynamite at this world pixel. */
  throwAt?: { x: number; y: number } | null;
  /** Start an Overdrive. */
  overdrive?: boolean;
  /** Build a Workshop blueprint. */
  blueprint?: BlueprintId | null;
}

/** What destroyed a tile. */
export type BreakCause =
  | 'pick'
  | 'shatter'
  | 'impact'
  | 'quake'
  | 'drill'
  | 'mole'
  | 'blast'
  | 'splinter'
  | 'spark'
  | 'burn'
  | 'magnet'
  | 'crumble';

/** Things that happened during a step, for effects, sound and the interface. */
export type SimEvent =
  | { type: 'hit'; col: number; row: number; x: number; y: number; mat: MatId }
  | { type: 'break'; col: number; row: number; x: number; y: number; mat: MatId; ore: OreId; by: BreakCause }
  | { type: 'crit'; x: number; y: number; damage: number; double: boolean }
  /** Spark Strike: a spark jumps from (x, y) to another tile. */
  | { type: 'spark'; x: number; y: number; toX: number; toY: number }
  | { type: 'splinter'; x: number; y: number; mat: MatId }
  /** Prospector's Luck: an ore tile dropped `mult` times its ore. */
  | { type: 'lucky'; x: number; y: number; mult: number }
  | { type: 'gem'; ore: OreId; streak: number }
  | { type: 'depart' }
  | { type: 'dock' }
  /** `y`: where the cage sold (above 0 with Express Sale); `bonus`: a Bonus Trip at double. */
  | { type: 'sale'; amount: number; gems: number; y: number; express: boolean; bonus: boolean }
  | { type: 'buy'; id: UpgradeId; level: number; count: number }
  /** A purchase was refused (a shop line or a blueprint). */
  | { type: 'denied'; id: string }
  | { type: 'milestone'; id: UpgradeId; level: number; extra: ExtraId }
  /** A shop line became available. */
  | { type: 'unlock'; id: UpgradeId }
  | { type: 'flag'; depth: number; reward: number }
  /** Rock lost its support and trembles; (x, y) is the middle of it. */
  | { type: 'tremble'; tiles: number; x: number; y: number }
  /** The rock let go. `bounty`: cash paid for it on the spot (0 for a crumble). */
  | ({ type: 'cavein'; bounty: number; jackpot: boolean } & CaveIn)
  /** Falling rock came down in one column. (x, y): the middle of the ground it hit. */
  | { type: 'impact'; col: number; row: number; x: number; y: number; energy: number; count: number; shattered: number; mat: MatId }
  | { type: 'quake'; on: boolean }
  /** The drill rig lowered itself to a new row. */
  | { type: 'drillDown'; row: number }
  | { type: 'overdrive'; on: boolean }
  | { type: 'throw'; x: number; y: number }
  | { type: 'blast'; x: number; y: number; radius: number; second: boolean }
  | { type: 'chargeReady' }
  /** Deep Magnet: the magnet pulled a rubble tile apart at (x, y). */
  | { type: 'magnetPull'; x: number; y: number }
  /** A slab was uncovered for the first time: the fight begins. */
  | { type: 'slabMet'; biome: number }
  /** A hit on a slab: what its pool took, and whether its rule held part of it back. */
  | { type: 'slabHit'; biome: number; x: number; y: number; damage: number; blocked: SlabBlock; cause: SlabCause }
  /** A slab broke. `cols`: where it opened. */
  | { type: 'slabBreak'; biome: number; x: number; y: number; cash: number; cores: number; cols: number[] }
  /**
   * A find opened: a cache (cash, maybe Plate Cores), a geode (gems), a
   * fossil (its piece, a duplicate that sold, or dust) or a crystal cluster.
   */
  | {
      type: 'find';
      kind: number;
      rarity: RarityId;
      x: number;
      y: number;
      cash: number;
      cores: number;
      gems: number;
      piece: string | null;
      duplicate: boolean;
    }
  | { type: 'blueprint'; id: BlueprintId }
  /** The dig front reached a biome for the first time. */
  | { type: 'biome'; biome: number }
  /** Crystal Pick: a crit flashed and lights its surroundings for a while. */
  | { type: 'critFlash'; x: number; y: number }
  | MoleEvent;

/** Records for the journal. */
export interface Stats {
  caveIns: number;
  tilesFallen: number;
  shattered: number;
  biggestTiles: number;
  biggestMagnitude: number;
  /** Most cave-ins in one chain. */
  bestChain: number;
  quakes: number;
  crits: number;
  blasts: number;
  lucky: number;
  /** Galleries the moles finished. */
  galleries: number;
  slabs: number;
  caches: number;
  geodes: number;
  fossils: number;
  crystals: number;
  /** Plate Cores earned in all. */
  cores: number;
}

export function freshStats(): Stats {
  return {
    caveIns: 0,
    tilesFallen: 0,
    shattered: 0,
    biggestTiles: 0,
    biggestMagnitude: 0,
    bestChain: 0,
    quakes: 0,
    crits: 0,
    blasts: 0,
    lucky: 0,
    galleries: 0,
    slabs: 0,
    caches: 0,
    geodes: 0,
    fossils: 0,
    crystals: 0,
    cores: 0,
  };
}

const FLY_ACCEL = 1100;
const FLY_MAX = 560;
/** Gems nobody collected are tagged by themselves after this long, so nothing is ever lost. */
const AUTO_TAG_SECONDS = 60;
const QUAKE_TICKS = Math.round(QUAKE_SECONDS / TICK_DT);
/** Rows above the dig front in which a quake cracks tiles. */
const QUAKE_BAND = 18;
/** Self-Sweep looks for rubble this many rows above the dig front. */
const SWEEP_BAND = 30;
/** Crack Supports is worked out for at most this many landing columns per tick (it is not cheap). */
const CRACK_BUDGET = 3;
/** The geology line of each biome. */
const ORE_LINES: readonly UpgradeId[] = ['valueTopsoil', 'valueStone', 'valueFossil', 'valueCrystal', 'valueMagma', 'valueRuins', 'valueCore'];

/**
 * The game's rules, with no rendering, input devices, audio or clock:
 * `step()` advances exactly one tick from a SimInput and leaves a list of
 * events behind. The game, the unit tests and (later) the balance simulator
 * all drive this same class.
 */
export class Sim implements CollapseHost, CrewHost, DrillHost, SlabHost {
  readonly world: World;
  readonly gems = new Gems();
  readonly lift: Lift;
  readonly collapse: Collapse;
  readonly drill = new Drill();
  readonly crew: Crew;
  readonly explosives = new Explosives();
  readonly slabs: Slabs;
  /** Plate Cores in hand: the Workshop's currency. */
  cores = 0;
  /** Workshop blueprints owned. */
  readonly blueprints = new Set<BlueprintId>();
  /** Fossil pieces found, by id (more than 1: duplicates that sold). */
  readonly collection = new Map<string, number>();
  /** Biomes (bit per index) the dig front has reached: each is announced once. */
  biomesSeen = 1;
  /** Pick tier from the Workshop (0 = the wooden pick). */
  pickTier = 0;
  cash = 0;
  /** Lifetime cash earned from sales and rewards. */
  earned = 0;
  levels: Levels = freshLevels();
  stats: Stats = freshStats();
  ticks = 0;
  /** Trips the cage has sold (Bonus Trip counts them). */
  trips = 0;
  /** Depth in meters of the next flag to reach. */
  nextFlag = FLAG_EVERY_M;
  /** How far the first-cave-in tutorial has got (0 = not started; see ui/tutorial.ts). */
  tutorial = 0;
  /** Cell under the pointer and the tiles the next hit would damage. */
  hover: { col: number; row: number } | null = null;
  targets: DigTarget[] = [];
  /**
   * What would come down if the hovered tile were removed: how many tiles
   * and their total HP. The cells are in `collapse.support.fallMask`.
   */
  readonly preview = { tiles: 0, mass: 0 };
  /** Seconds since the pick last struck (drives the swing animation). */
  sinceSwing = 9;
  readonly events: SimEvent[] = [];
  /** Debug-only damage multiplier (`?debug`). */
  cheatPower = 1;
  /** Seismograph charge, 0..1. Full means a quake. */
  seismo = 0;
  /** Ticks of quake left (0 = calm). */
  quakeTicks = 0;
  /** Milestone extras owned. */
  readonly extras = new Set<ExtraId>();

  // derived from upgrade levels, refreshed by recompute()
  power = 1;
  reach = 0;
  rate = 6;
  critChance = 0;
  critMult = 3;
  splinterChance = 0;
  luckChance = 0;
  liftPxPerSec = 96;
  capacity = 8;
  magnetPx = 64;
  marketMult = 1;
  readonly oreMult = new Array<number>(BIOME_COUNT).fill(1);
  collapsePower = 0.8;
  aftershock = 0;
  chainTicks = 120;
  gravityBonus = 1.25;
  splash = false;
  /** Tiles around the pointer in which keystones show by themselves (0 = not owned). */
  stressRange = 0;
  drillDps = 0;
  overdriveSeconds = 3;
  readonly crewSkills: CrewSkills = {
    count: 0,
    dps: 1,
    speed: 2.5,
    sack: 0,
    nose: 0,
    critChance: 0,
    critMult: 1,
    leap: false,
    collector: false,
    veinFollow: false,
  };
  readonly blast = { damage: 0, radius: 1.6, chargeTime: 40, maxCharges: 1, shaped: 1 };
  /** Which cage sprite to show (Cage Size milestones): 0 to 3. */
  cageTier = 0;

  private digging = false;
  private holdTimer = 0;
  private holdTime = 0;
  private clickCooldown = 0;
  private streak = 0;
  private streakTimer = 0;
  private previewCell = -1;
  private previewVersion = -1;
  private magnetTimer = 0;
  private sweepTimer = 0;
  private crackBudget = CRACK_BUDGET;
  private readonly known = new Set<UpgradeId>();
  /** Lights that last a while: blasts and Crystal Pick flashes. */
  private readonly flashes: { x: number; y: number; radius: number; ticks: number }[] = [];
  /** Exposed crystal clusters near the current slab (cell indices), and the world version they are for. */
  private crystalCells: number[] = [];
  private crystalVersion = -1;
  /** Pick hits so far (Rune Pick). */
  private hits = 0;
  private readonly rng: () => number;

  constructor(seed: number, world?: World) {
    this.world = world ?? new World(seed);
    this.lift = new Lift(this.world.cols);
    this.rng = mulberry32(this.world.seed ^ 0x5bd1e995);
    this.collapse = new Collapse(this.world, this, this.lift.col0);
    this.crew = new Crew(this.world);
    this.slabs = new Slabs(this.world);
    this.recompute();
    this.acknowledgeUnlocks();
  }

  /** Refreshes the derived stats after levels changed. */
  recompute(): void {
    const l = this.levels;
    const x = this.extras;
    x.clear();
    for (const u of UPGRADES) for (const m of u.milestones) if (l[u.id] >= m.level) x.add(m.extra);

    this.pickTier = pickTier(this.blueprints);
    this.power = pickPower(l.pickPower) * Math.pow(PICK_TIER_MULT, this.pickTier);
    this.reach = pickReach(l.reach);
    this.rate = holdRate(l.swingSpeed);
    this.critChance = critChance(l.critChance);
    this.critMult = critMultiplier(l.critDamage) * (this.blueprints.has('obsidianPick') ? 1.5 : 1);
    this.splinterChance = splinterChance(l.splinter);
    this.luckChance = luckChance(l.luck);

    this.liftPxPerSec = liftSpeed(l.winch) * TILE;
    this.capacity = cageCapacity(l.cageSize);
    this.magnetPx = magnetTiles(l.magnet) * TILE;
    this.marketMult = marketMult(l.market);
    const hands = quickHands(l.quickHands);
    this.lift.waitSeconds = LIFT_IDLE_SECONDS * hands;
    this.lift.unloadSeconds = x.has('instantUnload') ? 0 : LIFT_UNLOAD_SECONDS * hands;
    this.lift.expressY = x.has('expressSale') ? EXPRESS_SALE_M * TILE : null;
    this.cageTier = x.has('cageTier3') ? 3 : x.has('cageTier2') ? 2 : x.has('cageTier1') ? 1 : 0;

    ORE_LINES.forEach((id, biome) => {
      this.oreMult[biome] = oreValueMult(l[id]);
      if (l[id] >= 25) this.world.enrich(biome, RICH_VEIN_BONUS);
    });

    this.collapsePower = collapsePower(l.collapsePower) * (this.blueprints.has('corePick') ? 2 : 1);
    this.world.setLooseScale(looseGround(l.looseGround));
    this.gravityBonus = 1 + gravityDividend(l.dividend);
    this.aftershock = aftershockRadius(l.aftershock);
    this.chainTicks = Math.round(chainWindow(l.longEcho) / TICK_DT);
    this.stressRange = stressSense(l.stressSense);
    this.splash = x.has('splash');

    this.drill.installed = l.drillPower > 0;
    this.drill.width = bitWidth(l.bitWidth);
    this.drillDps = drillDps(l.drillPower) * (x.has('secondBit') ? 2 : 1);
    this.overdriveSeconds = overdriveSeconds(l.overdrive);
    this.lift.raise = this.drill.installed ? TILE : 0;

    const c = this.crewSkills;
    c.count = l.headcount;
    c.dps = moleDps(l.claws);
    c.speed = moleSpeed(l.legs);
    c.sack = l.sacks;
    c.nose = noseChance(l.nose);
    c.critChance = x.has('moleCrit') ? Math.max(0.1, this.critChance) : 0;
    c.critMult = this.critMult;
    c.leap = x.has('leap');
    c.collector = x.has('collector');
    c.veinFollow = x.has('veinFollow');

    const b = this.blast;
    b.damage = blastDamage(l.powder);
    b.radius = blastRadius(l.blastRadius);
    b.chargeTime = chargeSeconds(l.fuseFactory);
    b.maxCharges = maxCharges(l.stockpile);
    b.shaped = shapedCharge(l.shapedCharge);
  }

  /** Depth of the dig front in meters. */
  get depth(): number {
    return (this.world.deepestDug + 1) * METERS_PER_TILE;
  }

  get quaking(): boolean {
    return this.quakeTicks > 0;
  }

  /** Dynamite exists once the first level of Powder is bought. */
  get hasDynamite(): boolean {
    return this.levels.powder > 0;
  }

  unlocked(id: UpgradeId): boolean {
    const u = upgradeDef(id).unlock;
    switch (u.kind) {
      case 'start':
        return true;
      case 'firstSale':
        return this.earned > 0;
      case 'depth':
        return this.depth >= u.meters;
      case 'caveIn':
        return this.stats.caveIns > 0;
      case 'line':
        return this.levels[u.id] >= u.level;
      case 'system':
        return false;
    }
  }

  /** Takes note of every line that is open now, without announcing it (start, after loading). */
  acknowledgeUnlocks(): void {
    for (const u of UPGRADES) if (this.unlocked(u.id)) this.known.add(u.id);
  }

  cost(id: UpgradeId): number {
    return costOf(id, this.levels[id]);
  }

  maxed(id: UpgradeId): boolean {
    return this.levels[id] >= upgradeDef(id).maxLevel;
  }

  canBuy(id: UpgradeId): boolean {
    // gem values are fractions of a tile's worth; do not let a rounding error block a purchase
    return this.unlocked(id) && !this.maxed(id) && this.cash + 1e-6 >= this.cost(id);
  }

  /**
   * Buys `count` levels (all of them or none), or with Infinity as many as
   * the cash allows (at least one).
   */
  private buy(id: UpgradeId, count: number): void {
    const def = upgradeDef(id);
    const before = this.levels[id];
    const want = Math.min(count, def.maxLevel - before);
    if (!this.unlocked(id) || want <= 0) {
      this.events.push({ type: 'denied', id });
      return;
    }
    const all = count === Infinity;
    const { cost, levels } = bulkCost(id, before, want, all ? this.cash + 1e-6 : Infinity);
    if (levels === 0 || (!all && levels < want) || cost > this.cash + 1e-6) {
      this.events.push({ type: 'denied', id });
      return;
    }
    this.cash = Math.max(0, this.cash - cost);
    this.levels[id] = before + levels;
    this.recompute();
    // the first Powder comes with a full store, and new Stockpile room comes filled
    if (id === 'powder' && before === 0) this.explosives.charges = this.blast.maxCharges;
    if (id === 'stockpile') this.explosives.charges = Math.min(this.blast.maxCharges, this.explosives.charges + levels);
    this.events.push({ type: 'buy', id, level: this.levels[id], count: levels });
    for (const m of def.milestones) {
      if (m.level > before && m.level <= this.levels[id]) this.events.push({ type: 'milestone', id, level: m.level, extra: m.extra });
    }
  }

  private pay(amount: number): void {
    this.cash += amount;
    this.earned += amount;
  }

  /** Advances the game by one tick (1/60 s). */
  step(input: SimInput): void {
    this.events.length = 0;
    this.ticks++;
    this.sinceSwing += TICK_DT;
    this.crackBudget = CRACK_BUDGET;
    for (const order of input.buy) {
      if (typeof order === 'string') this.buy(order, 1);
      else this.buy(order.id, order.count);
    }
    if (input.blueprint) this.build(input.blueprint);
    for (let i = this.flashes.length - 1; i >= 0; i--) if (--this.flashes[i].ticks <= 0) this.flashes.splice(i, 1);
    if (input.overdrive && this.drill.activate(this.overdriveSeconds)) this.events.push({ type: 'overdrive', on: true });
    if (input.throwAt) this.throwDynamite(input.throwAt.x, input.throwAt.y);
    this.dig(input);
    if (this.quakeTicks > 0) this.quake();
    this.machines();
    this.collapse.update();
    const met = this.slabs.update();
    if (met >= 0) this.events.push({ type: 'slabMet', biome: met });
    this.updateGems(input.pointer);
    const fast = this.extras.has('overdriveLift') && this.drill.overdriving ? 2 : 1;
    const e = this.lift.update(this.world, this.liftPxPerSec * fast, this.capacity);
    if (e) {
      if (e.type === 'sale') {
        this.trips++;
        const bonus = this.extras.has('bonusTrip') && this.trips % BONUS_TRIP_EVERY === 0;
        const amount = e.amount * this.marketMult * (bonus ? 2 : 1);
        this.pay(amount);
        this.events.push({ type: 'sale', amount, gems: e.gems, y: e.y, express: e.y > 0, bonus });
      } else {
        this.events.push(e);
      }
    }
    while (this.depth >= this.nextFlag) {
      const reward = flagReward(this.nextFlag);
      this.pay(reward);
      this.events.push({ type: 'flag', depth: this.nextFlag, reward });
      this.nextFlag += FLAG_EVERY_M;
    }
    const biome = biomeIndexForRow(Math.max(0, this.world.deepestDug));
    if (!(this.biomesSeen & (1 << biome))) {
      this.biomesSeen |= 1 << biome;
      this.events.push({ type: 'biome', biome });
    }
    for (const u of UPGRADES) {
      if (this.known.has(u.id) || !this.unlocked(u.id)) continue;
      this.known.add(u.id);
      this.events.push({ type: 'unlock', id: u.id });
    }
  }

  // ---------------------------------------------------------- workshop

  /** Builds a blueprint with Plate Cores (each needs the one before it). */
  private build(id: BlueprintId): void {
    const def = blueprintDef(id);
    if (!canBuild(id, this.blueprints) || this.cores < def.cost) {
      this.events.push({ type: 'denied', id });
      return;
    }
    this.cores -= def.cost;
    this.blueprints.add(id);
    this.recompute();
    this.events.push({ type: 'blueprint', id });
  }

  // ------------------------------------------------------------ digging

  private dig(input: SimInput): void {
    const p = input.pointer;
    if (p) {
      const col = Math.floor(p.x / TILE);
      const row = Math.floor(p.y / TILE);
      this.hover = { col, row };
      this.targets = digTargets(this.world, col, row, this.reach, this.extras.has('fullSwing') ? 1 : RADIUS_EDGE_FALLOFF);
    } else {
      this.hover = null;
      this.targets = [];
    }
    this.look();

    // click = instant hit, hold = repeated hits
    this.clickCooldown -= TICK_DT;
    if (input.pressed) this.digging = p !== null;
    if (!input.down && !input.pressed) this.digging = false;
    if (!this.digging || !p) {
      this.holdTimer = 0;
      this.holdTime = 0;
      return;
    }
    if (input.pressed) {
      if (this.clickCooldown <= 0) {
        this.swing(p);
        this.clickCooldown = CLICK_MIN_INTERVAL;
      }
      this.holdTimer = 0;
      return;
    }
    this.holdTimer += TICK_DT;
    this.holdTime += TICK_DT;
    // Momentum: the longer the button is held, the faster the swings
    const ramp = this.extras.has('momentum') ? 1 + MOMENTUM_BONUS * Math.min(1, this.holdTime / MOMENTUM_SECONDS) : 1;
    const period = 1 / (this.rate * ramp);
    if (this.holdTimer >= period) {
      this.holdTimer -= period;
      this.swing(p);
    }
  }

  /** Works out what would fall if the hovered tile were removed (only when that changed). */
  private look(): void {
    const w = this.world;
    const h = this.hover;
    const cell = h && w.isExposed(h.col, h.row) ? h.row * w.cols + h.col : -1;
    if (cell === this.previewCell && w.version === this.previewVersion) return;
    this.previewCell = cell;
    this.previewVersion = w.version;
    const support = this.collapse.support;
    if (cell < 0 || !h) {
      support.clearFalls();
      this.preview.tiles = 0;
      this.preview.mass = 0;
      return;
    }
    this.preview.tiles = support.whatFalls(h.col, h.row);
    this.preview.mass = support.fallMass;
  }

  /** One pick hit on the current targets. */
  private swing(p: { x: number; y: number }): void {
    const hover = this.hover;
    if (this.targets.length === 0 || !hover) return;
    this.sinceSwing = 0;
    this.hits++;
    const base = this.power * this.cheatPower;
    for (const t of this.targets) {
      const tile = this.world.tileAt(t.col, t.row);
      const def = tileDef(tile);
      let damage = base * t.power;
      // Copper Pick: ore gives way twice as fast
      if (def.ore && this.blueprints.has('copperPick')) damage *= 2;
      let crit = false;
      let twice = false;
      if (this.critChance > 0 && this.rng() < this.critChance) {
        crit = true;
        damage *= this.critMult;
        // Double Crit: a crit rolls once more, and a second crit doubles the hit (not the multiplier
        // again: squared, it made crit damage grow with the square of Heavy Head and ran away)
        if (this.extras.has('doubleCrit') && this.rng() < this.critChance) {
          twice = true;
          damage *= DOUBLE_CRIT_MULT;
        }
      }
      // sparks fly from where the pick actually landed
      const center = t.col === hover.col && t.row === hover.row;
      const x = center ? p.x : t.col * TILE + TILE / 2;
      const y = center ? p.y : t.row * TILE + TILE / 2;
      if (SLAB[tile]) {
        // Bone Pick: made for slabs
        if (this.blueprints.has('bonePick')) damage *= 2;
        if (crit) this.critHit(x, y, damage, twice);
        this.slabHit(SLAB[tile] - 1, t.col, t.row, damage, 'pick', x, y);
        continue;
      }
      const res = this.world.damage(t.col, t.row, damage);
      if (!res.hit) continue;
      if (crit) this.critHit(x, y, damage, twice);
      if (res.broken) this.broke(t.col, t.row, res.tile, 'pick', 1, damage, 0);
      else this.events.push({ type: 'hit', col: t.col, row: t.row, x, y, mat: def.material });
      // Crackle: a crit cracks the tiles around it
      if (crit && this.extras.has('crackle')) {
        for (const [dc, dr] of NEIGHBORS) this.hitTile(t.col + dc, t.row + dr, damage * CRACKLE_DAMAGE, 'splinter');
      }
      // Iron Pick: the blow carries on into the tile behind
      if (this.blueprints.has('ironPick')) this.hitBehind(t.col, t.row, damage * IRON_BEHIND);
    }
    if (this.extras.has('sparkStrike')) this.spark(hover.col, hover.row, base * SPARK_DAMAGE, p);
    // Rune Pick: every twentieth hit is a small blast
    if (this.blueprints.has('runePick') && this.hits % RUNE_EVERY === 0) {
      this.blastAt({ x: p.x, y: p.y, radius: 1.6, damage: base * 3, second: true });
    }
  }

  private critHit(x: number, y: number, damage: number, twice: boolean): void {
    this.stats.crits++;
    this.events.push({ type: 'crit', x, y, damage, double: twice });
    // Crystal Pick: a crit flashes and lights the place for a while
    if (this.blueprints.has('crystalPick')) {
      this.flashes.push({ x, y, radius: CRIT_FLASH_RADIUS, ticks: Math.round(CRIT_FLASH_SECONDS / TICK_DT) });
      this.events.push({ type: 'critFlash', x, y });
    }
  }

  /** Iron Pick: the tile on the far side of a hit tile, away from the open space it was hit from. */
  private hitBehind(col: number, row: number, damage: number): void {
    const w = this.world;
    for (const [dc, dr] of NEIGHBORS) {
      if (!w.isOpen(col + dc, row + dr)) continue;
      if (w.isSolid(col - dc, row - dr)) this.hitTile(col - dc, row - dr, damage, 'splinter');
      return;
    }
  }

  /** Spark Strike: a spark jumps from the hit to another exposed tile nearby. */
  private spark(col: number, row: number, damage: number, p: { x: number; y: number }): void {
    const w = this.world;
    const reach = Math.floor(SPARK_REACH);
    const r2 = SPARK_REACH * SPARK_REACH;
    const found: number[] = [];
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        if ((dx === 0 && dy === 0) || dx * dx + dy * dy > r2) continue;
        if (w.isExposed(col + dx, row + dy)) found.push(dx, dy);
      }
    }
    if (found.length === 0) return;
    const k = Math.floor(this.rng() * (found.length / 2)) * 2;
    const c = col + found[k];
    const r = row + found[k + 1];
    this.events.push({ type: 'spark', x: p.x, y: p.y, toX: c * TILE + TILE / 2, toY: r * TILE + TILE / 2 });
    this.hitTile(c, r, damage, 'spark');
  }

  /** Damages a tile and handles its breaking. Returns true when it broke. A slab tile passes the hit to its pool. */
  private hitTile(col: number, row: number, damage: number, by: BreakCause, mult = 1, generation = 0): boolean {
    const slab = SLAB[this.world.tileAt(col, row)];
    if (slab) {
      const cause: SlabCause = by === 'blast' ? 'blast' : by === 'impact' ? 'impact' : by === 'pick' ? 'pick' : 'other';
      this.slabHit(slab - 1, col, row, damage, cause, col * TILE + TILE / 2, row * TILE + TILE / 2);
      return false;
    }
    const res = this.world.damage(col, row, damage);
    if (!res.broken) return false;
    this.broke(col, row, res.tile, by, mult, damage, generation);
    return true;
  }

  /**
   * A tile is gone: report it, free its ore, let whatever rested on it know,
   * and maybe splinter into its neighbors.
   */
  private broke(col: number, row: number, tile: TileId, by: BreakCause, mult: number, damage = 0, generation = 0): void {
    const def = tileDef(tile);
    const x = col * TILE + TILE / 2;
    const y = row * TILE + TILE / 2;
    this.events.push({ type: 'break', col, row, x, y, mat: def.material, ore: def.ore, by });
    if (def.find) this.openFind(def.find, col, row, by);
    if (def.ore) this.spill(def.ore, col, row, mult);
    // a tile that shattered on landing never occupied the cell it came down in
    if (by !== 'shatter') this.collapse.opened(col, row);
    const splinters = by === 'pick' || (by === 'splinter' && generation > 0 && this.extras.has('chainSplinter'));
    if (!splinters || generation >= SPLINTER_GENERATIONS || this.splinterChance <= 0 || this.rng() >= this.splinterChance) return;
    this.events.push({ type: 'splinter', x, y, mat: def.material });
    const hit = (damage || this.power) * SPLINTER_DAMAGE;
    for (const [dc, dr] of NEIGHBORS) this.hitTile(col + dc, row + dr, hit, 'splinter', 1, generation + 1);
  }

  /** An ore tile bursts into gems. `mult`: extra value (cave-in bonus, chain). */
  private spill(ore: OreId, col: number, row: number, mult: number): void {
    const def = oreDef(ore);
    let times = 1;
    if (this.luckChance > 0 && this.rng() < this.luckChance) {
      times = this.extras.has('triple') && this.rng() < TRIPLE_SHARE ? 3 : 2;
      this.stats.lucky++;
      this.events.push({ type: 'lucky', x: col * TILE + TILE / 2, y: row * TILE + TILE / 2, mult: times });
    }
    const count = (def.rare ? GEMS_PER_RARE : GEMS_PER_COMMON) * times;
    const quake = this.quakeTicks > 0 ? QUAKE_VALUE : 1;
    const each = (oreTileValue(def.value, def.biome, row) * this.oreMult[biomeIndexForRow(row)] * mult * quake) / (count / times);
    for (let i = 0; i < count; i++) {
      const x = col * TILE + 4 + this.rng() * 8;
      const y = row * TILE + 5 + this.rng() * 6;
      const vx = (this.rng() - 0.5) * 150;
      const vy = -70 - this.rng() * 120;
      this.addGem(x, y, vx, vy, ore, each, Math.floor(this.rng() * 2));
    }
  }

  /** Puts a gem into the pool. When it is full the oldest loose gem is banked to make room. Returns its index or -1. */
  private addGem(x: number, y: number, vx: number, vy: number, ore: OreId, value: number, variant: number): number {
    let i = this.gems.spawn(x, y, vx, vy, ore, value, variant);
    if (i >= 0) return i;
    const old = this.gems.oldestIdle();
    if (old < 0) {
      this.pay(value);
      return -1;
    }
    this.pay(this.gems.value[old]);
    this.gems.remove(old);
    i = this.gems.spawn(x, y, vx, vy, ore, value, variant);
    return i;
  }

  // ----------------------------------------------------------- machines

  /** One tick of the drill, the moles, dynamite and the self-working extras. */
  private machines(): void {
    const was = this.drill.overdriving;
    if (this.drill.update(this.world, this.lift, this.drillDps, this, this.extras.has('sparkBit'))) {
      this.events.push({ type: 'drillDown', row: this.drill.row });
    }
    if (was && !this.drill.overdriving) this.events.push({ type: 'overdrive', on: false });

    this.crew.update(this, this.crewSkills);
    this.stats.galleries = this.crew.galleries;

    const b = this.blast;
    if (this.hasDynamite) {
      const out = this.explosives.update(this.world, b.chargeTime, b.maxCharges, this.extras.has('aftermath'));
      for (const blast of out.blasts) this.blastAt(blast);
      if (out.charged) this.events.push({ type: 'chargeReady' });
    }
    const burning = this.explosives.burning;
    for (let i = burning.length - 1; i >= 0; i--) {
      const f = burning[i];
      const col = f.cell % this.world.cols;
      const row = (f.cell - col) / this.world.cols;
      f.ticks--;
      if (f.ticks <= 0 || this.world.tiles[f.cell] === 0 || this.hitTile(col, row, f.dps * TICK_DT, 'burn')) burning.splice(i, 1);
    }

    if (this.extras.has('deepMagnet')) {
      this.magnetTimer += TICK_DT;
      if (this.magnetTimer >= DEEP_MAGNET_SECONDS) {
        this.magnetTimer = 0;
        this.deepMagnet();
      }
    }
    if (this.extras.has('selfSweep')) {
      this.sweepTimer += TICK_DT;
      if (this.sweepTimer >= SELF_SWEEP_SECONDS) {
        this.sweepTimer = 0;
        this.selfSweep();
      }
    }
  }

  drillHit(col: number, row: number, damage: number): void {
    this.hitTile(col, row, damage, 'drill');
  }

  // CrewHost
  moleHit(col: number, row: number, damage: number): boolean {
    return this.hitTile(col, row, damage, 'mole');
  }

  molePop(col: number, row: number): void {
    this.hitTile(col, row, Infinity, 'mole');
  }

  moleDeliver(x: number, y: number, ores: readonly number[], values: readonly number[]): void {
    for (let k = 0; k < ores.length; k++) {
      const i = this.addGem(x + (this.rng() - 0.5) * 6, y, (this.rng() - 0.5) * 40, -60, ores[k], values[k], k % 2);
      if (i < 0) continue;
      // handed over: it goes straight into the cage once there is room
      this.gems.tagged[i] = 1;
      this.gems.age[i] = 1;
    }
  }

  moleEvent(e: MoleEvent): void {
    this.events.push(e);
  }

  private throwDynamite(x: number, y: number): void {
    const b = this.blast;
    if (!this.hasDynamite || !this.explosives.throw(this.world, x, y, b.radius, b.damage)) return;
    this.events.push({ type: 'throw', x, y });
  }

  /**
   * A blast: every tile within the radius takes damage, buried or not, more
   * at the middle. Keystones take Shaped Charge on top (Pillar Breaker
   * breaks them outright). Loose gems are thrown outward and moles dazed.
   */
  private blastAt(b: Blast): void {
    const w = this.world;
    const support = this.collapse.support;
    const shaped = this.blast.shaped;
    const breaker = this.extras.has('pillarBreaker');
    const burns = this.extras.has('burningGround') && !b.second;
    const keystones = shaped > 1 || breaker;
    if (keystones) support.stress();
    if (!b.second) this.stats.blasts++;
    this.events.push({ type: 'blast', x: b.x, y: b.y, radius: b.radius, second: b.second });
    this.flashes.push({ x: b.x, y: b.y, radius: b.radius * TILE * BLAST_LIGHT_SCALE, ticks: Math.round(BLAST_LIGHT_SECONDS / TICK_DT) });
    const col0 = Math.floor(b.x / TILE);
    const row0 = Math.floor(b.y / TILE);
    const reach = Math.ceil(b.radius);
    // keystones are known for the ground as it was before the blast
    const hits: [number, number, number][] = [];
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const c = col0 + dx;
        const r = row0 + dy;
        if (!w.inBounds(c, r) || w.isOpen(c, r) || r > w.lockedBelow) continue;
        const d = Math.hypot((c + 0.5) * TILE - b.x, (r + 0.5) * TILE - b.y) / TILE;
        if (d > b.radius) continue;
        let damage = b.damage * (1 - ((1 - BLAST_RIM) * d) / b.radius);
        if (keystones && support.load[r * w.cols + c] >= CAVE_IN_MIN_TILES) damage = breaker ? Infinity : damage * shaped;
        hits.push([c, r, damage]);
      }
    }
    for (const [c, r, damage] of hits) {
      if (this.hitTile(c, r, damage, 'blast') || !burns || w.isOpen(c, r)) continue;
      this.explosives.burning.push({ cell: r * w.cols + c, ticks: Math.round(BURN_SECONDS / TICK_DT), dps: Math.min(1e12, damage) * BURN_SHARE });
    }
    // loose gems fly away from it
    const g = this.gems;
    const reachPx = b.radius * TILE * 1.6;
    for (let i = 0; i < g.count; i++) {
      if (g.state[i] === GemState.Flying) continue;
      const dx = g.x[i] - b.x;
      const dy = g.y[i] - b.y;
      const d = Math.hypot(dx, dy);
      if (d > reachPx || d < 0.01) continue;
      const push = 260 * (1 - d / reachPx);
      g.vx[i] = (dx / d) * push;
      g.vy[i] = (dy / d) * push - 120;
      g.state[i] = GemState.Loose;
    }
    this.crew.dazeNear(b.x, b.y, b.radius * TILE, this);
  }

  /** Deep Magnet: pulls the nearest rubble tile with ore in its range apart. */
  private deepMagnet(): void {
    const w = this.world;
    const cx = this.lift.centerX;
    const cy = this.lift.restY(w) - 9;
    const reach = Math.ceil(this.magnetPx / TILE);
    const r0 = Math.max(0, Math.floor(cy / TILE) - reach);
    const r1 = Math.min(w.rows - 1, Math.floor(cy / TILE) + reach);
    let best = -1;
    let bestD = this.magnetPx;
    for (let r = r0; r <= r1; r++) {
      for (let c = 0; c < w.cols; c++) {
        const t = w.tiles[r * w.cols + c];
        if (!LOOSE[t] || !tileDef(t).ore) continue;
        const d = Math.hypot((c + 0.5) * TILE - cx, (r + 0.5) * TILE - cy);
        if (d <= bestD) {
          bestD = d;
          best = r * w.cols + c;
        }
      }
    }
    if (best < 0) return;
    const col = best % w.cols;
    const row = (best - col) / w.cols;
    this.events.push({ type: 'magnetPull', x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 });
    this.hitTile(col, row, Infinity, 'magnet');
  }

  /** Self-Sweep: a rubble tile near the dig front falls apart by itself, ore first. */
  private selfSweep(): void {
    const w = this.world;
    const r0 = Math.max(0, w.deepestDug - SWEEP_BAND);
    const r1 = Math.min(w.rows - 1, w.deepestDug + 1);
    let any = -1;
    let ore = -1;
    const n = (r1 - r0 + 1) * w.cols;
    const start = Math.floor(this.rng() * n);
    for (let k = 0; k < n && ore < 0; k++) {
      const i = r0 * w.cols + ((start + k) % n);
      const t = w.tiles[i];
      if (!LOOSE[t]) continue;
      const col = i % w.cols;
      if (!w.isExposed(col, (i - col) / w.cols)) continue;
      if (tileDef(t).ore) ore = i;
      else if (any < 0) any = i;
    }
    const i = ore >= 0 ? ore : any;
    if (i < 0) return;
    const col = i % w.cols;
    this.hitTile(col, (i - col) / w.cols, Infinity, 'crumble');
  }

  // ----------------------------------------------- cave-ins (CollapseHost)

  random(): number {
    return this.rng();
  }

  trembling(tiles: number, col: number, row: number): void {
    this.events.push({ type: 'tremble', tiles, x: (col + 0.5) * TILE, y: (row + 0.5) * TILE });
  }

  caveIn(info: CaveIn): void {
    if (!info.big) {
      this.events.push({ type: 'cavein', bounty: 0, jackpot: false, ...info });
      return;
    }
    const quake = this.quakeTicks > 0 ? QUAKE_VALUE : 1;
    let bounty = info.tiles * CAVE_IN_BOUNTY_SHARE * this.tileWorth(Math.floor(info.y / TILE)) * this.gravityBonus * chainBonus(info.chain) * quake;
    const jackpot = this.extras.has('jackpot') && this.rng() < JACKPOT_CHANCE;
    if (jackpot) bounty *= JACKPOT_MULT;
    this.pay(bounty);
    this.events.push({ type: 'cavein', bounty, jackpot, ...info });
    if (this.extras.has('freeThrow')) this.explosives.freeThrow = true;
    const s = this.stats;
    s.caveIns++;
    s.tilesFallen += info.tiles;
    s.biggestTiles = Math.max(s.biggestTiles, info.tiles);
    s.biggestMagnitude = Math.max(s.biggestMagnitude, info.magnitude);
    s.bestChain = Math.max(s.bestChain, info.chain + 1);
    if (this.quakeTicks > 0) return;
    const echo = this.extras.has('echoCharge') ? 2 : 1;
    this.seismo += (info.tiles * (1 + QUAKE_CHAIN_BONUS * echo * Math.min(CHAIN_MAX_LINKS, info.chain))) / QUAKE_TILES;
    if (this.seismo >= 1) this.startQuake();
  }

  landed(col: number, row: number, energy: number, count: number, shattered: number, tile: TileId): void {
    this.stats.shattered += shattered;
    const mat = tileDef(tile).material;
    this.events.push({ type: 'impact', col, row, x: col * TILE + TILE / 2, y: (row + 1) * TILE, energy, count, shattered, mat });
    // Crack Supports: the blow runs on into the keystones nearby
    if (!this.extras.has('crackSupports') || energy <= 0 || this.crackBudget <= 0) return;
    this.crackBudget--;
    const w = this.world;
    const support = this.collapse.support;
    support.stress();
    const reach = CRACK_SUPPORTS_REACH;
    for (let r = row + 1 - reach; r <= row + 1 + reach; r++) {
      for (let c = col - reach; c <= col + reach; c++) {
        if (!w.inBounds(c, r) || support.load[r * w.cols + c] < CAVE_IN_MIN_TILES || !w.isExposed(c, r)) continue;
        this.hitTile(c, r, w.maxHpAt(c, r) * CRACK_SUPPORTS_SHARE, 'impact');
      }
    }
  }

  destroyed(col: number, row: number, tile: TileId, by: 'shatter' | 'impact', mult: number): void {
    this.broke(col, row, tile, by, mult);
  }

  /** Falling rock hit a slab: three times what it does to rock. */
  slabStrike(col: number, row: number, damage: number): void {
    const slab = SLAB[this.world.tileAt(col, row)];
    if (slab) this.slabHit(slab - 1, col, row, damage, 'impact', col * TILE + TILE / 2, row * TILE + TILE / 2);
  }

  // -------------------------------------------------------------- slabs

  private slabHit(b: number, col: number, row: number, damage: number, cause: SlabCause, x: number, y: number): void {
    const d = this.slabs.hit(b, col, row, damage, cause, this);
    const { blocked, broke } = slabHitResult;
    this.events.push({ type: 'slabHit', biome: b, x, y, damage: d, blocked, cause });
    if (broke) this.breakSlab(b);
  }

  /** A slab gives way: cash, Plate Cores, a chest, and the way down opens. */
  private breakSlab(b: number): void {
    const def = SLAB_DEFS[b];
    const top = slabTopRow(b);
    // at today's market price, so it stays a few minutes of income however rich the mine is
    const cash = SLAB_BOUNTY_TILES * this.tileWorth(top) * this.marketMult;
    const cols = this.slabs.breakSlab(b);
    for (const c of cols) for (let r = top; r < top + SLAB_ROWS; r++) this.collapse.opened(c, r);
    // the rubble beside the breach may have lost its footing too
    for (let c = 0; c < this.world.cols; c++) this.collapse.opened(c, top - 1);
    this.pay(cash);
    this.cores += def.cores;
    this.stats.cores += def.cores;
    this.stats.slabs++;
    const mid = cols.length > 0 ? (cols[0] + cols[cols.length - 1] + 1) / 2 : this.lift.col0 + 1;
    const x = mid * TILE;
    const y = (top + 1) * TILE + TILE / 2;
    this.events.push({ type: 'slabBreak', biome: b, x, y, cash, cores: def.cores, cols });
    // every slab leaves a chest, at least a rare one
    this.openCache(x, y, top, Rarity.Rare);
  }

  /**
   * Is world pixel (x, y) in the bright part of a light the game knows of?
   * The Mirror Plate asks. The lantern at the pointer is not one of them: its
   * light bounces off the mirror, so the pick needs another light to bite.
   */
  litAt(x: number, y: number): boolean {
    const near = (lx: number, ly: number, radius: number): boolean => {
      const r = radius * SLAB_LIT_SHARE;
      return (x - lx) * (x - lx) + (y - ly) * (y - ly) <= r * r;
    };
    if (near(this.lift.centerX, this.lift.y - 16, LIFT_LAMP_RADIUS)) return true;
    if (this.drill.installed) {
      const rx = this.lift.col0 * TILE + TILE;
      if (near(rx, this.drill.y + 8, this.drill.overdriving ? OVERDRIVE_LIGHT_RADIUS : RIG_LAMP_RADIUS)) return true;
    }
    for (const f of this.flashes) if (near(f.x, f.y, f.radius)) return true;
    for (const m of this.crew.moles) if (near(m.x + 8, m.y + 5, MOLE_LAMP_RADIUS)) return true;
    const cols = this.world.cols;
    for (const i of this.exposedCrystals()) {
      const c = i % cols;
      if (near(c * TILE + TILE / 2, ((i - c) / cols) * TILE + TILE / 2, CRYSTAL_LIGHT)) return true;
    }
    return false;
  }

  /** Exposed crystal clusters within reach of the current slab (they light it). */
  exposedCrystals(): readonly number[] {
    const w = this.world;
    if (this.crystalVersion === w.version) return this.crystalCells;
    this.crystalVersion = w.version;
    const out: number[] = [];
    const b = this.slabs.current;
    if (b >= 0) {
      const top = slabTopRow(b);
      for (let r = Math.max(0, top - 24); r < top; r++) {
        for (let c = 0; c < w.cols; c++) if (FIND[w.tiles[r * w.cols + c]] === Find.Crystal && w.isExposed(c, r)) out.push(r * w.cols + c);
      }
    }
    this.crystalCells = out;
    return out;
  }

  // -------------------------------------------------------------- finds

  /** Worth of one tile of the common ore of the biome at `row`, with its Ore Value line. */
  private tileWorth(row: number): number {
    const biome = biomeIndexForRow(row);
    const ore = oreDef(oresOfBiome(biome)[0]);
    return oreTileValue(ore.value, ore.biome, row) * this.oreMult[biome];
  }

  /** A cache bursts open: cash and, if it is good, Plate Cores. */
  private openCache(x: number, y: number, row: number, floor: RarityId): void {
    const rarity = rollRarity(() => this.rng(), floor);
    const cash = this.tileWorth(row) * cacheTiles(rarity);
    const cores = cacheCores(rarity);
    this.pay(cash);
    this.cores += cores;
    this.stats.cores += cores;
    this.stats.caches++;
    this.events.push({ type: 'find', kind: Find.Cache, rarity, x, y, cash, cores, gems: 0, piece: null, duplicate: false });
  }

  /** A find was broken (or cracked open by a fall): open it. */
  private openFind(kind: number, col: number, row: number, by: BreakCause): void {
    const x = col * TILE + TILE / 2;
    const y = row * TILE + TILE / 2;
    const biome = biomeIndexForRow(row);
    const [commonOre, rareOre] = oresOfBiome(biome);
    const spill = (ore: OreId, count: number, each: number): void => {
      for (let i = 0; i < count; i++) {
        this.addGem(x + (this.rng() - 0.5) * 8, y, (this.rng() - 0.5) * 170, -90 - this.rng() * 140, ore, each, Math.floor(this.rng() * 2));
      }
    };
    switch (kind) {
      case Find.Cache:
        this.openCache(x, y, row, Rarity.Common);
        return;
      case Find.Geode: {
        const rarity = rollRarity(() => this.rng(), Rarity.Common, this.extras.has('luckyCrack'));
        const gems = geodeGems(rarity) + this.levels.geodeCracker;
        const rare = oreDef(rareOre);
        spill(rareOre, gems, (oreTileValue(rare.value, rare.biome, row) * this.oreMult[biome]) / GEMS_PER_RARE);
        this.stats.geodes++;
        this.events.push({ type: 'find', kind, rarity, x, y, cash: 0, cores: 0, gems, piece: null, duplicate: false });
        return;
      }
      case Find.Fossil: {
        const piece = fossilPiece(hash2(this.world.seed + 931, col, row), row);
        const careful = by === 'pick' || this.extras.has('cleanCut');
        const chance = Math.min(1, FOSSIL_FIND_CHANCE * upgradeDef('fossilBrush').stat(this.levels.fossilBrush)) * (careful ? 1 : 0.5);
        if (this.rng() < chance) {
          const had = this.collection.get(piece) ?? 0;
          this.collection.set(piece, had + 1);
          const cash = had > 0 ? this.tileWorth(row) * FOSSIL_DUPLICATE_TILES : 0;
          this.pay(cash);
          this.stats.fossils++;
          this.events.push({ type: 'find', kind, rarity: had > 0 ? Rarity.Common : Rarity.Epic, x, y, cash, cores: 0, gems: 0, piece, duplicate: had > 0 });
        } else {
          const cash = this.tileWorth(row) * FOSSIL_DUST_TILES;
          this.pay(cash);
          this.events.push({ type: 'find', kind, rarity: Rarity.Common, x, y, cash, cores: 0, gems: 0, piece: null, duplicate: false });
        }
        return;
      }
      case Find.Crystal: {
        const common = oreDef(commonOre);
        spill(commonOre, CRYSTAL_GEMS, (oreTileValue(common.value, common.biome, row) * this.oreMult[biome]) / GEMS_PER_COMMON);
        this.stats.crystals++;
        this.events.push({ type: 'find', kind, rarity: Rarity.Common, x, y, cash: 0, cores: 0, gems: CRYSTAL_GEMS, piece: null, duplicate: false });
        return;
      }
    }
  }

  // -------------------------------------------------------------- quake

  /** Starts a quake now (a full seismograph does it by itself). */
  startQuake(): void {
    this.seismo = 1;
    this.quakeTicks = QUAKE_TICKS;
    this.stats.quakes++;
    this.events.push({ type: 'quake', on: true });
  }

  /** One tick of quake: every so often a few exposed tiles near the dig front crack by themselves. */
  private quake(): void {
    const w = this.world;
    this.quakeTicks--;
    this.seismo = this.quakeTicks / QUAKE_TICKS;
    if (this.quakeTicks === 0) {
      this.events.push({ type: 'quake', on: false });
      return;
    }
    if (this.quakeTicks % QUAKE_CRACK_TICKS !== 0) return;
    const top = Math.max(0, w.deepestDug - QUAKE_BAND);
    const span = Math.min(w.rows - 1, w.deepestDug + 1) - top + 1;
    for (let k = 0; k < QUAKE_CRACKS; k++) {
      for (let tries = 0; tries < 16; tries++) {
        const col = Math.floor(this.rng() * w.cols);
        const row = top + Math.floor(this.rng() * span);
        if (!w.isExposed(col, row)) continue;
        this.hitTile(col, row, w.maxHpAt(col, row) * QUAKE_CRACK_DAMAGE, 'quake');
        break;
      }
    }
  }

  // --------------------------------------------------------------- gems

  private updateGems(pointer: { x: number; y: number } | null): void {
    const g = this.gems;
    const lift = this.lift;
    const w = this.world;
    g.physics(w);
    if (this.streakTimer > 0) this.streakTimer -= TICK_DT;

    const cageX = lift.centerX;
    const cageY = lift.y - 9;
    const magnetY = lift.restY(w) - 9;
    const m2 = this.magnetPx * this.magnetPx;
    const s2 = SWEEP_RADIUS * SWEEP_RADIUS;

    for (let i = 0; i < g.count; i++) {
      if (g.state[i] === GemState.Flying) {
        g.px[i] = g.x[i];
        g.py[i] = g.y[i];
        const dx = cageX - g.x[i];
        const dy = cageY - g.y[i];
        const dist = Math.hypot(dx, dy);
        // vx doubles as the current flight speed
        g.vx[i] = Math.min(FLY_MAX, g.vx[i] + FLY_ACCEL * TICK_DT);
        const move = g.vx[i] * TICK_DT;
        if (dist <= Math.max(7, move)) {
          this.streak = this.streakTimer > 0 ? this.streak + 1 : 0;
          this.streakTimer = 0.45;
          lift.receive(g.value[i]);
          this.events.push({ type: 'gem', ore: g.ore[i], streak: this.streak });
          g.remove(i);
          i--;
          continue;
        }
        g.x[i] += (dx / dist) * move;
        g.y[i] += (dy / dist) * move;
        continue;
      }

      if (!g.tagged[i]) {
        const mx = g.x[i] - cageX;
        const my = g.y[i] - magnetY;
        let tag = mx * mx + my * my <= m2 || g.age[i] > AUTO_TAG_SECONDS;
        if (!tag && pointer) {
          const sx = g.x[i] - pointer.x;
          const sy = g.y[i] - pointer.y;
          tag = sx * sx + sy * sy <= s2;
        }
        // buried by falling rubble: it is collected rather than lost
        if (!tag && w.isSolid(Math.floor(g.x[i] / TILE), Math.floor((g.y[i] - 2) / TILE))) tag = true;
        if (tag) g.tagged[i] = 1;
      }
      // a gem has to have left the rock before it is pulled in, or the burst is never seen
      if (g.tagged[i] && g.age[i] > 0.28 && lift.accepting && lift.load + lift.reserved < this.capacity) {
        g.state[i] = GemState.Flying;
        g.vx[i] = 90;
        lift.reserved++;
      }
    }
  }
}

const NEIGHBORS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
