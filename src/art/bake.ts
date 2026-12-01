/**
 * Terrain baker: turns tiles into pixels.
 *
 * For any rectangle of world pixels it produces the four channels the
 * renderer needs (see RENDERING.md):
 *   color   RGBA  albedo; alpha 0 = nothing here (open sky)
 *   aux     R,G   normal x,y (from the height field)
 *           B     emissive amount
 *           A     occluder (255 = blocks light)
 *
 * Tiles are logical squares, but nothing is drawn square: edges toward open
 * space are eroded by noise, outlined, bevelled in the height field, and the
 * back wall gets contact shadows. Pure CPU code with no DOM, so it is unit
 * tested and can run anywhere.
 */
import { TILE } from '../config';
import { Mat, isSlabMat, matRamp, material, pick, sample, wallRamp, type MatId } from './materials';
import { ihash, rnd, smoothstep, vnoise } from './noise';
import { findAt, findPix } from './finds';
import { oreAt, orePix, type OreLook } from './ore';
import { RAMPS, blue, green, red } from './ramps';

export interface BakeSource {
  seed: number;
  /** Is this cell solid ground? Must answer for every cell, also outside the shaft. */
  solid(col: number, row: number): boolean;
  /** Material of the ground at a cell (also outside the shaft). */
  ground(col: number, row: number): MatId;
  /** Back-wall material for a row (decided by the biome). */
  wall(row: number): MatId;
  /** The ore embedded in a solid cell, or null. */
  ore(col: number, row: number): OreLook | null;
  /** The find in a solid cell (art/finds.ts `Find`), or 0. */
  find(col: number, row: number): number;
  /** How cracked a slab cell is: 0 = whole, 1..4 = the damage levels of a fight. */
  slabCrack(col: number, row: number): number;
  /** The columns whose face toward the shaft is steel casing: left, right (one further in with Narrow Shaft). */
  readonly casing: readonly [number, number];
}

const NORMAL_STRENGTH = 2.6;
const CASING_W = 5;

// result of pixel()
let pr = 0;
let pg = 0;
let pb = 0;
let pa = 0;
let ph = 0;
let pe = 0;
let pocc = 0;

function put(color: number, height: number, occ: number): void {
  pr = red(color);
  pg = green(color);
  pb = blue(color);
  pa = 255;
  ph = height;
  pe = 0;
  pocc = occ;
}

/** Grass blades and flowers standing on the surface (the row above ground). */
function surfaceDecor(src: BakeSource, wx: number, c: number, r: number, lx: number, ly: number): void {
  pa = 0;
  ph = 0;
  pe = 0;
  pocc = 0;
  if (r !== -1 || !src.solid(c, 0)) return;
  // the shaft casing pokes out of the ground as a collar
  if ((c === src.casing[0] && lx >= TILE - CASING_W) || (c === src.casing[1] && lx < CASING_W)) {
    if (ly >= TILE - 5) {
      const top = ly === TILE - 5;
      put(RAMPS.steel[top ? 4 : ly === TILE - 1 ? 1 : 3], 0.9, 1);
    }
    return;
  }
  const up = TILE - ly; // pixels above the ground line, 1 = touching it
  const seed = src.seed;
  // flowers: at most one per tile, on about a third of the tiles
  const fh = ihash(c, 7, seed + 63);
  if (fh % 3 === 0) {
    const fx = 3 + ((fh >>> 4) % 10);
    const stem = 4 + ((fh >>> 9) % 4);
    const dx = lx - fx;
    if (dx === 0 && up <= stem) {
      put(RAMPS.grass[2], 0.6, 0);
      return;
    }
    const dy = up - (stem + 1);
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && Math.abs(dx) + Math.abs(dy) < 2) {
      const petals = [0xfff3c4, 0xffd66b, 0xff9fb8, 0xbfe4ff][(fh >>> 14) & 3];
      put(dx === 0 && dy === 0 ? 0xffb02e : petals, 0.7, 0);
      return;
    }
  }
  const tall = Math.floor(vnoise(wx * 0.45, 3, seed + 61) * 4.5 + rnd(wx, 0, seed + 62) * 3.2);
  if (up <= tall) {
    put(RAMPS.grass[up >= tall ? 4 : up >= tall - 2 ? 3 : 2], 0.6, 0);
  }
}

/** Evaluates one world pixel into the module-level result. */
function pixel(src: BakeSource, wx: number, wy: number): void {
  const T = TILE;
  const c = Math.floor(wx / T);
  const r = Math.floor(wy / T);
  const lx = wx - c * T;
  const ly = wy - r * T;
  if (r < 0) {
    surfaceDecor(src, wx, c, r, lx, ly);
    return;
  }
  const seed = src.seed;
  const solid = src.solid(c, r);

  // ---- distance to the nearest cell of the other kind (solid <-> open)
  const n = (r > 0 ? src.solid(c, r - 1) : false) !== solid;
  const s = src.solid(c, r + 1) !== solid;
  const w = src.solid(c - 1, r) !== solid;
  const e = src.solid(c + 1, r) !== solid;
  let d = 99;
  let sky = false;
  if (n) {
    d = ly + 0.5;
    sky = r === 0;
  }
  if (s && T - ly - 0.5 < d) {
    d = T - ly - 0.5;
    sky = false;
  }
  if (w && lx + 0.5 < d) {
    d = lx + 0.5;
    sky = false;
  }
  if (e && T - lx - 0.5 < d) {
    d = T - lx - 0.5;
    sky = false;
  }
  if (d > 6) {
    // diagonal neighbors only matter near a corner
    const up = r > 0;
    if (!n && !w && (up ? src.solid(c - 1, r - 1) : false) !== solid) d = Math.min(d, Math.hypot(lx + 0.5, ly + 0.5));
    if (!n && !e && (up ? src.solid(c + 1, r - 1) : false) !== solid) d = Math.min(d, Math.hypot(T - lx - 0.5, ly + 0.5));
    if (!s && !w && src.solid(c - 1, r + 1) !== solid) d = Math.min(d, Math.hypot(lx + 0.5, T - ly - 0.5));
    if (!s && !e && src.solid(c + 1, r + 1) !== solid) d = Math.min(d, Math.hypot(T - lx - 0.5, T - ly - 0.5));
  }

  const jitter = (vnoise(wx * 0.37, wy * 0.37, seed + 50) - 0.5) * 3.2 + (vnoise(wx * 0.11, wy * 0.11, seed + 51) - 0.5) * 2.6;

  if (solid) {
    // steel casing on the shaft's side walls
    const casing = (c === src.casing[0] && lx >= T - CASING_W) || (c === src.casing[1] && lx < CASING_W);
    if (casing) {
      const k = c === src.casing[0] ? T - 1 - lx : lx; // 0 = face toward the shaft
      const rivet = (wy & 15) >= 6 && (wy & 15) <= 7 && k >= 2 && k <= 3;
      const seam = (wy & 31) === 0;
      const shade = seam ? 1 : rivet ? 5 : [1, 4, 3, 2, 0][k];
      put(RAMPS.steel[shade], seam ? 0.3 : rivet ? 1 : [0.5, 0.9, 0.85, 0.7, 0.4][k], 1);
      return;
    }

    const edge = d + jitter;
    if (edge < 1 && !(sky && ly < 1)) {
      if (sky) {
        pa = 0; // eroded top of the ground line: open sky
        ph = 0;
        pe = 0;
        pocc = 0;
        return;
      }
      wallPixel(src, wx, wy, r, 1 - edge, ly, true);
      return;
    }

    // material comes from a jittered cell so soil / rock seams are not ruled lines
    const jc = Math.floor((wx + jitter * 1.6) / T);
    const jr = Math.floor((wy + jitter * 1.2) / T);
    const id = src.solid(jc, jr) ? src.ground(jc, jr) : src.ground(c, r);
    material(id, wx, wy, seed, false);
    let color = sample.color;
    let h = sample.height;

    if (r === 0) {
      // grass cap on the surface row
      const depth = 4.2 + vnoise(wx * 0.3, 7, seed + 60) * 3.4 + (ihash(wx, 1, seed + 64) & 1);
      if (ly < depth) {
        const shade = ly < 1 ? 4 : ly < 2.5 ? 3 : ly > depth - 1.5 ? 1 : 2;
        const fleck = rnd(wx, wy, seed + 65);
        color = RAMPS.grass[fleck < 0.12 ? shade - 1 : fleck > 0.93 ? shade + 1 : shade];
        h = 0.75 - ly * 0.04;
        put(color, h, 1);
        return;
      }
    }

    // finds and ore clusters sit inside the tile's outline and stand proud of the rock
    if (edge >= 2.6 || sky) {
      const kind = src.find(c, r);
      if (kind && findAt(kind, seed, c, r, lx, ly)) {
        put(findPix.color, findPix.height, 1);
        pe = findPix.emissive;
        return;
      }
      const look = src.ore(c, r);
      if (look && oreAt(look, seed, c, r, lx, ly)) {
        put(orePix.color, orePix.height, 1);
        pe = orePix.emissive;
        return;
      }
    }

    if (edge < 2.2 && !sky) {
      // outline in the material's own darkest shades
      color = matRamp(id)[edge < 1.6 ? 0 : 1];
      h *= 0.3;
    } else if (edge < 3.4 && !sky) {
      h *= 0.8;
    } else if (isSlabMat(id)) {
      // a slab is one plate: a pale lip along its top, a dark seam along its bottom
      const lip = !isSlabMat(src.ground(c, r - 1)) && ly < 2;
      const seam = !isSlabMat(src.ground(c, r + 1)) && ly >= TILE - 2;
      if (lip) {
        color = matRamp(id)[Math.min(matRamp(id).length - 1, ly === 0 ? 5 : 4)];
        h = 0.85;
      } else if (seam) {
        color = matRamp(id)[ly === TILE - 1 ? 0 : 1];
        h = 0.2;
      }
      const level = src.slabCrack(c, r);
      if (level > 0 && slabCrackAt(wx, wy, level, seed)) {
        if (id === Mat.Mirror) {
          // cracked glass shows pale, and catches a little light of its own
          color = matRamp(id)[6];
          h = 0.3;
          put(color, h * (0.45 + 0.55 * smoothstep(1, 6.5, edge)), 1);
          pe = 0.3;
          return;
        }
        color = matRamp(id)[0];
        h = 0.04;
      } else if (level > 0 && id !== Mat.Mirror && (slabCrackAt(wx - 1, wy, level, seed) || slabCrackAt(wx, wy - 1, level, seed))) {
        // the far lip of a crack catches the light: a dark line alone gets lost in a speckled stone
        const ramp = matRamp(id);
        color = ramp[ramp.length - 2];
        h = 0.7;
      }
    }
    // bevel: the surface drops toward open space, so faces catch light from the cavity
    h *= 0.45 + 0.55 * smoothstep(1, 6.5, edge);
    const glow = edge < 2.2 && !sky ? 0 : sample.emissive;
    put(color, h, 1);
    pe = glow;
    return;
  }

  wallPixel(src, wx, wy, r, Math.max(0, 1 - d / 5.5), ly, false);
}

/** Each damage level of a slab adds a family of long cracks: its slope and how far apart its cracks run. */
const CRACK_SLOPES = [0.25, -0.5, 0.8, -1.1];
const CRACK_SPACING = [53, 61, 47, 67];

/** How far a crack wanders from its straight line, at most (pixels). */
const CRACK_WANDER = 4.8;

/** Where crack `n` of family `k` crosses pixel row `wy`, before it wanders. */
function crackBase(n: number, k: number, wy: number): number {
  return (n + 0.5) * CRACK_SPACING[k] - wy * CRACK_SLOPES[k] + k * 19;
}

/** Where crack `n` of family `k` crosses pixel row `wy` (cracks run through the plate's thickness, jagged). */
function crackX(n: number, k: number, wy: number, seed: number): number {
  const wob = (vnoise(wy / 5, n * 5.3 + k * 31, seed + 301) - 0.5) * 7 + (vnoise(wy / 1.7, n * 9.1 + k * 17, seed + 311) - 0.5) * 2.4;
  return crackBase(n, k, wy) + wob;
}

/**
 * Is world pixel (wx, wy) on one of the cracks of a slab at damage level
 * 1..4? Cracks are lines across tile borders, so the plate reads as one
 * piece that is breaking, not as tiles that are. Older cracks widen as new
 * ones appear.
 */
function slabCrackAt(wx: number, wy: number, level: number, seed: number): boolean {
  const px = wx + 0.5;
  for (let k = 0; k < Math.min(4, level); k++) {
    const n0 = Math.floor((px + wy * CRACK_SLOPES[k] - k * 19) / CRACK_SPACING[k]);
    const half = 0.5 + (level - 1 - k) * 0.35;
    for (let n = n0 - 1; n <= n0 + 1; n++) {
      // most pixels are nowhere near a crack: skip the noise for them (this bake runs in the middle of a fight)
      if (Math.abs(px - crackBase(n, k, wy)) > CRACK_WANDER + Math.abs(CRACK_SLOPES[k]) + half + 1) continue;
      // drawn between where it crosses this row and the next, so a steep jag stays one line
      const a = crackX(n, k, wy, seed);
      const b = crackX(n, k, wy + 1, seed);
      if (px < Math.min(a, b) - half || px > Math.max(a, b) + half) continue;
      // a crack comes in lengths, not one straight cut through the whole plate
      if (vnoise(n * 3.7 + k * 13, wy / 13, seed + 331) > 0.3) return true;
    }
  }
  return false;
}

/** A pixel of the back wall, darkened by how close it is to solid rock. */
function wallPixel(src: BakeSource, wx: number, wy: number, r: number, contact: number, ly: number, carved: boolean): void {
  material(src.wall(r), wx, wy, src.seed, true);
  let color = sample.color;
  // contact shadow: stronger right under a ceiling
  let ao = contact;
  if (!carved && r > 0 && src.solid(Math.floor(wx / TILE), r - 1)) ao = Math.max(ao, 1 - (ly + 0.5) / 8);
  if (ao > 0.05) {
    const ramp = wallRamp(src.wall(r));
    color = pick(ramp, 0.5 - ao * 0.55, wx, wy, 0.18);
  }
  put(color, sample.height, 0);
}

/**
 * Bakes rectangles of the world into pixel buffers. The returned views are
 * scratch memory, valid until the next `bake()` call.
 */
export class TerrainBaker {
  private color = new Uint8Array(0);
  private aux = new Uint8Array(0);
  private height = new Float32Array(0);
  private occ = new Uint8Array(0);

  constructor(private readonly src: BakeSource) {}

  bake(wx0: number, wy0: number, w: number, h: number): { color: Uint8Array; aux: Uint8Array } {
    const n = w * h * 4;
    if (this.color.length < n) {
      this.color = new Uint8Array(n);
      this.aux = new Uint8Array(n);
    }
    const pw = w + 2;
    const phh = h + 2;
    if (this.height.length < pw * phh) {
      this.height = new Float32Array(pw * phh);
      this.occ = new Uint8Array(pw * phh);
    }
    const { color, aux, height, occ, src } = this;

    // pass 1: color, height and occluder for the rectangle plus a 1 px border
    for (let y = -1; y <= h; y++) {
      const wy = wy0 + y;
      for (let x = -1; x <= w; x++) {
        pixel(src, wx0 + x, wy);
        const hi = (y + 1) * pw + (x + 1);
        height[hi] = ph;
        occ[hi] = pocc;
        if (x >= 0 && y >= 0 && x < w && y < h) {
          const o = (y * w + x) * 4;
          color[o] = pr;
          color[o + 1] = pg;
          color[o + 2] = pb;
          color[o + 3] = pa;
          aux[o + 2] = pe * 255;
          aux[o + 3] = pocc * 255;
        }
      }
    }

    // pass 2: normals from the height field
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const hi = (y + 1) * pw + (x + 1);
        const me = height[hi];
        const solid = occ[hi];
        // The back wall ignores the rock standing in front of it, otherwise it
        // would look like it slopes up into the rock.
        const hl = solid || !occ[hi - 1] ? height[hi - 1] : me;
        const hr = solid || !occ[hi + 1] ? height[hi + 1] : me;
        const hu = solid || !occ[hi - pw] ? height[hi - pw] : me;
        const hd = solid || !occ[hi + pw] ? height[hi + pw] : me;
        let nx = (hl - hr) * NORMAL_STRENGTH;
        let ny = (hu - hd) * NORMAL_STRENGTH;
        const len = Math.hypot(nx, ny);
        if (len > 0.95) {
          nx *= 0.95 / len;
          ny *= 0.95 / len;
        }
        const o = (y * w + x) * 4;
        aux[o] = Math.round((nx * 0.5 + 0.5) * 255);
        aux[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      }
    }
    return { color: color.subarray(0, n), aux: aux.subarray(0, n) };
  }
}
