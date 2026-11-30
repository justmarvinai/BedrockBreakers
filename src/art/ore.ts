/**
 * How ore looks: clusters set into the host rock (baked by the terrain
 * baker) and the loose gems that fall out. One shape function per ore, so
 * ores differ by silhouette as well as by color:
 *   chunk  angular lumps (coal)        nugget  round blobs (copper)
 *   band   flat lenses (iron)          shard   thin crystals (silver)
 */
import { ihash } from './noise';
import { Pix } from './pix';
import type { Color } from './ramps';

export type OreShape = 'chunk' | 'nugget' | 'band' | 'shard';

/** The visual half of an ore definition (game/ores.ts adds the rules). */
export interface OreLook {
  id: number;
  shape: OreShape;
  /** Four shades, dark -> light. */
  ramp: readonly Color[];
  glint: Color;
  /** How strongly the glints glow, 0..1. */
  glow: number;
  /** Light color (linear rgb) of its sparkle and pickup flashes. */
  light: readonly [number, number, number];
}

/** The looks of every ore, indexed by ore id (game/ores.ts adds names, worth and where it is found). */
export const ORE_LOOKS: readonly OreLook[] = [
  { id: 0, shape: 'chunk', ramp: [0, 0, 0, 0], glint: 0, glow: 0, light: [0, 0, 0] },
  // coal: angular black lumps with a cold sheen
  { id: 1, shape: 'chunk', ramp: [0x0b0c14, 0x191b28, 0x2b2f42, 0x474d66], glint: 0x9fb0d2, glow: 0.15, light: [0.55, 0.62, 0.8] },
  // copper: warm round nuggets
  { id: 2, shape: 'nugget', ramp: [0x5a2618, 0x9a4622, 0xd27836, 0xf4a85c], glint: 0xffe2a8, glow: 0.75, light: [1.0, 0.62, 0.28] },
  // iron: rusty lenses lying in the rock
  { id: 3, shape: 'band', ramp: [0x3a1f24, 0x6e3530, 0xa2553f, 0xcf8a62], glint: 0xffc9a0, glow: 0.35, light: [1.0, 0.55, 0.4] },
  // silver: thin bright crystals
  { id: 4, shape: 'shard', ramp: [0x262c44, 0x8492ad, 0xbfcbdd, 0xf2f7ff], glint: 0xffffff, glow: 1, light: [0.7, 0.86, 1.0] },
];

/** Result of the last successful `blob()` / `oreAt()` call. */
export const orePix = { color: 0 as Color, height: 0, emissive: 0 };

const SHARD_ANGLES = [0.6, 2.2, 1.25, 2.75];

/**
 * Shades one pixel of a single ore piece centered on the origin.
 * (dx, dy) is the pixel relative to the center, `size` its radius in pixels,
 * `bits` a few random bits for variety. Returns false outside the piece.
 */
function blob(look: OreLook, dx: number, dy: number, size: number, bits: number): boolean {
  let d: number;
  let glint: boolean;
  /** Shade index when the shape decides it itself, otherwise -1. */
  let face = -1;
  switch (look.shape) {
    case 'nugget':
      d = Math.hypot(dx, dy) / size;
      glint = Math.abs(dx + size * 0.38) < 0.55 && Math.abs(dy + size * 0.38) < 0.55;
      break;
    case 'chunk':
      d = bits & 1 ? (Math.abs(dx) + Math.abs(dy)) / (size * 1.25) : Math.max(Math.abs(dx), Math.abs(dy)) / (size * 0.9);
      glint = Math.abs(dx + size * 0.3) < 0.55 && Math.abs(dy + size * 0.45) < 0.55;
      break;
    case 'band':
      d = Math.hypot(dx * 0.45, dy * 1.3) / size;
      glint = Math.abs(dy + size * 0.3) < 0.55 && Math.abs(dx + size * 0.6) < 1.1;
      break;
    default: {
      // a crystal: widest in the middle, pointed at both ends, one face in the light
      const a = SHARD_ANGLES[bits & 3];
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const across = -dx * Math.sin(a) + dy * Math.cos(a);
      const t = Math.abs(along) / (size * 1.6);
      if (t >= 1) return false;
      d = Math.abs(across) / (2.3 * (1 - t * 0.75));
      // the dark rim is what separates pale silver from pale rock
      face = d > 0.66 || t > 0.84 ? 0 : across < -0.1 ? 3 : 2;
      glint = across < -0.1 && Math.abs(across + 0.6) < 0.5 && Math.abs(along + size * 0.5) < 0.9;
    }
  }
  if (d >= 1) return false;
  const lean = dx + dy; // negative = upper left
  const shade = face >= 0 ? face : d > 0.74 ? 0 : lean < -size * 0.35 ? 3 : lean < size * 0.45 ? 2 : 1;
  orePix.color = glint ? look.glint : look.ramp[shade];
  orePix.height = 0.62 + (1 - d) * 0.38;
  orePix.emissive = glint ? look.glow : shade === 3 ? look.glow * 0.12 : 0;
  return true;
}

/**
 * Is pixel (lx, ly) of the ore tile at (col, row) part of an ore cluster?
 * Fills `orePix` when it is. Pieces are placed by hashing the cell, so the
 * same tile always looks the same.
 */
export function oreAt(look: OreLook, seed: number, col: number, row: number, lx: number, ly: number): boolean {
  const pieces = look.shape === 'band' || look.shape === 'shard' ? 3 : 4;
  for (let k = 0; k < pieces; k++) {
    const h = ihash(col * 7 + k, row * 13 + look.id, seed + 700);
    const cx = 3.5 + ((h & 255) / 255) * 9;
    const cy = 3.5 + (((h >>> 8) & 255) / 255) * 9;
    const size = 1.7 + (((h >>> 16) & 255) / 255) * 1.5;
    if (blob(look, lx + 0.5 - cx, ly + 0.5 - cy, size, h >>> 24)) return true;
  }
  return false;
}

/**
 * Shade of one pixel of a loose gem (0..3 = ramp index, 4 = glint), or -1
 * outside it. (dx, dy) is the pixel relative to the middle of a 9x9 sprite.
 * Loose pieces are drawn for themselves rather than cut from the clusters:
 * at this size a silhouette has to be chosen pixel by pixel.
 */
function gemShade(shape: OreShape, variant: number, dx: number, dy: number): number {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  switch (shape) {
    case 'chunk': {
      // an angular lump of coal: flat top, slanted sides
      const [mx, my] = variant ? [dy, dx] : [dx, dy];
      if (Math.abs(mx) > 3 || Math.abs(my) > 2 || Math.abs(mx) + Math.abs(my) * 1.3 > 4.4) return -1;
      if (mx === -1 && my === -1) return 4;
      if (mx + my <= -2) return 3;
      return mx + my >= 2 ? 1 : 2;
    }
    case 'nugget': {
      const r = Math.hypot(dx + (variant ? 0.4 : 0), dy) - (variant && dx > 0 && dy < 0 ? -0.5 : 0);
      if (r > 3.1) return -1;
      if (dx === -1 && dy === -2) return 4;
      if (dx + dy <= -2) return 3;
      return dx + dy >= 3 ? 1 : 2;
    }
    case 'band': {
      // a blocky piece of iron ore with rust-dark and bright layers
      if (ax > 3 || ay > 2 || ax + ay > 4) return -1;
      const layer = variant ? dy + (dx > 0 ? 1 : 0) : dy;
      if (dx === -2 && dy === -1) return 4;
      if (layer <= -2) return 3;
      if (layer === 0) return 1;
      return layer >= 2 ? 0 : 2;
    }
    default: {
      // a silver crystal: pointed at both ends, lit face on the left
      const sx = variant ? dx + Math.round(dy * 0.5) : dx;
      const half = Math.min(2, 3.6 - ay);
      if (ay > 3 || Math.abs(sx) > half) return -1;
      if (sx === -1 && dy === -1) return 4;
      if (dy >= 3) return 1;
      return sx < 0 ? 3 : sx === 0 ? 2 : 1;
    }
  }
}

/** A loose gem of this ore: one piece with a dark outline. */
export function gemSprite(look: OreLook, variant: number): Pix {
  const p = new Pix(9, 9);
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 9; x++) {
      const shade = gemShade(look.shape, variant, x - 4, y - 4);
      if (shade < 0) continue;
      const glint = shade === 4;
      p.set(x, y, glint ? look.glint : look.ramp[shade], 0.55 + shade * 0.1, glint ? look.glow : shade === 3 ? look.glow * 0.15 : 0);
    }
  }
  return p.outline(0x14111f);
}
