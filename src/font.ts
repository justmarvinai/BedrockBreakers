/**
 * Bitmap font, defined in code.
 *
 * 5 px tall, variable width (mostly 3 px). '#' = ink, '.' = empty.
 * A glyph may have 7 rows instead of 5: it is then drawn one pixel higher, so
 * its first and last rows overhang the line ('$' needs this to be readable).
 * Letters are upper-case only; lower-case input is upper-cased. Three small
 * "unit" glyphs exist for numbers: 'm' (meters), 'e' (1.0e15) and 'x'
 * (multipliers). See layoutGlyphs for when they are used.
 */
export const FONT_H = 5;
export const FONT_SPACING = 1;
/** Line advance used by multi-line text. */
export const FONT_LINE = 7;

function glyph(src: string): string[] {
  return src.split('/');
}

export const GLYPHS: Record<string, string[]> = {
  ' ': glyph('../../../../..'),
  A: glyph('.#./#.#/###/#.#/#.#'),
  B: glyph('##./#.#/##./#.#/##.'),
  C: glyph('.##/#../#../#../.##'),
  D: glyph('##./#.#/#.#/#.#/##.'),
  E: glyph('###/#../##./#../###'),
  F: glyph('###/#../##./#../#..'),
  G: glyph('.##/#../#.#/#.#/.##'),
  H: glyph('#.#/#.#/###/#.#/#.#'),
  I: glyph('###/.#./.#./.#./###'),
  J: glyph('..#/..#/..#/#.#/.#.'),
  K: glyph('#.#/#.#/##./#.#/#.#'),
  L: glyph('#../#../#../#../###'),
  M: glyph('#...#/##.##/#.#.#/#...#/#...#'),
  N: glyph('#..#/##.#/#.##/#..#/#..#'),
  O: glyph('.#./#.#/#.#/#.#/.#.'),
  P: glyph('##./#.#/##./#../#..'),
  Q: glyph('.##./#..#/#..#/#.#./.#.#'),
  R: glyph('##./#.#/##./#.#/#.#'),
  S: glyph('.##/#../.#./..#/##.'),
  T: glyph('###/.#./.#./.#./.#.'),
  U: glyph('#.#/#.#/#.#/#.#/###'),
  V: glyph('#.#/#.#/#.#/#.#/.#.'),
  W: glyph('#...#/#...#/#.#.#/##.##/#...#'),
  X: glyph('#.#/#.#/.#./#.#/#.#'),
  Y: glyph('#.#/#.#/.#./.#./.#.'),
  Z: glyph('###/..#/.#./#../###'),
  '0': glyph('###/#.#/#.#/#.#/###'),
  '1': glyph('.#./##./.#./.#./###'),
  '2': glyph('###/..#/###/#../###'),
  '3': glyph('###/..#/.##/..#/###'),
  '4': glyph('#.#/#.#/###/..#/..#'),
  '5': glyph('###/#../###/..#/###'),
  '6': glyph('###/#../###/#.#/###'),
  '7': glyph('###/..#/..#/.#./.#.'),
  '8': glyph('###/#.#/###/#.#/###'),
  '9': glyph('###/#.#/###/..#/###'),
  '.': glyph('././././#'),
  ',': glyph('../../../.#/#.'),
  ':': glyph('./#/./#/.'),
  ';': glyph('../.#/../.#/#.'),
  '!': glyph('#/#/#/./#'),
  '?': glyph('###/..#/.#./.../.#.'),
  '+': glyph('.../.#./###/.#./...'),
  '-': glyph('.../.../###/.../...'),
  '=': glyph('.../###/.../###/...'),
  '/': glyph('..#/..#/.#./#../#..'),
  '\\': glyph('#../#../.#./..#/..#'),
  '%': glyph('#.#/..#/.#./#../#.#'),
  // 7 rows: the bar pokes one pixel above and below the line (see FONT_H note)
  $: glyph('.#./.##/#../.#./..#/##./.#.'),
  '(': glyph('.#/#./#./#./.#'),
  ')': glyph('#./.#/.#/.#/#.'),
  '[': glyph('##/#./#./#./##'),
  ']': glyph('##/.#/.#/.#/##'),
  '<': glyph('..#/.#./#../.#./..#'),
  '>': glyph('#../.#./..#/.#./#..'),
  "'": glyph('#/#/././.'),
  '"': glyph('#.#/#.#/.../.../...'),
  _: glyph('.../.../.../.../###'),
  '#': glyph('.#.#./#####/.#.#./#####/.#.#.'),
  '*': glyph('.../#.#/.#./#.#/...'),
  '^': glyph('.#./#.#/.../.../...'),
  '|': glyph('#/#/#/#/#'),
  '&': glyph('.#../#.#./.#../#.#./.#.#'),
  '~': glyph('..../.#.#/#.#./..../....'),
  // unit glyphs, only used next to a digit
  m: glyph('...../...../##.#./#.#.#/#.#.#'),
  e: glyph('..../.##./####/#.../.###'),
  x: glyph('.../#.#/.#./#.#/...'),
};

const UNIT_GLYPHS = new Set(['m', 'e', 'x']);

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

/**
 * Glyph rows for every character of a line of text.
 *
 * Text is upper-cased, with one exception: a lower-case m, e or x that touches
 * a digit keeps its small glyph ("123m", "1.0e15", "x2"). In a normal word
 * ("Stone", "Magma") the same letters become capitals like everything else.
 * Unknown characters fall back to '?'.
 */
export function layoutGlyphs(text: string): string[][] {
  const chars = Array.from(text);
  return chars.map((ch, i) => {
    if (UNIT_GLYPHS.has(ch) && (isDigit(chars[i - 1]) || isDigit(chars[i + 1]))) return GLYPHS[ch];
    return GLYPHS[ch.toUpperCase()] ?? GLYPHS['?'];
  });
}

/** Width in pixels of a single line of text at scale 1. */
export function measureText(text: string): number {
  let w = 0;
  for (const glyph of layoutGlyphs(text)) w += glyph[0].length + FONT_SPACING;
  return w > 0 ? w - FONT_SPACING : 0;
}

/** Every character the font can draw, for the /sprites debug page. */
export const FONT_SAMPLE_LINES = [
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  '0123456789 .,:;!?+-=/\\%$',
  '()[]<>\'"_#*^|&~ 5m 1e9 x2',
  'DEPTH 123m  +$12  1.2K 3.4M 1.0e15',
  'PICK POWER LV 12  x2.5  COST $4.5B',
];
