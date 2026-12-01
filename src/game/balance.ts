/**
 * Every tuning number lives here (and only here), so the balance pass and
 * the headless simulator have a single place to look.
 * See docs/BALANCE.md for the reasoning behind each value.
 */
import { ABYSS_TOP, BIOME_COUNT, BIOME_ROWS } from '../config';

// ------------------------------------------------------------------ tiles

/** HP of the softest tile (topsoil dirt) at the surface (3 before milestone 11). */
export const BASE_TILE_HP = 6;

/** Tile HP multiplies by this every row: x10 per 100 m biome. */
export const HP_GROWTH_PER_ROW = Math.pow(10, 1 / 100);
/**
 * How many times harder each biome's ground starts than the floor of the
 * biome above (Topsoil first). It pays for the pick tier the slab in between
 * gives, and in the middle biomes for the wide, fast, critical swings the
 * shop sells there, so that a biome keeps taking longer than the one above.
 */
export const BIOME_HARDNESS: readonly number[] = [1, 3.5, 41.7, 50.6, 12.45, 1.46, 1.34];

/** Product of the hardness steps down to each biome. */
const HARDNESS_AT = BIOME_HARDNESS.reduce<number[]>((out, step, i) => [...out, (i === 0 ? 1 : out[i - 1]) * step], []);

/**
 * A biome's hardness step comes in over its first HARDNESS_RAMP_ROWS rows,
 * not all at once under the slab: the new biome's richer ore pays for the
 * harder rock before it is at its hardest. All at once, the rock behind a
 * slab was a wall of several minutes without a purchase (milestone 11).
 */
export const HARDNESS_RAMP_ROWS = 20;

/** The hardness factor at a row: the product of the steps, the current one coming in over its first rows. */
export function hardnessAt(row: number): number {
  const b = Math.min(HARDNESS_AT.length - 1, Math.floor(Math.max(0, row) / BIOME_ROWS));
  const into = Math.max(0, row) - b * BIOME_ROWS;
  if (b === 0 || into >= HARDNESS_RAMP_ROWS) return HARDNESS_AT[b];
  return HARDNESS_AT[b - 1] * Math.pow(BIOME_HARDNESS[b], into / HARDNESS_RAMP_ROWS);
}

/**
 * Under the Heart, the Abyss gets harder than the x10 per 100 m every biome
 * has, by this much more per 100 m; its ore gets richer by ABYSS_VALUE_STEP
 * per 100 m. HP outgrows value: every 100 m down is harder than the last.
 */
export const ABYSS_HP_STEP = 1.5;
export const ABYSS_VALUE_STEP = 12;

/** Max HP of a tile with the given material multiplier at a given row. */
export function tileHp(materialMul: number, row: number): number {
  const r = Math.max(0, row);
  const abyss = r >= ABYSS_TOP ? Math.pow(ABYSS_HP_STEP, (r - ABYSS_TOP) / BIOME_ROWS) : 1;
  return Math.max(1, Math.round(BASE_TILE_HP * materialMul * Math.pow(HP_GROWTH_PER_ROW, r) * hardnessAt(r) * abyss));
}

/** Factor on what ore is worth at a row: 1 down to the Abyss, then x12 per 100 m. */
export function depthValue(row: number): number {
  return row >= ABYSS_TOP ? Math.pow(ABYSS_VALUE_STEP, (row - ABYSS_TOP) / BIOME_ROWS) : 1;
}

// ------------------------------------------------------------------ slabs

/** A slab's shared HP: this many plain rock tiles at its depth. */
export const SLAB_POOL_TILES = 100;
/** Falling rock and dynamite are the tools for a slab: what they do to it is multiplied. */
export const SLAB_IMPACT_MULT = 3;
export const SLAB_BLAST_MULT = 2;
/** Bone Plate: everything but falling rock does this share. */
export const SLAB_ARMOR = 0.5;
/** Granite Shelf: after this long without a hit it regrows this share of its HP per second. */
export const SLAB_REGROW_AFTER = 3;
export const SLAB_REGROW_RATE = 0.015;
/** Mirror Plate: a light counts within this share of its radius (the lantern's bright core). */
export const SLAB_LIT_SHARE = 0.55;
/** Cash for breaking a slab: this many tiles of its biome's common ore, with the value line, at the market's price (about five minutes of income). */
export const SLAB_BOUNTY_TILES = 400;

/** HP pool of the slab that ends biome `biome` (its first row is `topRow`). */
export function slabPool(topRow: number): number {
  return SLAB_POOL_TILES * tileHp(2.5, topRow);
}

// ----------------------------------------------------------- known lights

/**
 * Lights the game itself has to know about (the Mirror Plate only takes
 * damage where it is lit). The views draw these same lights. Radii in pixels.
 */
export const LIFT_LAMP_RADIUS = 96;
export const RIG_LAMP_RADIUS = 54;
export const OVERDRIVE_LIGHT_RADIUS = 80;
export const MOLE_LAMP_RADIUS = 30;
/** A blast lights a ring this many times its radius, for this long. */
export const BLAST_LIGHT_SCALE = 2.5;
export const BLAST_LIGHT_SECONDS = 1;

// ------------------------------------------------------------------ finds

/** Chances of common, rare, epic and legendary finds (relative weights). */
export const FIND_RARITY_WEIGHTS: readonly number[] = [60, 28, 10, 2];
/** A cache holds this many tiles' worth of the biome's common ore in cash, by rarity. */
export const CACHE_CASH: readonly number[] = [8, 25, 80, 250];
/** ... and this many Plate Cores. */
export const CACHE_CORES: readonly number[] = [0, 0, 1, 2];
/** A geode bursts into this many gems of the biome's rare ore (each a quarter of a rare tile), by rarity. */
export const GEODE_GEMS: readonly number[] = [6, 10, 18, 32];
/** Chance a broken fossil yields its piece; Fossil Brush multiplies it. Not by pick: half of it. */
export const FOSSIL_FIND_CHANCE = 0.25;
/** A crumbled fossil sells for this many tiles' worth (a piece already owned: MUSEUM_DUPLICATE_TILES). */
export const FOSSIL_DUST_TILES = 3;
/** A crystal cluster breaks into this many gems of the biome's common ore. */
export const CRYSTAL_GEMS = 6;
/** Radius in pixels of the light of an exposed crystal cluster. */
export const CRYSTAL_LIGHT = 84;

// -------------------------------------------------------------------- ore

/** Vein noise thresholds: about 6 % of host tiles carry the common ore, 1.5 % the rare one. */
export const ORE_COMMON_AT = 0.85;
export const ORE_RARE_AT = 0.93;
/** How much the thresholds drop from the top of a biome to its bottom (richer deep down). */
export const ORE_RICHER_BELOW = 0.025;

/**
 * Finds in the ground: one cell in this many of the host ground is a find
 * (about 5 caches in Topsoil, 7 geodes in Stone, 11 fossils in the Fossil
 * Beds). Crystal clusters are spread more evenly: one chance per block of
 * 4 x 5 cells, taken this often (about 50 in the Crystal Caves).
 */
export const CACHE_EVERY = 380;
export const GEODE_EVERY = 330;
export const FOSSIL_EVERY = 200;
export const CRYSTAL_BLOCK_CHANCE = 0.45;
// ------------------------------------------------------------- Magma

/**
 * Heat the pick gains per second of swinging in the Magma (the meter runs
 * 0..1), whatever the swing speed: faster swings each add less.
 */
export const HEAT_PER_SECOND = 0.26;
/** Heat leaves at this rate once the pick has rested this long (seconds). */
export const HEAT_DRAIN = 0.32;
export const HEAT_DRAIN_DELAY = 0.4;
/** An overheated pick strikes again once its heat is down to this. */
export const OVERHEAT_RESUME = 0.35;
/** Striking a tile next to lava heats the pick this much more. */
export const LAVA_HEAT_MULT = 2;
/** The Basalt Cap vents heat into the pick that strikes it. */
export const VENT_HEAT_MULT = 2;
/** Breaking open a lava pocket by pick: a gush of heat. */
export const POCKET_HEAT = 0.3;
/** Coolant Pump (Workshop): heat drains this much faster. Cool Head (Heat Shield 25): an overheated pick, again. */
export const COOLANT_DRAIN = 2;
export const COOL_HEAD_DRAIN = 2;
/** Lava moves one cell every this many ticks: down, or along a floor at most LAVA_SPREAD cells. */
export const LAVA_FLOW_TICKS = 5;
export const LAVA_SPREAD = 3;
/** Lava that has lain still this long sets into slag. */
export const LAVA_COOL_SECONDS = 5;
/** Cells of lava a broken pocket pours out. */
export const LAVA_POCKET_UNITS = 3;
/** The Basalt Cap: every this share of its pool lost, lava seeps up through a crack; this many cells of it. */
export const SEEP_EVERY = 0.1;
export const SEEP_UNITS = 3;

/** Magma: one chance for a lava pocket per block of this many cells square, taken this often. */
export const LAVA_POCKET_BLOCK = 7;
export const LAVA_POCKET_CHANCE = 0.3;
/** Ruins: rune stones scattered in the stone (one cell in this many), besides the ones in room walls. */
export const RUNE_STONE_EVERY = 300;
/** Ruins: chances that a block beside the shaft holds a room, or an arch. */
export const RUIN_ROOM_CHANCE = 0.38;
export const RUIN_ARCH_CHANCE = 0.3;
/** Ruins: chance that a room has a relic chest on its floor. */
export const RELIC_CHANCE = 0.6;
/** The Sealed Floor's four rune locks sit in its top row at these columns (and The Bedrock's, at its last phase). */
export const RUNE_LOCK_COLS: readonly number[] = [3, 9, 14, 20];
/** A rune stone is a piece of the Lost Tablets; one already owned sells for this many tiles' worth. */
export const RUNE_DUPLICATE_TILES = 15;
/** A relic chest: a piece of the Royal Regalia (or its price, if owned), this many tiles' worth in cash, Plate Cores. */
export const RELIC_DUPLICATE_TILES = 30;
export const RELIC_CASH_TILES = 40;
export const RELIC_CORES = 1;
/** Breaking a keystone brings its arch down: the arch stones break one ring after another, this many ticks apart. */
export const ARCH_FALL_TICKS = 4;

// --------------------------------------------------------------- Core

/**
 * Core rock grows back into open cells: a cell open for REGROW_MIN_SECONDS
 * with at least REGROW_NEIGHBORS core rock beside it grows shut with this
 * chance per second. Never in the lift's columns or the slab.
 */
export const REGROW_MIN_SECONDS = 8;
export const REGROW_CHANCE = 0.08;
export const REGROW_NEIGHBORS = 2;
/** The Bedrock takes the rules of the slabs above in turn, one per this share of its pool. */
export const BEDROCK_PHASE_EVERY = 0.2;

// ------------------------------------------------- Plate Cores from cave-ins

/**
 * Deep cave-ins: from this biome down (the Fossil Beds), the first cave-in
 * of each of these sizes (in tiles) in a biome drops a Plate Core.
 */
export const DEEP_CAVE_IN_FROM_BIOME = 2;
export const DEEP_CAVE_IN_TILES: readonly number[] = [30, 60, 120];

// ----------------------------------------------------------- Workshop

/** Conveyor: loose gems on a floor roll toward the shaft this fast (px/s); a rubble tile moves a cell this often. */
export const CONVEYOR_SPEED = 28;
export const CONVEYOR_RUBBLE_SECONDS = 1.5;
/** Rubble Chute: rubble at the bottom of the shaft crumbles into the cage, a tile this often. */
export const RUBBLE_CHUTE_SECONDS = 0.5;
/** Lantern Rig: the cage's lamp reaches this far (pixels). */
export const LANTERN_RIG_RADIUS = 168;
/** Slab Bit: the drill rig hits slabs this many times as hard. */
export const SLAB_BIT_MULT = 3;
/** Flare: burns this long, lights this far (pixels); the next one is ready after the cooldown. */
export const FLARE_SECONDS = 20;
export const FLARE_LIGHT_RADIUS = 84;
export const FLARE_COOLDOWN = 25;
/** Pillar Charges: blows the keystone of the mass near the pointer, within this many tiles. */
export const PILLAR_REACH = 6;
export const PILLAR_COOLDOWN = 20;
/** Seismic Hammer: every exposed tile within this many rows of the pointer takes this many pick hits; then every keystone there breaks. */
export const HAMMER_ROWS = 11;
export const HAMMER_HITS = 4;
export const HAMMER_COOLDOWN = 120;
/** Auto-Mortar: fires a stick at the biggest keystone near the dig front this often, while the store is full. */
export const MORTAR_SECONDS = 4;
/** Auto-Buyer: buys the cheapest level it may this often. */
export const AUTO_BUY_SECONDS = 0.5;
/** Perk Picker: a level-up's cards wait this long for the player, then the rarest is taken. */
export const PERK_PICKER_SECONDS = 8;
/** Pick Smith and Factory Foreman: they look at the cores and the ingots this often. */
export const SMITH_SECONDS = 1;

// ------------------------------------------------------ levels and perks

/**
 * XP: a broken tile gives its material multiplier (dirt 1, rock 2.5, ore
 * 3.75, rubble a third of its rock) times (biome + 1), whatever broke it.
 * Level n -> n + 1 needs XP_BASE x XP_GROWTH^n. A broken slab gives
 * SLAB_XP_TILES rock tiles' worth.
 */
export const XP_BASE = 600;
export const XP_GROWTH = 1.1;
/**
 * At most one level-up per this long. XP that comes in a flood (machines
 * in a new biome, a slab) gives its levels one by one instead of a pile of
 * perk choices at once.
 */
export const LEVEL_MIN_SECONDS = 60;
export const SLAB_XP_TILES = 120;
/** Field Notes: XP x(1 + this x level). */
export const FIELD_NOTES_STEP = 0.1;
/**
 * Field Notes and the Contract Board stop at this level: uncapped, a cheap
 * multiplier is bought up as income soars, and XP or contract pay runs away
 * (a bot had both at x8 by the Crystal Caves).
 */
export const LEDGER_MAX_LEVEL = 20;
/** Points a perk card adds by its rarity (common, rare, epic, legendary). */
export const PERK_POINTS: readonly number[] = [1, 2, 3, 5];
/** Level-ups beyond this many unanswered perk choices give no more choices. */
export const MAX_PENDING_PERKS = 9;
/**
 * What one perk point does (see game/perks.ts for what each perk is):
 * shares unless the name says otherwise.
 */
export const PERK_STEP: Readonly<Record<string, number>> = {
  secondWind: 1, // a sure crit every 12 - this x points swings (at least every 3rd)
  followThrough: 0.1, // chance a pick break gives the swing back
  deepBite: 0.06, // pick damage on the two rows of the dig front
  stoneReader: 0.06, // pick damage on damaged tiles
  ricochet: 0.05, // chance a swing ricochets to another tile for half
  heavyHands: 0.04, // pick damage
  buildUp: 0.05, // most extra pick damage after 5 s of holding
  finisher: 0.03, // a pick hit breaks a tile below 5 % + this of its HP (at most 35 %)
  twinPicks: 0.05, // chance a swing strikes twice
  greasedCables: 0.06, // lift speed
  spareBit: 0.06, // drill damage
  moleWhistle: 0.06, // mole speed and claws
  tightSchedule: 0.05, // less Overdrive cooldown (at most 60 %)
  doubleShift: 0.1, // longer Overdrive
  shortFuse: 0.06, // faster charges
  chainReaction: 0.06, // chance a throw keeps its charge (at most 60 %)
  scrapDealer: 0.03, // cash per rubble tile broken, in tiles' worth
  nightCrew: 0.08, // drill and moles while the pick has rested 3 s
  keystoneEye: 1, // tiles of keystone sense
  undercut: 0.15, // falls of one or two rows hit harder
  avalanche: 0.05, // cave-in bounty per chain link
  hollowEarth: 0.04, // added shatter chance of falling rock
  dustDevil: 0.04, // ore a cave-in frees is worth more (and flies to the lift)
  shatterpoint: 0.2, // pick damage on a keystone
  deadWeight: 0.05, // impact of falling rock
  roofFall: 0.3, // bounty of the first big cave-in each minute
  plateHammer: 0.1, // falling rock on slabs
  fatVeins: 0.03, // ore value
  appraiser: 0.03, // sale price
  geodeSense: 0.1, // chance a find rolls its rarity twice
  pocketChange: 0.01, // cash per plain tile broken, in tiles' worth
  curator: 8, // cash per new collection piece, in tiles' worth (duplicates: +50 % a point)
  luckySeven: 0.01, // Prospector's Luck chance
  hoarder: 0.06, // a sale, scaled by how full the cage was
  windfall: 0.25, // depth flags
  bonanza: 0.015, // chance a sale pays x3 (at most 25 %)
};
/** Second Wind: a sure crit every this many swings, less the perk's value, but never more often than every MIN. */
export const SECOND_WIND_BASE = 12;
export const SECOND_WIND_MIN = 3;
/** Night Crew counts once the pick has rested this long; Build-Up reaches its full bonus after this long. */
export const NIGHT_CREW_SECONDS = 3;
export const BUILD_UP_SECONDS = 5;
/** Roof Fall: one big cave-in per this long gets the bonus. */
export const ROOF_FALL_SECONDS = 60;

// ---------------------------------------------------------------- museum

/** Chances a find holds a museum piece (the first missing one of its set). */
export const MUSEUM_CACHE_CHANCE = 0.5;
export const MUSEUM_GEODE_CHANCE = 0.4;
export const MUSEUM_CRYSTAL_CHANCE = 0.1;
export const MUSEUM_LAVA_CHANCE = 0.3;
export const MUSEUM_STAR_CHANCE = 0.15;
/** A museum piece already owned sells for this many tiles' worth. */
export const MUSEUM_DUPLICATE_TILES = 12;
/** Set bonuses (the Miner's Kit and Thunder Lizard count per piece and per set). */
export const ODDITIES_PICK = 1.1;
export const MINERS_KIT_WINCH = 1;
export const SEA_FLOOR_ORE = 1.25;
export const THUNDER_LIZARD_MOLES = 1;
export const CRYSTAL_GARDEN_LIGHT = 1.2;
export const FIRE_GLASS_HEAT = 0.8;
export const REGALIA_ORE = 1.15;
export const TABLETS_COLLAPSE = 1.25;
export const HEART_SHARDS = 1.1;

// ------------------------------------------------------------- contracts

/** Contracts open at this depth (after the tutorial's ground). Three slots, four with the Fourth Contract. */
export const CONTRACTS_FROM_M = 25;
/** A new contract fills an empty slot after this long; one contract can be swapped once per this long. */
export const CONTRACT_REFILL_SECONDS = 150;
export const CONTRACT_SWAP_SECONDS = 45;
/**
 * A contract pays this many seconds of the mine's recent income (more for
 * the harder kinds), never less than CONTRACT_MIN_TILES tiles' worth of the
 * common ore at the dig front. Measured in income, a reward means the same
 * at every depth; a fixed number of tiles was worth minutes at first and
 * nothing later.
 */
export const CONTRACT_INCOME_SECONDS = 8;
export const CONTRACT_MIN_TILES = 10;
/** Recent income: an average of the cash coming in over about this long (contract payouts left out). */
export const INCOME_WINDOW_SECONDS = 180;
/** Contract Board: rewards x(1 + this x level). */
export const CONTRACT_BOARD_STEP = 0.05;
/** Chances a contract pays a Plate Core, or a buff, on top of its cash. */
export const CONTRACT_CORE_CHANCE = 0.05;
export const CONTRACT_BUFF_CHANCE = 0.15;
/** A buff lasts this long; it doubles pick damage, ore value, lift speed or Collapse Power. */
export const BUFF_SECONDS = 60;
export const BUFF_MULT = 2;

// ---------------------------------------------------------- achievements

/** Every trophy adds this share to its stat. */
export const TROPHY_STEP = 0.03;
/** Achievements are checked this often (ticks). */
export const ACHIEVEMENT_CHECK_TICKS = 30;

// ---------------------------------------------------------- random events

/** The first event comes after this long, then one every MIN to MAX seconds. None above EVENTS_FROM_M. */
export const EVENT_FIRST_SECONDS = 240;
export const EVENT_MIN_SECONDS = 180;
export const EVENT_MAX_SECONDS = 330;
export const EVENTS_FROM_M = 10;
/** Weights of Golden Vein, Gem Rain, Lost Cart and Tremor. */
export const EVENT_WEIGHTS: readonly number[] = [35, 30, 20, 15];
/** Golden Vein: this many cells, gold for this long; a golden tile pays this many tiles' worth on top. */
export const GOLDEN_CELLS = 8;
export const GOLDEN_SECONDS = 20;
export const GOLDEN_TILES = 10;
/** Gem Rain: this long, a gem every this many ticks, each worth this share of a tile. */
export const GEM_RAIN_SECONDS = 10;
export const GEM_RAIN_EVERY = 5;
export const GEM_RAIN_SHARE = 0.5;
/** Lost Cart: rolls this fast (px/s) along a floor at least this many cells long; hit it for a chest. */
export const CART_SPEED = 34;
export const CART_MIN_RUN = 5;
/** Tremor: every damaged tile within this many rows of the dig front breaks. */
export const TREMOR_ROWS = 14;
/** Sweeper Moles: each mole pulls apart a rubble tile within reach this often. */
export const SWEEPER_SECONDS = 3;
export const SWEEPER_REACH = 3;

/** Finds stay out of the first rows of a biome, and caches out of the tutorial's ground. */
export const FIND_MARGIN_ROWS = 3;
export const CACHE_FIRST_ROW = 12;

/** Ore gets this much more valuable per biome below its own (used while deep biomes borrow Stone's ore). */
/** Cash for a tile of the first biome's common ore (coal); a rare ore is worth RARE_ORE_VALUE times its biome's common one. */
export const ORE_BASE_VALUE = 3;
export const RARE_ORE_VALUE = 5;
/** Ore gets this much more valuable per biome (HP: x10). */
export const ORE_VALUE_PER_BIOME = 12;

/** Cash for one tile of a biome's common or rare ore in its home biome, before upgrades. */
export function oreValue(biome: number, rare: boolean): number {
  return ORE_BASE_VALUE * Math.pow(ORE_VALUE_PER_BIOME, biome) * (rare ? RARE_ORE_VALUE : 1);
}

/** Base price of a biome's ore value line: it keeps pace with the biome's ore (two significant digits). */
export function valueLineCost(biome: number): number {
  const raw = 50 * Math.pow(ORE_VALUE_PER_BIOME, biome);
  const unit = Math.pow(10, Math.floor(Math.log10(raw)) - 1);
  return Math.round(raw / unit) * unit;
}

/** Cash for one ore tile of base value `value` from biome `home`, mined at `row`. */
export function oreTileValue(value: number, home: number, row: number): number {
  const biome = Math.min(BIOME_COUNT - 1, Math.max(0, Math.floor(row / BIOME_ROWS)));
  return value * Math.pow(ORE_VALUE_PER_BIOME, Math.max(0, biome - home)) * depthValue(row);
}

/** Gems an ore tile bursts into; its value is split evenly between them. */
export const GEMS_PER_COMMON = 3;
export const GEMS_PER_RARE = 4;

// ------------------------------------------------------------------- pick

export const BASE_PICK_POWER = 1;

/** Damage at the rim of the pick's area, as a fraction of the center hit. */
export const RADIUS_EDGE_FALLOFF = 0.5;

/** Damage per hit. Compounds slowly, with a linear kicker so early levels feel distinct. */
export function pickPower(level: number): number {
  return BASE_PICK_POWER * Math.pow(1.06, level) * (1 + 0.1 * level);
}

export const REACH_MAX_LEVEL = 41;

/**
 * Pick radius in tiles: 0 = one tile. The first level jumps to a plus
 * shape; after that every level adds a tenth of a tile, which widens the
 * area at 1.5, 2.0, 2.3 ... and always raises damage toward the rim.
 */
export function pickReach(level: number): number {
  return level <= 0 ? 0 : Math.min(5.0, 0.9 + 0.1 * level);
}

export const BASE_HOLD_RATE = 6;
export const MAX_HOLD_RATE = 20;

/** Hits per second while the button is held. */
export function holdRate(level: number): number {
  return Math.min(MAX_HOLD_RATE, BASE_HOLD_RATE * Math.pow(1.04, level));
}

/** The level at which a line stops improving (Infinity = never). */
export const SWING_MAX_LEVEL = Math.ceil(Math.log(MAX_HOLD_RATE / BASE_HOLD_RATE) / Math.log(1.04));

// ------------------------------------------------------------------- lift

/** Cage speed in meters (tiles) per second. */
export function liftSpeed(level: number): number {
  return 6 * Math.pow(1.06, level);
}

/** Gems the cage holds. */
export function cageCapacity(level: number): number {
  return 8 + 4 * level;
}

export const MAGNET_MAX_TILES = 24;
export const MAGNET_MAX_LEVEL = Math.ceil((MAGNET_MAX_TILES - 4) / 0.75);

/** Radius, in tiles, in which the cage pulls gems in by itself. */
export function magnetTiles(level: number): number {
  return Math.min(MAGNET_MAX_TILES, 4 + 0.75 * level);
}

/** Seconds the cage spends selling at the surface. */
export const LIFT_UNLOAD_SECONDS = 0.6;
/** A partly filled cage leaves after this long without a new gem. */
export const LIFT_IDLE_SECONDS = 4;

/** Art pixels around the pointer in which loose gems are swept up. */
export const SWEEP_RADIUS = 15;
/** At most this many gems exist; beyond it the oldest are collected automatically. */
export const MAX_GEMS = 400;

// ------------------------------------------------------- pick: crits & co.

export const CRIT_MAX_LEVEL = 31;

/** Chance that a hit is critical (Critical Eye). */
export function critChance(level: number): number {
  return level <= 0 ? 0 : Math.min(0.5, 0.05 + 0.015 * (level - 1));
}

/**
 * Lines whose effect grows by a fixed step per level stop at a level: with
 * no end, enough of them together made money buy damage faster than prices
 * rose, and the economy ran away (milestone 6). Reach, swing speed and the
 * chances already had a cap.
 */
export const HEAVY_HEAD_MAX_LEVEL = 60;
export const MARKET_MAX_LEVEL = 50;
export const DIVIDEND_MAX_LEVEL = 50;
export const ORE_VALUE_MAX_LEVEL = 60;

/** Double Crit (Heavy Head 50): a crit that crits again does this much more. */
export const DOUBLE_CRIT_MULT = 2;

/** Damage multiplier of a critical hit (Heavy Head). */
export function critMultiplier(level: number): number {
  return 3 + 0.25 * level;
}

export const SPLINTER_MAX_LEVEL = 40;

/** Chance that a tile broken by the pick splinters into its neighbors. */
export function splinterChance(level: number): number {
  return level <= 0 ? 0 : Math.min(0.55, 0.06 + 0.0125 * (level - 1));
}

/** A splinter hits each solid neighbor for this share of the hit that broke the tile. */
export const SPLINTER_DAMAGE = 0.4;
/** Splinters of splinters stop after this many generations (Chain Splinter). */
export const SPLINTER_GENERATIONS = 3;

export const LUCK_MAX_LEVEL = 60;

/** Chance that an ore tile drops twice its ore (Prospector's Luck). */
export function luckChance(level: number): number {
  return level <= 0 ? 0 : Math.min(0.6, 0.04 + 0.01 * (level - 1));
}

/** With Triple Find (Luck 50), this share of the lucky drops is triple instead of double. */
export const TRIPLE_SHARE = 0.2;
/** Spark Strike (Pick Power 25): every hit sparks over to one more exposed tile within this many tiles, for this share. */
export const SPARK_REACH = 2.5;
export const SPARK_DAMAGE = 0.25;
/** Crackle (Critical Eye 25): a crit also hits the four neighbors for this share of its damage. */
export const CRACKLE_DAMAGE = 0.25;
/** Momentum (Swing Speed 25): holding the button ramps the rate up by this much over this many seconds. */
export const MOMENTUM_BONUS = 0.5;
export const MOMENTUM_SECONDS = 3;

// ------------------------------------------------------------ lift extras

/** Sale price factor (Market Contact). */
export function marketMult(level: number): number {
  return 1 + 0.1 * level;
}

export const QUICK_HANDS_MAX_LEVEL = 26;

/** Factor on how long the cage waits for more gems and how long it unloads (Quick Hands). */
export function quickHands(level: number): number {
  return Math.pow(0.92, Math.min(QUICK_HANDS_MAX_LEVEL, level));
}

/** Express Sale (Winch 25): the cage sells as soon as it is this many meters from the surface on its way up. */
export const EXPRESS_SALE_M = 50;
/** Bonus Trip (Market Contact 50): every this many trips sells at double. */
export const BONUS_TRIP_EVERY = 10;
/** Deep Magnet (Magnet Coil 25): seconds between two rubble tiles the magnet pulls apart. */
export const DEEP_MAGNET_SECONDS = 1.5;

// --------------------------------------------------- the pick's technology

/**
 * The machines work with the pick's technology: what the drill, the moles,
 * a stick of dynamite and falling rock do is a share of `pickDps`, the
 * pick's damage a second on one tile (its power with the tier, swings a
 * second, the crits' average). Their own lines set the share. So they keep
 * up with depth as the pick does; before milestone 11 each had a curve of
 * its own, and by 200 m the drill needed hours for a tile of rock (machines
 * alone dug nothing, and cave-ins left only rubble).
 */
export function pickDps(power: number, rate: number, critChance: number, critMult: number): number {
  return power * rate * (1 + critChance * (critMult - 1));
}

// ----------------------------------------------------------------- drills

/**
 * The drill's damage a second on every tile under its bit, as a share of
 * the pick's. Level 0 = no rig yet; a new rig is about a third of a pick on each
 * of its tiles.
 */
export function drillShare(level: number): number {
  return level <= 0 ? 0 : 0.3 + 0.012 * (level - 1);
}

export const BIT_WIDTH_MAX_LEVEL = 2;

/** Columns the bit drills: the two lift columns, then one more on each side. */
export function bitWidth(level: number): number {
  return 2 + Math.min(BIT_WIDTH_MAX_LEVEL, level);
}

export const OVERDRIVE_MAX_LEVEL = 30;

/** Seconds an Overdrive lasts. */
export function overdriveSeconds(level: number): number {
  return 3 + 0.5 * Math.min(OVERDRIVE_MAX_LEVEL, level);
}

/** The drill works this much faster during an Overdrive. */
export const OVERDRIVE_MULT = 5;
/** Seconds from one Overdrive to the next. */
export const OVERDRIVE_COOLDOWN = 45;
/** Spark Bit (Drill Power 25): the row after the one being drilled takes this share of the damage too. */
export const SPARK_BIT_SHARE = 0.25;

// ------------------------------------------------------------------ moles

export const HEADCOUNT_MAX_LEVEL = 8;

/** A mole's claws: damage a second as a share of the pick's (Claws). */
export function moleShare(level: number): number {
  return 0.15 + 0.008 * level;
}

export const LEGS_MAX_LEVEL = 40;

/** How fast a mole walks and climbs, in tiles per second. */
export function moleSpeed(level: number): number {
  return 2.5 + 0.15 * Math.min(LEGS_MAX_LEVEL, level);
}

export const SACKS_MAX_LEVEL = 20;
export const NOSE_MAX_LEVEL = 30;

/** Chance that a mole looking for work goes after ore instead of the next gallery (Nose). */
export function noseChance(level: number): number {
  return level <= 0 ? 0 : Math.min(0.9, 0.12 + 0.027 * (level - 1));
}

/** Rows of rock the moles leave between two galleries: at least, and at most before they cut a plain row. */
export const GALLERY_MIN_BLOCK = 5;
export const GALLERY_MAX_BLOCK = 18;
/** Without a seam in reach, the next gallery goes this many rows below the last one. */
export const GALLERY_PLAIN_GAP = 12;
/** A mole's charge pops this long after the mole is out of the way, or at the latest after MOLE_CHARGE_MAX. */
export const MOLE_CHARGE_FUSE = 0.8;
export const MOLE_CHARGE_MAX = 10;
/** Seconds a mole is dazed when rock lands on it. */
export const MOLE_DAZE_SECONDS = 2;

// -------------------------------------------------------------- dynamite

/** Damage at the center of a blast, in seconds of the pick's damage (Powder). Level 0 = no dynamite yet. */
export function blastSeconds(level: number): number {
  return level <= 0 ? 0 : 1.5 + 0.1 * (level - 1);
}

export const BLAST_RADIUS_MAX_LEVEL = 30;

/** Blast radius in tiles. */
export function blastRadius(level: number): number {
  return Math.min(4.6, 1.6 + 0.1 * level);
}

export const FUSE_FACTORY_MAX_LEVEL = 30;

/** Seconds to make one charge. */
export function chargeSeconds(level: number): number {
  return 40 * Math.pow(0.94, Math.min(FUSE_FACTORY_MAX_LEVEL, level));
}

export const STOCKPILE_MAX_LEVEL = 4;

/** Charges that can be stored. */
export function maxCharges(level: number): number {
  return 1 + Math.min(STOCKPILE_MAX_LEVEL, level);
}

/** Damage factor against keystones (and slabs, later) (Shaped Charge). */
export function shapedCharge(level: number): number {
  return 1 + 0.5 * level;
}

/** Seconds from the throw to the blast. */
export const DYNAMITE_FUSE = 1.2;
/** The rim of a blast takes this share of the damage at its center. */
export const BLAST_RIM = 0.5;
/** Burning Ground (Powder 25): how long tiles burn, and the share of the blast's damage they take per second. */
export const BURN_SECONDS = 4;
export const BURN_SHARE = 0.15;
/** Aftermath (Blast Radius 20): a second blast this much later, with this share of radius and damage. */
export const AFTERMATH_DELAY = 0.4;
export const AFTERMATH_SHARE = 0.6;

// --------------------------------------------------------- gravity extras

/** Splash (Collapse Power 25): an impact also hits the tiles beside the piece that landed, for this share. */
export const SPLASH_SHARE = 0.5;
/** Self-Sweep (Loose Ground 25): seconds between two rubble tiles that fall apart by themselves. */
export const SELF_SWEEP_SECONDS = 2;
/** Jackpot (Dividend 25): chance, and the factor on the bounty. */
export const JACKPOT_CHANCE = 0.1;
export const JACKPOT_MULT = 5;
/** Crack Supports (Aftershock 25): keystones within this many tiles of an impact lose this share of their HP. */
export const CRACK_SUPPORTS_REACH = 3;
export const CRACK_SUPPORTS_SHARE = 0.25;

// ------------------------------------------------------- geology and kit

/** Rich Veins (an ore line at 25): ore noise threshold drop in that biome's untouched ground. */
export const RICH_VEIN_BONUS = 0.04;

export const LANTERN_MAX_LEVEL = 30;

/** Radius of the lantern at the pointer, in art pixels (Lantern Oil). */
export function lanternRadius(level: number): number {
  return 132 + 6 * Math.min(LANTERN_MAX_LEVEL, level);
}

// ---------------------------------------------------------------- economy

/** Value multiplier of a biome's ore-value line. */
export function oreValueMult(level: number): number {
  return 1 + 0.25 * level;
}

/** Shared cost curve for every upgrade. */
export const UPGRADE_COST_GROWTH = 1.15;

export function upgradeCost(base: number, level: number): number {
  return Math.ceil(base * Math.pow(UPGRADE_COST_GROWTH, level));
}

// --------------------------------------------------------------- cave-ins

/** Seconds an unsupported mass trembles before it lets go. */
export const TREMBLE_SECONDS = 0.5;
/** Rubble has this share of the HP of the rock it came from. */
export const RUBBLE_HP = 0.3;
/** Even the gentlest fall shatters this share of the rock outright. */
export const SHATTER_MIN = 0.1;
/** A cave-in smaller than this is a crumble: no magnitude, no chain, no seismograph. */
export const CAVE_IN_MIN_TILES = 6;
/** How often a freshly fallen tile may slide sideways before it stays put. */
export const RUBBLE_SLIDES = 2;
/** Share of an impact that passes through each rubble tile on its way to the rock below. */
export const IMPACT_THROUGH_RUBBLE = 0.5;
/** Rubble that drops again hits with this share of a rock's energy. */
export const LOOSE_IMPACT = 0.5;
/**
 * A fall counts at most this many rows for its impact energy. The drill
 * bores shafts hundreds of rows deep; rock dropping all the way down would
 * otherwise punch through biomes whose HP is a hundred times higher.
 */
export const FALL_ROWS_MAX = 16;

/**
 * Impact energy per row fallen, as a share of the pick's damage a second
 * (Collapse Power). A falling tile shatters with probability energy / its
 * HP, and deals its energy as damage to what it lands on. At the start it is
 * about what 0.8 x the pick's power used to be; it keeps up with the pick.
 */
export function collapseShare(level: number): number {
  return 0.12 + 0.004 * level;
}

export const LOOSE_GROUND_MAX_LEVEL = 30;

/** Factor on rubble HP from the Loose Ground line. */
export function looseGround(level: number): number {
  return Math.pow(0.95, Math.min(LOOSE_GROUND_MAX_LEVEL, level));
}

/** Extra value of ore that a cave-in shatters or knocks loose, as a fraction. */
export function gravityDividend(level: number): number {
  return 0.25 + 0.05 * level;
}

export const AFTERSHOCK_MAX_LEVEL = 31;

/** Radius in tiles around an impact that takes damage too. 0 = only the tile that was hit. */
export function aftershockRadius(level: number): number {
  return level <= 0 ? 0 : Math.min(4, 0.9 + 0.1 * level);
}

export const CHAIN_MAX_SECONDS = 10;
export const LONG_ECHO_MAX_LEVEL = 32;

/** Seconds after a cave-in in which the next one continues the chain. */
export function chainWindow(level: number): number {
  return Math.min(CHAIN_MAX_SECONDS, 2 + 0.25 * level);
}

/** Loot multiplier per link of a chain. */
export const CHAIN_MULT = 1.2;
/**
 * Links that count for the chain's loot and seismograph bonus (x3.0 at
 * most). A chain can run on far longer once machines and the gravity extras
 * feed it; uncapped, 1.2 to the power of its length ran away within minutes.
 */
export const CHAIN_MAX_LINKS = 6;

/** Loot multiplier of the link `chain` (0 = the first cave-in of a chain). */
export function chainBonus(chain: number): number {
  return Math.pow(CHAIN_MULT, Math.min(CHAIN_MAX_LINKS, chain));
}

export const STRESS_SENSE_MAX_LEVEL = 12;

/** Radius in tiles around the pointer in which keystones show without the stress view. */
export function stressSense(level: number): number {
  return level <= 0 ? 0 : 3 + 2 * Math.min(STRESS_SENSE_MAX_LEVEL, level);
}

/**
 * A cave-in pays at once for the rock it brings down: this share of an ore
 * tile's worth (the biome's common ore, with its value line) for every tile
 * that fell, times the Gravity Dividend, the chain and a quake. It is what
 * makes dropping rock better than digging it, also where there is no ore in
 * it. Paid in ore value, not in HP: HP grows with the player's damage, and a
 * bounty that grew with it ran the economy away (milestone 6).
 */
export const CAVE_IN_BOUNTY_SHARE = 0.05;

/** Richter-style rating of a cave-in from the total HP of the rock that fell. */
export function magnitude(mass: number): number {
  return mass <= 0 ? 0 : Math.log10(mass) + 1;
}

/** Tiles that have to come down to fill the seismograph. */
export const QUAKE_TILES = 1200;
/** Each link of a chain adds this share to the seismograph charge. */
export const QUAKE_CHAIN_BONUS = 0.25;
export const QUAKE_SECONDS = 10;
/** Ore is worth this much more during a quake. */
export const QUAKE_VALUE = 2;
/** During a quake, this many exposed tiles crack by themselves every QUAKE_CRACK_TICKS. */
export const QUAKE_CRACKS = 3;
export const QUAKE_CRACK_TICKS = 8;
/** Share of a tile's HP one quake crack takes. */
export const QUAKE_CRACK_DAMAGE = 0.34;

// ------------------------------------------------------------------ seams

/** Depth of the first soft seam: the tutorial cave-in. */
export const FIRST_SEAM_ROW = 8;
/** Rows from one seam to the next: at least, and how many more at random. */
export const SEAM_GAP_MIN = 9;
export const SEAM_GAP_SPREAD = 8;
/** Ore is this much more likely (noise threshold drop) in the rows right above a seam. */
export const SEAM_VEIN_ROWS = 5;
export const SEAM_VEIN_BONUS = 0.03;

/** A depth flag stands every this many meters. */
export const FLAG_EVERY_M = 25;

/** A depth flag pays this many tiles' worth of the common ore at its depth (without value lines). */
export const FLAG_TILES = 6;

/** Cash for reaching a depth flag: keeps pace with the ore (not with HP, see CAVE_IN_BOUNTY_SHARE). */
export function flagReward(depthM: number): number {
  return Math.round(FLAG_TILES * ORE_BASE_VALUE * Math.pow(ORE_VALUE_PER_BIOME, depthM / 100));
}

// ------------------------------------------------------------ the Heart

/** The Heart's pool: this many times The Bedrock's. It is meant for a miner several Tectonic Shifts strong. */
export const HEART_POOL_MULT = 12;
/**
 * The Heart beats this often, and every beat heals this share of its pool;
 * once nothing has hit it for HEART_IDLE_SECONDS, a beat heals
 * HEART_IDLE_HEAL. A miner who cannot outpace the beat cannot break it.
 */
export const HEART_BEAT_SECONDS = 1.6;
export const HEART_HEAL = 0.004;
export const HEART_IDLE_SECONDS = 5;
export const HEART_IDLE_HEAL = 0.03;
/** Breaking the Heart pays this many tiles' worth of the Core's common ore, and Core Shards at the next Shift. */
export const HEART_BOUNTY_TILES = 2000;

// --------------------------------------------------------- Tectonic Shift

/** The Shift opens once a run has reached this depth (the Core). */
export const SHIFT_FROM_M = 600;
/** Core Shards for a Shift: a base, a few per slab broken, the square root of the run's cash in trillions, the Heart. */
export const SHARDS_BASE = 8;
export const SHARDS_PER_SLAB = 2;
export const SHARDS_CASH_UNIT = 1e12;
export const SHARDS_HEART = 25;


/** Plate Tectonics: a cave-in of at least this many tiles may drop a slab fragment (a Plate Core). */
export const FRAGMENT_TILES = 40;

/**
 * What each Shift card gives and what it costs. Factors multiply (a card
 * taken twice counts twice), `veins` adds to how rich ore veins are, and
 * `tremorSeconds` is the time between the Tremors a card brings.
 */
export interface CardEffect {
  bounty?: number;
  collapse?: number;
  lift?: number;
  ore?: number;
  hp?: number;
  rubbleHp?: number;
  slabHp?: number;
  narrow?: boolean;
  tremorSeconds?: number;
  seismo?: number;
  critDamage?: number;
  light?: number;
  finds?: number;
  slabCash?: number;
  slabCores?: number;
  veins?: number;
  pick?: number;
}

export const SHIFT_CARDS = {
  brittleWorld: { bounty: 1.5, hp: 1.15 },
  heavyWorld: { collapse: 1.5, lift: 0.8 },
  richSeams: { ore: 1.4, hp: 1.25 },
  narrowShaft: { ore: 1.3, narrow: true },
  restlessGround: { tremorSeconds: 120, seismo: 1.5, hp: 1.1 },
  deepRoots: { bounty: 1.4, rubbleHp: 1.5 },
  glassCore: { critDamage: 1.5, slabHp: 1.25 },
  lanternDark: { ore: 1.25, finds: 1.5, light: 0.6 },
  longSlabs: { slabCash: 2, slabCores: 1, slabHp: 1.5 },
  fossilFlood: { finds: 2, veins: -0.04 },
  twinVeins: { veins: 0.06, ore: 0.8 },
  quietEarth: { pick: 1.5, bounty: 0.6 },
} as const satisfies Record<string, CardEffect>;

// ---------------------------------------------------------------- offline

/** Time away is paid at most for this long, and only once it is at least OFFLINE_MIN_SECONDS. */
export const OFFLINE_CAP_SECONDS = 8 * 3600;
export const OFFLINE_MIN_SECONDS = 60;

// ---------------------------------------------------------------- the factory

/**
 * The Smelter: every gem the cage delivers brings ore units (its biome's
 * index + 1); SMELT_UNITS_PER_INGOT units make an ingot. It melts
 * SMELT_RATE units a second at its first level, SMELT_STEP more per level,
 * and its hopper holds HOPPER_SECONDS of work (more ore is simply sold).
 */
export const SMELT_UNITS_PER_INGOT = 10;
export const SMELT_RATE = 1;
export const SMELT_STEP = 0.25;
export const HOPPER_SECONDS = 120;
/** What a level of each floor adds: pick power (Forge), machines (Assembly Line), sale price (Refinery). */
export const FORGE_STEP = 0.1;
export const ASSEMBLY_STEP = 0.1;
export const REFINERY_STEP = 0.04;
/** Floors stop here: the Forge at x3.5, the Refinery at x2 (uncapped lines run away once income soars). */
export const FACTORY_MAX_LEVEL = 25;
/** Mining drones: one with the Drone Bay and another every DRONE_EVERY levels, at most DRONE_MAX. */
export const DRONE_EVERY = 2;
export const DRONE_MAX = 13;
/** A drone strikes DRONE_HITS_PER_SECOND times a second with DRONE_SHARE of the pick's power, DRONE_STEP more per level. */
export const DRONE_HITS_PER_SECOND = 2;
export const DRONE_SHARE = 0.3;
export const DRONE_STEP = 0.15;
/** Pixels a second a drone flies. */
export const DRONE_SPEED = 150;
/** A Hauler sends the loose gems within this many pixels of the one it flew to to the cage. */
export const HAUL_RADIUS = 28;
/** Sappers look for the keystone that holds the most this often (a search weighs the whole mine's support), within this many rows above the dig front. */
export const SAPPER_LOOK_SECONDS = 1;
export const SAPPER_ROWS = 24;
/** A drone's lamp: the Mirror Plate counts it like the rig's (pixels). */
export const DRONE_LAMP_RADIUS = 36;
