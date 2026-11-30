import { PALETTE_RGB, SHADE_STEPS, shade } from '../palette';

/** 8x8 ordered-dither (Bayer) thresholds, 0..63. */
// prettier-ignore
const BAYER8 = new Uint8Array([
   0, 32,  8, 40,  2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44,  4, 36, 14, 46,  6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
   3, 35, 11, 43,  1, 33,  9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47,  7, 39, 13, 45,  5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
]);

/** A circular light that removes darkness (milestone 4: lantern, crystals). */
export interface Light {
  /** World-space pixel position. */
  x: number;
  y: number;
  /** Fully lit inside `inner`, fading back to full darkness at `outer` (pixels). */
  inner: number;
  outer: number;
}

const COLORS = PALETTE_RGB.length;
const HASH_BITS = 10;

/** Packs a palette color the way a little-endian Uint32 view of ImageData sees it. */
function pack(index: number): number {
  const [r, g, b] = PALETTE_RGB[index];
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/**
 * Darkness as a post-process over already-drawn pixels.
 *
 * It is NOT alpha blending (that would leave the palette). Each pixel's color
 * is walked down its palette ramp (see DARKER in palette.ts): darkness 0 keeps
 * the color, darkness 1 is SHADE_STEPS steps down, i.e. black. Fractional
 * steps are resolved with an ordered dither anchored to the *world*, so the
 * pattern scrolls with the tiles instead of swimming over them.
 */
export class Darkness {
  /** lut[step * 32 + colorIndex] = packed color after `step` ramp steps. */
  private readonly lut = new Uint32Array((SHADE_STEPS + 1) * COLORS);
  private readonly packed = new Uint32Array(COLORS);
  /** Collision-free hash table: packed color -> palette index + 1 (0 = empty). */
  private readonly table = new Uint8Array(1 << HASH_BITS);
  private hashMul = 0;
  private rowLevel = new Float32Array(0);

  constructor() {
    for (let i = 0; i < COLORS; i++) this.packed[i] = pack(i);
    for (let step = 0; step <= SHADE_STEPS; step++) {
      for (let i = 0; i < COLORS; i++) this.lut[step * COLORS + i] = pack(shade(i, step));
    }
    // find a multiplier that hashes all 32 colors to distinct slots
    for (let mul = 0x9e3779b1; ; mul = (mul + 0x7f4a7c15) | 1) {
      this.table.fill(0);
      let ok = true;
      for (let i = 0; i < COLORS && ok; i++) {
        const slot = Math.imul(this.packed[i], mul) >>> (32 - HASH_BITS);
        if (this.table[slot] !== 0) ok = false;
        else this.table[slot] = i + 1;
      }
      if (ok) {
        this.hashMul = mul;
        break;
      }
    }
  }

  /**
   * Darkens a rectangle of a canvas in place.
   *
   * @param camX world x shown at the rectangle's left edge (whole pixels)
   * @param camY world y shown at the rectangle's top edge (whole pixels)
   * @param levelAt darkness 0..1 for a world y (pixels)
   * @param lights lights that cut through the darkness
   */
  apply(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    camX: number,
    camY: number,
    levelAt: (worldY: number) => number,
    lights: ReadonlyArray<Light> = [],
  ): void {
    if (this.rowLevel.length < h) this.rowLevel = new Float32Array(h);
    const rowLevel = this.rowLevel;
    // only read back the band of rows that is actually dark
    let first = -1;
    let last = -1;
    for (let row = 0; row < h; row++) {
      const level = Math.min(1, Math.max(0, levelAt(camY + row)));
      rowLevel[row] = level;
      if (level > 0) {
        if (first < 0) first = row;
        last = row;
      }
    }
    if (first < 0) return;

    const bandH = last - first + 1;
    const img = ctx.getImageData(x, y + first, w, bandH);
    const px = new Uint32Array(img.data.buffer);
    const { lut, packed, table, hashMul } = this;
    const shift = 32 - HASH_BITS;
    const hasLights = lights.length > 0;

    for (let row = first; row <= last; row++) {
      const base = rowLevel[row];
      if (base <= 0) continue;
      const wy = camY + row;
      const bayerRow = (wy & 7) << 3;
      let o = (row - first) * w;
      for (let col = 0; col < w; col++, o++) {
        const wx = camX + col;
        let level = base;
        if (hasLights) {
          for (let i = 0; i < lights.length; i++) {
            const l = lights[i];
            const dx = wx - l.x;
            const dy = wy - l.y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= l.outer * l.outer) continue;
            const d = Math.sqrt(d2);
            const lit = d <= l.inner ? 0 : ((d - l.inner) / (l.outer - l.inner)) * base;
            if (lit < level) level = lit;
          }
          if (level <= 0) continue;
        }
        const s = level * SHADE_STEPS;
        let step = s | 0;
        if ((s - step) * 64 > BAYER8[bayerRow | (wx & 7)]) step++;
        if (step === 0) continue;
        const p = px[o];
        const index = table[Math.imul(p, hashMul) >>> shift] - 1;
        if (index < 0 || packed[index] !== p) continue; // not a palette color: leave it
        px[o] = lut[step * COLORS + index];
      }
    }
    ctx.putImageData(img, x, y + first);
  }
}
