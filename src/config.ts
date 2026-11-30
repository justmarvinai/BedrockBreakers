/**
 * Global layout and world constants. Pure data: safe to import from tests.
 *
 * Screen layout (internal pixels, 320 wide):
 *
 *   |meter|<------------ world view ------------>|<---- panel ---->|
 *   0     8                                      232              320
 */
export const SCREEN_W = 320;
export const SCREEN_H = 180;

/** Tile edge length in internal pixels. */
export const TILE = 8;

export const METER_W = 8;
export const PANEL_W = 88;
export const VIEW_X = METER_W;
export const VIEW_W = SCREEN_W - METER_W - PANEL_W; // 224 = 28 tiles
export const VIEW_H = SCREEN_H;
export const PANEL_X = VIEW_X + VIEW_W;

/** Shaft width in tiles. Wider than the view, so the camera pans sideways. */
export const WORLD_COLS = 32;

export const BIOME_COUNT = 7;
/** Rows per biome. One row is one meter. */
export const BIOME_ROWS = 100;
export const WORLD_ROWS = BIOME_COUNT * BIOME_ROWS;
/** Thickness of the boss slab that ends every biome (milestone 4). */
export const SLAB_ROWS = 3;
export const METERS_PER_TILE = 1;

/** Rows of sky visible above the ground when the camera is at the surface. */
export const SKY_ROWS = 10;
/** Screen y (px) where the deepest dug row sits while the camera follows it. */
export const CAMERA_FOLLOW_Y = 104;

export const TICK_HZ = 60;
export const TICK_DT = 1 / TICK_HZ;
/** Never simulate more than this many ticks in one frame (spiral-of-death guard). */
export const MAX_TICKS_PER_FRAME = 5;

/** Digging feel. */
export const HOLD_HITS_PER_SEC = 6;
export const CLICK_MIN_INTERVAL = 1 / 14;

/**
 * Runtime overrides from the query string, for play-testing layout choices.
 * `?cols=28` makes the shaft exactly as wide as the view (no sideways pan).
 */
export function readWorldCols(search: string): number {
  const m = /[?&]cols=(\d+)/.exec(search);
  if (!m) return WORLD_COLS;
  const n = parseInt(m[1], 10);
  return Math.min(64, Math.max(VIEW_W / TILE, n));
}
