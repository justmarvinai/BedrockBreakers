import { describe, expect, it } from 'vitest';
import { TICK_HZ, TILE } from '../src/config';
import { Find } from '../src/art/finds';
import {
  CAVE_IN_MIN_TILES,
  DEEP_CAVE_IN_TILES,
  HEAT_PER_SECOND,
  LAVA_COOL_SECONDS,
  LAVA_POCKET_UNITS,
  POCKET_HEAT,
  RELIC_CORES,
  SLAB_ARMOR,
  SLAB_BIT_MULT,
  VENT_HEAT_MULT,
} from '../src/game/balance';
import { COLLECTION_SETS } from '../src/game/finds';
import { parseSave, restore, serialize } from '../src/game/save';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { SlabRule } from '../src/game/slabs';
import { LOOSE, RIGID, Tile } from '../src/game/tiles';
import { World } from '../src/game/world';
import { slabTopRow } from '../src/game/worldgen';

const idle: SimInput = { pointer: null, pressed: false, down: false, buy: [] };

function run(sim: Sim, ticks: number, input: SimInput = idle): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.step(input);
    events.push(...sim.events);
  }
  return events;
}

const at = (col: number, row: number): { x: number; y: number } => ({ x: col * TILE + 8, y: row * TILE + 8 });

/** One click of the pick on cell (col, row). */
function click(sim: Sim, col: number, row: number): SimEvent[] {
  const pointer = at(col, row);
  const events = run(sim, 1, { pointer, pressed: true, down: true, buy: [] });
  events.push(...run(sim, 6, { pointer, pressed: false, down: false, buy: [] }));
  return events;
}

/** Holds the button down on cell (col, row) for `seconds`. */
function hold(sim: Sim, col: number, row: number, seconds: number): SimEvent[] {
  const pointer = at(col, row);
  const events = run(sim, 1, { pointer, pressed: true, down: true, buy: [] });
  events.push(...run(sim, Math.round(seconds * TICK_HZ), { pointer, pressed: false, down: true, buy: [] }));
  return events;
}

function ofType<T extends SimEvent['type']>(events: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] {
  return events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
}

/** A real world with the shaft (columns 10-13) dug down to `row`, every slab above broken. */
function shaftTo(row: number, seed = 7): Sim {
  const sim = new Sim(seed);
  const w = sim.world;
  for (let b = 0; b < 7 && slabTopRow(b) < row; b++) sim.slabs.breakSlab(b);
  // (wide enough for the lift's columns and the drill rig's lane beside them)
  for (let r = 0; r <= row; r++) for (let c = 10; c <= 14; c++) w.setTile(c, r, Tile.Air);
  w.deepestDug = row;
  sim.slabs.sync();
  sim.lift.park(w);
  return sim;
}

/** The shaft dug down onto the slab of biome `b`; `open` also opens the cell above the slab in those columns. */
function onSlab(b: number, open: readonly number[] = []): Sim {
  const top = slabTopRow(b);
  const sim = shaftTo(top - 1);
  for (const c of open) sim.world.setTile(c, top - 1, Tile.Air);
  run(sim, 1);
  return sim;
}

/** Sets the debug multiplier so that one pick hit on a slab does `share` of its pool. */
function slabShare(sim: Sim, b: number, share: number): void {
  // (trophies for the slabs already broken add to every hit on a slab)
  sim.cheatPower = (sim.slabs.max[b] * share) / (sim.power * sim.slabMult);
}

describe('the Magma: heat', () => {
  it('heats the pick while it swings, overheats it, and lets it strike again once cool', () => {
    const sim = shaftTo(430);
    sim.world.setTile(14, 425, Tile.Magma);
    const events = hold(sim, 14, 425, 5);
    expect(ofType(events, 'overheat')).toEqual([{ type: 'overheat', on: true }]);
    expect(sim.heat.overheated).toBe(true);
    // an overheated pick does not strike, and a click is told so
    const swung = sim.sinceSwing;
    const more = click(sim, 14, 425);
    expect(more.some((e) => e.type === 'tooHot')).toBe(true);
    expect(sim.sinceSwing).toBeGreaterThan(swung);
    const cool = run(sim, 3 * TICK_HZ);
    expect(ofType(cool, 'overheat')).toEqual([{ type: 'overheat', on: false }]);
    expect(click(sim, 14, 425).some((e) => e.type === 'hit' || e.type === 'break')).toBe(true);
  });

  it('makes the same heat per second at any swing speed, none outside the Magma', () => {
    const slow = shaftTo(430);
    const fast = shaftTo(430);
    fast.levels.swingSpeed = 20;
    fast.recompute();
    for (const s of [slow, fast]) {
      s.world.setTile(14, 425, Tile.Magma);
      hold(s, 14, 425, 2);
    }
    expect(fast.rate).toBeGreaterThan(slow.rate * 1.5);
    expect(slow.heat.level).toBeCloseTo(2 * HEAT_PER_SECOND, 1);
    expect(fast.heat.level).toBeCloseTo(2 * HEAT_PER_SECOND, 1);
    const stone = shaftTo(150);
    stone.world.setTile(14, 140, Tile.Rock);
    hold(stone, 14, 140, 3);
    expect(stone.heat.level).toBe(0);
  });

  it('Heat Shield takes heat off; the Coolant Pump and Cool Head cool faster', () => {
    const shielded = shaftTo(430);
    shielded.levels.heatShield = 20;
    shielded.recompute();
    shielded.world.setTile(14, 425, Tile.Magma);
    hold(shielded, 14, 425, 5);
    expect(shielded.heat.overheated).toBe(false);
    expect(shielded.heat.level).toBeCloseTo(5 * HEAT_PER_SECOND * Math.pow(0.95, 20), 1);

    const cooling = (setup: (s: Sim) => void): number => {
      const s = shaftTo(430);
      setup(s);
      s.recompute();
      s.heat.add(2);
      expect(s.heat.overheated).toBe(true);
      let ticks = 0;
      while (s.heat.overheated && ticks < 600) {
        run(s, 1);
        ticks++;
      }
      return ticks;
    };
    const plain = cooling(() => {});
    const pump = cooling((s) => s.blueprints.add('coolantPump'));
    const head = cooling((s) => (s.levels.heatShield = 25));
    expect(pump / plain).toBeCloseTo(0.5, 1);
    expect(head / plain).toBeCloseTo(0.5, 1);
  });
});

describe('the Magma: lava', () => {
  it('a broken lava pocket pours lava that runs down, rests and sets into slag, never in the lift shaft', () => {
    const sim = shaftTo(430);
    const w = sim.world;
    w.setTile(14, 420, Tile.LavaPocket);
    sim.cheatPower = 1e30;
    const events = click(sim, 14, 420);
    const spill = ofType(events, 'lavaSpill');
    expect(spill).toHaveLength(1);
    expect(spill[0].cells).toBe(LAVA_POCKET_UNITS);
    expect(sim.heat.level).toBeGreaterThanOrEqual(POCKET_HEAT);
    const later = run(sim, Math.round((LAVA_COOL_SECONDS + 4) * TICK_HZ));
    const cooled = ofType(later, 'lavaCool');
    expect(sim.lava.count).toBe(0);
    expect(cooled.length).toBe(LAVA_POCKET_UNITS);
    // it ran down to the bottom of the shaft
    for (const e of cooled) expect(e.row).toBe(430);
    for (const e of cooled) {
      const lift = e.col === sim.lift.col0 || e.col === sim.lift.col0 + 1;
      expect(e.slag).toBe(!lift);
      expect(w.tileAt(e.col, e.row)).toBe(lift ? Tile.Air : Tile.Slag);
    }
    expect(LOOSE[Tile.Slag]).toBe(1);
  });

  it('heavy magma rock hits harder when it lands', () => {
    const impactOf = (tile: number): number => {
      const w = new World(1, 24, 30);
      for (let r = 0; r < 30; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r >= 20 ? Tile.Rock : Tile.Air);
      // one tile on a single prop over a deep gap
      w.setTile(5, 10, tile);
      w.setTile(5, 11, Tile.Rock);
      w.deepestDug = 19;
      const sim = new Sim(1, w);
      w.damage(5, 11, Infinity);
      sim.collapse.opened(5, 11);
      const events = run(sim, 4 * TICK_HZ);
      return ofType(events, 'impact').reduce((a, e) => a + e.energy, 0);
    };
    expect(impactOf(Tile.Magma) / impactOf(Tile.Rock)).toBeCloseTo(1.5, 5);
  });
});

describe('the deep slabs', () => {
  it('the Basalt Cap vents heat into the pick, and lava seeps up every tenth of its pool', () => {
    const rock = shaftTo(480);
    rock.world.setTile(14, 470, Tile.Magma);
    click(rock, 14, 470);
    const cap = onSlab(4);
    expect(cap.slabs.rule(4)).toBe(SlabRule.Vents);
    click(cap, 11, slabTopRow(4));
    expect(cap.heat.level / rock.heat.level).toBeCloseTo(VENT_HEAT_MULT, 5);

    const seeping = onSlab(4);
    slabShare(seeping, 4, 0.12);
    const events = click(seeping, 11, slabTopRow(4));
    const seep = ofType(events, 'lavaSpill').filter((e) => e.seep);
    expect(seep).toHaveLength(1);
    expect(seeping.lava.count).toBeGreaterThan(0);
    expect(seeping.lava.all.every((i) => Math.floor(i / seeping.world.cols) < slabTopRow(4))).toBe(true);
  });

  it('the Sealed Floor takes nothing until its four rune locks are broken', () => {
    const sim = onSlab(5, [3, 9, 14, 20]);
    const top = slabTopRow(5);
    expect(sim.slabs.locksLeft(5)).toBe(4);
    slabShare(sim, 5, 0.05);
    const blocked = ofType(click(sim, 11, top), 'slabHit');
    expect(blocked[0].blocked).toBe('sealed');
    expect(blocked[0].damage).toBe(0);
    sim.cheatPower = 1e30;
    const lefts: number[] = [];
    for (const c of [3, 9, 14, 20]) {
      for (const e of ofType(click(sim, c, top), 'lockBroken')) lefts.push(e.left);
      // the plate is whole again where the lock was
      expect(sim.world.tileAt(c, top)).toBe(Tile.SlabSealed);
    }
    expect(lefts).toEqual([3, 2, 1, 0]);
    expect(sim.slabs.isBroken(5)).toBe(false);
    slabShare(sim, 5, 0.05);
    const hit = ofType(click(sim, 11, top), 'slabHit');
    expect(hit[0].damage).toBeGreaterThan(0);
  });

  it('The Bedrock takes the rules of the slabs above in turn and seals itself at the last', () => {
    const sim = onSlab(6);
    const top = slabTopRow(6);
    expect(sim.slabs.rule(6)).toBe(SlabRule.Regrows);
    slabShare(sim, 6, 0.1);
    click(sim, 11, top);
    const lost = sim.slabs.lost(6);
    run(sim, 6 * TICK_HZ);
    expect(sim.slabs.lost(6)).toBeLessThan(lost);

    slabShare(sim, 6, 0.3);
    const events = click(sim, 11, top);
    expect(ofType(events, 'slabPhase').map((e) => e.phase)).toEqual([1]);
    expect(sim.slabs.rule(6)).toBe(SlabRule.Armored);
    slabShare(sim, 6, 0.01);
    const armored = ofType(click(sim, 11, top), 'slabHit')[0];
    expect(armored.blocked).toBe('armor');
    expect(armored.damage).toBeCloseTo(sim.slabs.max[6] * 0.01 * SLAB_ARMOR, 0);

    // a big blow stops at the seal: four fifths of the pool, and the rune locks appear
    slabShare(sim, 6, 0.9);
    const sealing = click(sim, 11, top);
    expect(sim.slabs.lost(6)).toBeCloseTo(0.8, 9);
    expect(ofType(sealing, 'slabPhase').map((e) => e.phase)).toContain(4);
    expect(sim.slabs.rule(6)).toBe(SlabRule.Sealed);
    expect(sim.slabs.locksLeft(6)).toBe(4);
    expect(ofType(click(sim, 11, top), 'slabHit')[0].blocked).toBe('sealed');
  });
});

describe('the Ancient Ruins', () => {
  /**
   * A test mine: ground from row 17, an arch on it (pillars at columns 2
   * and 8, a span at row 10 with the keystone at column 5) and a block of
   * dirt that stands on nothing but the span.
   */
  function archMine(): Sim {
    const w = new World(1, 24, 40);
    for (let r = 0; r < 40; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r >= 17 ? Tile.Rock : Tile.Air);
    for (let c = 2; c <= 8; c++) w.setTile(c, 10, c === 5 ? Tile.Keystone : Tile.Arch);
    for (const c of [3, 7]) w.setTile(c, 11, Tile.Arch);
    for (let r = 11; r <= 16; r++) for (const c of [2, 8]) w.setTile(c, r, Tile.Arch);
    for (let r = 7; r <= 9; r++) for (let c = 2; c <= 8; c++) w.setTile(c, r, Tile.Dirt);
    w.deepestDug = 16;
    return new Sim(1, w);
  }

  it('an arch is a pillar: breaking its keystone brings every arch stone down, and what it held', () => {
    const sim = archMine();
    const stones = sim.world.tiles.filter((t) => t === Tile.Arch).length;
    expect(run(sim, 30).some((e) => e.type === 'cavein')).toBe(false);
    sim.cheatPower = 1e30;
    const events = click(sim, 5, 10);
    events.push(...run(sim, 3 * TICK_HZ));
    expect(ofType(events, 'archFall')).toEqual([expect.objectContaining({ stones })]);
    expect(sim.world.tiles.some((t) => t === Tile.Arch)).toBe(false);
    const caveIns = ofType(events, 'cavein');
    expect(caveIns.reduce((a, e) => a + e.tiles, 0)).toBeGreaterThanOrEqual(21);
    expect(sim.stats.arches).toBe(1);
  });

  it('rune stones and relics fill their sets, the first missing piece first; relics pay a Plate Core', () => {
    const sim = shaftTo(60);
    sim.cheatPower = 1e30;
    const tablets = COLLECTION_SETS.find((s) => s.id === 'lostTablets')!;
    const regalia = COLLECTION_SETS.find((s) => s.id === 'royalRegalia')!;
    const found: string[] = [];
    for (let k = 0; k <= tablets.pieces.length; k++) {
      sim.world.setTile(14, 20 + k, Tile.RuneStone);
      const f = ofType(click(sim, 14, 20 + k), 'find');
      expect(f[0].kind).toBe(Find.Rune);
      found.push(f[0].piece!);
      expect(f[0].duplicate).toBe(k === tablets.pieces.length);
      if (k === tablets.pieces.length) expect(f[0].cash).toBeGreaterThan(0);
    }
    expect(found.slice(0, tablets.pieces.length)).toEqual(tablets.pieces);
    const cores = sim.cores;
    sim.world.setTile(9, 30, Tile.Relic);
    const relic = ofType(click(sim, 9, 30), 'find')[0];
    expect(relic.kind).toBe(Find.Relic);
    expect(relic.piece).toBe(regalia.pieces[0]);
    expect(relic.cores).toBe(RELIC_CORES);
    expect(sim.cores).toBe(cores + RELIC_CORES);
    expect(relic.cash).toBeGreaterThan(0);
    expect(sim.stats.relics).toBe(1);
    expect(sim.stats.runes).toBe(tablets.pieces.length + 1);
  });
});

describe('the Core', () => {
  it('core rock grows back into cells left open, never in the lift shaft', () => {
    const sim = shaftTo(650);
    const w = sim.world;
    for (let r = 639; r <= 641; r++) for (let c = 14; c <= 16; c++) w.setTile(c, r, Tile.Core);
    w.setTile(15, 640, Tile.Air);
    const events = run(sim, 150 * TICK_HZ);
    expect(RIGID[w.tileAt(15, 640)]).toBe(1);
    expect(ofType(events, 'regrow').some((e) => e.col === 15 && e.row === 640)).toBe(true);
    for (let r = 600; r <= 650; r++) for (const c of [sim.lift.col0, sim.lift.col0 + 1]) expect(w.tileAt(c, r)).toBe(Tile.Air);
  });

  it('deep down, the first cave-in of each size in a biome drops a Plate Core', () => {
    const sim = new Sim(3);
    const caveIn = (tiles: number, row: number): SimEvent[] => {
      sim.caveIn({ tiles, mass: tiles, magnitude: 2, chain: 0, big: true, col0: 2, col1: 6, row0: row - 2, row1: row, x: 64, y: row * TILE });
      return [...sim.events];
    };
    caveIn(DEEP_CAVE_IN_TILES[2] + 5, 150);
    expect(sim.cores).toBe(0);
    sim.events.length = 0;
    const first = caveIn(DEEP_CAVE_IN_TILES[1] + 1, 250);
    expect(ofType(first, 'deepCore').map((e) => e.tiles)).toEqual([DEEP_CAVE_IN_TILES[0], DEEP_CAVE_IN_TILES[1]]);
    expect(sim.cores).toBe(2);
    sim.events.length = 0;
    caveIn(DEEP_CAVE_IN_TILES[1] + 1, 260);
    expect(sim.cores).toBe(2);
    sim.events.length = 0;
    caveIn(DEEP_CAVE_IN_TILES[2], 270);
    caveIn(DEEP_CAVE_IN_TILES[0], 350);
    expect(sim.cores).toBe(4);
    const back = restore(parseSave(JSON.stringify(serialize(sim, undefined, 0)))!)!;
    expect([...back.deepRecords]).toEqual([...sim.deepRecords]);
  });
});

describe('the Workshop machines', () => {
  it('Second Cage: as the full cage leaves, the twin comes down and fills while the first unloads', () => {
    const sim = shaftTo(40);
    sim.blueprints.add('secondCage');
    sim.recompute();
    const lift = sim.lift;
    for (let k = 0; k < sim.capacity; k++) lift.receive(5);
    const events: SimEvent[] = [];
    for (let i = 0; i < 20 * TICK_HZ && !events.some((e) => e.type === 'sale'); i++) events.push(...run(sim, 1));
    expect(events.some((e) => e.type === 'sale')).toBe(true);
    // the twin is at the bottom already, taking gems
    expect(lift.phase).toBe('docked');
    expect(lift.y).toBe(lift.restY(sim.world));
    expect(lift.twinY).toBe(0);
    expect(lift.accepting).toBe(true);
    // and cannot leave before the one at the top has unloaded
    lift.receive(5);
    expect(lift.topTimer).toBeGreaterThan(0);
  });

  it('Slab Bit: the rig hits slabs three times as hard', () => {
    const grind = (bit: boolean): number => {
      const sim = shaftTo(slabTopRow(0) - 1);
      sim.levels.drillPower = 10;
      if (bit) sim.blueprints.add('slabBit');
      sim.recompute();
      sim.drill.park(sim.world, sim.lift);
      const before = sim.slabs.hp[0];
      run(sim, 60);
      return before - sim.slabs.hp[0];
    };
    expect(grind(true) / grind(false)).toBeCloseTo(SLAB_BIT_MULT, 5);
  });

  it('Rubble Chute: rubble under the docked cage crumbles straight into it', () => {
    const sim = shaftTo(40);
    sim.blueprints.add('rubbleChute');
    sim.recompute();
    const rest = sim.lift.restRow(sim.world);
    sim.world.setTile(sim.lift.col0, rest + 1, Tile.RubbleCoal);
    const events = run(sim, TICK_HZ);
    expect(events.some((e) => e.type === 'chute')).toBe(true);
    expect(sim.gems.count + sim.lift.load).toBeGreaterThan(0);
    for (let i = 0; i < sim.gems.count; i++) expect(sim.gems.tagged[i]).toBe(1);
  });

  it('Conveyor: rubble and loose gems on a floor move toward the shaft', () => {
    const sim = shaftTo(40);
    const w = sim.world;
    for (let c = 14; c <= 20; c++) for (const r of [29, 30]) w.setTile(c, r, Tile.Air);
    w.setTile(19, 30, Tile.RubbleSoil);
    sim.blueprints.add('conveyor');
    sim.recompute();
    run(sim, 2 * TICK_HZ);
    expect(w.tileAt(19, 30)).toBe(Tile.Air);
    expect(LOOSE[w.tileAt(18, 30)]).toBe(1);
  });
});

describe('the Workshop abilities', () => {
  /** A block of dirt (21 tiles) standing on a single prop over open ground. */
  function mushroom(): Sim {
    const w = new World(1, 24, 30);
    for (let r = 0; r < 30; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r >= 9 ? Tile.Rock : Tile.Air);
    for (let r = 5; r <= 7; r++) for (let c = 3; c <= 9; c++) w.setTile(c, r, Tile.Dirt);
    w.setTile(6, 8, Tile.Dirt);
    w.deepestDug = 8;
    return new Sim(1, w);
  }

  it('Pillar Charges blow the prop a mass stands on; then they need time', () => {
    const sim = mushroom();
    sim.blueprints.add('pillarCharges');
    const events = run(sim, 1, { ...idle, pillarAt: at(5, 6) });
    expect(ofType(events, 'pillar')).toEqual([{ type: 'pillar', x: 6 * TILE + 8, y: 8 * TILE + 8 }]);
    events.push(...run(sim, 3 * TICK_HZ));
    expect(ofType(events, 'cavein').reduce((a, e) => a + e.tiles, 0)).toBeGreaterThanOrEqual(CAVE_IN_MIN_TILES);
    expect(sim.cooldowns.pillar).toBeGreaterThan(0);
    expect(run(sim, 1, { ...idle, pillarAt: at(5, 6) }).some((e) => e.type === 'pillar')).toBe(false);
  });

  it('the Seismic Hammer shakes every tile near the pointer and drops what hangs on one', () => {
    const sim = mushroom();
    sim.blueprints.add('seismicHammer');
    const events = run(sim, 1, { ...idle, pointer: at(12, 4), hammer: true });
    expect(events.some((e) => e.type === 'hammer')).toBe(true);
    events.push(...run(sim, 3 * TICK_HZ));
    expect(ofType(events, 'cavein').length).toBeGreaterThan(0);
    expect(sim.cooldowns.hammer).toBeGreaterThan(0);
  });

  it('a Flare falls to the floor, lights the Mirror Plate there, and burns out', () => {
    const sim = onSlab(3, [2]);
    sim.blueprints.add('flare');
    const top = slabTopRow(3);
    const x = 2 * TILE + 8;
    const y = top * TILE + 8;
    expect(sim.litAt(x, y)).toBe(false);
    run(sim, 1, { ...idle, flareAt: { x, y: (top - 1) * TILE + 2 } });
    run(sim, TICK_HZ);
    expect(sim.flares).toHaveLength(1);
    expect(sim.litAt(x, y)).toBe(true);
    expect(run(sim, 1, { ...idle, flareAt: { x, y: y - 20 } }).some((e) => e.type === 'flare')).toBe(false);
    run(sim, 21 * TICK_HZ);
    expect(sim.flares).toHaveLength(0);
    expect(sim.litAt(x, y)).toBe(false);
  });

  it('the Auto-Buyer buys the cheapest level in the groups it is switched on for', () => {
    const sim = new Sim(5);
    sim.cash = 1e6;
    sim.earned = 1;
    run(sim, 1, { ...idle, autoBuy: 'lift' });
    expect(sim.autoBuy.size).toBe(0);
    sim.blueprints.add('autoBuyer');
    run(sim, 1, { ...idle, autoBuy: 'lift' });
    run(sim, 3 * TICK_HZ);
    const lift = sim.levels.winch + sim.levels.cageSize + sim.levels.magnet;
    expect(lift).toBeGreaterThan(0);
    expect(sim.levels.pickPower).toBe(0);
    const back = restore(parseSave(JSON.stringify(serialize(sim, undefined, 0)))!)!;
    expect([...back.autoBuy]).toEqual(['lift']);
  });

  it('Auto-Overdrive starts Overdrive whenever it is ready', () => {
    const sim = shaftTo(40);
    sim.levels.drillPower = 1;
    sim.blueprints.add('autoOverdrive');
    sim.recompute();
    expect(run(sim, 2).some((e) => e.type === 'overdrive' && e.on)).toBe(true);
    expect(sim.drill.overdriving).toBe(true);
  });
});
