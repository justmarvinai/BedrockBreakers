import type { Pix } from './pix';

export interface AtlasRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Atlas {
  w: number;
  h: number;
  /** RGBA albedo. */
  color: Uint8Array;
  /** R,G normal - B emissive - A occluder, same layout as the color page. */
  aux: Uint8Array;
  rects: Map<string, AtlasRect>;
}

const NORMAL_STRENGTH = 2.4;
const PAD = 1;

/**
 * Packs named images into one texture page (simple shelf packing) and
 * derives each sprite's normal map from its height channel. Outside a
 * sprite's silhouette counts as height 0, which bevels its rim for free.
 */
export class AtlasBuilder {
  private readonly items: { name: string; pix: Pix }[] = [];

  add(name: string, pix: Pix): void {
    if (this.items.some((i) => i.name === name)) throw new Error(`Duplicate sprite name "${name}"`);
    this.items.push({ name, pix });
  }

  build(width = 1024): Atlas {
    // tallest first keeps the shelves tight
    const order = [...this.items].sort((a, b) => b.pix.h - a.pix.h || a.name.localeCompare(b.name));
    const rects = new Map<string, AtlasRect>();
    let x = PAD;
    let y = PAD;
    let shelf = 0;
    for (const { name, pix } of order) {
      if (pix.w + PAD * 2 > width) throw new Error(`Sprite "${name}" is wider than the atlas`);
      if (x + pix.w + PAD > width) {
        x = PAD;
        y += shelf + PAD;
        shelf = 0;
      }
      rects.set(name, { x, y, w: pix.w, h: pix.h });
      x += pix.w + PAD;
      shelf = Math.max(shelf, pix.h);
    }
    let height = 64;
    while (height < y + shelf + PAD) height *= 2;

    const color = new Uint8Array(width * height * 4);
    const aux = new Uint8Array(width * height * 4);
    // flat normals everywhere, so stray samples are harmless
    for (let i = 0; i < width * height; i++) {
      aux[i * 4] = 128;
      aux[i * 4 + 1] = 128;
    }
    for (const { name, pix } of order) {
      const r = rects.get(name)!;
      const hAt = (px: number, py: number): number => (pix.has(px, py) ? pix.height[py * pix.w + px] : 0);
      for (let py = 0; py < pix.h; py++) {
        for (let px = 0; px < pix.w; px++) {
          const si = (py * pix.w + px) * 4;
          const di = ((r.y + py) * width + r.x + px) * 4;
          color[di] = pix.rgba[si];
          color[di + 1] = pix.rgba[si + 1];
          color[di + 2] = pix.rgba[si + 2];
          color[di + 3] = pix.rgba[si + 3];
          if (pix.rgba[si + 3] === 0) continue;
          let nx = (hAt(px - 1, py) - hAt(px + 1, py)) * NORMAL_STRENGTH;
          let ny = (hAt(px, py - 1) - hAt(px, py + 1)) * NORMAL_STRENGTH;
          const len = Math.hypot(nx, ny);
          if (len > 0.95) {
            nx *= 0.95 / len;
            ny *= 0.95 / len;
          }
          aux[di] = Math.round((nx * 0.5 + 0.5) * 255);
          aux[di + 1] = Math.round((ny * 0.5 + 0.5) * 255);
          aux[di + 2] = pix.emissive[py * pix.w + px];
          aux[di + 3] = pix.occluder ? 255 : 0;
        }
      }
    }
    return { w: width, h: height, color, aux, rects };
  }
}
