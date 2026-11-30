/**
 * Endesga 32 - the ONLY colors this game may use.
 *
 * Every sprite pixel is one character: a base-32 digit (0-9, a-v) that indexes
 * into PALETTE, or '.' for transparent. No other color literal may appear
 * anywhere else in src/ (tests/palette.test.ts enforces this).
 */
export const PALETTE = [
  '#be4a2f', // 0 rust
  '#d77643', // 1 copper
  '#ead4aa', // 2 cream
  '#e4a672', // 3 sand
  '#b86f50', // 4 dirt
  '#733e39', // 5 bark
  '#3e2731', // 6 soil
  '#a22633', // 7 maroon
  '#e43b44', // 8 red
  '#f77622', // 9 orange
  '#feae34', // a gold
  '#fee761', // b yellow
  '#63c74d', // c lime
  '#3e8948', // d green
  '#265c42', // e forest
  '#193c3e', // f teal
  '#124e89', // g navy blue
  '#0099db', // h blue
  '#2ce8f5', // i cyan
  '#ffffff', // j white
  '#c0cbdc', // k silver
  '#8b9bb4', // l steel
  '#5a6988', // m slate
  '#3a4466', // n shadow
  '#262b44', // o night
  '#181425', // p black
  '#ff0044', // q hot
  '#68386c', // r plum
  '#b55088', // s magenta
  '#f6757a', // t salmon
  '#e8b796', // u peach
  '#c28569', // v clay
] as const;

/** Character used for each palette index inside sprite string grids. */
export const PALETTE_CHARS = '0123456789abcdefghijklmnopqrstuv';

/** Character for a transparent sprite pixel. */
export const TRANSPARENT_CHAR = '.';

/** Named palette indices, so game code never has to remember raw numbers. */
export const C = {
  rust: 0,
  copper: 1,
  cream: 2,
  sand: 3,
  dirt: 4,
  bark: 5,
  soil: 6,
  maroon: 7,
  red: 8,
  orange: 9,
  gold: 10,
  yellow: 11,
  lime: 12,
  green: 13,
  forest: 14,
  teal: 15,
  navy: 16,
  blue: 17,
  cyan: 18,
  white: 19,
  silver: 20,
  steel: 21,
  slate: 22,
  shadow: 23,
  night: 24,
  black: 25,
  hot: 26,
  plum: 27,
  magenta: 28,
  salmon: 29,
  peach: 30,
  clay: 31,
} as const;

export type ColorIndex = number;

/**
 * One step down each color's ramp. Darkness is made by walking colors down
 * these ramps (never by alpha blending), so shaded pixels stay in the palette.
 * Every color reaches black within SHADE_STEPS steps.
 */
// prettier-ignore
export const DARKER: ReadonlyArray<ColorIndex> = [
  /* 0 rust    */ 5,  /* 1 copper  */ 0,  /* 2 cream  */ 3,  /* 3 sand   */ 4,
  /* 4 dirt    */ 5,  /* 5 bark    */ 6,  /* 6 soil   */ 25, /* 7 maroon */ 6,
  /* 8 red     */ 7,  /* 9 orange  */ 0,  /* a gold   */ 9,  /* b yellow */ 10,
  /* c lime    */ 13, /* d green   */ 14, /* e forest */ 15, /* f teal   */ 25,
  /* g navy    */ 24, /* h blue    */ 16, /* i cyan   */ 17, /* j white  */ 20,
  /* k silver  */ 21, /* l steel   */ 22, /* m slate  */ 23, /* n shadow */ 24,
  /* o night   */ 25, /* p black   */ 25, /* q hot    */ 7,  /* r plum   */ 6,
  /* s magenta */ 27, /* t salmon  */ 8,  /* u peach  */ 31, /* v clay   */ 4,
];

/** Number of DARKER steps after which every color is black. */
export const SHADE_STEPS = 6;

/** A palette color after walking `steps` steps down its ramp. */
export function shade(index: ColorIndex, steps: number): ColorIndex {
  let c = index;
  for (let i = 0; i < steps; i++) c = DARKER[c];
  return c;
}

/** [r, g, b] for every palette entry, for ImageData work. */
export const PALETTE_RGB: ReadonlyArray<readonly [number, number, number]> = PALETTE.map((hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
});

/** CSS color string for a palette index. */
export function css(index: ColorIndex): string {
  return PALETTE[index] ?? PALETTE[C.hot];
}

/** Palette index for a sprite character, or -1 for transparent / invalid. */
export function charToIndex(ch: string): number {
  return PALETTE_CHARS.indexOf(ch);
}
