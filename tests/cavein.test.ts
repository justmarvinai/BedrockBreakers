import { describe, expect, it } from 'vitest';
import { TICK_HZ, TILE } from '../src/config';
import {
  CAVE_IN_BOUNTY_SHARE,
  ORE_BASE_VALUE,
  CAVE_IN_MIN_TILES,
  CHAIN_MAX_LINKS,
  FALL_ROWS_MAX,
  FIRST_SEAM_ROW,
  QUAKE_SECONDS,
  TREMBLE_SECONDS,
  chainBonus,
  chainWindow,
  magnitude,
} from '../src/game/balance';
import { parseSave, restore, serialize } from '../src/game/save';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { Support } from '../src/game/support';
import { LOOSE, RIGID, Tile, tileDef } from '../src/game/tiles';
import { World } from '../src/game/world';
import { Seam, generateTile, seamAt } from '../src/game/worldgen';

const idle: SimInput = { pointer: null, pressed: false, down: false, buy: [] };
const TREMBLE = Math.round(TREMBLE_SECONDS * TICK_HZ);
/** Left block of the test mine: columns 0..10 above the cut. */
const BLOCK_COLS = 11;
const CUT = 8;

function run(sim: Sim, ticks: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.step(idle);
    events.push(...sim.events);
  }
  return events;
}

/** Steps until nothing trembles, falls or slides any more. */
function settle(sim: Sim, max = 2000): SimEvent[] {
  const events = run(sim, 2);
  for (let i = 0; i < max && sim.collapse.busy; i++) events.push(...run(sim, 1));
  expect(sim.collapse.busy, 'the collapse came to rest').toBe(false);
  return events;
}

/**
 * A plain world of dirt (grass on top) with a two-wide lift shaft dug down
 * the middle to `depth`, so the ground left and right of it is two separate
 * blocks that only connect underneath.
 */
function mine(depth = 12, rows = 40): World {
  const w = new World(1, 24, rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r === 0 ? Tile.Grass : Tile.Dirt);
  for (let r = 0; r <= depth; r++) for (const c of [11, 12]) w.damage(c, r, Infinity);
  w.changes.length = 0;
  return w;
}

/** Opens the cut under the left block, from the shaft toward the wall, leaving `keep` tiles at the wall. */
function cut(w: World, row = CUT, keep = 0, height = 1): void {
  for (let h = 0; h < height; h++) for (let c = 10; c >= keep; c--) w.damage(c, row + h, Infinity);
}

function count(w: World, pred: (tile: number, col: number, row: number) => boolean): number {
  let n = 0;
  for (let r = 0; r < w.rows; r++) for (let c = 0; c < w.cols; c++) if (pred(w.tiles[r * w.cols + c], c, r)) n++;
  return n;
}

describe('support', () => {
  it('holds solid ground and the sides of a shaft', () => {
    const w = mine();
    expect(new Support(w).analyze()).toBe(0);
  });

  it('lets go of a block that is cut loose from wall to shaft: walls do not hold rock', () => {
    const w = mine();
    cut(w);
    const s = new Support(w);
    expect(s.analyze()).toBe(BLOCK_COLS * CUT);
    // every unsupported cell is above the cut and left of the shaft
    for (let k = 0; k < s.looseCount; k++) {
      expect(s.loose[k] % 24).toBeLessThan(11);
      expect(Math.floor(s.loose[k] / 24)).toBeLessThan(CUT);
    }
  });

  it('knows what would fall before the last tile goes', () => {
    const w = mine();
    cut(w, CUT, 1);
    const s = new Support(w);
    expect(s.analyze(), 'one tile still holds the block').toBe(0);
    expect(s.whatFalls(0, CUT)).toBe(BLOCK_COLS * CUT);
    expect(s.fallMass).toBeGreaterThan(BLOCK_COLS * CUT * 2);
    expect(s.fallMask[0 * 24 + 5]).toBe(1);
    expect(s.fallMask[CUT * 24 + 0], 'the keystone itself is not part of the fall').toBe(0);
    expect(s.fallMask[3 * 24 + 15], 'the other side of the shaft stays').toBe(0);
    // a tile that holds nothing
    expect(s.whatFalls(5, CUT + 1)).toBe(0);
    expect(s.fallMask[0 * 24 + 5]).toBe(0);
  });

  it('treats rock that stands on rubble as held, but only from below', () => {
    const w = mine();
    cut(w, CUT, 0, 3); // a cavity three rows high under the block
    const s = new Support(w);
    expect(s.analyze()).toBe(BLOCK_COLS * CUT);
    // a rubble pile up to the block's underside carries it
    for (let r = CUT; r < CUT + 3; r++) w.setTile(5, r, Tile.RubbleSoil);
    expect(s.analyze()).toBe(0);
    // take a tile out of the pile anywhere: it sinks, and the block has nothing under it
    expect(s.whatFalls(5, CUT + 2)).toBe(BLOCK_COLS * CUT);
    expect(s.whatFalls(5, CUT)).toBe(BLOCK_COLS * CUT);
    // a lone rock beside the pile, with air below, is not held by it
    w.setTile(4, CUT + 1, Tile.Dirt);
    expect(s.analyze()).toBe(1);
    expect(s.loose[0]).toBe((CUT + 1) * 24 + 4);
    // the same rock on top of a pile is
    w.setTile(4, CUT + 1, Tile.Air);
    w.setTile(8, CUT + 2, Tile.RubbleSoil);
    w.setTile(8, CUT + 1, Tile.Dirt);
    expect(s.analyze()).toBe(0);
  });

  it('finds every keystone at once for the stress view', () => {
    const w = mine();
    cut(w, CUT, 1);
    const s = new Support(w);
    s.stress();
    const key = CUT * 24 + 0;
    expect(s.load[key], 'the last tile of the cut carries the whole block').toBe(BLOCK_COLS * CUT);
    expect(s.risk[3 * 24 + 4], 'the block hangs on one tile').toBe(1);
    // the keystone itself stands on the single tile below it, which carries it and the block
    expect(s.risk[key]).toBe(1);
    expect(s.load[(CUT + 1) * 24 + 0]).toBe(BLOCK_COLS * CUT + 1);
    expect(s.risk[(CUT + 1) * 24 + 0]).toBe(0);
    expect(s.risk[3 * 24 + 15], 'the other side is safe').toBe(0);
    expect(s.load[20 * 24 + 5]).toBe(0);
    // with two tiles holding it, neither is a keystone
    const w2 = mine();
    cut(w2, CUT, 2);
    const s2 = new Support(w2);
    s2.stress();
    expect(s2.load[CUT * 24 + 0]).toBe(0);
    expect(s2.load[CUT * 24 + 1]).toBe(0);
    expect(s2.risk[3 * 24 + 4]).toBe(0);
    // stress() agrees with whatFalls() on a ragged mine
    const w3 = new World(5, 24, 60);
    for (let r = 0; r < 30; r++) for (let c = 9 + (r % 3); c < 14; c++) w3.damage(c, r, Infinity);
    for (let c = 2; c < 9; c++) w3.damage(c, 14, Infinity);
    for (let c = 15; c < 23; c++) w3.damage(c, 20 + (c % 2), Infinity);
    const s3 = new Support(w3);
    s3.stress();
    const check = new Support(w3);
    for (let r = 0; r <= 31; r++) {
      for (let c = 0; c < 24; c++) {
        const i = r * 24 + c;
        if (!RIGID[w3.tiles[i]]) continue;
        expect(s3.load[i], `load at ${c},${r}`).toBe(check.whatFalls(c, r));
      }
    }
  });
});

describe('cave-in', () => {
  it('trembles, lets go, comes down and leaves rubble and loot', () => {
    const sim = new Sim(1, mine());
    cut(sim.world, CUT, 1);
    expect(run(sim, 5).some((e) => e.type === 'tremble' || e.type === 'cavein')).toBe(false);
    const solidBefore = count(sim.world, (t) => t !== Tile.Air);
    sim.world.damage(0, CUT, Infinity);
    sim.collapse.opened(0, CUT);

    const first = run(sim, 1);
    expect(first.find((e) => e.type === 'tremble')).toMatchObject({ tiles: BLOCK_COLS * CUT });
    expect(sim.collapse.unstableCount).toBe(BLOCK_COLS * CUT);
    expect(sim.collapse.bodies.count, 'it only trembles at first').toBe(0);

    const warned = run(sim, TREMBLE - 2);
    expect(warned.some((e) => e.type === 'cavein')).toBe(false);
    const go = run(sim, 2);
    const caveIn = go.find((e) => e.type === 'cavein');
    expect(caveIn).toMatchObject({ tiles: BLOCK_COLS * CUT, big: true, chain: 0, col0: 0, col1: 10, row0: 0, row1: CUT - 1 });
    if (caveIn?.type !== 'cavein') throw new Error('no cave-in');
    expect(caveIn.magnitude).toBeCloseTo(magnitude(caveIn.mass), 6);
    expect(caveIn.magnitude).toBeGreaterThan(3);
    // it pays on the spot for the rock it brings down (a share of a coal tile per tile), with the Gravity Dividend on top
    expect(caveIn.bounty).toBeCloseTo(caveIn.tiles * CAVE_IN_BOUNTY_SHARE * ORE_BASE_VALUE * 1.25, 6);
    expect(sim.cash).toBeCloseTo(caveIn.bounty, 6);
    expect(sim.earned).toBeCloseTo(caveIn.bounty, 6);
    expect(sim.collapse.bodies.count).toBe(BLOCK_COLS * CUT);
    expect(count(sim.world, (t, c, r) => t !== Tile.Air && c < 11 && r < CUT), 'the block left the grid').toBe(0);

    const rest = settle(sim);
    const shattered = rest.filter((e) => e.type === 'break' && e.by === 'shatter').length;
    const impacts = rest.filter((e) => e.type === 'impact');
    expect(impacts.length).toBeGreaterThanOrEqual(BLOCK_COLS);
    expect(impacts.reduce((n, e) => n + (e.type === 'impact' ? e.count : 0), 0)).toBeGreaterThanOrEqual(BLOCK_COLS * CUT);
    // every tile of the block is now either rubble or was shattered
    const rubble = count(sim.world, (t) => LOOSE[t] === 1);
    expect(rubble + shattered).toBe(BLOCK_COLS * CUT);
    expect(rubble).toBeGreaterThan(shattered);
    // the keystone was dug; everything else is still there in some form
    expect(count(sim.world, (t) => t !== Tile.Air)).toBe(solidBefore - 1 - shattered);
    expect(sim.stats).toMatchObject({ caveIns: 1, tilesFallen: BLOCK_COLS * CUT, biggestTiles: BLOCK_COLS * CUT, bestChain: 1, shattered });
    expect(sim.seismo).toBeGreaterThan(0);
    expect(new Support(sim.world).analyze(), 'nothing hangs in the air afterwards').toBe(0);
  });

  it('keeps the lift shaft clear, and its rubble piles come to rest', () => {
    const sim = new Sim(1, mine(20));
    cut(sim.world, CUT, 0, 4); // a tall cavity: the block falls four rows and spills
    sim.collapse.opened(0, CUT);
    settle(sim);
    const w = sim.world;
    for (let r = 0; r <= 20; r++) {
      expect(w.isOpen(11, r), `lift column open at row ${r}`).toBe(true);
      expect(w.isOpen(12, r)).toBe(true);
    }
    // no rubble hangs in the air
    expect(count(w, (t, c, r) => LOOSE[t] === 1 && w.isOpen(c, r + 1))).toBe(0);
    expect(sim.lift.restY(w)).toBe(21 * TILE);
  });

  it('shatters more the harder it lands, and frees the ore with a bonus', () => {
    const weak = new Sim(1, mine());
    const strong = new Sim(1, mine());
    for (const sim of [weak, strong]) {
      for (const [c, r] of [[2, 3], [5, 5], [8, 2], [9, 6]]) sim.world.setTile(c, r, Tile.Copper);
      cut(sim.world);
      sim.collapse.opened(0, CUT);
    }
    weak.collapsePower = 0;
    // (falling rock hits with a share of the pick's damage: strong falls need a strong pick too)
    strong.levels.collapsePower = 60;
    strong.levels.pickPower = 50;
    strong.recompute();
    const a = settle(weak);
    const b = settle(strong);
    const shatteredA = a.filter((e) => e.type === 'break' && e.by === 'shatter').length;
    const shatteredB = b.filter((e) => e.type === 'break' && e.by === 'shatter').length;
    expect(shatteredA, 'even a gentle fall shatters a little').toBeGreaterThan(0);
    expect(shatteredA).toBeLessThan(BLOCK_COLS * CUT * 0.25);
    expect(shatteredB, 'enough power shatters everything').toBe(BLOCK_COLS * CUT);
    expect(count(strong.world, (t) => LOOSE[t] === 1)).toBe(0);
    // strong: all four copper tiles became gems, worth 25 % more than dug by hand
    expect(strong.gems.count + strong.lift.load).toBe(16);
    const banked = strong.gems.totalValue() + strong.lift.value;
    expect(banked).toBeCloseTo(4 * 15 * 1.25, 4);
    // weak: the copper that did not shatter is still there, inside the rubble
    const copperLeft = count(weak.world, (t) => t === Tile.RubbleCopper);
    const copperFreed = a.filter((e) => e.type === 'break' && e.ore === tileDef(Tile.Copper).ore).length;
    expect(copperLeft + copperFreed).toBe(4);
    expect(tileDef(Tile.RubbleCopper).hp).toBeCloseTo(tileDef(Tile.Copper).hp * 0.3, 6);
  });

  it('hits what it lands on', () => {
    const sim = new Sim(1, mine(20));
    // (falls hit with a share of the pick's damage: a fall that smashes the floor needs a good pick)
    sim.levels.collapsePower = 30;
    sim.levels.pickPower = 30;
    sim.recompute();
    cut(sim.world, CUT, 0, 3);
    sim.collapse.opened(0, CUT);
    const events = settle(sim);
    const smashed = events.filter((e) => e.type === 'break' && e.by === 'impact');
    expect(smashed.length, 'the floor under the fall broke').toBeGreaterThan(5);
    for (const e of smashed) if (e.type === 'break') expect(e.row).toBeGreaterThanOrEqual(CUT + 3);
    expect(sim.world.tilesBroken).toBeGreaterThan(0);
  });

  it('counts cave-ins in quick succession as a chain', () => {
    const sim = new Sim(1, mine(30));
    const window = Math.round(chainWindow(0) * TICK_HZ);
    cut(sim.world, CUT);
    sim.collapse.opened(0, CUT);
    const first = run(sim, TREMBLE + 2).find((e) => e.type === 'cavein');
    expect(first).toMatchObject({ chain: 0 });
    // the right-hand block goes while the first is still fresh
    for (let c = 13; c < 24; c++) sim.world.damage(c, CUT, Infinity);
    sim.collapse.opened(23, CUT);
    const second = run(sim, TREMBLE + 2).find((e) => e.type === 'cavein');
    expect(second).toMatchObject({ chain: 1, big: true });
    if (first?.type !== 'cavein' || second?.type !== 'cavein') throw new Error('no cave-in');
    // the same amount of rock pays 20 % more as the second link of a chain
    expect(second.bounty / second.tiles).toBeCloseTo((first.bounty / first.tiles) * 1.2, 6);
    expect(sim.stats.bestChain).toBe(2);
    settle(sim);
    run(sim, window + 5);
    // much later: a new chain
    for (let c = 0; c < 11; c++) sim.world.damage(c, 20, Infinity);
    sim.collapse.opened(0, 20);
    const third = run(sim, TREMBLE + 2).find((e) => e.type === 'cavein');
    expect(third).toMatchObject({ chain: 0 });
  });

  it('caps the chain bonus, and the height a fall counts for its impact', () => {
    expect(chainBonus(0)).toBe(1);
    expect(chainBonus(2)).toBeCloseTo(1.44, 9);
    expect(chainBonus(40), 'a long chain pays like the last counted link').toBe(chainBonus(CHAIN_MAX_LINKS));
    // the left block drops down a hole 50 rows deep: it lands as if from FALL_ROWS_MAX rows
    const sim = new Sim(1, mine(12, 80));
    sim.levels.collapsePower = 10;
    sim.recompute();
    for (let r = CUT + 1; r < CUT + 51; r++) for (let c = 0; c <= 10; c++) sim.world.damage(c, r, Infinity);
    cut(sim.world, CUT);
    sim.collapse.opened(0, CUT);
    const impacts = settle(sim).filter((e) => e.type === 'impact');
    expect(impacts.length).toBeGreaterThan(0);
    // (an impact event sums the pieces that came down in one column at once)
    const hardest = Math.max(...impacts.map((e) => (e.type === 'impact' ? e.energy / e.count : 0)));
    expect(hardest).toBeCloseTo(sim.collapsePower * FALL_ROWS_MAX, 3);
  });

  it('does not count a crumble of a few tiles as a cave-in', () => {
    const sim = new Sim(1, mine());
    // a small overhang: three tiles hanging from one
    for (const [c, r] of [[10, 4], [10, 5], [10, 6], [9, 6], [8, 6], [9, 4], [8, 4], [7, 4], [7, 5], [7, 6]]) sim.world.damage(c, r, Infinity);
    sim.collapse.opened(10, 4);
    expect(CAVE_IN_MIN_TILES).toBeGreaterThan(2);
    const events = settle(sim);
    const caveIn = events.find((e) => e.type === 'cavein');
    expect(caveIn).toMatchObject({ tiles: 2, big: false, chain: 0, bounty: 0 });
    expect(sim.cash).toBe(0);
    expect(sim.stats.caveIns).toBe(0);
    expect(sim.seismo).toBe(0);
  });

  it('brings down rock that stood on rubble when the rubble is dug away', () => {
    const sim = new Sim(1, mine());
    cut(sim.world, CUT, 0, 2);
    // one pile holds the block up
    sim.world.setTile(5, CUT + 1, Tile.RubbleSoil);
    sim.world.setTile(5, CUT, Tile.RubbleSoil);
    expect(run(sim, TREMBLE + 5).some((e) => e.type === 'cavein')).toBe(false);
    sim.world.damage(5, CUT + 1, Infinity);
    sim.collapse.opened(5, CUT + 1);
    const events = settle(sim);
    expect(events.find((e) => e.type === 'cavein')).toMatchObject({ tiles: BLOCK_COLS * CUT });
  });

  it('fills the seismograph and breaks into a quake that cracks the mine by itself', () => {
    const sim = new Sim(1, mine(20));
    sim.seismo = 0.999;
    cut(sim.world);
    sim.collapse.opened(0, CUT);
    const start = run(sim, TREMBLE + 3);
    expect(start.find((e) => e.type === 'quake')).toMatchObject({ on: true });
    expect(sim.quaking).toBe(true);
    expect(sim.stats.quakes).toBe(1);
    const broken = sim.world.tilesBroken;
    const during = run(sim, Math.round(QUAKE_SECONDS * TICK_HZ) - 10);
    expect(sim.quaking).toBe(true);
    expect(during.filter((e) => e.type === 'break' && e.by === 'quake').length).toBeGreaterThan(20);
    expect(sim.world.tilesBroken).toBeGreaterThan(broken + 20);
    const end = run(sim, 20);
    expect(end.find((e) => e.type === 'quake')).toMatchObject({ on: false });
    expect(sim.quaking).toBe(false);
    expect(sim.seismo).toBe(0);
  });

  it('unlocks the gravity lines with the first cave-in', () => {
    const sim = new Sim(1, mine());
    sim.cash = 1e6;
    expect(sim.unlocked('collapsePower')).toBe(false);
    cut(sim.world);
    sim.collapse.opened(0, CUT);
    settle(sim);
    expect(sim.unlocked('collapsePower')).toBe(true);
    const before = sim.collapsePower;
    sim.step({ ...idle, buy: ['collapsePower', 'looseGround', 'dividend', 'aftershock', 'longEcho', 'stressSense'] });
    expect(sim.collapsePower).toBeGreaterThan(before);
    expect(sim.world.looseScale).toBeCloseTo(0.95, 6);
    expect(sim.gravityBonus).toBeCloseTo(1.3, 6);
    expect(sim.aftershock).toBe(1);
    expect(sim.chainTicks).toBe(Math.round(2.25 * TICK_HZ));
    expect(sim.stressRange).toBe(5);
    // rubble that already lies around got softer too
    const w = sim.world;
    const i = w.tiles.findIndex((t) => LOOSE[t] === 1);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(w.hp[i]).toBeCloseTo(w.hpOf(w.tiles[i], Math.floor(i / w.cols)), 6);
  });

  it('is deterministic', () => {
    const a = new Sim(3, mine(20));
    const b = new Sim(3, mine(20));
    for (const sim of [a, b]) {
      cut(sim.world, CUT, 0, 3);
      sim.collapse.opened(0, CUT);
      settle(sim);
    }
    expect(Array.from(a.world.tiles)).toEqual(Array.from(b.world.tiles));
    expect(a.gems.count).toBe(b.gems.count);
  });
});

describe('saving a mine with rubble', () => {
  it('round-trips the ground, the records and the seismograph', () => {
    const sim = new Sim(9);
    const w = sim.world;
    for (let r = 0; r <= 14; r++) for (const c of [11, 12]) w.damage(c, r, Infinity);
    for (let c = 10; c >= 0; c--) w.damage(c, FIRST_SEAM_ROW, Infinity);
    sim.collapse.opened(0, FIRST_SEAM_ROW);
    settle(sim);
    expect(count(w, (t) => LOOSE[t] === 1)).toBeGreaterThan(40);
    sim.tutorial = 3;
    sim.levels.looseGround = 4;
    sim.recompute();
    const text = JSON.stringify(serialize(sim, undefined, 123));
    expect(text.length, 'the save stays small').toBeLessThan(4000);
    const data = parseSave(text);
    expect(data).not.toBeNull();
    const back = restore(data!);
    expect(back).not.toBeNull();
    expect(Array.from(back!.world.tiles)).toEqual(Array.from(w.tiles));
    expect(back!.world.deepestDug).toBe(w.deepestDug);
    expect(back!.stats).toEqual(sim.stats);
    expect(back!.seismo).toBeCloseTo(sim.seismo, 9);
    expect(back!.tutorial).toBe(3);
    expect(back!.world.looseScale).toBeCloseTo(sim.world.looseScale, 9);
    expect(new Support(back!.world).analyze()).toBe(0);
    // rubble HP respects Loose Ground after loading
    const i = back!.world.tiles.findIndex((t) => LOOSE[t] === 1);
    expect(back!.world.hp[i]).toBeCloseTo(back!.world.hpOf(back!.world.tiles[i], Math.floor(i / 24)), 6);
  });

  it('pays out ore that is in the air and still loads a save from before cave-ins', () => {
    const sim = new Sim(1, mine());
    sim.world.setTile(4, 4, Tile.Copper);
    cut(sim.world);
    sim.collapse.opened(0, CUT);
    run(sim, TREMBLE + 3);
    expect(sim.collapse.bodies.count).toBeGreaterThan(0);
    expect(serialize(sim, undefined, 0).cash - sim.cash, 'the copper tile in the air is paid out').toBeCloseTo(15, 6);

    // version 1: seed + one bit per dug cell
    const old = new Sim(4);
    for (let r = 0; r < 6; r++) old.world.damage(11, r, Infinity);
    const bits = old.world.dugBits(700);
    let s = '';
    for (const b of bits) s += String.fromCharCode(b);
    const v1 = { v: 1, savedAt: 1, seed: 4, cols: 24, rows: 700, dug: btoa(s), cash: 42, earned: 50, levels: { pickPower: 3 }, nextFlag: 25, tilesBroken: 6 };
    const back = restore(parseSave(JSON.stringify(v1))!);
    expect(back).not.toBeNull();
    expect(back!.cash).toBe(42);
    expect(back!.levels.pickPower).toBe(3);
    expect(back!.levels.collapsePower).toBe(0);
    expect(back!.world.isOpen(11, 5)).toBe(true);
    expect(back!.world.deepestDug).toBe(5);
    expect(back!.stats.caveIns).toBe(0);
  });

  it('rejects ground data that does not fit', () => {
    const sim = new Sim(2);
    sim.world.damage(5, 0, Infinity);
    const data = serialize(sim, undefined, 0);
    expect(restore({ ...data, grid: btoa('\x05\x02') })).toBeNull();
    expect(restore({ ...data, grid: btoa('\x18\x63\x18\x02') }), 'unknown tile id').toBeNull();
    expect(restore({ ...data, gridRows: 9999 })).toBeNull();
    expect(restore({ ...data, grid: undefined, gridRows: undefined })).toBeNull();
  });
});

describe('ground that invites a cave-in', () => {
  it('has a soft seam from wall to wall at the tutorial depth, and more below', () => {
    for (const seed of [1, 7, 99, 12345]) {
      expect(seamAt(seed, FIRST_SEAM_ROW)).toBe(Seam.Full);
      for (let c = 0; c < 24; c++) expect(generateTile(seed, c, FIRST_SEAM_ROW)).toBe(Tile.Sand);
      let seams = 0;
      let last = -99;
      for (let r = 0; r < 700; r++) {
        if (seamAt(seed, r) === Seam.None) continue;
        seams++;
        expect(r - last, 'seams are well apart').toBeGreaterThanOrEqual(9);
        last = r;
      }
      expect(seams).toBeGreaterThan(40);
      expect(seams).toBeLessThan(75);
    }
    // below Topsoil a seam is shale
    const row = [...Array(200).keys()].find((r) => r > 100 && seamAt(7, r) === Seam.Full)!;
    expect(generateTile(7, 3, row)).toBe(Tile.Shale);
    expect(tileDef(Tile.Sand).hp).toBeLessThan(tileDef(Tile.Dirt).hp * 0.5);
    expect(tileDef(Tile.Shale).hp).toBeLessThan(tileDef(Tile.Rock).hp * 0.5);
  });

  it('half seams still reach the middle, where the shaft is', () => {
    let left = 0;
    let right = 0;
    for (let r = 0; r < 700; r++) {
      const kind = seamAt(7, r);
      if (kind === Seam.Left) {
        left++;
        expect(tileDef(generateTile(7, 0, r)).hp).toBeLessThan(1);
        expect(tileDef(generateTile(7, 12, r)).hp).toBeLessThan(1);
        expect(tileDef(generateTile(7, 20, r)).hp).toBeGreaterThanOrEqual(1);
      } else if (kind === Seam.Right) {
        right++;
        expect(tileDef(generateTile(7, 23, r)).hp).toBeLessThan(1);
        expect(tileDef(generateTile(7, 11, r)).hp).toBeLessThan(1);
      }
    }
    expect(left).toBeGreaterThan(2);
    expect(right).toBeGreaterThan(2);
  });

  it('carries more ore right above a seam', () => {
    let above = 0;
    let aboveCells = 0;
    let other = 0;
    let otherCells = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (let r = 1; r < 200; r++) {
        if (seamAt(seed, r) !== Seam.None) continue;
        let near = false;
        for (let k = 1; k <= 5; k++) if (seamAt(seed, r + k) === Seam.Full) near = true;
        for (let c = 0; c < 24; c++) {
          const ore = tileDef(generateTile(seed, c, r)).ore !== 0;
          if (near) {
            aboveCells++;
            if (ore) above++;
          } else {
            otherCells++;
            if (ore) other++;
          }
        }
      }
    }
    expect(above / aboveCells).toBeGreaterThan((other / otherCells) * 1.25);
  });
});
