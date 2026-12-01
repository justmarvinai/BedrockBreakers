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
  // ---- Fossil Beds: ochre sandstone, burnt sienna wall, bone and amber accents
  sandstone: r('2b2120', '4a3628', '6e5232', '94703e', 'b8914c', 'd4b064', 'ead08a'),
  sandstoneWall: r('1d1218', '2b1a1c', '3a2420', '4b2f25', '5c3a2a'),
  bone: r('3a302c', '6b5a4c', '9c8a72', 'c9b996', 'e8dcbc', 'fbf4de'),
  // ---- Crystal Caves: deep indigo rock, violet-black wall, cyan and magenta crystal
  indigo: r('16122e', '231d46', '342c62', '473f80', '5d559c', '7870b8', '9a94d2'),
  indigoWall: r('100c1c', '19132d', '231c3f', '2e2651', '3a3065'),
  crystalCyan: r('123a52', '1d6a82', '2fa2b4', '58d2d6', 'a2f4ee', 'eafffb'),
  crystalMagenta: r('3a1240', '6a1d6e', '9c2f98', 'cc58c0', 'f09ae0', 'ffe0f6'),
  // ---- Magma: charcoal basalt, dark maroon wall, lava
  magma: r('140f13', '211819', '302222', '412e2b', '553c35', '6b4b40', '85604f'),
  magmaWall: r('22100f', '311616', '421d1c', '552624', '6a302c'),
  lava: r('3a0a04', '7a1a06', 'c03a0a', 'f06a10', 'ff9a28', 'ffd060', 'fff4c0'),
  slag: r('100c12', '1c161e', '2a212c', '3a2e3c', '4d3e4e', '635262'),
  // ---- Ancient Ruins: moss teal stone, deep teal wall, cut masonry, rune green
  ruin: r('102220', '18322d', '22433c', '2e554c', '3d685d', '4f7c6e', '689483'),
  ruinWall: r('0f1f1a', '152a24', '1c362f', '24433a', '2e5247'),
  masonry: r('1c2622', '293631', '374740', '485a51', '5c6e63', '738578', '8e9f8f'),
  rune: r('0c2a14', '17502a', '22803e', '3cb85a', '78e890', 'c8ffd4'),
  // ---- Core: plum-violet rock, void purple wall, hot pink light
  core: r('1c0b1e', '2c1132', '3e1946', '53235c', '6a2f72', '843d8a', 'a352a8'),
  coreWall: r('251128', '321836', '402044', '4f2954', '5f3364'),
  corePink: r('4a0c2e', '8a1850', 'c82a6e', 'f04c8e', 'ff8ab8', 'ffd0e4', 'fff4fa'),
  // ---- Under The Bedrock: the Heart (flesh and crystal), the Abyss (cold indigo stone, pale light)
  heart: r('3a0618', '640c28', '941840', 'c82a5a', 'f04c7a', 'ff8aaa', 'ffd0dc'),
  abyss: r('121630', '1b2142', '252d56', '31396b', '3e4780', '4e5896', '6470ae'),
  abyssWall: r('10142a', '161c38', '1e2546', '262f56', '303a66'),
  abyssGlow: r('103440', '1a5a6a', '2a8a9a', '4fc0c8', '9ae8ec', 'e0fcff'),
  // ---- Slabs
  hardpan: r('211915', '3a2c23', '574333', '755b42', '937553', 'b19268', 'c9ad80'),
  granite: r('1c1820', '332c36', '4e434e', '6d5f68', '8f7d83', 'b29fa0', 'd4c3bd'),
  basalt: r('0c0b10', '17151d', '24212b', '33303b', '46424e'),
  bedrock: r('09050b', '110913', '1a0d1c', '231126', '2e1630', '3b1c3c'),
  mirror: r('05060c', '0b0e1a', '131a2c', '1d2a44', '2e4466', '4f78a0', '9ed6f0'),
  // ---- Finds
  chestWood: r('24140f', '3e2216', '5e361c', '7e4c24', 'a0682e'),
  geode: r('1e1d26', '343341', '4d4c5c', '6c6b7c', '908f9e'),
  plateCore: r('2a0f2a', '5a1d4e', '9a2f6a', 'd8567a', 'ff9a8a', 'ffe2c4'),
  // ---- Built things
  steel: r('14151f', '262a3a', '3d4558', '5b667a', '8591a0', 'b9c3c7'),
  wood: r('2a1a1c', '4a2c22', '6e4428', '946033', 'b88448', 'd8ac68'),
  brass: r('3a2a1c', '6a4a26', '9a7034', 'c89a48', 'efc86e', 'fff0a8'),
  // ---- The factory: furnace brick, ingots (a cool silver, apart from the gold of cash)
  brick: r('231417', '3c1c1d', '5a2823', '7a382a', '985034', 'b46c46'),
  ingot: r('1e2230', '34405a', '52668a', '7c96b4', 'aac4d8', 'e0f0f8'),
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

/**
 * Colors of the four rarities: common, rare, epic, legendary (beams, labels,
 * frames). Rare and epic differ in lightness as well as hue, so they stay
 * apart for color-blind players (checked by simulation, see ART_GUIDE.md);
 * the rarity's name is always written beside its color.
 */
export const RARITY_COLORS: readonly Color[] = [0xdfe2ee, 0x62b8ff, 0xa458f8, 0xffb23e];

/** Colors of the four perk families, on their cards: Striker, Engineer, Gravity, Fortune. */
export const FAMILY_COLORS: Readonly<Record<string, Color>> = { striker: 0xff8a5a, engineer: 0x6fe3ff, gravity: 0xd8a868, fortune: 0x8be36b };
/** The lines of the Tectonic Tree: the spine in the core's pink, the branches in their own colors. */
export const BRANCH_COLORS: Readonly<Record<string, Color>> = { spine: 0xff8ab8, force: 0xf0a050, fortune: 0xf0d060, machines: 0x70c8e8 };

/** A color as linear-ish 0..1 floats, for lights and particles. */
export function rgb01(c: Color): [number, number, number] {
  return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
}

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

/** The Abyss under the Heart: cold, pale light on indigo stone. */
export const ABYSS_LOOK: BiomeLook = { key: 0x6fd8e0, day: [0.72, 0.86, 1.1], cave: [0.76, 0.9, 1.1], grade: [0.95, 1.0, 1.08] };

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
