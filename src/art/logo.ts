import type { AtlasBuilder } from './atlas';
import { double, glyphBits } from './font';
import { rnd } from './noise';
import { Pix } from './pix';
import { RAMPS } from './ramps';

/**
 * The title's logo: BEDROCK in carved stone, Breakers in gold beneath it.
 * The gold word is the display face (the body face enlarged with Scale2x).
 * The stone word is the body face's shapes made four times as big plainly,
 * like letters chiselled from blocks: Scale2x rounds square corners, and
 * at this size B became 8 and D became O. Every pixel that is drawn (the
 * stone's grain, the lit and dark edges, the outline) is still one pixel.
 * Interface art, not lit by the renderer, so its light (from above) is
 * painted.
 */

const OUTLINE = 0x14111f;
const SHADOW = 0x0b0c14;

/** A word's pixels, glyphs side by side: the display face's (`smooth`), or the body face's shapes made `grow` times bigger. */
function word(text: string, smooth: boolean, grow: number, gap: number): boolean[][] {
  const glyphs = Array.from(text, (ch) => {
    let b = smooth ? double(glyphBits(ch)) : glyphBits(ch);
    if (grow > 1) b = b.flatMap((row) => Array.from({ length: grow }, () => row.flatMap((on) => new Array<boolean>(grow).fill(on))));
    return b;
  });
  const h = Math.max(...glyphs.map((g) => g.length));
  const w = glyphs.reduce((sum, g) => sum + g[0].length, 0) + gap * (glyphs.length - 1);
  const out = Array.from({ length: h }, () => new Array<boolean>(w).fill(false));
  let x = 0;
  for (const g of glyphs) {
    g.forEach((row, y) => row.forEach((on, i) => (out[y][x + i] = on)));
    x += g[0].length + gap;
  }
  return out;
}

/** Paints a word into `p` at (x0, y0): a fill per pixel, a lit top edge, a dark bottom edge, an outline and a drop shadow. */
function paint(p: Pix, bits: boolean[][], x0: number, y0: number, fill: (x: number, y: number, h: number) => number, lit: number, dark: number): void {
  const h = bits.length;
  const w = bits[0].length;
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && bits[y][x];
  // the shadow first, two pixels down and right
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y)) p.rect(x0 + x + 2, y0 + y + 2, 1, 1, SHADOW);
  // the outline around the letters
  for (let y = -1; y <= h; y++) {
    for (let x = -1; x <= w; x++) {
      if (at(x, y)) continue;
      if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) p.set(x0 + x, y0 + y, OUTLINE);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      let c = fill(x, y, h);
      if (!at(x, y - 1) || !at(x, y - 2)) c = lit;
      else if (!at(x, y + 1)) c = dark;
      p.set(x0 + x, y0 + y, c);
    }
  }
}

function logo(): Pix {
  const stone = word('BEDROCK', false, 4, 4);
  const gold = word('BREAKERS', true, 1, 2);
  const w = Math.max(stone[0].length, gold[0].length) + 4;
  const h = stone.length + gold.length + 10;
  const p = new Pix(w, h);
  const rock = RAMPS.rock;
  const sx = Math.floor((w - stone[0].length) / 2) - 1;
  // carved stone: cool grey, lighter toward the top, flecked, with a few cracks
  paint(
    p,
    stone,
    sx,
    1,
    (x, y, hh) => {
      const n = rnd(x, y, 71);
      const shade = y < hh * 0.45 ? 5 : y < hh * 0.8 ? 4 : 3;
      return rock[n < 0.12 ? shade - 1 : shade];
    },
    rock[6],
    rock[1],
  );
  // cracks: short dark runs inside the letters
  for (let i = 0; i < 9; i++) {
    let x = Math.floor(rnd(i, 3, 91) * stone[0].length);
    let y = 6 + Math.floor(rnd(i, 5, 91) * (stone.length - 12));
    for (let k = 0; k < 6; k++) {
      if (stone[y]?.[x] && stone[y - 1]?.[x] && stone[y + 1]?.[x]) p.set(sx + x, 1 + y, rock[2]);
      x += rnd(i, k, 93) < 0.5 ? 1 : 0;
      y += 1;
    }
  }
  const brass = RAMPS.brass;
  const gx = Math.floor((w - gold[0].length) / 2) - 1;
  paint(p, gold, gx, stone.length + 6, (_x, y, hh) => (y < hh * 0.5 ? brass[4] : brass[3]), brass[5], brass[1]);
  return p;
}

/** Registers the logo. */
export function buildLogo(atlas: AtlasBuilder): void {
  atlas.add('logo', logo());
}
