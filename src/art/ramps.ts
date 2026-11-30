/**
 * Every color in the game lives here (plus the palette maps of authored
 * sprites). Ramps run dark -> light and are hue-shifted: shadows lean toward
 * cool violet and lose saturation, highlights lean warm. See ART_GUIDE.md.
 */

export type Color = number; // 0xRRGGBB
export type Ramp = readonly Color[];

const r = (...hex: string[]): Ramp => hex.map((h) => parseInt(h, 16));

export const RAMPS = {
  // ---- Topsoil
  soil: r('2a1820', '432627', '5f3729', '7e4c2c', '9a6435', 'b48046', 'cc9e5c'),
  soilWall: r('1c131b', '291a21', '382429', '482f30', '593b38'),
  pebble: r('4a3a3a', '6e5a4e', '938068', 'b6a686', 'd6caa8'),
  grass: r('17332b', '21502f', '347435', '559a3e', '86c04c', 'bfe06f'),
  root: r('5a3a2a', '8a6238', 'b08a4e'),
  sand: r('5a4530', '7c6240', '9f8454', 'c0a56c', 'dcc68c', 'f0e0b0'),
  // ---- Stone
  rock: r('1b1f31', '2a3149', '3d4763', '56637e', '727f97', '929eae', 'b6bfc4'),
  rockWall: r('131725', '1b2032', '252b41', '303851', '3c4662'),
  lichen: r('3c5650', '55766a', '7f9c82'),
  shale: r('15141c', '24212c', '363140', '4b4556', '655e70', '857d8c'),
  // ---- Built things
  steel: r('14151f', '262a3a', '3d4558', '5b667a', '8591a0', 'b9c3c7'),
  wood: r('2a1a1c', '4a2c22', '6e4428', '946033', 'b88448', 'd8ac68'),
  brass: r('3a2a1c', '6a4a26', '9a7034', 'c89a48', 'efc86e', 'fff0a8'),
  // ---- Sky and distance
  sky: r('2c5fb8', '3f7fd6', '5aa0e6', '86c2ee', 'b8ddf0', 'e2eedd', 'fcf3d2'),
  farHills: r('6f9fc0', '86b3cc'),
  midHills: r('3f7f72', '549a78', '6fb37c'),
  nearHills: r('285a3e', '397a44', '4f9a4c'),
  cloud: r('cfdfee', 'f0f5fa', 'ffffff'),
  // ---- Effects
  spark: r('ff7a1a', 'ffb02e', 'ffe066', 'fffbe0'),
  // ---- Interface
  ui: r('0b0c14', '14151f', '1c1e2c', '262a3c', '333850', '474e6c', '6a7396', '9aa3c0'),
  text: r('6f7690', 'a9b0c8', 'f2eee2'),
} as const;

export type RampName = keyof typeof RAMPS;

/** Named single colors used by the interface and effects. */
export const COLORS = {
  ink: 0x0b0c14,
  cream: 0xf2eee2,
  dim: 0xa9b0c8,
  faint: 0x6f7690,
  /** Tint for idle icons. */
  muted: 0xb0b0c0,
  gold: 0xffd66b,
  amber: 0xffa93a,
  good: 0x8be36b,
  bad: 0xff6b5e,
  cyan: 0x6fe3ff,
  white: 0xffffff,
} as const;

/** Light and grade per biome ("color script"). Colors are linear multipliers. */
export interface BiomeLook {
  /** Signature color for UI labels and the depth gauge. */
  key: Color;
  /** Tint of daylight in this biome. */
  day: readonly [number, number, number];
  /** Tint of the work light in dug-out space. */
  cave: readonly [number, number, number];
  /** Color grade multiplier applied to the final image. */
  grade: readonly [number, number, number];
}

export const BIOME_LOOKS: readonly BiomeLook[] = [
  { key: 0xc79a55, day: [1.0, 0.97, 0.9], cave: [1.0, 0.9, 0.78], grade: [1.03, 1.0, 0.96] }, // Topsoil
  { key: 0x93a3b8, day: [0.9, 0.95, 1.05], cave: [0.86, 0.92, 1.05], grade: [0.97, 1.0, 1.05] }, // Stone
  { key: 0xe6cf9a, day: [1.0, 0.92, 0.75], cave: [1.0, 0.9, 0.72], grade: [1.04, 1.0, 0.94] }, // Fossil Beds
  { key: 0x6fe3ff, day: [0.7, 0.85, 1.1], cave: [0.7, 0.85, 1.1], grade: [0.95, 0.98, 1.08] }, // Crystal Caves
  { key: 0xff8a3a, day: [1.1, 0.7, 0.5], cave: [1.1, 0.75, 0.55], grade: [1.08, 0.98, 0.92] }, // Magma
  { key: 0x6fc98a, day: [0.8, 1.0, 0.85], cave: [0.8, 1.0, 0.88], grade: [0.97, 1.03, 0.98] }, // Ancient Ruins
  { key: 0xff5aa8, day: [1.0, 0.7, 1.0], cave: [1.0, 0.72, 1.0], grade: [1.05, 0.95, 1.06] }, // Core
];

/** Picks a ramp color for a shade in 0..1 (0 = darkest), without dithering. */
export function shadeOf(ramp: Ramp, t: number): Color {
  const i = Math.floor(t * ramp.length);
  return ramp[i < 0 ? 0 : i >= ramp.length ? ramp.length - 1 : i];
}

export function red(c: Color): number {
  return (c >> 16) & 255;
}
export function green(c: Color): number {
  return (c >> 8) & 255;
}
export function blue(c: Color): number {
  return c & 255;
}
