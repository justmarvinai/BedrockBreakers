/**
 * Deterministic noise for procedural art. Everything is a pure function of
 * integer-hashed coordinates, so the same world pixel always looks the same.
 */

/** 32-bit hash of two integers and a seed. */
export function ihash(x: number, y: number, seed: number): number {
  let h = (seed | 0) ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Hash mapped to [0, 1). */
export function rnd(x: number, y: number, seed: number): number {
  return ihash(x, y, seed) / 4294967296;
}

/** Smooth value noise in [0, 1) on a unit lattice. */
export function vnoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  let tx = x - x0;
  let ty = y - y0;
  tx = tx * tx * (3 - 2 * tx);
  ty = ty * ty * (3 - 2 * ty);
  const a = rnd(x0, y0, seed);
  const b = rnd(x0 + 1, y0, seed);
  const c = rnd(x0, y0 + 1, seed);
  const d = rnd(x0 + 1, y0 + 1, seed);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/** Fractal value noise in [0, 1). */
export function fbm(x: number, y: number, seed: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += vnoise(x, y, seed + i * 131) * amp;
    norm += amp;
    amp *= 0.5;
    x *= 2.03;
    y *= 2.03;
  }
  return sum / norm;
}

/** Result of the last `worley()` call (module-level to avoid allocation). */
export const cell = {
  /** Distance to the nearest feature point. */
  f1: 0,
  /** Distance to the second nearest. f2 - f1 is ~0 on cell borders. */
  f2: 0,
  /** Hash of the nearest cell: a stable random id per "stone". */
  id: 0,
  /** Offset from the nearest feature point to the sample, in cell units. */
  dx: 0,
  dy: 0,
};

/** Cellular (Worley) noise on a unit lattice. Writes into `cell`. */
export function worley(x: number, y: number, seed: number, jitter = 0.9): void {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  let bx = 0;
  let by = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const gx = cx + i;
      const gy = cy + j;
      const h = ihash(gx, gy, seed);
      const px = gx + 0.5 + ((h & 0xffff) / 65536 - 0.5) * jitter;
      const py = gy + 0.5 + ((h >>> 16) / 65536 - 0.5) * jitter;
      const dx = x - px;
      const dy = y - py;
      const d = dx * dx + dy * dy;
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = h;
        bx = dx;
        by = dy;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  cell.f1 = Math.sqrt(f1);
  cell.f2 = Math.sqrt(f2);
  cell.id = id;
  cell.dx = bx;
  cell.dy = by;
}

// prettier-ignore
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Ordered-dither threshold in [0, 1) for a pixel. */
export function bayer(x: number, y: number): number {
  return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
