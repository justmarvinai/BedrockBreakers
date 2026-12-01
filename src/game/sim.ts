import { ABYSS_TOP, BIOME_COUNT, BIOME_ROWS, CLICK_MIN_INTERVAL, FACTORY_X, FLOOR_H, FLOOR_W, HEART_TOP, METERS_PER_TILE, SLAB_ROWS, TICK_DT, TILE, WORLD_COLS, WORLD_ROWS } from '../config';
import { Find } from '../art/finds';
import type { MatId } from '../art/materials';
import { hash2, mulberry32 } from '../engine/rng';
import {
  ACHIEVEMENT_CHECK_TICKS,
  BUFF_MULT,
  BUILD_UP_SECONDS,
  CART_SPEED,
  CONTRACTS_FROM_M,
  CONTRACT_BOARD_STEP,
  CONTRACT_INCOME_SECONDS,
  CONTRACT_MIN_TILES,
  INCOME_WINDOW_SECONDS,
  EVENTS_FROM_M,
  FIELD_NOTES_STEP,
  FRAGMENT_TILES,
  GEM_RAIN_EVERY,
  GEM_RAIN_SECONDS,
  GEM_RAIN_SHARE,
  GOLDEN_SECONDS,
  GOLDEN_TILES,
  HEART_BOUNTY_TILES,
  MUSEUM_CACHE_CHANCE,
  MUSEUM_CRYSTAL_CHANCE,
  MUSEUM_DUPLICATE_TILES,
  MUSEUM_GEODE_CHANCE,
  MUSEUM_LAVA_CHANCE,
  MUSEUM_STAR_CHANCE,
  NIGHT_CREW_SECONDS,
  ROOF_FALL_SECONDS,
  SECOND_WIND_BASE,
  SECOND_WIND_MIN,
  SHIFT_FROM_M,
  SLAB_XP_TILES,
  TREMOR_ROWS,
  TROPHY_STEP,
  ARCH_FALL_TICKS,
  AUTO_BUY_SECONDS,
  PERK_PICKER_SECONDS,
  SMITH_SECONDS,
  CONVEYOR_RUBBLE_SECONDS,
  CONVEYOR_SPEED,
  COOLANT_DRAIN,
  COOL_HEAD_DRAIN,
  DEEP_CAVE_IN_FROM_BIOME,
  DEEP_CAVE_IN_TILES,
  DRONE_LAMP_RADIUS,
  HAUL_RADIUS,
  SAPPER_LOOK_SECONDS,
  SAPPER_ROWS,
  FLARE_COOLDOWN,
  FLARE_LIGHT_RADIUS,
  FLARE_SECONDS,
  HAMMER_COOLDOWN,
  HAMMER_HITS,
  HAMMER_ROWS,
  HEAT_PER_SECOND,
  LANTERN_RIG_RADIUS,
  LAVA_HEAT_MULT,
  LAVA_POCKET_UNITS,
  MORTAR_SECONDS,
  PILLAR_COOLDOWN,
  PILLAR_REACH,
  POCKET_HEAT,
  REGROW_CHANCE,
  REGROW_MIN_SECONDS,
  REGROW_NEIGHBORS,
  RELIC_CASH_TILES,
  RELIC_CORES,
  RELIC_DUPLICATE_TILES,
  RUBBLE_CHUTE_SECONDS,
  RUNE_DUPLICATE_TILES,
  RUNE_LOCK_COLS,
  SEEP_UNITS,
  SLAB_BIT_MULT,
  SWEEPER_REACH,
  SWEEPER_SECONDS,
  VENT_HEAT_MULT,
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
  blastSeconds,
  blastRadius,
  cageCapacity,
  chainBonus,
  chainWindow,
  chargeSeconds,
  collapseShare,
  critChance,
  critMultiplier,
  drillShare,
  flagReward,
  gravityDividend,
  holdRate,
  liftSpeed,
  looseGround,
  luckChance,
  magnetTiles,
  marketMult,
  maxCharges,
  moleShare,
  moleSpeed,
  noseChance,
  oreTileValue,
  oreValueMult,
  overdriveSeconds,
  pickDps,
  pickPower,
  pickReach,
  quickHands,
  shapedCharge,
  splinterChance,
  stressSense,
} from './balance';
import { Biome, biomeIndexForRow } from './biomes';
import { Collapse, type CaveIn, type CollapseHost } from './collapse';
import { digTargets, type DigTarget } from './digging';
import { Drill, type DrillHost } from './drill';
import { Drones, type DroneHost, type DroneJob } from './drones';
import { Explosives, type Blast } from './dynamite';
import { FLOOR_IDS, Factory, droneShare, type FloorId } from './factory';
import { newlyEarned, trophyCounts, type TrophyStat } from './achievements';
import { Contracts, type BuffId, type Contract, type ContractHost, type ContractKind } from './contracts';
import { RandomEvents, findRun, findVein, type EventKind } from './events';
import {
  Rarity,
  cacheCores,
  cacheTiles,
  collectionSet,
  fossilPiece,
  geodeGems,
  nextPiece,
  nextPieceOf,
  rollRarity,
  setOf,
  type RarityId,
} from './finds';
import { museumBonus, setComplete, type MuseumBonus } from './museum';
import { Perks, type PerkCard, type PerkDef, type PerkId } from './perks';
import { Legacy, shardsFor } from './prestige';
import { GemState, Gems } from './gems';
import { Heart } from './heart';
import { Heat } from './heat';
import { Lava, type LavaEvent } from './lava';
import { Lift } from './lift';
import { Crew, type CrewHost, type CrewSkills, type MoleEvent } from './moles';
import { Ore, oreDef, oresOfBiome, type OreId } from './ores';
import {
  UPGRADES,
  bulkCost,
  costOf,
  freshLevels,
  upgradeDef,
  type ExtraId,
  type Levels,
  type UpgradeGroup,
  type UpgradeId,
} from './shop';
import { SLAB_DEFS, SlabRule, Slabs, slabHitResult, type SlabBlock, type SlabCause, type SlabHost } from './slabs';
import { FIND, LOOSE, POOLED, RIGID, SLAB, SLAB_TILES, Tile, tileDef, type TileId } from './tiles';
import { treeNode, type NodeId } from './tree';
import {
  CRIT_FLASH_RADIUS,
  CRIT_FLASH_SECONDS,
  IRON_BEHIND,
  PICK_TIER_MULT,
  RUNE_EVERY,
  BLUEPRINTS,
  blueprintDef,
  canBuild,
  pickTier,
  type BlueprintId,
} from './workshop';
import { World } from './world';
import { HEART_CELLS, slabTopRow } from './worldgen';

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
  /** Workshop abilities: a flare thrown at this world pixel, a pillar charge at this one, the Seismic Hammer. */
  flareAt?: { x: number; y: number } | null;
  pillarAt?: { x: number; y: number } | null;
  hammer?: boolean;
  /** Turns the Auto-Buyer on or off for one shop group. */
  autoBuy?: UpgradeGroup | null;
  /** Takes card 0, 1 or 2 of the oldest perk offer. */
  perk?: number | null;
  /** Swaps the contract in this slot for another. */
  swapContract?: number | null;
  /** Buys a node of the Tectonic Tree with Core Shards. */
  treeNode?: NodeId | null;
  /** Builds or upgrades a floor of the factory. */
  floor?: FloorId | null;
  /** Puts one more drone on a job (delta 1, taken from the Miners) or one back to mining (-1). */
  droneJob?: { job: DroneJob; delta: 1 | -1 } | null;
}

/** The Workshop abilities with a cooldown of their own. */
export type AbilityId = 'flare' | 'pillar' | 'hammer';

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
  | 'crumble'
  /** An arch came down after its keystone broke. */
  | 'arch'
  /** A mining drone from the factory. */
  | 'drone';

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
  /** The pick overheated (on), or has cooled enough to strike again (off). */
  | { type: 'overheat'; on: boolean }
  /** The player tried to strike with an overheated pick. */
  | { type: 'tooHot'; x: number; y: number }
  /** Lava came out: a pocket broke, or it seeped up through the Basalt Cap. */
  | { type: 'lavaSpill'; x: number; y: number; cells: number; seep: boolean }
  | LavaEvent
  /** A keystone broke: its arch comes down, `stones` arch stones in all. */
  | { type: 'archFall'; x: number; y: number; stones: number }
  /** A rune lock broke. `left`: locks still sealing the slab. */
  | { type: 'lockBroken'; biome: number; x: number; y: number; left: number }
  /** The Bedrock moved on to its next rule; at the last one it sealed itself with rune locks. */
  | { type: 'slabPhase'; biome: number; phase: number }
  /** Core rock grew back into an open cell. */
  | { type: 'regrow'; col: number; row: number }
  /** A big cave-in deep down dropped a Plate Core. */
  | { type: 'deepCore'; x: number; y: number; tiles: number; biome: number }
  /** Workshop abilities and machines at work. */
  | { type: 'flare'; x: number; y: number }
  | { type: 'pillar'; x: number; y: number }
  /** `free`: Breaker's, which needs neither the blueprint nor the cooldown. */
  | { type: 'hammer'; x: number; y: number; free: boolean }
  | { type: 'mortar'; x: number; y: number }
  | { type: 'abilityReady'; id: AbilityId }
  /** The Rubble Chute pulled a rubble tile apart into the cage. */
  | { type: 'chute'; x: number; y: number }
  /** The miner reached a level (a perk offer waits). */
  | { type: 'levelUp'; level: number }
  | { type: 'perk'; id: PerkId; rarity: RarityId; points: number }
  /** A museum piece came out of a cache, a geode, a crystal, a lava pocket or star diamond. */
  | { type: 'piece'; piece: string; x: number; y: number; duplicate: boolean; cash: number }
  /** A museum set is whole: its bonus is on. */
  | { type: 'setComplete'; set: string }
  | { type: 'contractNew'; slot: number }
  | { type: 'contractDone'; slot: number; contract: Contract }
  | { type: 'buff'; id: BuffId; on: boolean }
  | { type: 'achievement'; id: string }
  /** A random event began (or, for those that last, ended). */
  | { type: 'event'; kind: EventKind; on: boolean; x: number; y: number }
  /** A golden tile broke in time: (x, y), and the cash it was worth. */
  | { type: 'goldenHit'; x: number; y: number; value: number }
  /** The lost cart was hit (a chest), or rolled away. */
  | { type: 'cart'; hit: boolean; x: number; y: number }
  /** Bonanza: a sale paid three times (`amount`: what it paid). */
  | { type: 'bonanza'; amount: number }
  /** The Heart's chamber was opened: the last fight begins. */
  | { type: 'heartMet' }
  /** A blow on the Heart: what its pool took. */
  | { type: 'heartHit'; x: number; y: number; damage: number; cause: SlabCause }
  /** The Heart beat; `heal`: what the beat gave back to its pool. */
  | { type: 'heartBeat'; heal: number }
  /** The Heart broke: the Abyss is open. */
  | { type: 'heartBreak'; x: number; y: number; cash: number; cores: number }
  /** The run reached the Core: a Tectonic Shift can be made. */
  | { type: 'shiftOpen' }
  /** A node of the Tectonic Tree was bought. */
  | { type: 'node'; id: NodeId }
  /** Plate Tectonics: a big cave-in dropped a slab fragment (a Plate Core). */
  | { type: 'fragment'; x: number; y: number }
  /** A floor of the factory was built or upgraded. */
  | { type: 'floor'; id: FloorId; level: number }
  /** The Smelter poured ingots. */
  | { type: 'ingot'; count: number }
  /** A mining drone struck a tile (the tile's center); `sapper`: a Sapper at its keystone. */
  | { type: 'droneHit'; x: number; y: number; mat: MatId; sapper: boolean }
  /** A Breaker struck a slab (or a rune lock): the tile's center. */
  | { type: 'droneBreak'; x: number; y: number; slab: boolean }
  /** A Hauler sent `count` loose gems to the cage from around (x, y). */
  | { type: 'haul'; x: number; y: number; count: number }
  /** The player moved a drone between jobs. */
  | { type: 'droneJob'; job: DroneJob; delta: number }
  | MoleEvent;

/** The card the Perk Picker takes: the rarest of an offer (between equals, the first). */
export function rarestCard(offer: readonly PerkCard[]): number {
  let best = 0;
  for (let i = 1; i < offer.length; i++) if (offer[i].rarity > offer[best].rarity) best = i;
  return best;
}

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
  runes: number;
  relics: number;
  arches: number;
  overheats: number;
  quenches: number;
  regrown: number;
  doubleCrits: number;
  flares: number;
  overdrives: number;
  /** The best single sale and cave-in bounty. */
  bestSale: number;
  bestBounty: number;
  contracts: number;
  events: number;
  carts: number;
  goldenHits: number;
  /** Ticks of play in this run. */
  ticks: number;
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
    runes: 0,
    relics: 0,
    arches: 0,
    overheats: 0,
    quenches: 0,
    regrown: 0,
    doubleCrits: 0,
    flares: 0,
    overdrives: 0,
    bestSale: 0,
    bestBounty: 0,
    contracts: 0,
    events: 0,
    carts: 0,
    goldenHits: 0,
    ticks: 0,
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
export class Sim implements CollapseHost, CrewHost, DrillHost, DroneHost, SlabHost {
  readonly world: World;
  readonly gems = new Gems();
  readonly lift: Lift;
  readonly collapse: Collapse;
  readonly drill = new Drill();
  readonly crew: Crew;
  readonly explosives = new Explosives();
  readonly slabs: Slabs;
  /** The Heart under The Bedrock (not alive in worlds made after it broke). */
  readonly heart: Heart;
  /** The factory on the surface and its mining drones. They belong to the run. */
  readonly factory = new Factory();
  readonly drones = new Drones();
  /** A drone's blow (from the pick's power, the Drone Bay and the Assembly Line). */
  droneDamage = 0;
  /** The keystone the Sappers strike (-1: none), and the tick of its next search. */
  private sapperCell = -1;
  private sapperLook = 0;
  /** The cells Breakers may strike, for the world as it was at `breakerVersion`. */
  private breakerCells: readonly number[] = [];
  private breakerVersion = -1;
  /** What outlasts a Tectonic Shift: shards, the tree, the cards, the museum, the trophies. */
  readonly legacy: Legacy;
  /** The Heart was broken in this run (Core Shards at the Shift). */
  heartBroken = false;
  /** The run has reached the Core: the Shift is open (announced once). */
  shiftOpen = false;
  /** Plate Cores in hand: the Workshop's currency. */
  cores = 0;
  /** Workshop blueprints owned. */
  readonly blueprints = new Set<BlueprintId>();
  /** Biomes (bit per index) the dig front has reached: each is announced once. */
  biomesSeen = 1;
  /** Pick tier from the Workshop (0 = the wooden pick). */
  pickTier = 0;
  cash = 0;
  /** Lifetime cash earned from sales and rewards. */
  earned = 0;
  levels: Levels = freshLevels();
  /** Cash per second coming in lately, contract payouts left out (contracts pay in it). Saved. */
  incomeRate = 0;
  /** What contracts paid this tick. */
  private contractCash = 0;
  stats: Stats = freshStats();
  ticks = 0;
  /** Trips the cage has sold (Bonus Trip counts them). */
  trips = 0;
  /** Depth in meters of the next flag to reach. */
  nextFlag = FLAG_EVERY_M;
  /** How far the first-cave-in tutorial has got (0 = not started; see ui/tutorial.ts). */
  tutorial = 0;
  /** How far the guided start has got (see ui/tutorial.ts, `Onboard`). */
  onboarding = 0;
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
  /** The pick's heat in the Magma. */
  readonly heat = new Heat();
  /** Molten lava in open cells. */
  readonly lava: Lava;
  /** Plate Cores already claimed for deep cave-ins: bit k of a biome = DEEP_CAVE_IN_TILES[k] reached there. */
  readonly deepRecords = new Uint8Array(BIOME_COUNT);
  /** Shop groups the Auto-Buyer works on. */
  readonly autoBuy = new Set<UpgradeGroup>();
  /** Flares: where each is, how fast it falls, and ticks of burning left. */
  readonly flares: { x: number; y: number; prevY: number; vy: number; ticks: number }[] = [];
  /** Ticks until each Workshop ability is ready again. */
  readonly cooldowns: Record<AbilityId, number> = { flare: 0, pillar: 0, hammer: 0 };
  /** Level, XP and perks of this run. */
  readonly perks = new Perks();
  readonly contracts = new Contracts();
  readonly randomEvents = new RandomEvents();
  /** What the museum's whole sets add (refreshed by `recompute`). */
  museum: MuseumBonus = museumBonus(new Map());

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
  /** Heat Shield: share of the heat a swing makes. Coolant Pump: how fast heat drains. */
  heatMult = 1;
  heatDrain = 1;
  /** Radius of the cage's lamp in pixels (Lantern Rig). */
  liftLampRadius = LIFT_LAMP_RADIUS;
  /** XP factor (Field Notes), damage factor on slabs (trophies), contract rewards (Contract Board). */
  xpMult = 1;
  slabMult = 1;
  contractMult = 1;
  /** Shatter chance added by Hollow Earth, and the drill's and moles' own damage before Night Crew. */
  shatterBonus = 0;
  /** Factors from the tree and the Shift cards: cave-in bounties, the seismograph, museum chances, slab payouts, light radii. */
  bountyMult = 1;
  seismoMult = 1;
  museumChance = 1;
  slabCash = 1;
  slabCores = 0;
  lightScale = 1;
  /** Ticks a quake lasts (Long Quake makes it longer). */
  quakeLength = QUAKE_TICKS;
  private drillBase = 0;
  private moleBase = 1;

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
  /** Arch stones waiting to come down after their keystone broke. */
  private archQueue: { cell: number; due: number }[] = [];
  /** Seconds each open cell of the Core has been open (for regrowth), capped at 255. */
  private readonly openAge: Uint8Array;
  private regrowTimer = 0;
  private conveyorTimer = 0;
  private chuteTimer = 0;
  private mortarTimer = 0;
  private buyTimer = 0;
  /** The Perk Picker's wait for the player, and the Pick Smith's and Factory Foreman's clock. */
  private perkTimer = 0;
  private smithTimer = 0;
  private sweeperTimer = 0;
  /** Gems spawned while this is set go straight to the cage (Rubble Chute, Dust Devil). */
  private tagSpawns = false;
  /** Roof Fall: the tick of the last cave-in that got its bonus. */
  private roofFallAt = -1e9;
  /** Restless Ground: ticks since the last Tremor it brought. */
  private tremorTimer = 0;
  /** Ore units and gems in the cage that have not been sold yet (the Smelter takes its share of each sale). */
  cargoUnits = 0;
  private cargoGems = 0;
  private readonly rng: () => number;
  /** Levels, contracts and events draw from their own stream, so they never change the dig's dice. */
  private readonly metaRng: () => number;

  constructor(seed: number, world?: World, legacy: Legacy = new Legacy()) {
    this.legacy = legacy;
    this.world = world ?? new World(seed, WORLD_COLS, WORLD_ROWS, legacy.rules());
    this.lift = new Lift(this.world.cols);
    this.rng = mulberry32(this.world.seed ^ 0x5bd1e995);
    this.metaRng = mulberry32(this.world.seed ^ 0x2c1b3c6d);
    this.collapse = new Collapse(this.world, this, this.lift.col0);
    this.crew = new Crew(this.world);
    this.slabs = new Slabs(this.world);
    this.heart = new Heart(this.world);
    // while the Heart is whole, nothing under its chamber can be dug
    if (this.heart.alive) {
      this.slabs.floor = ABYSS_TOP - 1;
      this.slabs.sync();
    }
    const lc = this.lift.col0;
    this.lava = new Lava(this.world, (c) => c === lc || c === lc + 1);
    this.openAge = new Uint8Array(this.world.cols * this.world.rows);
    this.recompute();
    this.acknowledgeUnlocks();
  }

  /** Museum pieces found, by id (more than 1: duplicates that sold). They outlast a Shift. */
  get collection(): Map<string, number> {
    return this.legacy.collection;
  }

  /** Achievements earned (ids). Their trophies count in `recompute`; they outlast a Shift. */
  get achievements(): Set<string> {
    return this.legacy.achievements;
  }

  /** Refreshes the derived stats after levels changed. */
  recompute(): void {
    const l = this.levels;
    const x = this.extras;
    x.clear();
    for (const u of UPGRADES) for (const m of u.milestones) if (l[u.id] >= m.level) x.add(m.extra);

    this.museum = museumBonus(this.collection);
    const m = this.museum;
    const trophy = trophyCounts(this.achievements);
    const tro = (stat: TrophyStat): number => 1 + TROPHY_STEP * trophy[stat];
    const pk = this.perks;
    const buff = (id: BuffId): number => (this.contracts.has(id) ? BUFF_MULT : 1);
    // the Tectonic Tree (a node's value, or `otherwise` when it is not owned) and the Shift cards
    const lg = this.legacy;
    const v = (id: NodeId, otherwise = 0): number => lg.value(id, otherwise);
    const card = lg.effects;

    this.pickTier = pickTier(this.blueprints);
    this.power =
      pickPower(l.pickPower) *
      Math.pow(PICK_TIER_MULT, this.pickTier) *
      m.pick *
      tro('pick') *
      (1 + pk.value('heavyHands')) *
      buff('frenzy') *
      (1 + v('heavierHead') + v('ironGrip')) *
      v('titansGrip', 1) *
      card.pick;
    this.reach = pickReach(l.reach) + v('wideSwing');
    this.rate = holdRate(l.swingSpeed) * (1 + v('quickWrists'));
    this.critChance = Math.min(1, critChance(l.critChance) + v('keenEdge'));
    this.critMult = critMultiplier(l.critDamage) * (this.blueprints.has('obsidianPick') ? 1.5 : 1) * (1 + v('sharpEye')) * card.critDamage;
    this.splinterChance = splinterChance(l.splinter);
    this.luckChance = Math.min(0.95, luckChance(l.luck) + pk.value('luckySeven') + TROPHY_STEP * trophy.luck + v('luckyStrike'));

    this.liftPxPerSec =
      liftSpeed(l.winch + m.winchLevels) * TILE * (1 + pk.value('greasedCables')) * buff('quickLift') * (1 + v('strongCables')) * v('expressWinch', 1) * card.lift;
    this.capacity = Math.round(cageCapacity(l.cageSize) * (1 + v('bigCage')));
    this.magnetPx = magnetTiles(l.magnet) * TILE;
    this.marketMult = marketMult(l.market) * (1 + pk.value('appraiser')) * tro('sale');
    const hands = quickHands(l.quickHands);
    this.lift.waitSeconds = LIFT_IDLE_SECONDS * hands;
    this.lift.unloadSeconds = x.has('instantUnload') ? 0 : LIFT_UNLOAD_SECONDS * hands;
    this.lift.expressY = x.has('expressSale') ? EXPRESS_SALE_M * TILE : null;
    this.cageTier = x.has('cageTier3') ? 3 : x.has('cageTier2') ? 2 : x.has('cageTier1') ? 1 : 0;

    ORE_LINES.forEach((id, biome) => {
      this.oreMult[biome] =
        oreValueMult(l[id]) *
        (1 + pk.value('fatVeins')) *
        m.ore *
        tro('ore') *
        (biome === Biome.Fossil ? m.fossilOre : 1) *
        buff('goldRush') *
        (1 + v('prospector') + v('goldenTouch')) *
        v('midas', 1) *
        card.ore;
      if (l[id] >= 25) this.world.enrich(biome, RICH_VEIN_BONUS);
    });

    // (a share of the pick's damage a second: multiplied by it once the pick is known, at the end)
    this.collapsePower =
      collapseShare(l.collapsePower) *
      (this.blueprints.has('corePick') ? 2 : 1) *
      (1 + pk.value('deadWeight')) *
      m.collapse *
      tro('collapse') *
      buff('heavyFall') *
      (1 + v('faultLine') + v('deepFault')) *
      card.collapse;
    this.shatterBonus = pk.value('hollowEarth') + v('brittleBones');
    this.slabMult = tro('slab');
    this.xpMult = (1 + FIELD_NOTES_STEP * l.fieldNotes) * (1 + v('quickStudy'));
    this.bountyMult = (1 + v('aftershocks')) * card.bounty;
    this.seismoMult = (1 + v('seismicEar')) * card.seismo;
    this.museumChance = 1 + v('collectorsEye');
    this.slabCash = card.slabCash;
    this.slabCores = card.slabCores + v('coreSense');
    this.lightScale = card.light;
    this.quakeLength = Math.round(QUAKE_TICKS * (1 + v('longQuake')));
    this.perks.rolls = lg.has('rareFinds') ? 2 : 1;
    this.contractMult = 1 + CONTRACT_BOARD_STEP * l.contractBoard;
    this.contracts.setSlots(this.blueprints.has('fourthContract') ? 4 : 3);
    this.world.setLooseScale(looseGround(l.looseGround));
    this.gravityBonus = 1 + gravityDividend(l.dividend);
    this.aftershock = aftershockRadius(l.aftershock);
    this.chainTicks = Math.round((chainWindow(l.longEcho) + v('longMemory')) / TICK_DT);
    this.stressRange = stressSense(l.stressSense) + pk.value('keystoneEye');
    this.splash = x.has('splash');

    this.heatMult = upgradeDef('heatShield').stat(l.heatShield) * m.heat;
    this.heatDrain = this.blueprints.has('coolantPump') ? COOLANT_DRAIN : 1;
    this.liftLampRadius = this.blueprints.has('lanternRig') ? LANTERN_RIG_RADIUS : LIFT_LAMP_RADIUS;
    this.lift.twin = this.blueprints.has('secondCage');

    this.drill.installed = l.drillPower > 0;
    this.drill.width = bitWidth(l.bitWidth);
    this.drillDps = drillShare(l.drillPower) * (x.has('secondBit') ? 2 : 1) * (1 + pk.value('spareBit')) * tro('machines') * (1 + v('oiledGears')) * v('twinBits', 1);
    this.drillBase = this.drillDps;
    this.overdriveSeconds = overdriveSeconds(l.overdrive) * (1 + pk.value('doubleShift')) * (1 + v('overdriveTuning'));
    this.drill.cooldownScale = Math.max(0.4, 1 - pk.value('tightSchedule'));
    // the rig bores its own lane: rubble does not slide into it, as it does not into the lift's
    this.collapse.clearCols = this.drill.installed ? [this.drill.lane(this.lift.col0), this.drill.lane(this.lift.col0) + 1] : [];

    const c = this.crewSkills;
    c.count = l.headcount + (l.headcount > 0 ? m.moles + v('extraHands') : 0);
    c.dps = moleShare(l.claws) * (1 + pk.value('moleWhistle')) * tro('machines') * (1 + v('sharpClaws'));
    this.moleBase = c.dps;
    c.speed = moleSpeed(l.legs) * (1 + pk.value('moleWhistle'));
    c.sack = l.sacks;
    c.nose = noseChance(l.nose);
    c.critChance = x.has('moleCrit') ? Math.max(0.1, this.critChance) : 0;
    c.critMult = this.critMult;
    c.leap = x.has('leap');
    c.collector = x.has('collector');
    c.veinFollow = x.has('veinFollow');

    const b = this.blast;
    b.damage = blastSeconds(l.powder) * tro('machines') * (1 + v('powderMonkey'));
    b.radius = blastRadius(l.blastRadius);
    b.chargeTime = chargeSeconds(l.fuseFactory) / (1 + pk.value('shortFuse')) / (1 + v('fastFuses'));
    b.maxCharges = maxCharges(l.stockpile);
    b.shaped = shapedCharge(l.shapedCharge);

    // the factory: the Forge's pick heads, the Assembly Line's machines, the Refinery's price, the drones
    const f = this.factory;
    this.power *= f.pick;
    this.marketMult *= f.market;
    // the machines and falling rock work with the pick's technology: shares of its damage a second
    const dps = pickDps(this.power, this.rate, this.critChance, this.critMult);
    this.drillDps *= f.machines * dps;
    this.drillBase = this.drillDps;
    c.dps *= f.machines * dps;
    this.moleBase = c.dps;
    b.damage *= f.machines * dps;
    this.collapsePower *= dps;
    const bay = f.levels.droneBay;
    this.droneDamage = this.power * droneShare(bay) * f.machines * tro('machines');
    this.drones.homeX = FACTORY_X + FLOOR_W / 2;
    this.drones.homeY = -(FLOOR_IDS.indexOf('droneBay') + 0.5) * FLOOR_H;
    this.drones.setCount(f.drones);
  }

  /**
   * The start of a run after a Tectonic Shift: what the tree hands every
   * run (a pick, dynamite, machines, Stress Sense, seed money) and what
   * Clockwork kept of the machines. A fresh Sim is otherwise a fresh run.
   */
  beginRun(kept: Partial<Levels> = {}): void {
    const l = this.levels;
    for (const [id, level] of Object.entries(kept) as [UpgradeId, number][]) l[id] = Math.max(l[id], Math.min(level, upgradeDef(id).maxLevel));
    for (const id of this.legacy.tree) this.grant(id);
    this.recompute();
    if (l.powder > 0) this.explosives.charges = this.blast.maxCharges;
    this.acknowledgeUnlocks();
  }

  /**
   * What a "start" node of the tree hands a run: at the start of every run,
   * and at once when the node is bought (so it is never bought for nothing).
   */
  private grant(id: NodeId): void {
    const l = this.levels;
    const atLeast = (line: UpgradeId, level: number): void => {
      l[line] = Math.max(l[line], level);
    };
    switch (id) {
      case 'ironStart':
        this.blueprints.add('ironPick');
        this.blueprints.add('copperPick');
        break;
      case 'copperStart':
        this.blueprints.add('copperPick');
        break;
      case 'powderStart':
        if (l.powder === 0) this.explosives.charges = Math.max(this.explosives.charges, 1);
        atLeast('powder', 1);
        break;
      case 'rigStart':
        atLeast('drillPower', 1);
        break;
      case 'burrowStart':
        atLeast('headcount', 1);
        break;
      case 'secondSight':
        atLeast('stressSense', treeNode('secondSight').value);
        break;
      case 'seedMoney':
        this.cash += treeNode('seedMoney').value;
        break;
      default:
        break;
    }
  }

  /** Cave-ins over every run, this one included. */
  get caveInsEver(): number {
    return this.legacy.caveIns + this.stats.caveIns;
  }

  /** Core Shards a Shift would give now. */
  get shardsNow(): number {
    let slabs = 0;
    for (let b = 0; b < BIOME_COUNT; b++) if (this.slabs.isBroken(b)) slabs++;
    return shardsFor(slabs, this.earned, this.heartBroken, this.museum.shards * (1 + this.legacy.value('shardSeeker')));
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
    // a line with levels is open, whatever opened it (a start from the tree, Clockwork)
    if (this.levels[id] > 0) return true;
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
    const earnedBefore = this.earned;
    this.contractCash = 0;
    this.ticks++;
    this.sinceSwing += TICK_DT;
    this.crackBudget = CRACK_BUDGET;
    for (const order of input.buy) {
      if (typeof order === 'string') this.buy(order, 1);
      else this.buy(order.id, order.count);
    }
    if (input.blueprint) this.build(input.blueprint);
    if (input.treeNode) this.takeNode(input.treeNode);
    if (input.floor) this.buyFloor(input.floor);
    if (input.droneJob && this.drones.assign(input.droneJob.job, input.droneJob.delta)) {
      this.events.push({ type: 'droneJob', job: input.droneJob.job, delta: input.droneJob.delta });
    }
    if (input.perk !== undefined && input.perk !== null) this.choosePerk(input.perk);
    if (input.swapContract !== undefined && input.swapContract !== null && this.contracts.swap(input.swapContract, this.contractHost())) {
      this.events.push({ type: 'contractNew', slot: input.swapContract });
    }
    if (input.autoBuy && this.blueprints.has('autoBuyer')) {
      if (this.autoBuy.has(input.autoBuy)) this.autoBuy.delete(input.autoBuy);
      else this.autoBuy.add(input.autoBuy);
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) if (--this.flashes[i].ticks <= 0) this.flashes.splice(i, 1);
    this.tickCooldowns();
    if (input.overdrive) this.startOverdrive();
    if (input.throwAt) this.throwDynamite(input.throwAt.x, input.throwAt.y);
    if (input.flareAt) this.throwFlare(input.flareAt.x, input.flareAt.y);
    if (input.pillarAt) this.pillarCharge(input.pillarAt.x, input.pillarAt.y);
    if (input.hammer) this.seismicHammer(input.pointer);
    this.dig(input);
    if (this.quakeTicks > 0) this.quake();
    this.machines();
    this.collapse.update();
    this.archFalls();
    const before = this.events.length;
    this.lava.update(this.events);
    for (let i = before; i < this.events.length; i++) if (this.events[i].type === 'lavaQuench') this.stats.quenches++;
    this.updateHeat();
    this.updateFlares();
    this.regrow();
    const met = this.slabs.update();
    if (met >= 0) this.events.push({ type: 'slabMet', biome: met });
    this.updateHeart();
    this.updateGems(input.pointer);
    const fast = this.extras.has('overdriveLift') && this.drill.overdriving ? 2 : 1;
    const e = this.lift.update(this.world, this.liftPxPerSec * fast, this.capacity);
    if (e) {
      if (e.type === 'sale') {
        this.trips++;
        const bonus = this.extras.has('bonusTrip') && this.trips % BONUS_TRIP_EVERY === 0;
        // Hoarder: a fuller cage sells better; Bonanza: now and then a sale pays three times
        const hoard = 1 + this.perks.value('hoarder') * Math.min(1, e.gems / Math.max(1, this.capacity));
        const bonanza = this.perks.pts('bonanza') > 0 && this.metaRng() < Math.min(0.25, this.perks.value('bonanza'));
        const amount = e.amount * this.marketMult * (bonus ? 2 : 1) * hoard * (bonanza ? 3 : 1);
        this.pay(amount);
        this.stats.bestSale = Math.max(this.stats.bestSale, amount);
        this.events.push({ type: 'sale', amount, gems: e.gems, y: e.y, express: e.y > 0, bonus });
        this.feedSmelter(e.gems);
        if (bonanza) this.events.push({ type: 'bonanza', amount });
      } else {
        this.events.push(e);
      }
    }
    const ingots = this.factory.update();
    if (ingots > 0) this.events.push({ type: 'ingot', count: ingots });
    while (this.depth >= this.nextFlag) {
      const reward = flagReward(this.nextFlag) * (1 + this.perks.value('windfall'));
      this.pay(reward);
      this.events.push({ type: 'flag', depth: this.nextFlag, reward });
      this.nextFlag += FLAG_EVERY_M;
    }
    const biome = biomeIndexForRow(Math.max(0, this.world.deepestDug));
    if (!(this.biomesSeen & (1 << biome))) {
      this.biomesSeen |= 1 << biome;
      this.events.push({ type: 'biome', biome });
    }
    if (!this.shiftOpen && this.depth >= SHIFT_FROM_M) {
      this.shiftOpen = true;
      const lg = this.legacy;
      const ticks = this.stats.ticks + 1;
      if (lg.fastestCore === 0 || ticks < lg.fastestCore) lg.fastestCore = ticks;
      this.events.push({ type: 'shiftOpen' });
    }
    if (this.depth > this.legacy.bestDepth) this.legacy.bestDepth = this.depth;
    for (const u of UPGRADES) {
      if (this.known.has(u.id) || !this.unlocked(u.id)) continue;
      this.known.add(u.id);
      this.events.push({ type: 'unlock', id: u.id });
    }
    this.stats.ticks++;
    // a level-up deals a perk offer; one at a time, however much XP came in
    if (this.perks.levelUp(this.ticks, this.metaRng, (def) => this.perkUsable(def))) this.events.push({ type: 'levelUp', level: this.perks.level });
    this.updateContracts();
    this.updateEvents();
    if (this.ticks % ACHIEVEMENT_CHECK_TICKS === 0) this.checkAchievements();
    // recent income, without what contracts paid (they are measured in it)
    const gained = this.earned - earnedBefore - this.contractCash;
    this.incomeRate += (gained / TICK_DT - this.incomeRate) * (TICK_DT / INCOME_WINDOW_SECONDS);
  }

  // -------------------------------------------------------------- meta

  /** Buys a node of the Tectonic Tree; its bonus counts at once, and so does what it hands every run. */
  private takeNode(id: NodeId): void {
    if (!this.legacy.take(id)) {
      this.events.push({ type: 'denied', id });
      return;
    }
    this.grant(id);
    this.recompute();
    this.events.push({ type: 'node', id });
  }

  /** Builds or upgrades a floor of the factory (cash for the Smelter, ingots for the rest). */
  private buyFloor(id: FloorId): void {
    const f = this.factory;
    if (!f.canBuy(id, this.depth, this.cash)) {
      this.events.push({ type: 'denied', id });
      return;
    }
    const cost = f.cost(id);
    this.cash = Math.max(0, this.cash - cost.cash);
    f.ingots -= cost.ingots;
    f.levels[id]++;
    this.recompute();
    this.events.push({ type: 'floor', id, level: f.levels[id] });
  }

  /** A sale of `gems` gems: their ore units go into the Smelter's hopper (the sale's cash is not touched). */
  private feedSmelter(gems: number): void {
    const share = this.cargoGems > 0 ? Math.min(1, gems / this.cargoGems) : 0;
    const units = this.cargoUnits * share;
    this.cargoUnits -= units;
    this.cargoGems = Math.max(0, this.cargoGems - gems);
    this.factory.feed(units);
  }

  /** A drone's blow on rock: what it breaks sends its gems straight to the cage. */
  droneHit(col: number, row: number, damage: number): void {
    const mat = tileDef(this.world.tileAt(col, row)).material;
    const sapper = this.sapperCell === row * this.world.cols + col;
    this.events.push({ type: 'droneHit', x: col * TILE + TILE / 2, y: row * TILE + TILE / 2, mat, sapper });
    this.tagSpawns = true;
    this.hitTile(col, row, damage, 'drone');
    this.tagSpawns = false;
  }

  /** A Breaker's blow: a slab tile passes it to the slab's pool (by its rules), a rune lock takes it as rock. */
  droneBreak(col: number, row: number, damage: number): void {
    this.events.push({ type: 'droneBreak', x: col * TILE + TILE / 2, y: row * TILE + TILE / 2, slab: SLAB[this.world.tileAt(col, row)] > 0 });
    this.hitTile(col, row, damage, 'drone');
  }

  /**
   * The keystone the Sappers go for: the exposed one near the dig front that
   * holds the most rock. The same one until it falls; a new search at most
   * every SAPPER_LOOK_SECONDS (it weighs the support of the whole mine).
   */
  sapperTarget(): number {
    const w = this.world;
    const i = this.sapperCell;
    if (i >= 0 && !(RIGID[w.tiles[i]] && !POOLED[w.tiles[i]])) this.sapperCell = -1;
    if (this.ticks >= this.sapperLook) {
      this.sapperLook = this.ticks + Math.round(SAPPER_LOOK_SECONDS / TICK_DT);
      this.sapperCell = this.bestKeystone(Math.floor(w.cols / 2), w.deepestDug - SAPPER_ROWS / 2, w.cols, SAPPER_ROWS / 2, true);
    }
    return this.sapperCell;
  }

  /** The cells Breakers strike: a sealed slab's rune locks while it has any, else the plate's exposed tiles. Never the Heart. */
  breakerTargets(): readonly number[] {
    const w = this.world;
    if (this.breakerVersion === w.version) return this.breakerCells;
    this.breakerVersion = w.version;
    const out: number[] = [];
    const b = this.slabs.current;
    if (b >= 0 && w.deepestDug >= slabTopRow(b) - 1) {
      const top = slabTopRow(b);
      const sealed = this.slabs.rule(b) === SlabRule.Sealed && this.slabs.locksLeft(b) > 0;
      for (let c = 0; c < w.cols; c++) {
        const t = w.tiles[top * w.cols + c];
        const mine = sealed ? t === Tile.RuneLock : SLAB[t] === b + 1;
        if (mine && w.isExposed(c, top)) out.push(top * w.cols + c);
      }
    }
    this.breakerCells = out;
    return out;
  }

  /** The loose gem nearest (x, y) that nothing brings in yet (not flying, not sent for), or null. */
  strayGem(x: number, y: number): { x: number; y: number } | null {
    const g = this.gems;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < g.count; i++) {
      if (g.tagged[i] || g.state[i] === GemState.Flying) continue;
      const d = (g.x[i] - x) * (g.x[i] - x) + (g.y[i] - y) * (g.y[i] - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best < 0 ? null : { x: g.x[best], y: g.y[best] };
  }

  /** A Hauler sends the loose gems within HAUL_RADIUS of (x, y) to the cage. */
  haul(x: number, y: number): number {
    const g = this.gems;
    const r2 = HAUL_RADIUS * HAUL_RADIUS;
    let n = 0;
    for (let i = 0; i < g.count; i++) {
      if (g.tagged[i] || g.state[i] === GemState.Flying) continue;
      if ((g.x[i] - x) * (g.x[i] - x) + (g.y[i] - y) * (g.y[i] - y) > r2) continue;
      g.tagged[i] = 1;
      n++;
    }
    if (n > 0) this.events.push({ type: 'haul', x, y, count: n });
    return n;
  }

  /** The Heart: the call-out when its chamber opens, and its beat. */
  private updateHeart(): void {
    const h = this.heart;
    if (!h.alive) return;
    if (!h.met && h.opened(this.world)) {
      h.met = true;
      this.events.push({ type: 'heartMet' });
    }
    const heal = h.update();
    if (heal >= 0) this.events.push({ type: 'heartBeat', heal });
  }

  /** A blow on the Heart, from anything: its pool takes it (the slab trophies count here too). */
  private heartHit(damage: number, cause: SlabCause, x: number, y: number): void {
    const d = this.heart.hit(damage * this.slabMult, cause);
    this.events.push({ type: 'heartHit', x, y, damage: d, cause });
    if (this.heart.spent) this.breakHeart();
  }

  /**
   * The Heart breaks: its tiles open, it pays, it leaves a legendary chest,
   * and the ground under its chamber can be dug: the Abyss. From now on,
   * worlds are made without it.
   */
  private breakHeart(): void {
    const h = this.heart;
    const w = this.world;
    h.hp = 0;
    h.alive = false;
    this.heartBroken = true;
    this.legacy.heartBroken = true;
    let sx = 0;
    let sy = 0;
    for (const [c, r] of HEART_CELLS) {
      sx += c;
      sy += r;
      if (w.tileAt(c, r) !== Tile.Heart) continue;
      w.setTile(c, r, Tile.Air);
      this.collapse.opened(c, r);
    }
    const x = (sx / HEART_CELLS.length + 0.5) * TILE;
    const y = (sy / HEART_CELLS.length + 0.5) * TILE;
    this.slabs.floor = Infinity;
    this.slabs.sync();
    const cash = HEART_BOUNTY_TILES * this.tileWorth(HEART_TOP) * this.marketMult;
    const cores = 2 * SLAB_DEFS[BIOME_COUNT - 1].cores;
    this.pay(cash);
    this.cores += cores;
    this.stats.cores += cores;
    this.gainXp(SLAB_XP_TILES * 25 * BIOME_COUNT);
    this.events.push({ type: 'heartBreak', x, y, cash, cores });
    this.openCache(x, y, HEART_TOP, Rarity.Legendary);
  }

  /** Starts an Overdrive if one is ready (the button, key 2, or Auto-Overdrive). */
  private startOverdrive(): void {
    if (!this.drill.activate(this.overdriveSeconds)) return;
    this.stats.overdrives++;
    this.events.push({ type: 'overdrive', on: true });
  }

  /** XP for the miner's level (the level-up itself waits for the end of the tick; see step). */
  private gainXp(amount: number): void {
    this.perks.addXp(amount * this.xpMult);
  }

  /** Is a perk worth offering now (does the thing it improves exist)? */
  private perkUsable(def: PerkDef): boolean {
    switch (def.needs) {
      case 'drill':
        return this.drill.installed;
      case 'moles':
        return this.levels.headcount > 0;
      case 'dynamite':
        return this.hasDynamite;
      case 'caveIn':
        return this.stats.caveIns > 0;
      default:
        return true;
    }
  }

  /** Takes card `index` of the oldest perk offer. */
  private choosePerk(index: number): void {
    const card: PerkCard | null = this.perks.choose(index);
    if (!card) return;
    this.recompute();
    this.events.push({ type: 'perk', id: card.id, rarity: card.rarity, points: this.perks.pts(card.id) });
  }

  /** What a new contract is made from: the mine as it is now. */
  private contractHost(): ContractHost {
    const w = this.world;
    const front = Math.max(0, w.deepestDug);
    const biome = biomeIndexForRow(front);
    const slab = this.slabs.current;
    return {
      depth: this.depth,
      biome,
      slabTop: slab >= 0 ? slabTopRow(slab) * METERS_PER_TILE : w.rows * METERS_PER_TILE,
      ores: (b) => oresOfBiome(b) as readonly [number, number],
      reward: () => Math.max(CONTRACT_MIN_TILES * this.tileWorth(front), CONTRACT_INCOME_SECONDS * this.incomeRate),
      rewardMult: this.contractMult,
      random: this.metaRng,
    };
  }

  /** Contracts: fill empty slots, run buffs down, follow the depth. */
  private updateContracts(): void {
    const c = this.contracts;
    const open = this.depth >= CONTRACTS_FROM_M;
    const { filled, ended } = c.update(this.contractHost(), open);
    for (const slot of filled) this.events.push({ type: 'contractNew', slot });
    for (const id of ended) this.events.push({ type: 'buff', id, on: false });
    if (ended.length > 0) this.recompute();
    if (open) this.contractProgress('depth', this.depth);
  }

  /** Progress on contracts of a kind; pays for every one it finishes. */
  private contractProgress(kind: ContractKind, amount: number, ore = 0): void {
    for (const slot of this.contracts.progress(kind, amount, ore)) {
      const contract = this.contracts.collect(slot);
      if (!contract) continue;
      this.pay(contract.cash);
      this.contractCash += contract.cash;
      this.cores += contract.cores;
      this.stats.cores += contract.cores;
      this.stats.contracts++;
      this.events.push({ type: 'contractDone', slot, contract });
      if (contract.buff) {
        this.events.push({ type: 'buff', id: contract.buff, on: true });
        this.recompute();
      }
    }
  }

  /**
   * Adds a piece to the museum: news, or a duplicate that sells. A whole
   * set turns its bonus on. Returns whether it was a duplicate and what it
   * paid (Curator pays for new pieces too).
   */
  private collect(piece: string, row: number): { duplicate: boolean; cash: number } {
    const had = this.collection.get(piece) ?? 0;
    this.collection.set(piece, had + 1);
    const pk = this.perks;
    let cash = 0;
    if (had > 0) cash = this.tileWorth(row) * MUSEUM_DUPLICATE_TILES * (1 + 0.5 * pk.pts('curator'));
    else cash = pk.value('curator') * this.tileWorth(row);
    this.pay(cash);
    if (had === 0) {
      const set = setOf(piece);
      if (setComplete(this.collection, set)) this.events.push({ type: 'setComplete', set: set.id });
      this.recompute();
    }
    return { duplicate: had > 0, cash };
  }

  /** A museum piece out of a cache, a geode, a crystal, a lava pocket or star diamond ore. */
  private museumPiece(setId: string, x: number, y: number, row: number): void {
    const set = collectionSet(setId);
    const piece = nextPieceOf(set, this.collection, Math.floor(this.metaRng() * 1e6));
    const { duplicate, cash } = this.collect(piece, row);
    this.events.push({ type: 'piece', piece, x, y, duplicate, cash });
  }

  /** Achievements newly earned; their trophies count at once. */
  private checkAchievements(): void {
    const earned = newlyEarned(this, this.achievements);
    if (earned.length === 0) return;
    for (const a of earned) {
      this.achievements.add(a.id);
      this.events.push({ type: 'achievement', id: a.id });
    }
    this.recompute();
  }

  // ------------------------------------------------------ random events

  /** Counts down to the next event, starts it, and runs the ones that last. */
  private updateEvents(): void {
    const ev = this.randomEvents;
    const w = this.world;
    // Restless Ground (a Shift card): Tremors of its own, on a clock
    const every = this.legacy.effects.tremorSeconds;
    if (every < Infinity && this.depth >= EVENTS_FROM_M && ++this.tremorTimer >= every / TICK_DT) {
      this.tremorTimer = 0;
      this.tremor();
      this.stats.events++;
    }
    if (ev.active === 'goldenVein' && --ev.ticks <= 0) {
      ev.golden.clear();
      ev.active = null;
      this.events.push({ type: 'event', kind: 'goldenVein', on: false, x: 0, y: 0 });
    }
    if (ev.active === 'gemRain') {
      if (ev.ticks % GEM_RAIN_EVERY === 0) this.rainGem();
      if (--ev.ticks <= 0) {
        ev.active = null;
        this.events.push({ type: 'event', kind: 'gemRain', on: false, x: 0, y: 0 });
      }
    }
    if (ev.cart) this.rollCart();
    if (ev.active || ev.cart || this.depth < EVENTS_FROM_M) return;
    if (--ev.timer > 0) return;
    ev.schedule(this.metaRng);
    const kind = ev.pick(this.metaRng);
    const front = Math.max(0, w.deepestDug);
    const x = this.lift.centerX;
    const y = front * TILE;
    switch (kind) {
      case 'goldenVein': {
        const cells = findVein(w, this.metaRng);
        if (cells.length === 0) return;
        for (const i of cells) ev.golden.add(i);
        ev.active = 'goldenVein';
        ev.ticks = Math.round(GOLDEN_SECONDS / TICK_DT);
        const c = cells[0] % w.cols;
        this.events.push({ type: 'event', kind, on: true, x: c * TILE + TILE / 2, y: ((cells[0] - c) / w.cols) * TILE + TILE / 2 });
        break;
      }
      case 'gemRain':
        ev.active = 'gemRain';
        ev.ticks = Math.round(GEM_RAIN_SECONDS / TICK_DT);
        this.events.push({ type: 'event', kind, on: true, x, y });
        break;
      case 'lostCart': {
        const cart = findRun(w, this.lift.col0, this.metaRng);
        if (!cart) return;
        ev.cart = cart;
        this.events.push({ type: 'event', kind, on: true, x: cart.x, y: cart.y });
        break;
      }
      case 'tremor':
        this.tremor();
        break;
    }
    this.stats.events++;
  }

  /** A Tremor: every damaged tile near the dig front gives way (slabs and the Heart take nothing from it). */
  private tremor(): void {
    const w = this.world;
    const front = Math.max(0, w.deepestDug);
    this.events.push({ type: 'event', kind: 'tremor', on: true, x: this.lift.centerX, y: front * TILE });
    for (let r = Math.max(0, front - TREMOR_ROWS); r <= Math.min(w.lockedBelow, front + 1); r++) {
      for (let c = 0; c < w.cols; c++) {
        if (!w.isSolid(c, r) || POOLED[w.tileAt(c, r)] || w.hpAt(c, r) >= w.maxHpAt(c, r)) continue;
        this.hitTile(c, r, Infinity, 'quake');
      }
    }
  }

  /** A golden tile broke in time: a shower of the biome's rare ore, many tiles' worth. */
  private goldenHit(x: number, y: number, row: number): void {
    const biome = biomeIndexForRow(row);
    const rare = oresOfBiome(biome)[1];
    const value = GOLDEN_TILES * this.tileWorth(row);
    const n = 5;
    for (let k = 0; k < n; k++) {
      this.addGem(x + (this.rng() - 0.5) * 8, y, (this.rng() - 0.5) * 180, -110 - this.rng() * 120, rare, value / n, k % 2);
    }
    this.stats.goldenHits++;
    this.events.push({ type: 'goldenHit', x, y, value });
    if (this.randomEvents.golden.size === 0 && this.randomEvents.active === 'goldenVein') {
      this.randomEvents.active = null;
      this.events.push({ type: 'event', kind: 'goldenVein', on: false, x, y });
    }
  }

  /** Gem Rain: a gem drops in from above the dig front, somewhere across the shaft. */
  private rainGem(): void {
    const w = this.world;
    const front = Math.max(0, w.deepestDug);
    const biome = biomeIndexForRow(front);
    const [common, rare] = oresOfBiome(biome);
    const ore = this.metaRng() < 0.15 ? rare : common;
    const x = (0.5 + this.metaRng() * (w.cols - 1)) * TILE;
    const y = Math.max(0, front - 16) * TILE;
    this.addGem(x, y, (this.metaRng() - 0.5) * 30, 40, ore, GEM_RAIN_SHARE * this.tileWorth(front) * (ore === rare ? 3 : 1), Math.floor(this.metaRng() * 2));
  }

  /** The lost cart rolls on; at the end of its floor it is gone. */
  private rollCart(): void {
    const cart = this.randomEvents.cart;
    if (!cart) return;
    cart.prevX = cart.x;
    cart.x += cart.dir * CART_SPEED * TICK_DT;
    const w = this.world;
    const col = Math.floor(cart.x / TILE);
    const row = Math.floor(cart.y / TILE) - 1;
    // the floor ran out or the way is blocked: it rolls on out of sight
    const gone = (cart.dir > 0 ? cart.x >= cart.endX : cart.x <= cart.endX) || !w.isOpen(col, row) || !w.isSolid(col, row + 1);
    if (!gone) return;
    this.randomEvents.cart = null;
    this.events.push({ type: 'cart', hit: false, x: cart.x, y: cart.y });
  }

  /** A click on the lost cart: it bursts into a chest. Returns true if the click hit it. */
  private hitCart(p: { x: number; y: number }): boolean {
    const cart = this.randomEvents.cart;
    if (!cart || Math.abs(p.x - cart.x) > 11 || p.y > cart.y + 2 || p.y < cart.y - 15) return false;
    this.randomEvents.cart = null;
    this.stats.carts++;
    this.events.push({ type: 'cart', hit: true, x: cart.x, y: cart.y - 6 });
    this.openCache(cart.x, cart.y - 8, Math.floor(cart.y / TILE), Rarity.Rare);
    return true;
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
    // the lost cart: a click on it smashes it open, and does not dig
    if (input.pressed && this.hitCart(p)) {
      this.digging = false;
      return;
    }
    if (this.heat.overheated) {
      // an overheated pick does not strike; a click is told so
      if (input.pressed && this.targets.length > 0) this.events.push({ type: 'tooHot', x: p.x, y: p.y });
      this.holdTimer = 0;
      this.holdTime = 0;
      return;
    }
    if (input.pressed) {
      if (this.clickCooldown <= 0) {
        this.swingPerks(p);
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
      // Follow Through: a break may give the swing back at once
      if (this.swingPerks(p)) this.holdTimer = Math.max(this.holdTimer, period);
    }
  }

  /**
   * A swing with the perks that act on whole swings: Twin Picks may strike
   * twice. Returns true when Follow Through gives the swing back (a pick
   * break did it).
   */
  private swingPerks(p: { x: number; y: number }): boolean {
    const broke = this.swing(p);
    const pk = this.perks;
    if (pk.pts('twinPicks') > 0 && this.targets.length > 0 && this.metaRng() < Math.min(1, pk.value('twinPicks'))) this.swing(p);
    return broke > 0 && pk.pts('followThrough') > 0 && this.metaRng() < Math.min(1, pk.value('followThrough'));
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

  /** One pick hit on the current targets. Returns how many tiles it broke. */
  private swing(p: { x: number; y: number }): number {
    const hover = this.hover;
    if (this.targets.length === 0 || !hover) return 0;
    this.sinceSwing = 0;
    this.hits++;
    this.heatSwing();
    const pk = this.perks;
    const w = this.world;
    // Build-Up: holding the button makes the pick bite harder; Second Wind: every so many swings a sure crit
    const base = this.power * this.cheatPower * (1 + pk.value('buildUp') * Math.min(1, this.holdTime / BUILD_UP_SECONDS));
    const sure = pk.pts('secondWind') > 0 && this.hits % Math.max(SECOND_WIND_MIN, Math.round(SECOND_WIND_BASE - pk.value('secondWind'))) === 0;
    const keystone = pk.pts('shatterpoint') > 0 && this.preview.tiles >= CAVE_IN_MIN_TILES;
    let broken = 0;
    for (const t of this.targets) {
      const tile = w.tileAt(t.col, t.row);
      const def = tileDef(tile);
      let damage = base * t.power;
      // Copper Pick: ore gives way twice as fast
      if (def.ore && this.blueprints.has('copperPick')) damage *= 2;
      // Deep Bite at the dig front, Stone Reader on cracked rock, Shatterpoint on the keystone under the pointer
      if (t.row >= w.deepestDug - 1) damage *= 1 + pk.value('deepBite');
      if (!POOLED[tile] && w.hpAt(t.col, t.row) < w.maxHpAt(t.col, t.row)) damage *= 1 + pk.value('stoneReader');
      if (keystone && t.col === hover.col && t.row === hover.row) damage *= 1 + pk.value('shatterpoint');
      let crit = false;
      let twice = false;
      if (sure || (this.critChance > 0 && this.rng() < this.critChance)) {
        crit = true;
        damage *= this.critMult;
        // Double Crit: a crit rolls once more, and a second crit doubles the hit (not the multiplier
        // again: squared, it made crit damage grow with the square of Heavy Head and ran away)
        if (this.extras.has('doubleCrit') && this.rng() < this.critChance) {
          twice = true;
          damage *= DOUBLE_CRIT_MULT;
          this.stats.doubleCrits++;
        }
      }
      // Finisher: a tile with little HP left breaks outright. The blow is what it had left, never
      // infinite: Crackle and the Iron Pick pass a share of it on, into slabs as well
      if (pk.pts('finisher') > 0 && !POOLED[tile] && w.isSolid(t.col, t.row) && w.hpAt(t.col, t.row) <= w.maxHpAt(t.col, t.row) * Math.min(0.35, 0.05 + pk.value('finisher'))) {
        damage = Math.max(damage, w.hpAt(t.col, t.row));
      }
      // sparks fly from where the pick actually landed
      const center = t.col === hover.col && t.row === hover.row;
      const x = center ? p.x : t.col * TILE + TILE / 2;
      const y = center ? p.y : t.row * TILE + TILE / 2;
      if (POOLED[tile]) {
        // Bone Pick: made for slabs (and the Heart)
        if (this.blueprints.has('bonePick')) damage *= 2;
        if (crit) this.critHit(x, y, damage, twice);
        if (SLAB[tile]) this.slabHit(SLAB[tile] - 1, t.col, t.row, damage, 'pick', x, y);
        else this.heartHit(damage, 'pick', x, y);
        continue;
      }
      const res = this.world.damage(t.col, t.row, damage);
      if (!res.hit) continue;
      if (crit) this.critHit(x, y, Number.isFinite(damage) ? damage : w.maxHpAt(t.col, t.row), twice);
      if (res.broken) {
        broken++;
        this.broke(t.col, t.row, res.tile, 'pick', 1, Number.isFinite(damage) ? damage : 0, 0);
      } else this.events.push({ type: 'hit', col: t.col, row: t.row, x, y, mat: def.material });
      // Crackle: a crit cracks the tiles around it
      if (crit && this.extras.has('crackle')) {
        for (const [dc, dr] of NEIGHBORS) this.hitTile(t.col + dc, t.row + dr, damage * CRACKLE_DAMAGE, 'splinter');
      }
      // Iron Pick: the blow carries on into the tile behind
      if (this.blueprints.has('ironPick')) this.hitBehind(t.col, t.row, damage * IRON_BEHIND);
    }
    if (this.extras.has('sparkStrike')) this.spark(hover.col, hover.row, base * SPARK_DAMAGE, p);
    // Ricochet: the blow bounces on to another tile, at half strength
    if (pk.pts('ricochet') > 0 && this.metaRng() < Math.min(1, pk.value('ricochet'))) this.spark(hover.col, hover.row, base * 0.5, p);
    // Rune Pick: every twentieth hit is a small blast
    if (this.blueprints.has('runePick') && this.hits % RUNE_EVERY === 0) {
      this.blastAt({ x: p.x, y: p.y, radius: 1.6, damage: base * 3, second: true });
    }
    // Breaker (the tree): every hundredth hit is a Seismic Hammer, free
    if (this.legacy.has('breaker') && this.hits % treeNode('breaker').value === 0) this.seismicHammer(p, true);
    return broken;
  }

  /**
   * A swing in the Magma heats the pick: the same heat per second of
   * swinging whatever the swing speed, twice as much next to lava or on a
   * slab that vents. Heat Shield takes a share off.
   */
  private heatSwing(): void {
    let magma = false;
    let lava = false;
    let vent = false;
    for (const t of this.targets) {
      if (biomeIndexForRow(t.row) === Biome.Magma) magma = true;
      if (this.lava.near(t.col, t.row) || this.lava.has(t.col, t.row - 1)) lava = true;
      const slab = SLAB[this.world.tileAt(t.col, t.row)];
      if (slab && this.slabs.rule(slab - 1) === SlabRule.Vents) vent = true;
    }
    if (!magma && !vent) return;
    let heat = (HEAT_PER_SECOND / Math.max(1, this.rate)) * this.heatMult;
    if (lava) heat *= LAVA_HEAT_MULT;
    if (vent) heat *= VENT_HEAT_MULT;
    this.addHeat(heat);
  }

  private addHeat(amount: number): void {
    if (!this.heat.add(amount)) return;
    this.stats.overheats++;
    this.events.push({ type: 'overheat', on: true });
  }

  /** Heat drains while the pick rests (faster with the Coolant Pump, and with Cool Head while overheated). */
  private updateHeat(): void {
    const h = this.heat;
    if (h.level <= 0 && !h.overheated) return;
    if (h.update(TICK_DT, this.heatDrain, this.extras.has('coolHead') ? COOL_HEAD_DRAIN : 1)) this.events.push({ type: 'overheat', on: false });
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

  /** Damages a tile and handles its breaking. Returns true when it broke. A slab tile or the Heart passes the hit to its pool. */
  private hitTile(col: number, row: number, damage: number, by: BreakCause, mult = 1, generation = 0): boolean {
    const tile = this.world.tileAt(col, row);
    if (POOLED[tile]) {
      const cause: SlabCause = by === 'blast' ? 'blast' : by === 'impact' ? 'impact' : by === 'pick' ? 'pick' : 'other';
      const x = col * TILE + TILE / 2;
      const y = row * TILE + TILE / 2;
      if (SLAB[tile]) this.slabHit(SLAB[tile] - 1, col, row, damage, cause, x, y);
      else this.heartHit(damage, cause, x, y);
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
    const biome = biomeIndexForRow(row);
    this.events.push({ type: 'break', col, row, x, y, mat: def.material, ore: def.ore, by });
    this.gainXp(def.hp * (biome + 1));
    if (by !== 'pick') this.contractProgress('handsOff', 1);
    if (def.find) this.openFind(def.find, col, row, by);
    if (def.ore) this.spill(def.ore, col, row, mult, by === 'shatter' || by === 'impact');
    // Scrap Dealer: rubble sells; Pocket Change: so does plain rock, a little
    const pk = this.perks;
    if (def.loose && pk.pts('scrapDealer') > 0) this.pay(pk.value('scrapDealer') * this.tileWorth(row));
    else if (!def.ore && !def.find && !def.loose && pk.pts('pocketChange') > 0) this.pay(pk.value('pocketChange') * this.tileWorth(row));
    if (def.ore === Ore.StarDiamond && this.metaRng() < MUSEUM_STAR_CHANCE * this.museumChance) this.museumPiece('heartOfTheWorld', x, y, row);
    const cell = row * this.world.cols + col;
    if (this.randomEvents.golden.delete(cell)) this.goldenHit(x, y, row);
    // a tile that shattered on landing never occupied the cell it came down in
    if (by !== 'shatter') this.collapse.opened(col, row);
    const splinters = by === 'pick' || (by === 'splinter' && generation > 0 && this.extras.has('chainSplinter'));
    if (!splinters || generation >= SPLINTER_GENERATIONS || this.splinterChance <= 0 || this.rng() >= this.splinterChance) return;
    this.events.push({ type: 'splinter', x, y, mat: def.material });
    const hit = (damage || this.power) * SPLINTER_DAMAGE;
    for (const [dc, dr] of NEIGHBORS) this.hitTile(col + dc, row + dr, hit, 'splinter', 1, generation + 1);
  }

  /** An ore tile bursts into gems. `mult`: extra value (cave-in bonus, chain). `fell`: a cave-in freed it (Dust Devil). */
  private spill(ore: OreId, col: number, row: number, mult: number, fell = false): void {
    const def = oreDef(ore);
    const devil = fell && this.perks.pts('dustDevil') > 0;
    if (devil) mult *= 1 + this.perks.value('dustDevil');
    let times = 1;
    if (this.luckChance > 0 && this.rng() < this.luckChance) {
      times = this.extras.has('triple') && this.rng() < TRIPLE_SHARE ? 3 : 2;
      this.stats.lucky++;
      this.events.push({ type: 'lucky', x: col * TILE + TILE / 2, y: row * TILE + TILE / 2, mult: times });
    }
    const count = (def.rare ? GEMS_PER_RARE : GEMS_PER_COMMON) * times;
    const quake = this.quakeTicks > 0 ? QUAKE_VALUE : 1;
    const each = (oreTileValue(def.value, def.biome, row) * this.oreMult[biomeIndexForRow(row)] * mult * quake) / (count / times);
    // Dust Devil: what a cave-in frees heads for the cage at once
    const tagged = this.tagSpawns;
    if (devil) this.tagSpawns = true;
    for (let i = 0; i < count; i++) {
      const x = col * TILE + 4 + this.rng() * 8;
      const y = row * TILE + 5 + this.rng() * 6;
      const vx = (this.rng() - 0.5) * 150;
      const vy = -70 - this.rng() * 120;
      this.addGem(x, y, vx, vy, ore, each, Math.floor(this.rng() * 2));
    }
    this.tagSpawns = tagged;
  }

  /** Puts a gem into the pool. When it is full the oldest loose gem is banked to make room. Returns its index or -1. */
  private addGem(x: number, y: number, vx: number, vy: number, ore: OreId, value: number, variant: number): number {
    let i = this.gems.spawn(x, y, vx, vy, ore, value, variant);
    if (i >= 0 && this.tagSpawns) {
      // straight down the chute: it goes into the cage as soon as there is room
      this.gems.tagged[i] = 1;
      this.gems.age[i] = 1;
    }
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
    // Night Crew: the machines work harder while the pick rests
    const night = this.sinceSwing >= NIGHT_CREW_SECONDS ? 1 + this.perks.value('nightCrew') : 1;
    this.drillDps = this.drillBase * night;
    this.crewSkills.dps = this.moleBase * night;
    const was = this.drill.overdriving;
    if (this.drill.update(this.world, this.lift, this.drillDps, this, this.extras.has('sparkBit'))) {
      this.events.push({ type: 'drillDown', row: this.drill.row });
    }
    if (was && !this.drill.overdriving) this.events.push({ type: 'overdrive', on: false });

    this.crew.update(this, this.crewSkills);
    this.stats.galleries = this.crew.galleries;
    if (this.drones.list.length > 0) this.drones.update(this.world, this, this.droneDamage * night);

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
    this.workshopMachines();
  }

  drillHit(col: number, row: number, damage: number): void {
    // Slab Bit: a bit made for plates (and the Heart)
    if (POOLED[this.world.tileAt(col, row)] && this.blueprints.has('slabBit')) damage *= SLAB_BIT_MULT;
    this.hitTile(col, row, damage, 'drill');
  }

  // ----------------------------------------------------------- workshop

  /** The Workshop's machines that work by themselves. */
  private workshopMachines(): void {
    const bp = this.blueprints;
    if (bp.size === 0) return;
    if (bp.has('autoOverdrive') && this.drill.installed && this.drill.cooldown <= 0) this.startOverdrive();
    if (bp.has('autoMortar') && this.hasDynamite && (this.mortarTimer += TICK_DT) >= MORTAR_SECONDS) {
      this.mortarTimer = 0;
      // it only fires from a full store, so the player's own throws are never short
      if (this.explosives.charges >= this.blast.maxCharges && this.explosives.sticks.length === 0) this.mortar();
    }
    if (bp.has('conveyor') && (this.conveyorTimer += TICK_DT) >= CONVEYOR_RUBBLE_SECONDS) {
      this.conveyorTimer = 0;
      this.conveyRubble();
    }
    if (bp.has('rubbleChute') && (this.chuteTimer += TICK_DT) >= RUBBLE_CHUTE_SECONDS) {
      this.chuteTimer = 0;
      this.chute();
    }
    if (bp.has('sweeperMoles') && this.crew.moles.length > 0 && (this.sweeperTimer += TICK_DT) >= SWEEPER_SECONDS) {
      this.sweeperTimer = 0;
      for (const m of this.crew.moles) this.sweepNear(m.x + 8, m.y + 5);
    }
    if (bp.has('autoBuyer') && this.autoBuy.size > 0 && (this.buyTimer += TICK_DT) >= AUTO_BUY_SECONDS) {
      this.buyTimer = 0;
      this.autoBuyOne();
    }
    // Perk Picker: the cards wait for the player a while, then the rarest is taken
    if (bp.has('perkPicker') && this.perks.offers.length > 0) {
      if ((this.perkTimer += TICK_DT) >= PERK_PICKER_SECONDS) {
        this.perkTimer = 0;
        this.choosePerk(rarestCard(this.perks.offers[0]));
      }
    } else this.perkTimer = 0;
    if ((bp.has('pickSmith') || bp.has('foreman')) && (this.smithTimer += TICK_DT) >= SMITH_SECONDS) {
      this.smithTimer = 0;
      // Pick Smith: the next pick as soon as the cores are there
      if (bp.has('pickSmith')) {
        const next = BLUEPRINTS.find((b) => b.group === 'picks' && canBuild(b.id, this.blueprints));
        if (next && this.cores >= next.cost) this.build(next.id);
      }
      // Factory Foreman: the cheapest floor the ingots pay for (the Smelter's foundation is the player's to buy)
      if (bp.has('foreman')) {
        const f = this.factory;
        let best: FloorId | null = null;
        for (const id of FLOOR_IDS) {
          const c = f.cost(id);
          if (c.cash > 0 || !f.canBuy(id, this.depth, this.cash)) continue;
          if (!best || c.ingots < f.cost(best).ingots) best = id;
        }
        if (best) this.buyFloor(best);
      }
    }
  }

  private tickCooldowns(): void {
    for (const id of ABILITIES) {
      if (this.cooldowns[id] > 0 && --this.cooldowns[id] === 0) this.events.push({ type: 'abilityReady', id });
    }
  }

  /**
   * The keystone near (col, row) that holds the most rock: the exposed or
   * buried tile whose removal drops the most. -1 when there is none. (The
   * view asks it too, to show where a pillar charge would go.)
   */
  bestKeystone(col: number, row: number, reachCols: number, reachRows: number, exposed: boolean): number {
    const w = this.world;
    const support = this.collapse.support;
    support.stress();
    let best = -1;
    let bestLoad = CAVE_IN_MIN_TILES - 1;
    // the ground under the dig front is not a support to blow: it is the ground
    for (let r = Math.max(0, row - reachRows); r <= Math.min(w.lockedBelow, w.deepestDug, row + reachRows); r++) {
      for (let c = Math.max(0, col - reachCols); c <= Math.min(w.cols - 1, col + reachCols); c++) {
        const i = r * w.cols + c;
        const load = support.load[i];
        // the lower of two equal supports: the one the whole mass stands on
        if (load < bestLoad || (load === bestLoad && best >= 0 && i < best)) continue;
        if (!RIGID[w.tiles[i]] || POOLED[w.tiles[i]] || (exposed && !w.isExposed(c, r))) continue;
        best = i;
        bestLoad = load;
      }
    }
    return best;
  }

  /** Flare: thrown at the pointer, it falls until it rests and burns there, a light the Mirror Plate counts. */
  private throwFlare(x: number, y: number): void {
    if (!this.blueprints.has('flare') || this.cooldowns.flare > 0) return;
    this.flares.push({ x, y, prevY: y, vy: 0, ticks: Math.round(FLARE_SECONDS / TICK_DT) });
    this.cooldowns.flare = Math.round(FLARE_COOLDOWN / TICK_DT);
    this.stats.flares++;
    this.events.push({ type: 'flare', x, y });
  }

  private updateFlares(): void {
    const w = this.world;
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.prevY = f.y;
      if (--f.ticks <= 0) {
        this.flares.splice(i, 1);
        continue;
      }
      const col = Math.floor(f.x / TILE);
      // one thrown at rock sticks to it
      if (w.isSolid(col, Math.floor(f.y / TILE))) continue;
      f.vy = Math.min(FLARE_FALL_MAX, f.vy + FLARE_GRAVITY * TICK_DT);
      const ny = f.y + f.vy * TICK_DT;
      const below = Math.floor((ny + FLARE_FOOT) / TILE);
      if (w.isSolid(col, below)) {
        f.y = below * TILE - FLARE_FOOT;
        f.vy = 0;
      } else f.y = ny;
    }
  }

  /** Pillar Charges: blows the keystone holding the most rock near the pointer. */
  private pillarCharge(x: number, y: number): void {
    if (!this.blueprints.has('pillarCharges') || this.cooldowns.pillar > 0) return;
    const i = this.bestKeystone(Math.floor(x / TILE), Math.floor(y / TILE), PILLAR_REACH, PILLAR_REACH, false);
    if (i < 0) {
      this.events.push({ type: 'denied', id: 'pillarCharges' });
      return;
    }
    const c = i % this.world.cols;
    const r = (i - c) / this.world.cols;
    this.cooldowns.pillar = Math.round(PILLAR_COOLDOWN / TICK_DT);
    this.events.push({ type: 'pillar', x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });
    this.hitTile(c, r, Infinity, 'blast');
  }

  /**
   * Seismic Hammer: a shockwave through the rows around the pointer. Every
   * exposed tile takes a few pick hits, then every keystone there breaks:
   * all rock that hangs on a single tile comes down.
   */
  private seismicHammer(p: { x: number; y: number } | null, free = false): void {
    if (!free && (!this.blueprints.has('seismicHammer') || this.cooldowns.hammer > 0)) return;
    const w = this.world;
    const row = p ? Math.floor(p.y / TILE) : w.deepestDug;
    const r0 = Math.max(0, row - HAMMER_ROWS);
    const r1 = Math.min(w.lockedBelow, row + HAMMER_ROWS);
    // the keystones of the ground as it is before the blow
    const support = this.collapse.support;
    support.stress();
    const keys: number[] = [];
    for (let r = r0; r <= Math.min(r1, w.deepestDug); r++) {
      for (let c = 0; c < w.cols; c++) {
        const i = r * w.cols + c;
        if (support.load[i] >= CAVE_IN_MIN_TILES && RIGID[w.tiles[i]] && !POOLED[w.tiles[i]]) keys.push(i);
      }
    }
    const hits: number[] = [];
    for (let r = r0; r <= r1; r++) for (let c = 0; c < w.cols; c++) if (w.isExposed(c, r)) hits.push(r * w.cols + c);
    if (!free) this.cooldowns.hammer = Math.round(HAMMER_COOLDOWN / TICK_DT);
    this.events.push({ type: 'hammer', x: p ? p.x : this.lift.centerX, y: row * TILE + TILE / 2, free });
    const damage = this.power * HAMMER_HITS;
    for (const i of hits) {
      const c = i % w.cols;
      if (w.tiles[i] !== Tile.Air) this.hitTile(c, (i - c) / w.cols, damage, 'quake');
    }
    for (const i of keys) {
      const c = i % w.cols;
      if (RIGID[w.tiles[i]]) this.hitTile(c, (i - c) / w.cols, Infinity, 'quake');
    }
  }

  /** Auto-Mortar: lobs a stick at the exposed keystone near the dig front that holds the most. */
  private mortar(): void {
    const w = this.world;
    const i = this.bestKeystone(Math.floor(w.cols / 2), w.deepestDug - MORTAR_ROWS / 2, w.cols, MORTAR_ROWS / 2, true);
    if (i < 0) return;
    const c = i % w.cols;
    const x = c * TILE + TILE / 2;
    const y = ((i - c) / w.cols) * TILE + TILE / 2;
    const b = this.blast;
    if (!this.explosives.throw(w, x, y, b.radius, b.damage)) return;
    this.events.push({ type: 'mortar', x, y });
    this.events.push({ type: 'throw', x, y });
  }

  /** Conveyor: one rubble tile near the dig front moves a cell toward the shaft, along the floor. */
  private conveyRubble(): void {
    const w = this.world;
    const lc = this.lift.col0;
    const r0 = Math.max(1, w.deepestDug - SWEEP_BAND);
    const r1 = Math.min(w.rows - 2, w.deepestDug);
    const n = (r1 - r0 + 1) * w.cols;
    const start = Math.floor(this.rng() * n);
    for (let k = 0; k < n; k++) {
      const i = r0 * w.cols + ((start + k) % n);
      const t = w.tiles[i];
      if (!LOOSE[t]) continue;
      const col = i % w.cols;
      const row = (i - col) / w.cols;
      const dir = col < lc ? 1 : col > lc + 1 ? -1 : 0;
      const to = col + dir;
      // never into the lift's columns, never out from under rock that stands on it
      if (dir === 0 || to === lc || to === lc + 1 || RIGID[w.tiles[i - w.cols]]) continue;
      if (w.tiles[i + dir] !== Tile.Air || this.lava.has(to, row) || !w.isSolid(to, row + 1)) continue;
      w.setTile(col, row, Tile.Air);
      w.setTile(to, row, t);
      this.collapse.opened(col, row);
      return;
    }
  }

  /** Rubble Chute: rubble at the bottom of the shaft, under and beside the docked cage, crumbles into it. */
  private chute(): void {
    if (!this.lift.accepting) return;
    const w = this.world;
    const rest = this.lift.restRow(w);
    const lc = this.lift.col0;
    for (let r = rest + 1; r >= Math.max(0, rest - 2); r--) {
      for (const c of [lc, lc + 1, lc - 1, lc + 2]) {
        if (!LOOSE[w.tileAt(c, r)]) continue;
        this.events.push({ type: 'chute', x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });
        this.tagSpawns = true;
        this.hitTile(c, r, Infinity, 'crumble');
        this.tagSpawns = false;
        return;
      }
    }
  }

  /** Sweeper Moles: the rubble tile nearest to (x, y), within reach, falls apart. */
  private sweepNear(x: number, y: number): void {
    const w = this.world;
    const col = Math.floor(x / TILE);
    const row = Math.floor(y / TILE);
    let best = -1;
    let bestD = Infinity;
    for (let r = row - SWEEPER_REACH; r <= row + SWEEPER_REACH; r++) {
      for (let c = col - SWEEPER_REACH; c <= col + SWEEPER_REACH; c++) {
        if (!LOOSE[w.tileAt(c, r)] || !w.isExposed(c, r)) continue;
        const d = (c - col) * (c - col) + (r - row) * (r - row);
        if (d < bestD) {
          bestD = d;
          best = r * w.cols + c;
        }
      }
    }
    if (best < 0) return;
    const c = best % w.cols;
    this.hitTile(c, (best - c) / w.cols, Infinity, 'mole');
  }

  /** Auto-Buyer: one level of the cheapest line it may buy, in the groups that are switched on. */
  private autoBuyOne(): void {
    let best: UpgradeId | null = null;
    let cost = Infinity;
    for (const u of UPGRADES) {
      if (!this.autoBuy.has(u.group) || !this.canBuy(u.id)) continue;
      const c = this.cost(u.id);
      if (c < cost) {
        cost = c;
        best = u.id;
      }
    }
    if (best) this.buy(best, 1);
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
    // Chain Reaction: now and then a throw keeps its charge
    const keep = Math.min(0.6, this.perks.value('chainReaction'));
    if (keep > 0 && this.metaRng() < keep) this.explosives.charges = Math.min(b.maxCharges, this.explosives.charges + 1);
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
        // (a slab is ground to the support solver and carries everything, the Heart holds by itself: neither is a keystone)
        if (keystones && !POOLED[w.tiles[r * w.cols + c]] && support.load[r * w.cols + c] >= CAVE_IN_MIN_TILES) damage = breaker ? Infinity : damage * shaped;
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
    let bounty =
      info.tiles * CAVE_IN_BOUNTY_SHARE * this.tileWorth(Math.floor(info.y / TILE)) * this.gravityBonus * chainBonus(info.chain) * quake * this.bountyMult;
    const jackpot = this.extras.has('jackpot') && this.rng() < JACKPOT_CHANCE;
    if (jackpot) bounty *= JACKPOT_MULT;
    // Avalanche: every link of a chain pays more; Roof Fall: the first big one of each minute does
    const pk = this.perks;
    bounty *= 1 + pk.value('avalanche') * Math.min(CHAIN_MAX_LINKS, info.chain);
    if (pk.pts('roofFall') > 0 && this.ticks - this.roofFallAt >= ROOF_FALL_SECONDS / TICK_DT) {
      this.roofFallAt = this.ticks;
      bounty *= 1 + pk.value('roofFall');
    }
    this.pay(bounty);
    this.stats.bestBounty = Math.max(this.stats.bestBounty, bounty);
    this.events.push({ type: 'cavein', bounty, jackpot, ...info });
    this.contractProgress('caveIn', info.tiles);
    // deep down, the first cave-in of each size in a biome drops a Plate Core
    const biome = biomeIndexForRow(Math.floor(info.y / TILE));
    if (biome >= DEEP_CAVE_IN_FROM_BIOME) {
      DEEP_CAVE_IN_TILES.forEach((tiles, k) => {
        if (info.tiles < tiles || this.deepRecords[biome] & (1 << k)) return;
        this.deepRecords[biome] |= 1 << k;
        this.cores++;
        this.stats.cores++;
        this.events.push({ type: 'deepCore', x: info.x, y: info.y, tiles, biome });
      });
    }
    // Plate Tectonics (the tree): a big cave-in may bring up a fragment of a slab
    if (this.legacy.has('plateTectonics') && info.tiles >= FRAGMENT_TILES && this.metaRng() < treeNode('plateTectonics').value) {
      this.cores++;
      this.stats.cores++;
      this.events.push({ type: 'fragment', x: info.x, y: info.y });
    }
    if (this.extras.has('freeThrow')) this.explosives.freeThrow = true;
    const s = this.stats;
    s.caveIns++;
    s.tilesFallen += info.tiles;
    s.biggestTiles = Math.max(s.biggestTiles, info.tiles);
    s.biggestMagnitude = Math.max(s.biggestMagnitude, info.magnitude);
    s.bestChain = Math.max(s.bestChain, info.chain + 1);
    if (this.quakeTicks > 0) return;
    const echo = this.extras.has('echoCharge') ? 2 : 1;
    this.seismo += (info.tiles * (1 + QUAKE_CHAIN_BONUS * echo * Math.min(CHAIN_MAX_LINKS, info.chain)) * this.seismoMult) / QUAKE_TILES;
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

  /** Undercut: falls of one or two rows hit harder. */
  fallBonus(rows: number): number {
    return rows <= 2 ? 1 + this.perks.value('undercut') : 1;
  }

  destroyed(col: number, row: number, tile: TileId, by: 'shatter' | 'impact', mult: number): void {
    this.broke(col, row, tile, by, mult);
  }

  /** Falling rock hit a slab or the Heart: three times what it does to rock (and Plate Hammer on top). */
  slabStrike(col: number, row: number, damage: number): void {
    const tile = this.world.tileAt(col, row);
    const d = damage * (1 + this.perks.value('plateHammer'));
    const x = col * TILE + TILE / 2;
    const y = row * TILE + TILE / 2;
    if (SLAB[tile]) this.slabHit(SLAB[tile] - 1, col, row, d, 'impact', x, y);
    else if (tile === Tile.Heart) this.heartHit(d, 'impact', x, y);
  }

  // -------------------------------------------------------------- slabs

  private slabHit(b: number, col: number, row: number, damage: number, cause: SlabCause, x: number, y: number): void {
    const phased = SLAB_DEFS[b].rule === SlabRule.Phases;
    const phase = phased ? this.slabs.phase(b) : 0;
    const d = this.slabs.hit(b, col, row, damage * this.slabMult, cause, this);
    const { blocked, broke, seep, locks } = slabHitResult;
    this.events.push({ type: 'slabHit', biome: b, x, y, damage: d, blocked, cause });
    if (broke) {
      this.breakSlab(b);
      return;
    }
    if (locks) this.sealSlab(b);
    if (seep) this.seep(b, col);
    if (phased && this.slabs.phase(b) !== phase) this.events.push({ type: 'slabPhase', biome: b, phase: this.slabs.phase(b) });
  }

  /** A slab gives way: cash, Plate Cores, a chest, and the way down opens. */
  private breakSlab(b: number): void {
    const def = SLAB_DEFS[b];
    const top = slabTopRow(b);
    // at today's market price, so it stays a few minutes of income however rich the mine is
    const cash = SLAB_BOUNTY_TILES * this.tileWorth(top) * this.marketMult * this.slabCash;
    const cores = def.cores + this.slabCores;
    const cols = this.slabs.breakSlab(b);
    for (const c of cols) for (let r = top; r < top + SLAB_ROWS; r++) this.collapse.opened(c, r);
    // the rubble beside the breach may have lost its footing too
    for (let c = 0; c < this.world.cols; c++) this.collapse.opened(c, top - 1);
    this.pay(cash);
    this.cores += cores;
    this.stats.cores += cores;
    this.stats.slabs++;
    this.gainXp(SLAB_XP_TILES * 2.5 * (b + 1));
    const mid = cols.length > 0 ? (cols[0] + cols[cols.length - 1] + 1) / 2 : this.lift.col0 + 1;
    const x = mid * TILE;
    const y = (top + 1) * TILE + TILE / 2;
    this.events.push({ type: 'slabBreak', biome: b, x, y, cash, cores, cols });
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
      const r = radius * SLAB_LIT_SHARE * this.lightScale;
      return (x - lx) * (x - lx) + (y - ly) * (y - ly) <= r * r;
    };
    if (near(this.lift.centerX, this.lift.y - 16, this.liftLampRadius)) return true;
    for (const f of this.flares) if (near(f.x, f.y, FLARE_LIGHT_RADIUS)) return true;
    if (this.drill.installed) {
      const rx = (this.drill.lane(this.lift.col0) + 1) * TILE;
      if (near(rx, this.drill.y + 8, this.drill.overdriving ? OVERDRIVE_LIGHT_RADIUS : RIG_LAMP_RADIUS)) return true;
    }
    for (const f of this.flashes) if (near(f.x, f.y, f.radius)) return true;
    for (const m of this.crew.moles) if (near(m.x + 8, m.y + 5, MOLE_LAMP_RADIUS)) return true;
    for (const d of this.drones.list) if (near(d.x, d.y, DRONE_LAMP_RADIUS)) return true;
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
    const rarity = rollRarity(() => this.rng(), floor, this.senseFind());
    const cash = this.tileWorth(row) * cacheTiles(rarity);
    const cores = cacheCores(rarity);
    this.pay(cash);
    this.cores += cores;
    this.stats.cores += cores;
    this.stats.caches++;
    this.events.push({ type: 'find', kind: Find.Cache, rarity, x, y, cash, cores, gems: 0, piece: null, duplicate: false });
  }

  /** Geode Sense: does this find roll its rarity twice? */
  private senseFind(): boolean {
    return this.perks.pts('geodeSense') > 0 && this.metaRng() < Math.min(1, this.perks.value('geodeSense'));
  }

  /** A find was broken (or cracked open by a fall): open it. */
  private openFind(kind: number, col: number, row: number, by: BreakCause): void {
    const x = col * TILE + TILE / 2;
    const y = row * TILE + TILE / 2;
    const biome = biomeIndexForRow(row);
    // anything a player would call a find counts for a "finds" contract
    if (kind !== Find.Keystone && kind !== Find.Lock) this.contractProgress('finds', 1);
    const [commonOre, rareOre] = oresOfBiome(biome);
    const spill = (ore: OreId, count: number, each: number): void => {
      for (let i = 0; i < count; i++) {
        this.addGem(x + (this.rng() - 0.5) * 8, y, (this.rng() - 0.5) * 170, -90 - this.rng() * 140, ore, each, Math.floor(this.rng() * 2));
      }
    };
    switch (kind) {
      case Find.Cache:
        this.openCache(x, y, row, Rarity.Common);
        if (biome === Biome.Topsoil && this.metaRng() < MUSEUM_CACHE_CHANCE * this.museumChance) this.museumPiece('topsoilOddities', x, y, row);
        return;
      case Find.Geode: {
        const rarity = rollRarity(() => this.rng(), Rarity.Common, this.extras.has('luckyCrack') || this.senseFind());
        const gems = geodeGems(rarity) + this.levels.geodeCracker;
        const rare = oreDef(rareOre);
        spill(rareOre, gems, (oreTileValue(rare.value, rare.biome, row) * this.oreMult[biome]) / GEMS_PER_RARE);
        this.stats.geodes++;
        this.events.push({ type: 'find', kind, rarity, x, y, cash: 0, cores: 0, gems, piece: null, duplicate: false });
        if (this.metaRng() < MUSEUM_GEODE_CHANCE * this.museumChance) this.museumPiece('minersKit', x, y, row);
        return;
      }
      case Find.Fossil: {
        const piece = fossilPiece(hash2(this.world.seed + 931, col, row), row);
        const careful = by === 'pick' || this.extras.has('cleanCut');
        const chance = Math.min(1, FOSSIL_FIND_CHANCE * upgradeDef('fossilBrush').stat(this.levels.fossilBrush)) * (careful ? 1 : 0.5);
        if (this.rng() < chance) {
          const { duplicate, cash } = this.collect(piece, row);
          this.stats.fossils++;
          this.events.push({ type: 'find', kind, rarity: duplicate ? Rarity.Common : Rarity.Epic, x, y, cash, cores: 0, gems: 0, piece, duplicate });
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
        if (this.metaRng() < MUSEUM_CRYSTAL_CHANCE * this.museumChance) this.museumPiece('crystalGarden', x, y, row);
        return;
      }
      case Find.Lava: {
        // the pocket bursts: lava pours out, and a pick that broke it takes the heat
        const cells = this.lava.pour(col, row, LAVA_POCKET_UNITS);
        if (by === 'pick') this.addHeat(POCKET_HEAT * this.heatMult);
        this.events.push({ type: 'lavaSpill', x, y, cells, seep: false });
        if (this.metaRng() < MUSEUM_LAVA_CHANCE * this.museumChance) this.museumPiece('fireGlass', x, y, row);
        return;
      }
      case Find.Rune: {
        // a tablet of the Lost Tablets: news until the set is whole, then it sells
        const piece = nextPiece(Find.Rune, this.collection, hash2(this.world.seed + 941, col, row));
        const had = (this.collection.get(piece) ?? 0) > 0;
        // a tablet already owned sells at the rune stone's own price, not the museum's
        const { cash: paid } = this.collect(piece, row);
        const extra = had ? this.tileWorth(row) * (RUNE_DUPLICATE_TILES - MUSEUM_DUPLICATE_TILES) : 0;
        if (extra > 0) this.pay(extra);
        const cash = paid + Math.max(0, extra);
        this.stats.runes++;
        this.events.push({ type: 'find', kind, rarity: had ? Rarity.Rare : Rarity.Epic, x, y, cash, cores: 0, gems: 0, piece, duplicate: had });
        return;
      }
      case Find.Relic: {
        // a relic chest: a piece of the Royal Regalia, cash and a Plate Core
        const piece = nextPiece(Find.Relic, this.collection, hash2(this.world.seed + 947, col, row));
        const had = (this.collection.get(piece) ?? 0) > 0;
        const { cash: paid } = this.collect(piece, row);
        // the relic's own price; a duplicate relic sells at the relic's rate, not the museum's
        const own = this.tileWorth(row) * (RELIC_CASH_TILES + (had ? RELIC_DUPLICATE_TILES - MUSEUM_DUPLICATE_TILES : 0));
        this.pay(own);
        const cash = paid + own;
        this.cores += RELIC_CORES;
        this.stats.cores += RELIC_CORES;
        this.stats.relics++;
        this.events.push({ type: 'find', kind, rarity: Rarity.Legendary, x, y, cash, cores: RELIC_CORES, gems: 0, piece, duplicate: had });
        return;
      }
      case Find.Keystone:
        this.archFall(col, row);
        return;
      case Find.Lock:
        this.lockBroken(col, row);
        return;
    }
  }

  // -------------------------------------------------------------- ruins

  /**
   * A keystone broke: every arch stone joined to it comes down, ring by ring
   * outward. Whatever only the arch was holding then caves in.
   */
  private archFall(col: number, row: number): void {
    const w = this.world;
    const cols = w.cols;
    const seen = new Set<number>();
    let ring: number[] = [];
    for (const [dc, dr] of NEIGHBORS) {
      const c = col + dc;
      const r = row + dr;
      if (w.tileAt(c, r) !== Tile.Arch) continue;
      const i = r * cols + c;
      seen.add(i);
      ring.push(i);
    }
    let dist = 1;
    while (ring.length > 0 && seen.size < ARCH_STONES_MAX) {
      const next: number[] = [];
      for (const i of ring) {
        this.archQueue.push({ cell: i, due: this.ticks + dist * ARCH_FALL_TICKS });
        const c = i % cols;
        const r = (i - c) / cols;
        for (const [dc, dr] of NEIGHBORS) {
          const j = (r + dr) * cols + c + dc;
          if (seen.has(j) || w.tileAt(c + dc, r + dr) !== Tile.Arch) continue;
          seen.add(j);
          next.push(j);
        }
      }
      ring = next;
      dist++;
    }
    this.stats.arches++;
    this.events.push({ type: 'archFall', x: col * TILE + TILE / 2, y: row * TILE + TILE / 2, stones: seen.size });
  }

  /** Arch stones whose turn has come break apart. */
  private archFalls(): void {
    if (this.archQueue.length === 0) return;
    const cols = this.world.cols;
    let keep = 0;
    for (const a of this.archQueue) {
      if (a.due > this.ticks) {
        this.archQueue[keep++] = a;
        continue;
      }
      const c = a.cell % cols;
      const r = (a.cell - c) / cols;
      if (this.world.tiles[a.cell] === Tile.Arch) this.hitTile(c, r, Infinity, 'arch');
    }
    this.archQueue.length = keep;
  }

  /** A rune lock broke: the plate under it is whole again there, and one lock fewer holds the seal. */
  private lockBroken(col: number, row: number): void {
    const b = biomeIndexForRow(row);
    this.world.setTile(col, row, SLAB_TILES[b]);
    const left = this.slabs.locksLeft(b);
    this.events.push({ type: 'lockBroken', biome: b, x: col * TILE + TILE / 2, y: row * TILE + TILE / 2, left });
  }

  /** The Bedrock seals itself for its last phase: rune locks appear in its top row. */
  private sealSlab(b: number): void {
    const top = slabTopRow(b);
    for (const c of RUNE_LOCK_COLS) if (SLAB[this.world.tileAt(c, top)]) this.world.setTile(c, top, Tile.RuneLock);
  }

  /** The Basalt Cap cracked: lava seeps up into the open cell above it nearest to the hit. */
  private seep(b: number, col: number): void {
    const w = this.world;
    const top = slabTopRow(b);
    for (let d = 0; d < w.cols; d++) {
      for (const c of d === 0 ? [col] : [col - d, col + d]) {
        if (!w.isOpen(c, top - 1) || this.lava.has(c, top - 1)) continue;
        const cells = this.lava.pour(c, top - 1, SEEP_UNITS);
        this.events.push({ type: 'lavaSpill', x: c * TILE + TILE / 2, y: top * TILE, cells, seep: true });
        return;
      }
    }
  }

  // --------------------------------------------------------------- core

  /**
   * Core rock grows back: once a second, every open cell of the Core that
   * has been open long enough, with enough core rock around it, may grow
   * shut. Never in the lift's columns or under the drill, never where
   * something stands. New rock that hangs in the air caves in as usual.
   */
  private regrow(): void {
    if (++this.regrowTimer < SECOND) return;
    this.regrowTimer = 0;
    const w = this.world;
    const top = Biome.Core * BIOME_ROWS;
    if (w.deepestDug < top) return;
    const bottom = Math.min(slabTopRow(Biome.Core) - 1, w.deepestDug);
    const cols = w.cols;
    // never in the lift's columns, nor in the rig's lane
    const lc = this.lift.col0;
    const [d0, d1] = this.drill.installed ? this.drill.span(lc) : [lc, lc + 1];
    const quiet = this.collapse.bodies.count === 0;
    for (let r = top; r <= bottom; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (w.tiles[i] !== Tile.Air || (c >= d0 && c <= d1) || c === lc || c === lc + 1 || this.lava.cells[i]) {
          this.openAge[i] = 0;
          continue;
        }
        if (this.openAge[i] < 255) this.openAge[i]++;
        if (!quiet || this.openAge[i] < REGROW_MIN_SECONDS) continue;
        let n = 0;
        for (const [dc, dr] of NEIGHBORS) if (CORE_ROCK.has(w.tileAt(c + dc, r + dr))) n++;
        if (n < REGROW_NEIGHBORS || this.rng() >= REGROW_CHANCE || this.occupied(c, r)) continue;
        w.setTile(c, r, Tile.Core);
        this.openAge[i] = 0;
        this.stats.regrown++;
        this.events.push({ type: 'regrow', col: c, row: r });
      }
    }
  }

  /** Is something standing or lying in this cell (a mole, a flare, a stick of dynamite)? */
  private occupied(col: number, row: number): boolean {
    const at = (x: number, y: number): boolean => Math.floor(x / TILE) === col && Math.floor(y / TILE) === row;
    for (const m of this.crew.moles) if (at(m.x + 8, m.y + 5)) return true;
    for (const f of this.flares) if (at(f.x, f.y)) return true;
    for (const st of this.explosives.sticks) if (at(st.x, st.y)) return true;
    return false;
  }

  // -------------------------------------------------------------- quake

  /** Starts a quake now (a full seismograph does it by itself). */
  startQuake(): void {
    this.seismo = 1;
    this.quakeTicks = this.quakeLength;
    this.stats.quakes++;
    this.events.push({ type: 'quake', on: true });
  }

  /** One tick of quake: every so often a few exposed tiles near the dig front crack by themselves. */
  private quake(): void {
    const w = this.world;
    this.quakeTicks--;
    this.seismo = this.quakeTicks / this.quakeLength;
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

  /** Conveyor: gems lying on a floor roll toward the shaft until they drop or reach it. */
  private conveyGems(): void {
    const g = this.gems;
    const w = this.world;
    const cx = this.lift.centerX;
    const step = CONVEYOR_SPEED * TICK_DT;
    for (let i = 0; i < g.count; i++) {
      if (g.state[i] !== GemState.Resting || g.tagged[i]) continue;
      const dx = cx - g.x[i];
      if (Math.abs(dx) < TILE) continue;
      const nx = g.x[i] + Math.sign(dx) * step;
      // a wall in the way stops it
      if (w.isSolid(Math.floor(nx / TILE), Math.floor((g.y[i] - 2) / TILE))) continue;
      g.x[i] = nx;
    }
  }

  private updateGems(pointer: { x: number; y: number } | null): void {
    const g = this.gems;
    const lift = this.lift;
    const w = this.world;
    g.physics(w);
    if (this.streakTimer > 0) this.streakTimer -= TICK_DT;
    if (this.blueprints.has('conveyor')) this.conveyGems();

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
          this.cargoUnits += oreDef(g.ore[i]).biome + 1;
          this.cargoGems++;
          this.events.push({ type: 'gem', ore: g.ore[i], streak: this.streak });
          this.contractProgress('deliver', 1, g.ore[i]);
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

/** Ticks in a second. */
const SECOND = Math.round(1 / TICK_DT);
/** The Workshop abilities that have a cooldown. */
const ABILITIES: readonly AbilityId[] = ['flare', 'pillar', 'hammer'];
/** A flare falls like this (px/s², px/s), and rests this far above its feet. */
const FLARE_GRAVITY = 900;
const FLARE_FALL_MAX = 420;
const FLARE_FOOT = 3;
/** The Auto-Mortar looks for keystones in this many rows up to the dig front. */
const MORTAR_ROWS = 24;
/** An arch never has more stones than this (a guard against odd ground). */
const ARCH_STONES_MAX = 64;
/** What counts as core rock for regrowth. */
const CORE_ROCK = new Set<number>([Tile.Core, Tile.CoreOre, Tile.StarDiamond, Tile.SlabBedrock]);

const NEIGHBORS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
