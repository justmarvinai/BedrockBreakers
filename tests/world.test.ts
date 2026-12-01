import { describe, expect, it } from 'vitest';
import { BIOME_COUNT, DOCK_MAX_W, DOCK_MIN_W, RAIL_W, SHAFT_W, TILE, WORLD_COLS, WORLD_ROWS } from '../src/config';
import { Display } from '../src/engine/display';
import { hash01, hash2, mulberry32, valueNoise } from '../src/engine/rng';
import { BASE_TILE_HP, BIOME_HARDNESS, HARDNESS_RAMP_ROWS, RUNE_LOCK_COLS, tileHp, upgradeCost } from '../src/game/balance';
import { BIOMES, biomeIndexForRow } from '../src/game/biomes';
import { digTargets } from '../src/game/digging';
import { LightGrid, caveLight } from '../src/game/lightGrid';
import { ORES, oreDef, oresOfBiome } from '../src/game/ores';
import { FIND, SLAB, SLAB_TILES, Tile, tileDef } from '../src/game/tiles';
import { World } from '../src/game/world';
import { isSlabRow, slabTopRow } from '../src/game/worldgen';
import { computeLayout } from '../src/ui/layout';

describe('display scale', () => {
  it('picks a whole-number scale that gives about 360 rows', () => {
    expect(Display.autoScale(1280, 720)).toBe(2);
    expect(Display.autoScale(1366, 768)).toBe(2);
    expect(Display.autoScale(1920, 1080)).toBe(3);
    expect(Display.autoScale(1920, 1200)).toBe(3);
    expect(Display.autoScale(2560, 1440)).toBe(4);
    expect(Display.autoScale(3440, 1440)).toBe(4);
    expect(Display.autoScale(3840, 2160)).toBe(6);
    expect(Display.autoScale(1280, 800)).toBe(2);
  });

  it('never goes below 1 or makes the view narrower than 600', () => {
    expect(Display.autoScale(400, 300)).toBe(1);
    expect(Display.autoScale(1000, 2000)).toBe(1);
    expect(Display.autoScale(1300, 2000)).toBe(2);
  });
});

describe('layout', () => {
  it('fits rail, shaft and dock exactly at 16:9', () => {
    const l = computeLayout(640, 360);
    expect(l.rail.w).toBe(RAIL_W);
    expect(l.dock.w).toBe(DOCK_MIN_W);
    expect(l.play.x).toBe(RAIL_W);
    expect(l.play.w).toBe(SHAFT_W);
    expect(l.shaftX).toBe(RAIL_W);
    expect(l.dock.x + l.dock.w).toBe(640);
  });

  it('centers the shaft and widens the dock on wider views', () => {
    const l = computeLayout(860, 360);
    expect(l.dock.w).toBeGreaterThan(DOCK_MIN_W);
    expect(l.dock.w).toBeLessThanOrEqual(DOCK_MAX_W);
    expect(l.play.w).toBe(860 - RAIL_W - l.dock.w);
    const left = l.shaftX - l.play.x;
    const right = l.play.x + l.play.w - (l.shaftX + SHAFT_W);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
    expect(computeLayout(2000, 360).dock.w).toBe(DOCK_MAX_W);
  });

  it('slides the dock away: the play area takes its place and the shaft stays in its middle', () => {
    for (const w of [640, 860, 1280]) {
      const shown = computeLayout(w, 360);
      const half = computeLayout(w, 360, shown.dock.w / 2);
      const gone = computeLayout(w, 360, shown.dock.w);
      expect(shown.hidden).toBe(0);
      expect(gone.hidden).toBe(shown.dock.w);
      // the dock keeps its width and moves off the right edge
      expect(half.dock.w).toBe(shown.dock.w);
      expect(gone.dock.x).toBe(w);
      expect(gone.play.w).toBe(w - RAIL_W);
      const left = gone.shaftX - gone.play.x;
      const right = gone.play.x + gone.play.w - (gone.shaftX + SHAFT_W);
      expect(Math.abs(left - right), `w=${w}`).toBeLessThanOrEqual(1);
      expect(half.shaftX).toBeGreaterThanOrEqual(shown.shaftX);
      expect(half.shaftX).toBeLessThanOrEqual(gone.shaftX);
      // more than the whole dock is still the whole dock
      expect(computeLayout(w, 360, 99999).dock.x).toBe(w);
    }
  });

  it('always shows the whole shaft', () => {
    for (const w of [600, 640, 683, 853, 860, 960, 1280]) {
      const l = computeLayout(w, 360);
      expect(l.shaftX, `w=${w}`).toBeGreaterThanOrEqual(l.play.x - (w < 640 ? 640 - w : 0));
      expect(SHAFT_W).toBe(WORLD_COLS * TILE);
    }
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
  it('multiplies tile HP by 10 every 100 m, and by the hardness step of each biome', () => {
    expect(tileHp(1, 0)).toBe(BASE_TILE_HP);
    expect(tileHp(1, 99)).toBe(Math.round(BASE_TILE_HP * Math.pow(10, 0.99)));
    // a biome's step comes in over its first rows: under the slab the rock is no harder than above it
    const near = (row: number, factor: number): void => {
      expect(tileHp(1, row) / (BASE_TILE_HP * Math.pow(10, row / 100) * factor)).toBeCloseTo(1, 2);
    };
    near(100, 1);
    near(100 + HARDNESS_RAMP_ROWS / 2, Math.sqrt(BIOME_HARDNESS[1]));
    near(100 + HARDNESS_RAMP_ROWS, BIOME_HARDNESS[1]);
    near(199, BIOME_HARDNESS[1]);
    near(200, BIOME_HARDNESS[1]);
    near(200 + HARDNESS_RAMP_ROWS, BIOME_HARDNESS[1] * BIOME_HARDNESS[2]);
    expect(tileHp(2.5, 0)).toBe(Math.round(BASE_TILE_HP * 2.5));
  });

  it('never makes the rock softer going down', () => {
    for (let r = 1; r < 1300; r++) expect(tileHp(2.5, r)).toBeGreaterThanOrEqual(tileHp(2.5, r - 1));
  });

  it('grows upgrade costs by 15 % per level', () => {
    expect(upgradeCost(10, 0)).toBe(10);
    expect(upgradeCost(100, 1)).toBe(115);
    expect(upgradeCost(100, 10)).toBe(Math.ceil(100 * Math.pow(1.15, 10)));
  });
});

describe('biomes', () => {
  it('are 7 biomes of 100 m each', () => {
    expect(BIOMES).toHaveLength(BIOME_COUNT);
    expect(BIOMES.map((b) => b.id)).toEqual(['topsoil', 'stone', 'fossil', 'crystal', 'magma', 'ruins', 'core']);
    expect(biomeIndexForRow(-5)).toBe(0);
    expect(biomeIndexForRow(99)).toBe(0);
    expect(biomeIndexForRow(100)).toBe(1);
    expect(biomeIndexForRow(699)).toBe(6);
    expect(biomeIndexForRow(5000)).toBe(6);
  });
});

describe('world', () => {
  it('is 24 tiles wide and 700 m deep', () => {
    const w = new World(1);
    expect(w.cols).toBe(24);
    expect(w.rows).toBe(WORLD_ROWS);
  });

  it('generates the same world for the same seed', () => {
    const a = new World(123, 24, 150);
    const b = new World(123, 24, 150);
    const c = new World(124, 24, 150);
    expect(Array.from(a.tiles)).toEqual(Array.from(b.tiles));
    expect(Array.from(a.tiles)).not.toEqual(Array.from(c.tiles));
  });

  it('has grass on top, sky above and casing outside', () => {
    const w = new World(5, 24, 120);
    for (let c = 0; c < 24; c++) expect(w.tileAt(c, 0)).toBe(Tile.Grass);
    expect(w.tileAt(3, -1)).toBe(Tile.Air);
    expect(w.tileAt(-1, 5)).toBe(Tile.Wall);
    expect(w.tileAt(24, 5)).toBe(Tile.Wall);
    expect(w.tileAt(3, 120)).toBe(Tile.Wall);
    expect(w.tileAt(3, 110)).toBe(Tile.Rock);
  });

  it('only exposes tiles that touch open space', () => {
    const w = new World(5, 24, 50);
    expect(w.isExposed(10, 0)).toBe(true); // sky above
    expect(w.isExposed(10, 1)).toBe(false);
    expect(w.isExposed(-1, 0)).toBe(false); // casing
    w.damage(10, 0, Infinity);
    expect(w.isExposed(10, 0)).toBe(false); // now open
    expect(w.isExposed(10, 1)).toBe(true);
    expect(w.isExposed(9, 0)).toBe(true);
  });

  it('cracks in four stages, then breaks, and tracks the dig front', () => {
    const w = new World(5, 24, 50);
    expect(w.deepestDug).toBe(-1);
    expect(w.maxHpAt(4, 0)).toBe(BASE_TILE_HP);
    const quarter = BASE_TILE_HP / 4;
    expect(w.crackStage(4, 0)).toBe(0);
    expect(w.damage(4, 0, quarter)).toMatchObject({ hit: true, broken: false, tile: Tile.Grass });
    expect(w.crackStage(4, 0)).toBe(1); // exactly a quarter gone
    w.damage(4, 0, quarter);
    expect(w.crackStage(4, 0)).toBe(2);
    w.damage(4, 0, quarter);
    expect(w.crackStage(4, 0)).toBe(3);
    w.damage(4, 0, quarter * 0.66);
    expect(w.crackStage(4, 0)).toBe(4);
    expect(w.damage(4, 0, quarter)).toMatchObject({ hit: true, broken: true });
    expect(w.isOpen(4, 0)).toBe(true);
    expect(w.crackStage(4, 0)).toBe(0);
    expect(w.maxHpAt(4, 0)).toBe(0);
    expect(w.deepestDug).toBe(0);
    expect(w.tilesBroken).toBe(1);
    expect(w.damage(4, 0, 1).hit).toBe(false); // open space
    expect(w.damage(-1, 0, 1).hit).toBe(false); // casing
    expect(w.damage(4, -3, 1).hit).toBe(false); // sky
  });
});

describe('biomes of milestone 5', () => {
  const w = new World(12345);
  const count = (row0: number, row1: number, pred: (t: number) => boolean): number => {
    let n = 0;
    for (let r = row0; r <= row1; r++) for (let c = 0; c < w.cols; c++) if (pred(w.tileAt(c, r))) n++;
    return n;
  };

  it('ends every biome with a three-row slab from wall to wall', () => {
    for (let b = 0; b < BIOME_COUNT; b++) {
      const top = slabTopRow(b);
      expect(top).toBe(b * 100 + 97);
      for (let r = top; r < top + 3; r++) {
        expect(isSlabRow(r)).toBe(true);
        for (let c = 0; c < w.cols; c++) {
          // the Sealed Floor's rune locks sit in its top row
          if (b === 5 && r === top && RUNE_LOCK_COLS.includes(c)) expect(w.tileAt(c, r)).toBe(Tile.RuneLock);
          else expect(SLAB[w.tileAt(c, r)], `slab of biome ${b} at ${c},${r}`).toBe(1 + b);
        }
      }
      expect(isSlabRow(top - 1)).toBe(false);
      expect(SLAB[w.tileAt(5, top - 1)]).toBe(0);
    }
    expect(SLAB_TILES).toHaveLength(BIOME_COUNT);
  });

  it('builds the Fossil Beds from sandstone with amber and gold, the Crystal Caves from indigo with amethyst and sapphire', () => {
    expect(BIOMES[2].baseTile).toBe(Tile.Sandstone);
    expect(BIOMES[3].baseTile).toBe(Tile.Indigo);
    expect(oresOfBiome(2).map((o) => oreDef(o).key)).toEqual(['amber', 'gold']);
    expect(oresOfBiome(3).map((o) => oreDef(o).key)).toEqual(['amethyst', 'sapphire']);
    expect(count(200, 296, (t) => t === Tile.Sandstone)).toBeGreaterThan(1500);
    expect(count(200, 296, (t) => t === Tile.Amber)).toBeGreaterThan(40);
    expect(count(200, 296, (t) => t === Tile.Gold)).toBeGreaterThan(5);
    expect(count(300, 396, (t) => t === Tile.Indigo)).toBeGreaterThan(1500);
    expect(count(300, 396, (t) => t === Tile.Amethyst)).toBeGreaterThan(40);
    expect(count(300, 396, (t) => t === Tile.Sapphire)).toBeGreaterThan(5);
    // an ore keeps its worth: 12 times the one a biome above
    expect(ORES[5].value).toBe(ORES[3].value * 12);
    expect(ORES[7].value).toBe(ORES[5].value * 12);
  });

  it('hides finds in each biome: caches, geodes, fossils and a spread of crystal clusters', () => {
    const finds = (b: number, tile: number): number => count(b * 100, b * 100 + 99, (t) => t === tile);
    expect(finds(0, Tile.Cache)).toBeGreaterThanOrEqual(2);
    expect(finds(0, Tile.Cache)).toBeLessThanOrEqual(12);
    expect(finds(1, Tile.Geode)).toBeGreaterThanOrEqual(3);
    expect(finds(1, Tile.Geode)).toBeLessThanOrEqual(14);
    expect(finds(2, Tile.Fossil)).toBeGreaterThanOrEqual(5);
    expect(finds(2, Tile.Fossil)).toBeLessThanOrEqual(20);
    expect(finds(3, Tile.Crystal)).toBeGreaterThanOrEqual(30);
    expect(finds(3, Tile.Crystal)).toBeLessThanOrEqual(70);
    // none in the tutorial's ground, none in another biome's rock
    expect(count(0, 11, (t) => FIND[t] !== 0)).toBe(0);
    expect(finds(1, Tile.Cache) + finds(2, Tile.Geode) + finds(0, Tile.Fossil)).toBe(0);
    expect(tileDef(Tile.Fossil).brittle).toBe(2);
  });

  it('takes no damage on a slab tile and nothing below a whole slab', () => {
    const v = new World(3);
    v.lockedBelow = 99;
    expect(v.damage(5, 97, 1e9).hit).toBe(false);
    expect(v.damage(5, 120, 1e9).hit).toBe(false);
    expect(v.damage(5, 96, 1e9).broken).toBe(true);
  });
});

describe('digging', () => {
  /** A world with a 5x3 room dug out at rows 0-2, columns 8-12. */
  function room(): World {
    const w = new World(11, 24, 40);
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

describe('light grid', () => {
  it('lights the sky and the faces of the ground, not its inside', () => {
    const w = new World(3, 24, 60);
    const g = new LightGrid(w);
    g.compute();
    expect(g.dayAt(5, -1)).toBe(1);
    expect(g.dayAt(5, 0)).toBeGreaterThan(0.3); // surface row soaks up daylight
    expect(g.dayAt(5, 1)).toBeLessThan(g.dayAt(5, 0));
    expect(g.dayAt(5, 6)).toBe(0);
    expect(g.caveAt(5, 3)).toBe(0); // nothing dug: no work light
  });

  it('lets daylight fall down an open shaft and adds work light to dug cells', () => {
    const w = new World(3, 24, 60);
    for (let r = 0; r < 12; r++) w.damage(10, r, Infinity);
    const g = new LightGrid(w);
    g.compute();
    expect(g.dayAt(10, 11)).toBeGreaterThan(0.8);
    expect(g.dayAt(11, 11)).toBeGreaterThan(0.2); // the wall beside the shaft
    expect(g.dayAt(14, 11)).toBeLessThan(0.1); // a few tiles in, almost nothing is left
    expect(g.dayAt(18, 11)).toBe(0);
    expect(g.caveAt(10, 11)).toBeGreaterThan(0.5);
    expect(g.caveAt(11, 11)).toBeGreaterThan(0.2);
    expect(g.caveAt(11, 11)).toBeLessThan(g.caveAt(10, 11));
    expect(g.caveAt(15, 11)).toBe(0);
  });

  it('dims the work light toward the Crystal Caves, and brings some back below them', () => {
    expect(caveLight(0)).toBeGreaterThan(caveLight(200));
    expect(caveLight(200)).toBeGreaterThan(caveLight(300));
    expect(caveLight(300)).toBeGreaterThan(caveLight(350));
    expect(caveLight(350)).toBe(caveLight(390));
    expect(caveLight(450)).toBeGreaterThan(caveLight(350));
    expect(caveLight(450)).toBeLessThan(caveLight(200));
    expect(caveLight(450)).toBe(caveLight(650));
  });
});
