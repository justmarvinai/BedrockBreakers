import { describe, expect, it } from 'vitest';
import { FONT_H, FONT_SAMPLE_LINES, GLYPHS, layoutGlyphs, measureText } from '../src/font';

describe('bitmap font', () => {
  it('has well-formed glyphs', () => {
    for (const [ch, rows] of Object.entries(GLYPHS)) {
      expect([FONT_H, FONT_H + 2], `rows of '${ch}'`).toContain(rows.length);
      for (const row of rows) {
        expect(row, `'${ch}'`).toMatch(/^[#.]+$/);
        expect(row.length, `'${ch}'`).toBe(rows[0].length);
      }
    }
  });

  it('covers letters, digits and the symbols the game prints', () => {
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:!?+-/%$()x') expect(GLYPHS[ch], ch).toBeDefined();
    for (const line of FONT_SAMPLE_LINES) expect(layoutGlyphs(line).length).toBe(line.length);
  });

  it('keeps digits the same width so numbers do not jitter', () => {
    const widths = new Set('0123456789'.split('').map((d) => GLYPHS[d][0].length));
    expect(widths.size).toBe(1);
  });

  it('upper-cases words but keeps unit glyphs next to digits', () => {
    expect(layoutGlyphs('Stone')[4]).toBe(GLYPHS.E);
    expect(layoutGlyphs('magma')[0]).toBe(GLYPHS.M);
    expect(layoutGlyphs('123m')[3]).toBe(GLYPHS.m);
    expect(layoutGlyphs('1.0e15')[3]).toBe(GLYPHS.e);
    expect(layoutGlyphs('x2')[0]).toBe(GLYPHS.x);
    expect(layoutGlyphs('max')[2]).toBe(GLYPHS.X);
  });

  it('falls back to ? for unknown characters', () => {
    expect(layoutGlyphs('é')[0]).toBe(GLYPHS['?']);
  });

  it('measures text', () => {
    expect(measureText('')).toBe(0);
    expect(measureText('A')).toBe(3);
    expect(measureText('AB')).toBe(7);
    expect(measureText('1m')).toBe(3 + 1 + 5);
  });
});
