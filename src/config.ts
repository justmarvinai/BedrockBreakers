/**
 * World size, tile size and layout metrics. Pure data: safe to import anywhere.
 */

/** The game's version, shown on the title screen (a test keeps it equal to package.json's). */
export const VERSION = '0.13.0';

/** Tile edge length in art pixels. */
export const TILE = 16;
/** Diggable shaft width in tiles. The whole width is always on screen. */
export const WORLD_COLS = 24;
export const BIOME_COUNT = 7;
/** Rows per biome. One row is one meter. */
export const BIOME_ROWS = 100;
/** The seven biomes end here, under The Bedrock. */
export const MAIN_ROWS = BIOME_COUNT * BIOME_ROWS;
/** Under The Bedrock: the Heart's chamber (a ceiling, the cavern, a floor), then the Abyss. */
export const HEART_TOP = MAIN_ROWS;
export const HEART_ROWS = 12;
export const ABYSS_TOP = HEART_TOP + HEART_ROWS;
/** The Abyss goes on for this many rows (every 100 m harder and richer): endless in practice. */
export const WORLD_ROWS = 1300;
/** Thickness of the boss slab that ends every biome. */
export const SLAB_ROWS = 3;
export const METERS_PER_TILE = 1;

/** Solid, undiggable columns drawn on each side of the shaft (casing + ground). */
export const OUTER_COLS = 24;

// ---------------------------------------------------------------- factory
/** The factory's tower stands on the surface right of the headframe: its left edge, a floor's width and height (art pixels). */
export const FACTORY_X = 15 * TILE;
export const FLOOR_W = 7 * TILE;
export const FLOOR_H = 40;

// ---------------------------------------------------------------- display
/** Art-pixel rows the view aims for; the pixel scale is derived from it. */
export const REF_H = 360;
/** The view is never allowed to get narrower than this many art pixels. */
export const MIN_W = 600;
/** Extra pixels around world render targets (smooth scroll, distortion, shake). */
export const MARGIN = 12;

// ----------------------------------------------------------------- layout
export const RAIL_W = 48;
export const DOCK_MIN_W = 208;
export const DOCK_MAX_W = 264;
export const SHAFT_W = WORLD_COLS * TILE;

// ----------------------------------------------------------------- camera
/** Fraction of the view height where the ground line sits at the start. */
export const SURFACE_AT = 0.44;
/** Fraction of the view height where the dig front is kept while following. */
export const FOLLOW_AT = 0.56;

// ------------------------------------------------------------------- time
export const TICK_HZ = 60;
export const TICK_DT = 1 / TICK_HZ;
export const MAX_TICKS_PER_FRAME = 5;

// ---------------------------------------------------------------- digging
export const HOLD_HITS_PER_SEC = 6;
export const CLICK_MIN_INTERVAL = 1 / 14;

/** Terrain is baked and cached in chunks of this many tile rows. */
export const CHUNK_ROWS = 8;
