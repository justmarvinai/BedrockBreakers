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

/** A depth flag stands every this many meters. */
export const FLAG_EVERY_M = 25;

/** Cash for reaching a depth flag: keeps pace with tile HP (x10 per 100 m). */
export function flagReward(depthM: number): number {
  return Math.round(15 * Math.pow(10, depthM / 100));
}
