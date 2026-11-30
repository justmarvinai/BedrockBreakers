/**
 * How ore looks: clusters set into the host rock (baked by the terrain
 * baker) and the loose gems that fall out. One shape function per ore, so
 * ores differ by silhouette as well as by color:
 *   chunk  angular lumps (coal)        nugget  round blobs (copper)
 *   band   flat lenses (iron)          shard   thin crystals (silver)
 *   drop   teardrops (amber)           flake   flat wavy flakes (gold)
 *   prism  hexagonal columns (amethyst) facet  cut stones (sapphire)
 */
import { ihash } from './noise';
import { Pix } from './pix';
import type { Color } from './ramps';

export type OreShape =
  | 'chunk'
  | 'nugget'
  | 'band'
  | 'shard'
  | 'drop'
  | 'flake'
  | 'prism'
  | 'facet'
  | 'blade'
  | 'brilliant'
  | 'pebble'
  | 'sun'
  | 'orb'
  | 'star';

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
  // amber: honey-colored teardrops, lighter in the core where the light goes through
  { id: 5, shape: 'drop', ramp: [0x4a1a0c, 0x9a4810, 0xe39022, 0xffcf66], glint: 0xfff3c0, glow: 0.55, light: [1.0, 0.62, 0.22] },
  // gold: thin, bright, wavy flakes
  { id: 6, shape: 'flake', ramp: [0x4a3008, 0xa8780e, 0xeec230, 0xfff28e], glint: 0xffffff, glow: 0.9, light: [1.0, 0.86, 0.4] },
  // amethyst: violet hexagonal columns
  { id: 7, shape: 'prism', ramp: [0x241038, 0x55288a, 0x9758d2, 0xd8b0ff], glint: 0xfff0ff, glow: 0.65, light: [0.74, 0.46, 1.0] },
  // sapphire: deep blue stones with cut facets
  { id: 8, shape: 'facet', ramp: [0x0a123e, 0x1a3a9a, 0x3a7ce2, 0xa4d0ff], glint: 0xffffff, glow: 1, light: [0.35, 0.62, 1.0] },
  // obsidian: black glass blades with a violet sheen
  { id: 9, shape: 'blade', ramp: [0x0c0a18, 0x2c2250, 0x5a489a, 0xaa98ec], glint: 0xf0e8ff, glow: 0.55, light: [0.62, 0.52, 1.0] },
  // ruby: round cut stones, deep red with a bright table
  { id: 10, shape: 'brilliant', ramp: [0x3a0610, 0x8a0e24, 0xd82848, 0xff8098], glint: 0xffe8ee, glow: 1, light: [1.0, 0.3, 0.4] },
  // jade: smooth green pebbles with a soft sheen
  { id: 11, shape: 'pebble', ramp: [0x0a2a1a, 0x1a5a34, 0x34945a, 0x7ad49a], glint: 0xe6fff0, glow: 0.5, light: [0.4, 1.0, 0.6] },
  // sun gold: nuggets with rays, bright as the sun
  { id: 12, shape: 'sun', ramp: [0x5a3404, 0xb87a08, 0xf4c020, 0xfff07a], glint: 0xffffff, glow: 1, light: [1.0, 0.85, 0.35] },
  // core ore: glowing pink orbs
  { id: 13, shape: 'orb', ramp: [0x3a0a2a, 0x8a1a5a, 0xe0408a, 0xff9ac8], glint: 0xffffff, glow: 1, light: [1.0, 0.4, 0.75] },
  // star diamond: four-pointed white stars
  { id: 14, shape: 'star', ramp: [0x2a2a4a, 0x7a7ab8, 0xd0d8ff, 0xffffff], glint: 0xffffff, glow: 1, light: [0.85, 0.9, 1.0] },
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
    case 'drop': {
      // narrow at the top, round at the bottom; the light shines through its core
      const t = dy / size;
      const w = t < 0 ? 1 + t * 0.7 : 1;
      d = Math.hypot(dx / (w * size * 0.95), dy / (size * 1.15));
      face = d > 0.8 ? 0 : d < 0.42 ? 3 : dx < 0 ? 2 : 1;
      glint = Math.abs(dx + size * 0.3) < 0.55 && Math.abs(dy - size * 0.05) < 0.55;
      break;
    }
    case 'flake': {
      const a = SHARD_ANGLES[bits & 3] * 0.5;
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const across = -dx * Math.sin(a) + dy * Math.cos(a) + Math.sin(along * 1.3 + bits) * 0.6;
      d = Math.max(Math.abs(along) / (size * 1.45), Math.abs(across) / 1.15);
      face = d > 0.78 ? 0 : across < -0.2 ? 3 : 2;
      glint = Math.abs(across + 0.4) < 0.5 && Math.abs(along + size * 0.4) < 0.6;
      break;
    }
    case 'prism': {
      // a hexagonal column: straight sides, pointed ends
      const a = SHARD_ANGLES[bits & 3] + 1.2;
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const across = -dx * Math.sin(a) + dy * Math.cos(a);
      d = Math.max(Math.abs(across) / 1.55, (Math.abs(along) + Math.abs(across) * 0.55) / (size * 1.55));
      face = d > 0.8 ? 0 : across < -0.45 ? 3 : across > 0.45 ? 1 : 2;
      glint = across < -0.45 && Math.abs(along + size * 0.45) < 0.6;
      break;
    }
    case 'facet': {
      // a cut stone: an octagon with a flat table in the middle
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      d = Math.max((ax + ay) / (size * 1.35), Math.max(ax, ay) / size);
      face = d > 0.82 ? 0 : ax + ay < size * 0.45 ? 3 : dx < 0 && dy < 0 ? 3 : dx > 0 && dy > 0 ? 1 : 2;
      glint = Math.abs(dx + size * 0.2) < 0.55 && Math.abs(dy + size * 0.2) < 0.55;
      break;
    }
    case 'blade': {
      // a long, thin, sharp blade of glass, one side catching the light
      const a = SHARD_ANGLES[bits & 3] + 0.4;
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const across = -dx * Math.sin(a) + dy * Math.cos(a);
      const t = Math.abs(along) / (size * 1.9);
      if (t >= 1) return false;
      d = Math.abs(across) / (1.4 * (1 - t * 0.85));
      face = d > 0.72 ? 0 : across < 0 ? 3 : 1;
      glint = across < 0 && d < 0.6 && Math.abs(along + size * 0.6) < 0.7;
      break;
    }
    case 'brilliant': {
      // a round cut stone: a ring of facets around a bright table
      const r = Math.hypot(dx, dy);
      d = r / (size * 1.05);
      const sector = Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 4)) & 1;
      face = d > 0.8 ? 0 : d < 0.38 ? 3 : sector ? 2 : 1;
      glint = Math.abs(dx + size * 0.3) < 0.55 && Math.abs(dy + size * 0.3) < 0.55;
      break;
    }
    case 'pebble': {
      // a smooth oval, soft light on its upper left
      d = Math.hypot(dx / (size * 1.25), dy / (size * 0.85));
      face = d > 0.82 ? 0 : dx + dy < -size * 0.4 ? 3 : dx + dy > size * 0.6 ? 1 : 2;
      glint = Math.abs(dx + size * 0.45) < 0.55 && Math.abs(dy + size * 0.3) < 0.55;
      break;
    }
    case 'sun': {
      // a nugget with short rays all around
      const a = Math.atan2(dy, dx) + (bits & 7) * 0.3;
      const ray = Math.cos(a * 6) > 0.55 ? 1.35 : 0.82;
      d = Math.hypot(dx, dy) / (size * ray);
      face = d > 0.8 ? 0 : Math.hypot(dx, dy) < size * 0.45 ? 3 : dx + dy < 0 ? 2 : 1;
      glint = Math.abs(dx + size * 0.25) < 0.55 && Math.abs(dy + size * 0.25) < 0.55;
      break;
    }
    case 'orb': {
      // a glowing sphere, brightest at its heart
      const r = Math.hypot(dx, dy);
      d = r / size;
      face = d > 0.82 ? 0 : d < 0.4 ? 3 : dx + dy < 0 ? 2 : 1;
      glint = Math.abs(dx + size * 0.35) < 0.55 && Math.abs(dy + size * 0.35) < 0.55;
      break;
    }
    case 'star': {
      // a four-pointed star: two crossed diamonds
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      d = Math.min((ax + ay * 2.4) / (size * 1.7), (ax * 2.4 + ay) / (size * 1.7));
      face = d > 0.78 ? 0 : ax + ay < size * 0.35 ? 3 : dx < 0 || dy < 0 ? 2 : 1;
      glint = ax < 0.6 && ay < 0.6;
      break;
    }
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
    case 'drop': {
      // amber: a teardrop, point up, with a light core
      const half = [0, 1, 1, 2, 2, 2, 1][dy + 3];
      if (ay > 3 || ax > half) return -1;
      if (dx === -1 && dy === 0) return 4;
      if (ax <= 1 && dy >= 0 && dy <= 1) return 3;
      return ax === half || dy === 3 ? 1 : 2;
    }
    case 'flake': {
      // gold: a flat flake with ragged edges, bright in the middle
      const fx = variant ? -dx : dx;
      const rows = [
        [-1, 2],
        [-2, 2],
        [-3, 1],
        [-2, 2],
        [-1, 0],
      ];
      if (ay > 2 || fx < rows[dy + 2][0] || fx > rows[dy + 2][1]) return -1;
      if (fx === -1 && dy === -1) return 4;
      return fx + dy <= -1 ? 3 : fx + dy >= 2 ? 1 : 2;
    }
    case 'prism': {
      // amethyst: a hexagonal column, slightly tilted, pointed top
      const px = variant ? dx - (dy < 0 ? 1 : 0) : dx;
      if (ay > 3 || Math.abs(px) > 1 || (dy === -3 && px !== 0)) return -1;
      if (px === -1 && dy === -1) return 4;
      return px < 0 ? 3 : px === 0 ? 2 : 1;
    }
    case 'facet': {
      // sapphire: a cut stone, flat table on top, pointed below
      const half = [0, 2, 3, 3, 2, 1, 0][dy + 3];
      if (dy === -3 || ay > 3 || ax > half) return -1;
      if (dx === -1 && dy === -1) return 4;
      if (dy <= 0) return dx < 0 ? 3 : dx === 0 ? 3 : 2;
      return dx < 0 ? 2 : 1;
    }
    case 'blade': {
      // obsidian: a sharp diagonal blade
      const along = variant ? dx + dy : dx - dy;
      const off = variant ? dx - dy : dx + dy;
      if (Math.abs(along) > 6 || Math.abs(off) > 1 || (Math.abs(along) >= 5 && off !== 0)) return -1;
      if (along === -2 && off === -1) return 4;
      return off < 0 ? 3 : off === 0 ? 2 : 1;
    }
    case 'brilliant': {
      // ruby: a round cut stone with a bright table
      const r = Math.hypot(dx, dy);
      if (r > 3.2) return -1;
      if (dx === -1 && dy === -1) return 4;
      if (r < 1.3) return 3;
      return Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 4)) & 1 ? 2 : 1;
    }
    case 'pebble': {
      // jade: a smooth oval
      const px = variant ? dy : dx;
      const py = variant ? dx : dy;
      if ((px / 3.4) ** 2 + (py / 2.4) ** 2 > 1) return -1;
      if (px === -1 && py === -1) return 4;
      return px + py < -1 ? 3 : px + py > 2 ? 1 : 2;
    }
    case 'sun': {
      // sun gold: a round nugget with rays
      const core = Math.hypot(dx, dy) <= 2.2;
      const ray = (dx === 0 && ay <= 3) || (dy === 0 && ax <= 3) || (variant ? ax === ay && ax <= 3 : false);
      if (!core && !ray) return -1;
      if (dx === -1 && dy === -1) return 4;
      if (!core) return 2;
      return dx + dy < 0 ? 3 : dx + dy > 1 ? 1 : 2;
    }
    case 'orb': {
      // core ore: a glowing ball
      const r = Math.hypot(dx, dy);
      if (r > 3.1) return -1;
      if ((dx === -1 && dy === -1) || r < 0.8) return 4;
      if (r < 1.6) return 3;
      return dx + dy < 0 ? 2 : 1;
    }
    case 'star': {
      // star diamond: a four-pointed star
      const inside = (dx === 0 && ay <= 3) || (dy === 0 && ax <= 3) || (ax <= 1 && ay <= 1);
      if (!inside) return -1;
      if (dx === 0 && dy === 0) return 4;
      if (ax <= 1 && ay <= 1) return 3;
      return dx < 0 || dy < 0 ? 2 : 1;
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
