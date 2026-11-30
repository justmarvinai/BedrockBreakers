import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { C, DARKER, PALETTE, PALETTE_CHARS, PALETTE_RGB, SHADE_STEPS, shade } from '../src/palette';

function luminance(index: number): number {
  const [r, g, b] = PALETTE_RGB[index];
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

describe('palette', () => {
  it('is exactly Endesga 32', () => {
    expect(PALETTE).toHaveLength(32);
    expect(new Set(PALETTE).size).toBe(32);
    expect(PALETTE_CHARS).toHaveLength(32);
    expect(new Set(PALETTE_CHARS).size).toBe(32);
    expect(PALETTE[0]).toBe('#be4a2f');
    expect(PALETTE[C.black]).toBe('#181425');
    expect(PALETTE[31]).toBe('#c28569');
  });

  it('names every index exactly once', () => {
    const indices = Object.values(C);
    expect(indices).toHaveLength(32);
    expect(new Set(indices).size).toBe(32);
  });

  it('darkness ramps never brighten and always end in black', () => {
    expect(DARKER).toHaveLength(32);
    for (let i = 0; i < 32; i++) {
      expect(luminance(DARKER[i])).toBeLessThanOrEqual(luminance(i));
      expect(shade(i, SHADE_STEPS)).toBe(C.black);
    }
  });

  it('is the only place a color literal appears in the source', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles('src')) {
      if (file.endsWith('palette.ts')) continue;
      const text = readFileSync(file, 'utf8');
      const lines = text.split('\n');
      lines.forEach((line, i) => {
        if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\brgba?\(|\bhsla?\(/.test(line)) {
          offenders.push(`${file}:${i + 1}: ${line.trim()}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
