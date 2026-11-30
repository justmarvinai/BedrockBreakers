import { blue, green, red, type Color } from './ramps';

/**
 * A small CPU image with the channels the renderer needs: color, height
 * (becomes the normal map) and emissive. All authored and generated sprites
 * are built as Pix, then packed into the atlas. No DOM involved.
 */
export class Pix {
  readonly rgba: Uint8ClampedArray;
  readonly height: Float32Array;
  readonly emissive: Uint8Array;
  /** Whether the whole sprite blocks light. */
  occluder = false;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.rgba = new Uint8ClampedArray(w * h * 4);
    this.height = new Float32Array(w * h);
    this.emissive = new Uint8Array(w * h);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  has(x: number, y: number): boolean {
    return this.inside(x, y) && this.rgba[(y * this.w + x) * 4 + 3] > 0;
  }

  set(x: number, y: number, color: Color, height = 0.5, emissive = 0): void {
    x |= 0;
    y |= 0;
    if (!this.inside(x, y)) return;
    const i = y * this.w + x;
    this.rgba[i * 4] = red(color);
    this.rgba[i * 4 + 1] = green(color);
    this.rgba[i * 4 + 2] = blue(color);
    this.rgba[i * 4 + 3] = 255;
    this.height[i] = height;
    this.emissive[i] = Math.round(emissive * 255);
  }

  get(x: number, y: number): Color {
    const i = (y * this.w + x) * 4;
    return (this.rgba[i] << 16) | (this.rgba[i + 1] << 8) | this.rgba[i + 2];
  }

  clear(x: number, y: number): void {
    if (!this.inside(x, y)) return;
    this.rgba[(y * this.w + x) * 4 + 3] = 0;
  }

  rect(x: number, y: number, w: number, h: number, color: Color, height = 0.5, emissive = 0): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color, height, emissive);
    return this;
  }

  /** A line of the given thickness (square brush). */
  line(x0: number, y0: number, x1: number, y1: number, color: Color, thick = 1, height = 0.5): this {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(x0 + ((x1 - x0) * s) / steps);
      const y = Math.round(y0 + ((y1 - y0) * s) / steps);
      this.rect(x, y, thick, thick, color, height);
    }
    return this;
  }

  /** A filled disc. `r` may be fractional for nicer small circles. */
  disc(cx: number, cy: number, r: number, color: Color, height = 0.5, emissive = 0): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.set(x, y, color, height, emissive);
      }
    }
    return this;
  }

  /** A ring between two radii. */
  ring(cx: number, cy: number, r0: number, r1: number, color: Color, height = 0.5): this {
    for (let y = Math.floor(cy - r1); y <= Math.ceil(cy + r1); y++) {
      for (let x = Math.floor(cx - r1); x <= Math.ceil(cx + r1); x++) {
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d <= r1 * r1 && d >= r0 * r0) this.set(x, y, color, height);
      }
    }
    return this;
  }

  /** Copies another image on top of this one (opaque pixels only). */
  blit(src: Pix, dx: number, dy: number): this {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        if (!src.has(x, y)) continue;
        const i = y * src.w + x;
        this.set(dx + x, dy + y, src.get(x, y), src.height[i], src.emissive[i] / 255);
      }
    }
    return this;
  }

  /** Surrounds every opaque pixel with a 1 px outline (4- or 8-connected). */
  outline(color: Color, corners = false, height = 0.2): this {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.has(x, y)) continue;
        let near = this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1);
        if (!near && corners) {
          near = this.has(x - 1, y - 1) || this.has(x + 1, y - 1) || this.has(x - 1, y + 1) || this.has(x + 1, y + 1);
        }
        if (near) add.push(x, y);
      }
    }
    for (let i = 0; i < add.length; i += 2) this.set(add[i], add[i + 1], color, height);
    return this;
  }

  /** A copy with a transparent border of `n` pixels (room for an outline). */
  padded(n: number): Pix {
    const out = new Pix(this.w + n * 2, this.h + n * 2);
    out.occluder = this.occluder;
    return out.blit(this, n, n);
  }

  /**
   * Builds an image from rows of characters. `palette` maps a character to a
   * color; any character not in it is transparent. `height` and `emissive`
   * optionally give those channels per character.
   */
  static fromGrid(
    rows: readonly string[],
    palette: Readonly<Record<string, Color>>,
    height: Readonly<Record<string, number>> = {},
    emissive: Readonly<Record<string, number>> = {},
  ): Pix {
    const w = rows[0].length;
    const p = new Pix(w, rows.length);
    rows.forEach((row, y) => {
      if (row.length !== w) throw new Error(`Sprite grid row ${y} is ${row.length} wide, expected ${w}`);
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        const c = palette[ch];
        if (c !== undefined) p.set(x, y, c, height[ch] ?? 0.5, emissive[ch] ?? 0);
      }
    });
    return p;
  }
}

/** Turns an indented template literal into trimmed rows. */
export function grid(src: string): string[] {
  return src
    .trim()
    .split('\n')
    .map((line) => line.trim());
}
