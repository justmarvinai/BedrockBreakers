/**
 * Every tuning number lives here (and only here), so the balance pass and
 * the headless simulator have a single place to look.
 * See docs/BALANCE.md for the reasoning behind each value.
 */
import { BIOME_ROWS } from '../config';

// ------------------------------------------------------------------ tiles

/** HP of the softest tile (topsoil dirt) at the surface. */
export const BASE_TILE_HP = 3;

/** Tile HP multiplies by this every row: x10 per 100 m biome. */
export const HP_GROWTH_PER_ROW = Math.pow(10, 1 / 100);

/** Max HP of a tile with the given material multiplier at a given row. */
export function tileHp(materialMul: number, row: number): number {
  return Math.max(1, Math.round(BASE_TILE_HP * materialMul * Math.pow(HP_GROWTH_PER_ROW, Math.max(0, row))));
}

// -------------------------------------------------------------------- ore

/** Vein noise thresholds: about 6 % of host tiles carry the common ore, 1.5 % the rare one. */
export const ORE_COMMON_AT = 0.85;
export const ORE_RARE_AT = 0.93;
/** How much the thresholds drop from the top of a biome to its bottom (richer deep down). */
export const ORE_RICHER_BELOW = 0.025;

/** Ore gets this much more valuable per biome below its own (used while deep biomes borrow Stone's ore). */
export const ORE_VALUE_PER_BIOME = 12;

/** Cash for one ore tile of base value `value` from biome `home`, mined at `row`. */
export function oreTileValue(value: number, home: number, row: number): number {
  const biome = Math.max(0, Math.floor(row / BIOME_ROWS));
  return value * Math.pow(ORE_VALUE_PER_BIOME, Math.max(0, biome - home));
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
  return BASE_PICK_POWER * Math.pow(1.09, level) * (1 + 0.1 * level);
}

export const REACH_MAX_LEVEL = 41;

/**
 * Pick radius in tiles: 0 = one tile. The first level jumps to a plus
 * shape; after that every level adds a tenth of a tile, which widens the
 * area at 1.5, 2.0, 2.3 ... and always raises damage toward the rim.
 */
export function pickReach(level: number): number {
  return level <= 0 ? 0 : Math.min(5, 0.9 + 0.1 * level);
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
 * Impact energy per row fallen. A falling tile shatters with probability
 * energy / its HP, and deals its energy as damage to what it lands on. It
 * tracks Pick Power level for level, so the line has to be kept up with depth.
 */
export function collapsePower(level: number): number {
  return 0.8 * pickPower(level);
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

export const STRESS_SENSE_MAX_LEVEL = 12;

/** Radius in tiles around the pointer in which keystones show without the stress view. */
export function stressSense(level: number): number {
  return level <= 0 ? 0 : 3 + 2 * Math.min(STRESS_SENSE_MAX_LEVEL, level);
}

/**
 * A cave-in pays at once for the rock it brings down: this much cash per
 * point of HP that fell (times the Gravity Dividend, the chain and a quake).
 * It is what makes dropping rock better than digging it, also where there is
 * no ore in it.
 */
export const CAVE_IN_BOUNTY = 0.035;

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

/** Cash for reaching a depth flag: keeps pace with tile HP (x10 per 100 m). */
export function flagReward(depthM: number): number {
  return Math.round(15 * Math.pow(10, depthM / 100));
}
