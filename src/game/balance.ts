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
