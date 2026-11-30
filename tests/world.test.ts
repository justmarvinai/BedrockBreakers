import { describe, expect, it } from 'vitest';
import { BIOME_COUNT, METER_W, PANEL_W, SCREEN_W, TILE, VIEW_W, WORLD_COLS, WORLD_ROWS, readWorldCols } from '../src/config';
import { hash01, hash2, mulberry32, valueNoise } from '../src/engine/rng';
import {
  BASE_TILE_HP,
  DARK_FADE_ROWS,
  darkClearRows,
  darknessBelowFront,
  tileHp,
  upgradeCost,
} from '../src/game/balance';
import { BIOMES, biomeIndexForRow } from '../src/game/biomes';
import { digTargets } from '../src/game/digging';
import { Tile } from '../src/game/tiles';
import { World } from '../src/game/world';

describe('config', () => {
  it('lays the screen out as meter + view + panel', () => {
    expect(METER_W + VIEW_W + PANEL_W).toBe(SCREEN_W);
    expect(VIEW_W % TILE).toBe(0);
  });

  it('reads the ?cols override', () => {
    expect(readWorldCols('')).toBe(WORLD_COLS);
    expect(readWorldCols('?cols=28')).toBe(28);
    expect(readWorldCols('?a=1&cols=40')).toBe(40);
    expect(readWorldCols('?cols=4')).toBe(VIEW_W / TILE);
  });
});

describe('rng', () => {
  it('is deterministic and well distributed', () => {
    expect(hash2(1, 2, 3)).toBe(hash2(1, 2, 3));
    expect(hash2(1, 2, 3)).not.toBe(hash2(1, 3, 2));
    let sum = 0;
    for (let i = 0; i < 4000; i++) {
      const v = hash01(7, i % 64, Math.floor(i / 64));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 4000).toBeGreaterThan(0.45);
    expect(sum / 4000).toBeLessThan(0.55);
  });

  it('value noise stays in range and is smooth', () => {
    for (let i = 0; i < 200; i++) {
      const a = valueNoise(3, i * 0.37, i * 0.11, 4);
      const b = valueNoise(3, i * 0.37 + 0.01, i * 0.11, 4);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(1);
      expect(Math.abs(a - b)).toBeLessThan(0.02);
    }
  });

  it('mulberry32 repeats for a seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 10; i++) expect(a()).toBe(b());
  });
});

describe('balance', () => {
  it('multiplies tile HP by 10 every 100 m', () => {
    expect(tileHp(1, 0)).toBe(BASE_TILE_HP);
    expect(tileHp(1, 100)).toBe(BASE_TILE_HP * 10);
    expect(tileHp(1, 200)).toBe(BASE_TILE_HP * 100);
    expect(tileHp(2.5, 0)).toBe(Math.round(BASE_TILE_HP * 2.5));
  });

  it('grows upgrade costs by 15 % per level', () => {
    expect(upgradeCost(10, 0)).toBe(10);
    expect(upgradeCost(100, 1)).toBe(115);
    expect(upgradeCost(100, 10)).toBe(Math.ceil(100 * Math.pow(1.15, 10)));
  });

  it('brings the darkness closer to the dig front with depth', () => {
    expect(darkClearRows(0)).toBeGreaterThan(darkClearRows(150));
    expect(darkClearRows(150)).toBeGreaterThan(darkClearRows(300));
    expect(darkClearRows(300)).toBe(darkClearRows(650));
    expect(darknessBelowFront(0, 300)).toBe(0);
    expect(darknessBelowFront(darkClearRows(300) + DARK_FADE_ROWS, 300)).toBe(1);
    expect(darknessBelowFront(9, 300)).toBeGreaterThan(darknessBelowFront(9, 100));
  });
});

describe('biomes', () => {
  it('are 7 biomes of 100 m each', () => {
    expect(BIOMES).toHaveLength(BIOME_COUNT);
    expect(BIOMES.map((b) => b.name)).toEqual([
      'Topsoil',
      'Stone',
      'Fossil Beds',
      'Crystal Caves',
      'Magma',
      'Ancient Ruins',
      'Core',
    ]);
    expect(biomeIndexForRow(-5)).toBe(0);
    expect(biomeIndexForRow(99)).toBe(0);
    expect(biomeIndexForRow(100)).toBe(1);
    expect(biomeIndexForRow(699)).toBe(6);
    expect(biomeIndexForRow(5000)).toBe(6);
  });
});

describe('world', () => {
  it('is 32 tiles wide and 700 m deep', () => {
    const w = new World(1);
    expect(w.cols).toBe(32);
    expect(w.rows).toBe(WORLD_ROWS);
  });

  it('generates the same world for the same seed', () => {
    const a = new World(123, 32, 150);
    const b = new World(123, 32, 150);
    const c = new World(124, 32, 150);
    expect(Array.from(a.tiles)).toEqual(Array.from(b.tiles));
    expect(Array.from(a.tiles)).not.toEqual(Array.from(c.tiles));
  });

  it('has grass on top, sky above and wall outside', () => {
    const w = new World(5, 32, 120);
    for (let c = 0; c < 32; c++) expect(w.tileAt(c, 0)).toBe(Tile.Grass);
    expect(w.tileAt(3, -1)).toBe(Tile.Air);
    expect(w.tileAt(-1, 5)).toBe(Tile.Wall);
    expect(w.tileAt(32, 5)).toBe(Tile.Wall);
    expect(w.tileAt(3, 120)).toBe(Tile.Wall);
    expect(w.tileAt(3, 110)).toBe(Tile.Rock);
  });

  it('only exposes tiles that touch open space', () => {
    const w = new World(5, 32, 50);
    expect(w.isExposed(10, 0)).toBe(true); // sky above
    expect(w.isExposed(10, 1)).toBe(false);
    expect(w.isExposed(-1, 0)).toBe(false); // wall
    w.damage(10, 0, Infinity);
    expect(w.isExposed(10, 0)).toBe(false); // now open
    expect(w.isExposed(10, 1)).toBe(true);
    expect(w.isExposed(9, 0)).toBe(true);
  });

  it('cracks, then breaks, tiles and tracks the dig front', () => {
    const w = new World(5, 32, 50);
    expect(w.deepestDug).toBe(-1);
    expect(w.maxHpAt(4, 0)).toBe(3);
    expect(w.crackStage(4, 0)).toBe(0);
    expect(w.damage(4, 0, 1)).toMatchObject({ hit: true, broken: false, tile: Tile.Grass });
    expect(w.crackStage(4, 0)).toBe(1);
    w.damage(4, 0, 1);
    expect(w.crackStage(4, 0)).toBe(2);
    expect(w.damage(4, 0, 1)).toMatchObject({ hit: true, broken: true });
    expect(w.isOpen(4, 0)).toBe(true);
    expect(w.crackStage(4, 0)).toBe(0);
    expect(w.maxHpAt(4, 0)).toBe(0);
    expect(w.deepestDug).toBe(0);
    expect(w.tilesBroken).toBe(1);
    expect(w.damage(4, 0, 1).hit).toBe(false); // open space
    expect(w.damage(-1, 0, 1).hit).toBe(false); // wall
    expect(w.damage(4, -3, 1).hit).toBe(false); // sky
  });

  it('picks stable variants', () => {
    const w = new World(9, 32, 20);
    for (let i = 0; i < 50; i++) {
      const v = w.variantAt(i, i * 3, 4);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(4);
      expect(w.variantAt(i, i * 3, 4)).toBe(v);
    }
  });
});

describe('digging', () => {
  /** A world with a 5x3 room dug out at rows 0-2, columns 8-12. */
  function room(): World {
    const w = new World(11, 32, 40);
    for (let r = 0; r <= 2; r++) for (let c = 8; c <= 12; c++) w.damage(c, r, Infinity);
    return w;
  }

  it('hits a single tile at radius 0, and only if it is exposed', () => {
    const w = room();
    expect(digTargets(w, 10, 3, 0)).toEqual([{ col: 10, row: 3, power: 1 }]);
    expect(digTargets(w, 10, 4, 0)).toEqual([]); // buried
    expect(digTargets(w, 10, 1, 0)).toEqual([]); // open space
  });

  it('grows from a plus to a 3x3 as the radius grows', () => {
    const w = room();
    // centered on the open cell just above the floor: only floor tiles are exposed
    expect(digTargets(w, 10, 2, 1).map((t) => [t.col, t.row])).toEqual([[10, 3]]);
    expect(digTargets(w, 10, 2, 1.5).map((t) => [t.col, t.row])).toEqual([
      [9, 3],
      [10, 3],
      [11, 3],
    ]);
  });

  it('never reaches tiles behind the exposed layer in one hit', () => {
    const w = room();
    const hit = digTargets(w, 10, 3, 3);
    expect(hit.length).toBeGreaterThan(3);
    for (const t of hit) expect(w.isExposed(t.col, t.row)).toBe(true);
    expect(hit.some((t) => t.row === 4)).toBe(false);
  });

  it('falls off towards the rim', () => {
    const w = room();
    const hit = digTargets(w, 10, 3, 2);
    const center = hit.find((t) => t.col === 10 && t.row === 3)!;
    const rim = hit.find((t) => t.col === 12 && t.row === 3)!;
    expect(center.power).toBe(1);
    expect(rim.power).toBeCloseTo(0.5);
  });
});
