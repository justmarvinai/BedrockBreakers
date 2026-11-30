import { FONT_H, FONT_SPACING, layoutGlyphs, measureText } from '../font';
import { css, type ColorIndex } from '../palette';
import type { SpriteName } from '../sprites';
import { sprite } from './atlas';

export interface TextOptions {
  align?: 'left' | 'center' | 'right';
  /** Draws a 1 px drop shadow below the text in this color. */
  shadow?: ColorIndex;
  /** Draws a 1 px outline around the text in this color. */
  outline?: ColorIndex;
  /** Integer scale factor (2 = chunky headline text). */
  scale?: number;
}

const glyphCache = new Map<string, HTMLCanvasElement>();

function glyphCanvas(rows: string[], color: ColorIndex): HTMLCanvasElement {
  const key = `${color}:${rows.join('/')}`;
  let c = glyphCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = rows[0].length;
    c.height = rows.length;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = css(color);
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        if (rows[y][x] === '#') ctx.fillRect(x, y, 1, 1);
      }
    }
    glyphCache.set(key, c);
  }
  return c;
}

/**
 * A low-resolution drawing surface. Every coordinate is snapped to a whole
 * pixel before drawing: nothing in the game is ever rendered at a sub-pixel
 * position.
 */
export class Gfx {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly w: number;
  readonly h: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    // willReadFrequently: the darkness pass reads the frame back every tick.
    this.ctx = this.canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
    this.ctx.imageSmoothingEnabled = false;
  }

  clear(color: ColorIndex): void {
    this.ctx.fillStyle = css(color);
    this.ctx.fillRect(0, 0, this.w, this.h);
  }

  /** Solid rectangle. For bars and fills only: sprites come from sprites.ts. */
  rect(x: number, y: number, w: number, h: number, color: ColorIndex): void {
    if (w <= 0 || h <= 0) return;
    this.ctx.fillStyle = css(color);
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  spr(name: SpriteName, x: number, y: number): void {
    this.ctx.drawImage(sprite(name).canvas, Math.round(x), Math.round(y));
  }

  /** Stretches a 9-slice frame sprite over a rectangle. `slice` = corner size. */
  nine(name: SpriteName, x: number, y: number, w: number, h: number, slice = 3): void {
    const s = sprite(name);
    const ctx = this.ctx;
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    const cw = s.w - slice * 2; // center strip of the source
    const ch = s.h - slice * 2;
    const iw = w - slice * 2; // center strip of the destination
    const ih = h - slice * 2;
    const src = s.canvas;
    // corners
    ctx.drawImage(src, 0, 0, slice, slice, x, y, slice, slice);
    ctx.drawImage(src, s.w - slice, 0, slice, slice, x + w - slice, y, slice, slice);
    ctx.drawImage(src, 0, s.h - slice, slice, slice, x, y + h - slice, slice, slice);
    ctx.drawImage(src, s.w - slice, s.h - slice, slice, slice, x + w - slice, y + h - slice, slice, slice);
    if (iw > 0) {
      ctx.drawImage(src, slice, 0, cw, slice, x + slice, y, iw, slice);
      ctx.drawImage(src, slice, s.h - slice, cw, slice, x + slice, y + h - slice, iw, slice);
    }
    if (ih > 0) {
      ctx.drawImage(src, 0, slice, slice, ch, x, y + slice, slice, ih);
      ctx.drawImage(src, s.w - slice, slice, slice, ch, x + w - slice, y + slice, slice, ih);
    }
    if (iw > 0 && ih > 0) ctx.drawImage(src, slice, slice, cw, ch, x + slice, y + slice, iw, ih);
  }

  /** Width of a line of text in pixels at the given scale. */
  textWidth(text: string, scale = 1): number {
    return measureText(text) * scale;
  }

  text(text: string, x: number, y: number, color: ColorIndex, opts: TextOptions = {}): void {
    const scale = opts.scale ?? 1;
    x = Math.round(x);
    y = Math.round(y);
    const width = measureText(text) * scale;
    if (opts.align === 'center') x -= Math.floor(width / 2);
    else if (opts.align === 'right') x -= width;

    if (opts.outline !== undefined) {
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox !== 0 || oy !== 0) this.textRun(text, x + ox * scale, y + oy * scale, opts.outline, scale);
        }
      }
    }
    if (opts.shadow !== undefined) this.textRun(text, x, y + scale, opts.shadow, scale);
    this.textRun(text, x, y, color, scale);
  }

  private textRun(text: string, x: number, y: number, color: ColorIndex, scale: number): void {
    const ctx = this.ctx;
    for (const rows of layoutGlyphs(text)) {
      const glyph = glyphCanvas(rows, color);
      const dy = ((glyph.height - FONT_H) >> 1) * scale; // tall glyphs overhang the line
      ctx.drawImage(glyph, x, y - dy, glyph.width * scale, glyph.height * scale);
      x += (glyph.width + FONT_SPACING) * scale;
    }
  }
}
