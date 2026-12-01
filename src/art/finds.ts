/**
 * How finds look inside the rock: a buried chest (Topsoil cache), a geode
 * with crystals showing through its crack (Stone), fossils (Fossil Beds:
 * ammonites in the upper half of the biome, bones in the lower half) and
 * glowing crystal clusters (Crystal Caves). Each is drawn into its tile by
 * the terrain baker, like an ore cluster; the outline of the tile stays.
 */
import { TILE } from '../config';
import { ihash } from './noise';
import { RAMPS, type Color } from './ramps';

/**
 * Kinds of find, as tile definitions name them. From milestone 6 also the
 * special tiles of the deep biomes that are opened by breaking them: rune
 * stones and relic chests (Ruins), lava pockets (Magma), the keystone of an
 * arch, and the rune locks of the Sealed Floor.
 */
export const Find = { None: 0, Cache: 1, Geode: 2, Fossil: 3, Crystal: 4, Rune: 5, Relic: 6, Lava: 7, Keystone: 8, Lock: 9 } as const;
export type FindKind = (typeof Find)[keyof typeof Find];

/** Result of the last successful `findAt()` call. */
export const findPix = { color: 0 as Color, height: 0, emissive: 0 };

function out(color: Color, height: number, emissive = 0): true {
  findPix.color = color;
  findPix.height = height;
  findPix.emissive = emissive;
  return true;
}

/** A chest, lid closed, brass bands and a lock that catches the light. */
function cache(lx: number, ly: number, h: number): boolean {
  const wood = RAMPS.chestWood;
  const brass = RAMPS.brass;
  const shift = h & 1 ? 1 : 0; // some lie a little lower in the ground
  const y = ly - shift;
  if (y < 4 || y > 12 || lx < 3 || lx > 12) return false;
  if (y === 4 && (lx < 4 || lx > 11)) return false;
  if (y <= 6) {
    // the lid: rounded on top, lighter where it faces up
    if (lx === 3 || lx === 12) return out(brass[2], 0.8);
    return out(y === 4 ? wood[4] : y === 5 ? wood[3] : wood[2], 0.75);
  }
  if (y === 7) return out(wood[0], 0.4); // the gap under the lid
  if (y === 12) return out(wood[0], 0.35);
  if (lx === 3 || lx === 12) return out(brass[y === 8 ? 3 : 2], 0.85);
  // the lock, bright enough to read as treasure
  if ((lx === 7 || lx === 8) && (y === 8 || y === 9)) return out(y === 8 ? brass[5] : brass[4], 0.9, 0.35);
  return out(y === 10 ? wood[1] : wood[(lx + y) % 3 === 0 ? 3 : 2], 0.7);
}

/** A rough round nodule with a crack, crystals glinting inside it. */
function geode(lx: number, ly: number, h: number): boolean {
  const dx = lx + 0.5 - 8;
  const dy = ly + 0.5 - 8.5;
  const d = Math.hypot(dx / 5.6, dy / 4.7);
  if (d > 1) return false;
  // the crack runs across, a little jagged
  const crackY = (lx - 8) * 0.45 + ((ihash(lx, 1, h) & 1) ? 0.5 : -0.5);
  const off = dy - crackY;
  if (Math.abs(off) < 0.7 && d < 0.85) {
    const ramp = h & 2 ? RAMPS.crystalCyan : RAMPS.crystalMagenta;
    return out(ramp[(lx & 1) === 0 ? 4 : 3], 0.6, 0.6);
  }
  if (Math.abs(off) < 1.4 && d < 0.85) return out(RAMPS.geode[0], 0.35);
  const shell = RAMPS.geode;
  if (d > 0.84) return out(shell[1], 0.55);
  const lit = -dx - dy > 2 ? 3 : -dx - dy < -3 ? 1 : 2;
  return out(shell[(ihash(lx >> 1, ly >> 1, h) & 3) === 0 ? lit + 1 : lit], 0.75);
}

/** An ammonite: a coiled shell with its ribs. */
function ammonite(lx: number, ly: number, h: number): boolean {
  const dx = lx + 0.5 - 8;
  const dy = ly + 0.5 - 8.5;
  const r = Math.hypot(dx, dy);
  if (r > 5.6) return false;
  const bone = RAMPS.bone;
  const turn = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) + (h & 1 ? 0.5 : 0);
  const coil = (r / 2.1 - turn) % 1;
  const groove = (coil + 1) % 1 < 0.28;
  if (r > 4.9) return out(bone[1], 0.6);
  if (groove) return out(bone[1], 0.45);
  // ribs across the coil
  const rib = Math.floor(turn * 14 + r) % 2 === 0;
  return out(bone[dx + dy < -2 ? 4 : rib ? 3 : 2], 0.8);
}

/** A long bone with a knob at each end. */
function bone(lx: number, ly: number, h: number): boolean {
  const flip = h & 1 ? -1 : 1;
  // along a diagonal from (3.5, 12) to (12.5, 4)
  const ax = 3.5;
  const ay = flip > 0 ? 12 : 4.5;
  const bx = 12.5;
  const by = flip > 0 ? 4.5 : 12;
  const px = lx + 0.5;
  const py = ly + 0.5;
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  const shaft = Math.hypot(px - cx, py - cy);
  const knobA = Math.min(Math.hypot(px - ax - 0.8, py - ay), Math.hypot(px - ax, py - ay + 1.4 * flip));
  const knobB = Math.min(Math.hypot(px - bx + 0.8, py - by), Math.hypot(px - bx, py - by - 1.4 * flip));
  const knob = Math.min(knobA, knobB);
  const inside = shaft < 1.3 || knob < 1.7;
  if (!inside) return false;
  const edge = shaft >= 0.9 && knob >= 1.2;
  const pal = RAMPS.bone;
  if (edge) return out(pal[1], 0.55);
  return out(pal[py - cy < 0 || knob < 1 ? 4 : 3], 0.82);
}

/** Crystals growing out of the rock in a fan, glowing from inside. */
function crystal(lx: number, ly: number, h: number): boolean {
  const ramp = h & 1 ? RAMPS.crystalMagenta : RAMPS.crystalCyan;
  const bx = 7.5 + ((h >>> 2) & 3) - 1.5;
  const by = 13.5;
  const n = 3 + ((h >>> 4) & 1);
  const px = lx + 0.5;
  const py = ly + 0.5;
  for (let k = 0; k < n; k++) {
    const a = -0.62 + (1.24 * k) / (n - 1) + ((((h >>> (6 + k * 3)) & 7) - 3.5) * 0.04);
    const len = 6 + ((h >>> (12 + k * 2)) & 3) + (k === Math.floor(n / 2) ? 3 : 0);
    const ux = Math.sin(a);
    const uy = -Math.cos(a);
    const along = (px - bx) * ux + (py - by) * uy;
    const across = -(px - bx) * uy + (py - by) * ux;
    if (along < 0 || along > len) continue;
    const half = along > len - 2 ? (len - along) * 0.75 : 1.35;
    if (Math.abs(across) > half) continue;
    if (Math.abs(across) > half - 0.6) return out(ramp[1], 0.7, 0.3);
    const tip = along > len - 2.5;
    return out(tip ? ramp[5] : across < 0 ? ramp[4] : ramp[2], 0.9, tip ? 1 : across < 0 ? 0.8 : 0.45);
  }
  return false;
}

/** The four rune glyphs, 5x5, carved into rune stones and locks. */
const GLYPHS = [
  ['..#..', '.###.', '#.#.#', '..#..', '..#..'],
  ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  ['.###.', '#...#', '#.#.#', '#...#', '.###.'],
  ['#.#.#', '#.#.#', '#####', '..#..', '.###.'],
];

/** A carved stone tablet with a rune that glows green. */
function runeStone(lx: number, ly: number, h: number): boolean {
  if (lx < 3 || lx > 12 || ly < 2 || ly > 13) return false;
  if ((lx === 3 || lx === 12) && (ly === 2 || ly === 13)) return false;
  const stone = RAMPS.masonry;
  const glyph = GLYPHS[h & 3];
  const gx = lx - 5;
  const gy = ly - 5;
  if (gx >= 0 && gx < 5 && gy >= 0 && gy < 5 && glyph[gy][gx] === '#') return out(RAMPS.rune[(gx + gy) % 3 === 0 ? 5 : 4], 0.45, 1);
  if (lx === 3 || lx === 12 || ly === 2 || ly === 13) return out(stone[1], 0.55);
  return out(stone[ly < 5 ? 4 : 3], 0.7);
}

/** A relic chest from the Ruins: stone-teal, gold trim, a gem in its lock. */
function relic(lx: number, ly: number, h: number): boolean {
  const y = ly - (h & 1);
  if (y < 4 || y > 12 || lx < 2 || lx > 13) return false;
  if (y === 4 && (lx < 3 || lx > 12)) return false;
  const body = RAMPS.ruin;
  const gold = RAMPS.brass;
  // the brass catches what little light there is: a relic should be found
  if (y === 4 || lx === 2 || lx === 13 || y === 12) return out(gold[y === 4 ? 4 : 3], 0.8, y === 4 ? 0.5 : 0.25);
  if (y === 7) return out(gold[2], 0.7, 0.2);
  if ((lx === 7 || lx === 8) && (y === 8 || y === 9)) return out(RAMPS.rune[y === 8 ? 5 : 4], 0.9, 0.8);
  return out(body[y < 7 ? 5 : (lx + y) % 4 === 0 ? 4 : 3], 0.72);
}

/** The keystone at the top of an arch: a wedge of dressed stone with a gold rim. */
function keystone(lx: number, ly: number): boolean {
  if (ly < 1 || ly > 14) return false;
  const half = 7 - (ly - 1) * 0.28;
  const dx = Math.abs(lx + 0.5 - 8);
  if (dx > half) return false;
  const gold = RAMPS.brass;
  const stone = RAMPS.masonry;
  if (dx > half - 1 || ly === 1 || ly === 14) return out(gold[ly === 1 ? 4 : 3], 0.8);
  // a carved mark in the middle
  if (lx >= 7 && lx <= 8 && ly >= 5 && ly <= 10) return out(stone[1], 0.4);
  return out(stone[ly < 6 ? 5 : 4], 0.75);
}

/** A rune lock of the Sealed Floor: a stone disc with a ring of glowing runes. */
function lock(lx: number, ly: number, h: number): boolean {
  const dx = lx + 0.5 - 8;
  const dy = ly + 0.5 - 8;
  const r = Math.hypot(dx, dy);
  if (r > 7.4) return false;
  const stone = RAMPS.masonry;
  if (r > 6.6) return out(stone[1], 0.55);
  if (r > 4.6) {
    // the ring: marks of light all around
    const mark = (Math.floor((Math.atan2(dy, dx) + Math.PI) * 2.6 + (h & 3)) & 1) === 0;
    return mark ? out(RAMPS.rune[4], 0.5, 1) : out(stone[2], 0.6);
  }
  // the keyhole
  if (Math.abs(dx) < 1 && dy > -2.5 && dy < 2.5) return out(RAMPS.rune[1], 0.3, 0.5);
  return out(stone[dx + dy < 0 ? 5 : 4], 0.78);
}

/**
 * Is pixel (lx, ly) of the find at (col, row) part of its picture? Fills
 * `findPix` when it is. The same tile always looks the same.
 */
export function findAt(kind: number, seed: number, col: number, row: number, lx: number, ly: number): boolean {
  if (lx < 0 || ly < 0 || lx >= TILE || ly >= TILE) return false;
  const h = ihash(col, row, seed + 911);
  switch (kind) {
    case Find.Cache:
      return cache(lx, ly, h);
    case Find.Geode:
      return geode(lx, ly, h);
    case Find.Fossil:
      return fossilShape(row) === 'ammonite' ? ammonite(lx, ly, h) : bone(lx, ly, h);
    case Find.Crystal:
      return crystal(lx, ly, h);
    case Find.Rune:
      return runeStone(lx, ly, h);
    case Find.Relic:
      return relic(lx, ly, h);
    // a lava pocket is drawn by its material (art/materials.ts lavaCrust), so neighbors read as one pool
    case Find.Lava:
      return false;
    case Find.Keystone:
      return keystone(lx, ly);
    case Find.Lock:
      return lock(lx, ly, h);
    default:
      return false;
  }
}

/** Is the crystal cluster at this cell a magenta one (else cyan)? Its light and shards follow its color. */
export function crystalIsMagenta(seed: number, col: number, row: number): boolean {
  return (ihash(col, row, seed + 911) & 1) === 1;
}

/** Fossils in the upper half of the Fossil Beds are shells from the sea floor; below lie the bones. */
export function fossilShape(row: number): 'ammonite' | 'bone' {
  return row % 100 < 50 ? 'ammonite' : 'bone';
}
