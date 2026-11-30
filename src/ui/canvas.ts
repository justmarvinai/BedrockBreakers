import { FONTS, glyphName, measure, resolveChar, type FontName } from '../art/font';
import { COLORS, blue, green, red, type Color } from '../art/ramps';
import type { Frame } from '../render/frame';
import type { Assets } from '../view/assets';

export interface TextStyle {
  font?: FontName;
  color?: Color;
  /** Dark outline, for text over the world. */
  outline?: boolean;
  align?: 'left' | 'center' | 'right';
  alpha?: number;
}

/**
 * Drawing primitives for the interface pass: sprites, nine-slice frames,
 * flat rectangles and bitmap text, all through the frame's sprite batch.
 * Coordinates are art pixels on the UI layer. Call between
 * `frame.beginUI()` and `frame.endUI()`.
 */
export class UICanvas {
  constructor(
    private readonly frame: Frame,
    private readonly assets: Assets,
  ) {}

  /** Binds the atlas. Call once after `frame.beginUI()`. */
  begin(): void {
    this.frame.useTextures(this.assets.color, null, this.assets.w, this.assets.h);
  }

  sprite(name: string, x: number, y: number, tint: Color = COLORS.white, alpha = 1, glow = 0): void {
    const r = this.assets.rect(name);
    this.frame.batch.quad(
      Math.round(x), Math.round(y), r.w, r.h,
      r.x, r.y, r.x + r.w, r.y + r.h,
      red(tint) / 255, green(tint) / 255, blue(tint) / 255, alpha,
      0, glow, 0, 0,
    );
  }

  /** A flat rectangle. */
  rect(x: number, y: number, w: number, h: number, color: Color, alpha = 1): void {
    if (w <= 0 || h <= 0) return;
    const r = this.assets.rect('white');
    this.frame.batch.quad(
      Math.round(x), Math.round(y), Math.round(w), Math.round(h),
      r.x + 1, r.y + 1, r.x + 2, r.y + 2,
      red(color) / 255, green(color) / 255, blue(color) / 255, alpha,
    );
  }

  /** Stretches a frame sprite over a rectangle. `slice` = corner size in pixels. */
  nine(name: string, x: number, y: number, w: number, h: number, slice = 4, tint: Color = COLORS.white, alpha = 1): void {
    const r = this.assets.rect(name);
    const b = this.frame.batch;
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    const tr = red(tint) / 255;
    const tg = green(tint) / 255;
    const tb = blue(tint) / 255;
    const xs = [0, slice, r.w - slice, r.w];
    const ys = [0, slice, r.h - slice, r.h];
    const dx = [x, x + slice, x + w - slice, x + w];
    const dy = [y, y + slice, y + h - slice, y + h];
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        const dw = dx[i + 1] - dx[i];
        const dh = dy[j + 1] - dy[j];
        if (dw <= 0 || dh <= 0) continue;
        b.quad(dx[i], dy[j], dw, dh, r.x + xs[i], r.y + ys[j], r.x + xs[i + 1], r.y + ys[j + 1], tr, tg, tb, alpha);
      }
    }
  }

  textWidth(text: string, font: FontName = 'body'): number {
    return measure(text, font);
  }

  /** Draws one line of text. `y` is the top of a capital letter. */
  text(text: string, x: number, y: number, style: TextStyle = {}): void {
    const font = style.font ?? 'body';
    const m = FONTS[font];
    const color = style.color ?? COLORS.cream;
    const outlined = style.outline ?? false;
    x = Math.round(x);
    y = Math.round(y);
    if (style.align === 'center') x -= Math.floor(measure(text, font) / 2);
    else if (style.align === 'right') x -= measure(text, font);
    const tr = red(color) / 255;
    const tg = green(color) / 255;
    const tb = blue(color) / 255;
    const pad = outlined ? 1 : 0;
    const b = this.frame.batch;
    for (const raw of text) {
      const ch = resolveChar(raw);
      const w = m.widths.get(ch) ?? 0;
      if (ch !== ' ') {
        const r = this.assets.rect(glyphName(font, outlined, ch));
        b.quad(x - pad, y - pad, r.w, r.h, r.x, r.y, r.x + r.w, r.y + r.h, tr, tg, tb, style.alpha ?? 1);
      }
      x += w + m.spacing;
    }
  }

  /** Breaks text into lines that fit `maxWidth`. */
  wrap(text: string, maxWidth: number, font: FontName = 'body'): string[] {
    return wrapText(text, maxWidth, font);
  }
}

/** Splits text into lines no wider than `maxWidth` (a single long word stays whole). Needs no canvas: layout can ask early. */
export function wrapText(text: string, maxWidth: number, font: FontName = 'body'): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next, font) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}
