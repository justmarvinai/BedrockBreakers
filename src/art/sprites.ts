/**
 * World sprites: everything with a designed shape that is not terrain.
 * Each builder returns a Pix (color + height + emissive); `buildSprites`
 * registers them all in the atlas. See ART_GUIDE.md section 4.
 */
import type { AtlasBuilder } from './atlas';
import { bayer, ihash, rnd } from './noise';
import { Pix, grid } from './pix';
import { RAMPS, type Color } from './ramps';

const OUTLINE = 0x14111f;

// ------------------------------------------------------------------ sky

/** A vertical strip of sky, dark blue at the top to a warm pale horizon. */
function sky(): Pix {
  const w = 8;
  const h = 224;
  const p = new Pix(w, h);
  const ramp = RAMPS.sky;
  for (let y = 0; y < h; y++) {
    // more of the height goes to the upper, bluer bands
    const t = Math.pow(y / (h - 1), 1.35) * (ramp.length - 1);
    for (let x = 0; x < w; x++) {
      const i = Math.min(ramp.length - 1, Math.floor(t + (bayer(x, y) - 0.5) * 0.9 + 0.5));
      p.set(x, y, ramp[Math.max(0, i)]);
    }
  }
  return p;
}

/** Periodic ridge line: sums of sines with whole-number frequencies tile seamlessly. */
function ridge(x: number, w: number, seed: number, base: number, amps: readonly number[]): number {
  let y = base;
  amps.forEach((a, i) => {
    const k = [2, 3, 5, 8, 13][i];
    const ph = rnd(i, 3, seed) * 6.283;
    // a folded sine gives peaks instead of rolling hills when `a` is negative
    const s = Math.sin((x / w) * 6.283 * k + ph);
    y += a < 0 ? (1 - Math.abs(s)) * a : s * a;
  });
  return y;
}

function farHills(): Pix {
  const w = 256;
  const h = 64;
  const p = new Pix(w, h);
  for (let x = 0; x < w; x++) {
    const top = Math.round(ridge(x, w, 11, 34, [-16, -9, 3, 2]));
    for (let y = Math.max(0, top); y < h; y++) {
      const depth = y - top;
      // lighter crest, a hint of snow on the highest peaks
      let c: Color = RAMPS.farHills[0];
      if (depth < 3) c = RAMPS.farHills[1];
      if (top < 16 && depth < 4 - (top & 1)) c = 0xdfeaf2;
      p.set(x, y, c);
    }
  }
  return p;
}

function tree(p: Pix, x: number, ground: number, size: number, dark: Color, mid: Color): void {
  for (let i = 0; i < size; i++) {
    const half = Math.floor((i * 3) / (size * 2)) + (i % 3 === 2 ? 1 : 0);
    for (let dx = -half; dx <= half; dx++) p.set(x + dx, ground - size + i, dx < 0 ? mid : dark);
  }
  p.set(x, ground, dark);
}

function midHills(): Pix {
  const w = 256;
  const h = 56;
  const p = new Pix(w, h);
  const tops: number[] = [];
  for (let x = 0; x < w; x++) {
    const top = Math.round(ridge(x, w, 23, 30, [8, 5, 2]));
    tops.push(top);
    for (let y = top; y < h; y++) p.set(x, y, y - top < 2 ? RAMPS.midHills[2] : y - top < 9 ? RAMPS.midHills[1] : RAMPS.midHills[0]);
  }
  // a pine forest along the crest
  for (let x = 2; x < w - 2; ) {
    const hh = ihash(x, 5, 29);
    tree(p, x, tops[x] + 1, 6 + (hh % 5), RAMPS.midHills[0], RAMPS.midHills[1]);
    x += 3 + ((hh >>> 4) % 9);
  }
  return p;
}

function nearHills(): Pix {
  const w = 256;
  const h = 48;
  const p = new Pix(w, h);
  const tops: number[] = [];
  for (let x = 0; x < w; x++) {
    const top = Math.round(ridge(x, w, 37, 26, [6, 3, 1.5]));
    tops.push(top);
    for (let y = top; y < h; y++) p.set(x, y, y - top < 2 ? RAMPS.nearHills[2] : y - top < 7 ? RAMPS.nearHills[1] : RAMPS.nearHills[0]);
  }
  // round bushes and the odd tall tree
  for (let x = 4; x < w - 4; ) {
    const hh = ihash(x, 9, 41);
    if (hh % 4 === 0) {
      tree(p, x, tops[x] + 1, 10 + (hh % 6), RAMPS.nearHills[0], RAMPS.nearHills[1]);
    } else {
      const r = 2.5 + ((hh >>> 3) % 3);
      p.disc(x, tops[x] - r + 2, r, RAMPS.nearHills[1]);
      p.disc(x - 1, tops[x] - r + 1, r - 1.5, RAMPS.nearHills[2]);
    }
    x += 6 + ((hh >>> 6) % 14);
  }
  return p;
}

function cloud(seed: number, w: number, h: number): Pix {
  const p = new Pix(w, h);
  const base = h - 3;
  const n = 4 + (ihash(seed, 0, 3) % 3);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const r = 3 + rnd(seed, i, 5) * (h * 0.42);
    const cx = r + t * (w - 2 * r);
    p.disc(cx, base - r * 0.55, r, RAMPS.cloud[1]);
  }
  // flat underside, bright crest, shaded belly
  for (let x = 0; x < w; x++) {
    for (let y = base + 1; y < h; y++) p.clear(x, y);
    let top = -1;
    for (let y = 0; y < h; y++) {
      if (p.has(x, y)) {
        top = y;
        break;
      }
    }
    if (top < 0) continue;
    p.set(x, top, RAMPS.cloud[2]);
    if (p.has(x, top + 1)) p.set(x, top + 1, RAMPS.cloud[2]);
    if (p.has(x, base)) p.set(x, base, RAMPS.cloud[0]);
    if (p.has(x, base - 1) && bayer(x, base) > 0.4) p.set(x, base - 1, RAMPS.cloud[0]);
  }
  return p;
}

function sun(): Pix {
  const p = new Pix(22, 22);
  p.disc(10.5, 10.5, 10.5, 0xffd66b, 0.5, 0.75);
  p.disc(10.5, 10.5, 8.5, 0xffe9a0, 0.5, 0.9);
  p.disc(9.5, 9.5, 5.5, 0xfff7d6, 0.5, 1);
  return p;
}

// ------------------------------------------------------------ set pieces

/** The headframe standing over the shaft. Drawn with primitives, then outlined. */
function headframe(): Pix {
  const w = 66;
  const h = 84;
  const p = new Pix(w, h);
  const wood = RAMPS.wood;
  const steel = RAMPS.steel;
  const ground = h - 1;

  // back legs (darker, behind)
  p.line(20, ground, 29, 18, wood[1], 2, 0.35);
  p.line(44, ground, 35, 18, wood[1], 2, 0.35);
  // main legs, three pixels thick with a light edge
  for (const [x0, x1] of [
    [6, 25],
    [57, 38],
  ] as const) {
    p.line(x0, ground, x1, 16, wood[2], 3, 0.6);
    p.line(x0 < 32 ? x0 : x0 + 2, ground, x0 < 32 ? x1 : x1 + 2, 16, wood[4], 1, 0.7);
  }
  // cross beams
  p.rect(11, 60, 43, 3, wood[3], 0.7);
  p.rect(11, 60, 43, 1, wood[5], 0.75);
  p.rect(17, 40, 31, 3, wood[3], 0.7);
  p.rect(17, 40, 31, 1, wood[5], 0.75);
  // diagonal braces
  p.line(13, 59, 46, 43, wood[1], 1, 0.45);
  p.line(51, 59, 18, 43, wood[1], 1, 0.45);
  // top platform
  p.rect(21, 15, 23, 4, wood[3], 0.75);
  p.rect(21, 15, 23, 1, wood[5], 0.8);
  p.rect(23, 19, 2, 3, wood[1], 0.5);
  p.rect(40, 19, 2, 3, wood[1], 0.5);
  // sheave wheel with spokes
  p.ring(32.5, 8.5, 5.4, 7.4, steel[3], 0.85);
  p.ring(32.5, 8.5, 6.6, 7.4, steel[5], 0.9);
  p.line(26, 8, 39, 8, steel[2], 1, 0.6);
  p.line(32, 2, 32, 15, steel[2], 1, 0.6);
  p.line(28, 4, 37, 13, steel[2], 1, 0.6);
  p.line(37, 4, 28, 13, steel[2], 1, 0.6);
  p.disc(32.5, 8.5, 1.6, steel[5], 0.95);
  // hoist rope and a bucket waiting at the top of the shaft
  p.line(32, 16, 32, 62, 0xc9b78a, 1, 0.5);
  p.rect(28, 63, 9, 1, steel[4], 0.85);
  p.rect(28, 64, 9, 6, steel[2], 0.7);
  p.rect(28, 64, 2, 6, steel[4], 0.8);
  p.rect(29, 70, 7, 1, steel[1], 0.6);
  p.line(28, 63, 32, 60, steel[3], 1, 0.6);
  p.line(36, 63, 32, 60, steel[3], 1, 0.6);
  // a work lamp on the crossbeam
  p.rect(13, 36, 5, 1, steel[2], 0.6);
  p.rect(13, 37, 5, 5, 0xffd66b, 0.7, 1);
  p.rect(14, 38, 3, 3, 0xfff7d6, 0.7, 1);
  p.rect(13, 42, 5, 1, steel[2], 0.6);
  // crate and barrel beside the left leg
  p.rect(48, ground - 10, 11, 10, wood[2], 0.6);
  p.rect(48, ground - 10, 11, 1, wood[4], 0.7);
  p.rect(48, ground - 5, 11, 1, wood[1], 0.5);
  p.line(48, ground - 9, 58, ground - 1, wood[1], 1, 0.5);
  p.rect(0, ground - 11, 7, 11, wood[3], 0.65);
  p.rect(0, ground - 9, 7, 1, steel[3], 0.8);
  p.rect(0, ground - 3, 7, 1, steel[3], 0.8);
  p.rect(1, ground - 11, 2, 11, wood[4], 0.75);
  return p.padded(1).outline(0x1c1216);
}

// ----------------------------------------------------------- small pieces

const PICK = grid(`
  ..........oo..
  .........obno.
  .oo.....obno..
  osso...obno...
  osdo..obno....
  osdo.obno.....
  osdoobno......
  ossdbno.......
  osssdoooooo...
  osssssssssso..
  .oddddddddDo..
  ..oooooooooo..
`);

function cursorPick(): Pix {
  return Pix.fromGrid(PICK, { o: OUTLINE, s: RAMPS.steel[5], d: RAMPS.steel[4], D: RAMPS.steel[3], b: RAMPS.wood[4], n: RAMPS.wood[2] });
}

const ARROW = grid(`
  o........
  oo.......
  owo......
  owwo.....
  owwwo....
  owwwwo...
  owwwwwo..
  owwwwwwo.
  owwwwooo.
  owoowo...
  oo.owwo..
  ....owo..
  .....o...
`);

function cursorArrow(): Pix {
  return Pix.fromGrid(ARROW, { o: OUTLINE, w: 0xf2eee2 });
}

/**
 * Tile damage overlay (stage 0..3): a fissure that grows across the tile and
 * sprouts side branches, rather than lines radiating from the middle.
 */
function crack(stage: number, variant: number): Pix {
  const p = new Pix(16, 16);
  const seed = 500 + variant * 17;
  const walk = (x: number, y: number, angle: number, length: number, key: number): void => {
    for (let s = 0; s < length; s++) {
      if (x < 0.5 || y < 0.5 || x > 14.5 || y > 14.5) break;
      p.set(Math.round(x), Math.round(y), 0x0e0d16, 0.1);
      // a chipped highlight beside some segments sells the depth
      if (stage > 0 && rnd(key, 40 + s, seed) > 0.72) p.set(Math.round(x), Math.round(y) + 1, 0x2a2733, 0.2);
      angle += (rnd(key, s, seed) - 0.5) * 0.9;
      x += Math.cos(angle);
      y += Math.sin(angle);
    }
  };
  const angle = rnd(1, 1, seed) * 6.283;
  const length = [5, 9, 13, 16][stage];
  const sx = 7.5 - (Math.cos(angle) * length) / 2 + (rnd(1, 2, seed) - 0.5) * 3;
  const sy = 7.5 - (Math.sin(angle) * length) / 2 + (rnd(1, 3, seed) - 0.5) * 3;
  walk(sx, sy, angle, length, 1);
  const branches = [0, 1, 2, 4][stage];
  for (let b = 0; b < branches; b++) {
    const t = 0.2 + rnd(b, 5, seed) * 0.6;
    const side = b % 2 === 0 ? 1 : -1;
    walk(sx + Math.cos(angle) * length * t, sy + Math.sin(angle) * length * t, angle + side * (0.8 + rnd(b, 6, seed) * 0.6), 3 + Math.floor(rnd(b, 7, seed) * 4), 10 + b);
  }
  if (stage === 3) walk(7.5 - Math.sin(angle) * 5, 7.5 + Math.cos(angle) * 5, angle - 1.5708, 9, 30);
  return p;
}

/** Corner brackets around the tile the next hit will land on. */
function select(color: Color): Pix {
  const p = new Pix(18, 18);
  for (const [cx, cy, sx, sy] of [
    [0, 0, 1, 1],
    [17, 0, -1, 1],
    [0, 17, 1, -1],
    [17, 17, -1, -1],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      p.set(cx + i * sx, cy, color, 0.5, 1);
      p.set(cx, cy + i * sy, color, 0.5, 1);
    }
  }
  return p;
}

function dot(color: Color): Pix {
  const p = new Pix(4, 4);
  p.rect(1, 1, 2, 2, color, 0.5, 1);
  return p;
}

/** Registers every world sprite. */
export function buildSprites(atlas: AtlasBuilder): void {
  atlas.add('white', new Pix(4, 4).rect(0, 0, 4, 4, 0xffffff));
  atlas.add('sky', sky());
  atlas.add('hills_far', farHills());
  atlas.add('hills_mid', midHills());
  atlas.add('hills_near', nearHills());
  atlas.add('cloud_0', cloud(1, 46, 16));
  atlas.add('cloud_1', cloud(2, 34, 12));
  atlas.add('cloud_2', cloud(3, 58, 18));
  atlas.add('sun', sun());
  atlas.add('headframe', headframe());
  atlas.add('cursor_pick', cursorPick());
  atlas.add('cursor_arrow', cursorArrow());
  for (let stage = 0; stage < 4; stage++) {
    for (let v = 0; v < 2; v++) atlas.add(`crack_${stage}_${v}`, crack(stage, v));
  }
  atlas.add('select', select(0xfff3c4));
  atlas.add('select_dot', dot(0xfff3c4));
}

export const CRACK_STAGES = 4;
export const CRACK_VARIANTS = 2;
