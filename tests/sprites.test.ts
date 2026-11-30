import { describe, expect, it } from 'vitest';
import { TILE } from '../src/config';
import { validateGrid } from '../src/engine/atlas';
import { BIOMES } from '../src/game/biomes';
import { TILE_DEFS, Tile } from '../src/game/tiles';
import { SPRITES, SPRITE_GROUPS, type SpriteName } from '../src/sprites';

const names = Object.keys(SPRITES) as SpriteName[];

describe('sprites', () => {
  it('are rectangular grids of palette characters', () => {
    const problems = names.flatMap((name) => validateGrid(name, SPRITES[name]));
    expect(problems).toEqual([]);
  });

  it('all appear on the /sprites debug page', () => {
    const grouped = new Set(SPRITE_GROUPS.flatMap((g) => g.names));
    expect(names.filter((n) => !grouped.has(n))).toEqual([]);
  });

  it('give every tile type 3-4 variants of exactly 8x8', () => {
    for (const def of TILE_DEFS) {
      if (def.id === Tile.Air) continue;
      const unique = new Set(def.variants);
      expect(unique.size, def.name).toBeGreaterThanOrEqual(3);
      expect(unique.size, def.name).toBeLessThanOrEqual(4);
      for (const name of unique) {
        expect(SPRITES[name], name).toHaveLength(TILE);
        expect(SPRITES[name][0], name).toHaveLength(TILE);
      }
    }
  });

  it('give every biome 8x8 back-wall variants', () => {
    for (const biome of BIOMES) {
      expect(biome.bg.length, biome.name).toBeGreaterThanOrEqual(3);
      for (const name of biome.bg) {
        expect(SPRITES[name]).toHaveLength(TILE);
        expect(SPRITES[name][0]).toHaveLength(TILE);
      }
    }
  });

  it('share a 3-stage crack overlay', () => {
    for (const name of ['crack_1', 'crack_2', 'crack_3'] as const) {
      expect(SPRITES[name]).toHaveLength(TILE);
      expect(SPRITES[name][0]).toHaveLength(TILE);
    }
    const ink = (n: SpriteName): number => SPRITES[n].join('').replace(/\./g, '').length;
    expect(ink('crack_1')).toBeLessThan(ink('crack_2'));
    expect(ink('crack_2')).toBeLessThan(ink('crack_3'));
  });
});
