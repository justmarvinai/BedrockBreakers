/**
 * Bitmap fonts, defined in code.
 *
 * One hand-drawn face ("body": 7 px capitals, lower case, 2 px descenders);
 * the others are derived from it so they always match:
 *   bold     the body face with strokes thickened by one pixel
 *   display  the body face doubled with corner smoothing: 14 px capitals with
 *            2 px strokes, for money, headings and banners
 * Every face also exists with a dark outline for text drawn over the world.
 * Digits share one width so counters do not jitter.
 */
import type { AtlasBuilder } from './atlas';
import { Pix } from './pix';

/** Rows are separated by '/'. 7 rows = sits on the baseline, 9 rows = has a descender. */
// prettier-ignore
export const GLYPHS: Readonly<Record<string, string>> = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#',
  B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.',
  D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#####',
  F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.###.',
  H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###',
  J: '..###/...#./...#./...#./...#./#..#./.##..',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#',
  L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#',
  N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
  P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
  R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.',
  T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#',
  X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..',
  Z: '#####/....#/...#./..#../.#.../#..../#####',
  a: '...../...../.###./....#/.####/#...#/.####',
  b: '#..../#..../####./#...#/#...#/#...#/####.',
  c: '..../..../.###/#.../#.../#.../.###',
  d: '....#/....#/.####/#...#/#...#/#...#/.####',
  e: '...../...../.###./#...#/#####/#..../.###.',
  f: '..##/.#../###./.#../.#../.#../.#..',
  g: '...../...../.####/#...#/#...#/#...#/.####/....#/.###.',
  h: '#..../#..../####./#...#/#...#/#...#/#...#',
  i: '#/./#/#/#/#/#',
  j: '..#/.../..#/..#/..#/..#/..#/#.#/.#.',
  k: '#.../#.../#..#/#.#./##../#.#./#..#',
  l: '#./#./#./#./#./#./.#',
  m: '...../...../##.#./#.#.#/#.#.#/#.#.#/#.#.#',
  n: '...../...../####./#...#/#...#/#...#/#...#',
  o: '...../...../.###./#...#/#...#/#...#/.###.',
  p: '...../...../####./#...#/#...#/#...#/####./#..../#....',
  q: '...../...../.####/#...#/#...#/#...#/.####/....#/....#',
  r: '..../..../#.##/##../#.../#.../#...',
  s: '..../..../.###/#.../.##./...#/###.',
  t: '.#../.#../###./.#../.#../.#../..##',
  u: '...../...../#...#/#...#/#...#/#...#/.####',
  v: '...../...../#...#/#...#/#...#/.#.#./..#..',
  w: '...../...../#...#/#...#/#.#.#/#.#.#/.#.#.',
  x: '...../...../#...#/.#.#./..#../.#.#./#...#',
  y: '...../...../#...#/#...#/#...#/#...#/.####/....#/.###.',
  z: '...../...../#####/...#./..#../.#.../#####',
  '0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.',
  '1': '..#../.##../..#../..#../..#../..#../.###.',
  '2': '.###./#...#/....#/...#./..#../.#.../#####',
  '3': '.###./#...#/....#/..##./....#/#...#/.###.',
  '4': '...#./..##./.#.#./#..#./#####/...#./...#.',
  '5': '#####/#..../####./....#/....#/#...#/.###.',
  '6': '.###./#..../#..../####./#...#/#...#/.###.',
  '7': '#####/....#/...#./..#../..#../..#../..#..',
  '8': '.###./#...#/#...#/.###./#...#/#...#/.###.',
  '9': '.###./#...#/#...#/.####/....#/....#/.###.',
  ' ': '.../.../.../.../.../.../...',
  '.': '././././././#',
  ',': '../../../../../../.#/.#/#.',
  ':': './././#/././#',
  ';': '../../../.#/../../.#/.#/#.',
  '!': '#/#/#/#/#/./#',
  '?': '.###./#...#/....#/...#./..#../...../..#..',
  '+': '...../..#../..#../#####/..#../..#../.....',
  '-': '..../..../..../####/..../..../....',
  '=': '..../..../####/..../####/..../....',
  '/': '...#/...#/..#./..#./.#../.#../#...',
  '\\': '#.../#.../.#../.#../..#./..#./...#',
  '%': '##..#/##..#/...#./..#../.#.../#..##/#..##',
  $: '..#../.####/#.#../.###./..#.#/####./..#..',
  '(': '.#/#./#./#./#./#./.#',
  ')': '#./.#/.#/.#/.#/.#/#.',
  '[': '##/#./#./#./#./#./##',
  ']': '##/.#/.#/.#/.#/.#/##',
  '<': '...#/..#./.#../#.../.#../..#./...#',
  '>': '#.../.#../..#./...#/..#./.#../#...',
  "'": '#/#/././././.',
  '"': '#.#/#.#/.../.../.../.../...',
  _: '...../...../...../...../...../...../#####',
  '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
  '*': '...../#.#.#/.###./#####/.###./#.#.#/.....',
  '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
  '|': '#/#/#/#/#/#/#',
  '~': '...../...../.#.../#.#.#/...#./...../.....',
  '^': '..#../.#.#./#...#/...../...../...../.....',
  '@': '.###./#...#/#.###/#.#.#/#.###/#..../.###.',
};

export type FontName = 'body' | 'bold' | 'display';

export interface FontMetrics {
  /** Height of a capital letter. */
  cap: number;
  /** Distance between baselines of consecutive lines. */
  line: number;
  /** Pixels between glyphs. */
  spacing: number;
  /** Advance width per character (without spacing). */
  widths: Map<string, number>;
}

export const FONTS: Record<FontName, FontMetrics> = {
  body: { cap: 7, line: 11, spacing: 1, widths: new Map() },
  bold: { cap: 7, line: 11, spacing: 1, widths: new Map() },
  display: { cap: 14, line: 20, spacing: 2, widths: new Map() },
};

/** Atlas name of a glyph sprite. */
export function glyphName(font: FontName, outlined: boolean, ch: string): string {
  return `g:${font}:${outlined ? 'o' : 'p'}:${ch.codePointAt(0)}`;
}

/** The character actually drawn for `ch` (unknown characters become '?'). */
export function resolveChar(ch: string): string {
  return GLYPHS[ch] !== undefined ? ch : '?';
}

function bitmap(src: string): boolean[][] {
  return src.split('/').map((row) => Array.from(row, (c) => c === '#'));
}

/** A glyph of the body face as rows of pixels (unknown characters give '?'). */
export function glyphBits(ch: string): boolean[][] {
  return bitmap(GLYPHS[resolveChar(ch)]);
}

function thicken(b: boolean[][]): boolean[][] {
  return b.map((row) => {
    const out = new Array<boolean>(row.length + 1).fill(false);
    row.forEach((on, x) => {
      if (on) {
        out[x] = true;
        out[x + 1] = true;
      }
    });
    return out;
  });
}

/** Scale2x / EPX: doubles a bitmap while keeping diagonals smooth. */
export function double(b: boolean[][]): boolean[][] {
  const h = b.length;
  const w = b[0].length;
  const at = (x: number, y: number): boolean => (x >= 0 && y >= 0 && x < w && y < h ? b[y][x] : false);
  const out: boolean[][] = [];
  for (let y = 0; y < h; y++) {
    const r0: boolean[] = [];
    const r1: boolean[] = [];
    for (let x = 0; x < w; x++) {
      const p = at(x, y);
      const a = at(x, y - 1);
      const r = at(x + 1, y);
      const l = at(x - 1, y);
      const d = at(x, y + 1);
      r0.push(l === a && l !== d && a !== r ? a : p, a === r && a !== l && r !== d ? r : p);
      r1.push(d === l && d !== r && l !== a ? l : p, r === d && r !== a && d !== l ? d : p);
    }
    out.push(r0, r1);
  }
  return out;
}

function toPix(b: boolean[][], outlined: boolean): Pix {
  const pad = outlined ? 1 : 0;
  const p = new Pix(b[0].length + pad * 2, b.length + pad * 2);
  b.forEach((row, y) => row.forEach((on, x) => on && p.set(x + pad, y + pad, 0xffffff)));
  if (outlined) p.outline(0x14111f, true);
  return p;
}

/** Registers every glyph of every face in the atlas and fills in the metrics. */
export function buildFonts(atlas: AtlasBuilder): void {
  for (const [ch, src] of Object.entries(GLYPHS)) {
    const base = bitmap(src);
    // glyphs with one-pixel gaps between strokes would close up if thickened
    const keepThin = 'mwMWN#%*@&+'.includes(ch);
    const faces: Record<FontName, boolean[][]> = { body: base, bold: keepThin ? base : thicken(base), display: double(base) };
    for (const font of Object.keys(faces) as FontName[]) {
      const b = faces[font];
      FONTS[font].widths.set(ch, b[0].length);
      if (ch === ' ') continue;
      atlas.add(glyphName(font, false, ch), toPix(b, false));
      atlas.add(glyphName(font, true, ch), toPix(b, true));
    }
  }
}

/** Width in art pixels of a single line of text. */
export function measure(text: string, font: FontName = 'body'): number {
  const m = FONTS[font];
  let w = 0;
  for (const raw of text) w += (m.widths.get(resolveChar(raw)) ?? 0) + m.spacing;
  return w > 0 ? w - m.spacing : 0;
}
