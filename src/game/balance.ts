/**
 * Every tuning number lives here (and only here), so the milestone 7 balance
 * pass and the headless simulator have a single place to look.
 * See docs/BALANCE.md for the reasoning behind each value.
 */

/** HP of the softest tile (topsoil dirt) at the surface. */
export const BASE_TILE_HP = 3;

/** Tile HP multiplies by this every row: x10 per 100 m biome. */
export const HP_GROWTH_PER_ROW = Math.pow(10, 1 / 100);

/** Starting pick: damage per hit and area radius in tiles (0 = one tile). */
export const BASE_PICK_POWER = 1;
export const BASE_PICK_RADIUS = 0;

/** Damage at the rim of the pick's area, as a fraction of the center hit. */
export const RADIUS_EDGE_FALLOFF = 0.5;

/** Shared cost curve for every upgrade (milestone 3). */
export const UPGRADE_COST_GROWTH = 1.15;

export function upgradeCost(base: number, level: number): number {
  return Math.ceil(base * Math.pow(UPGRADE_COST_GROWTH, level));
}

/** Max HP of a tile with the given material multiplier at a given row. */
export function tileHp(materialMul: number, row: number): number {
  return Math.max(1, Math.round(BASE_TILE_HP * materialMul * Math.pow(HP_GROWTH_PER_ROW, Math.max(0, row))));
}

/**
 * Darkness. The rock below the dig front fades to black through a dithered
 * gradient, and that fade starts closer to the dig front the deeper you are:
 * at the surface it is off-screen, by 300 m it begins three rows down.
 * Milestone 4 adds full ambient darkness from the Crystal Caves on, with the
 * lantern cutting through it.
 */
export const DARK_CLEAR_ROWS_SURFACE = 12;
export const DARK_CLEAR_ROWS_DEEP = 3;
export const DARK_DEEP_AT_M = 300;
/** Rows over which the darkness goes from nothing to black. */
export const DARK_FADE_ROWS = 8;

/** Rows below the dig front that stay fully lit when the front is at `frontDepthM`. */
export function darkClearRows(frontDepthM: number): number {
  const t = Math.min(1, Math.max(0, frontDepthM / DARK_DEEP_AT_M));
  return DARK_CLEAR_ROWS_SURFACE + (DARK_CLEAR_ROWS_DEEP - DARK_CLEAR_ROWS_SURFACE) * t;
}

/** Darkness 0..1 at `rowsBelowFront` rows under the dig front. */
export function darknessBelowFront(rowsBelowFront: number, frontDepthM: number): number {
  const d = (rowsBelowFront - darkClearRows(frontDepthM)) / DARK_FADE_ROWS;
  return Math.min(1, Math.max(0, d));
}
