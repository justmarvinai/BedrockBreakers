import { describe, expect, it } from 'vitest';
import { TICK_HZ, TILE } from '../src/config';
import { Find } from '../src/art/finds';
import {
  CACHE_CASH,
  FIND_RARITY_WEIGHTS,
  GEODE_GEMS,
  SLAB_BOUNTY_TILES,
  SLAB_POOL_TILES,
  SLAB_REGROW_AFTER,
  oreTileValue,
  tileHp, pickDps } from '../src/game/balance';
import { FOSSIL_IDS, Rarity, fossilPiece, rollRarity } from '../src/game/finds';
import { mulberry32 } from '../src/engine/rng';
import { oreDef, oresOfBiome } from '../src/game/ores';
import { parseSave, restore, serialize } from '../src/game/save';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { SLAB_DEFS } from '../src/game/slabs';
import { LOOSE, SLAB, Tile } from '../src/game/tiles';
import { BLUEPRINTS, PICK_TIER_MULT } from '../src/game/workshop';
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

/** One click of the pick on cell (col, row). */
function click(sim: Sim, col: number, row: number): SimEvent[] {
  const pointer = { x: col * TILE + 8, y: row * TILE + 8 };
  const events = run(sim, 1, { pointer, pressed: true, down: true, buy: [] });
  events.push(...run(sim, 6, { pointer, pressed: false, down: false, buy: [] }));
  return events;
}

/**
 * A real world with a shaft (columns 10-13) dug down onto the slab of biome
 * `b`; the slabs above it are already broken and the shaft runs through them.
 */
function onSlab(b: number, seed = 7): Sim {
  const sim = new Sim(seed);
  const w = sim.world;
  const top = slabTopRow(b);
  for (let k = 0; k < b; k++) sim.slabs.breakSlab(k);
  for (let r = 0; r < top; r++) for (let c = 10; c <= 13; c++) w.setTile(c, r, Tile.Air);
  w.deepestDug = top - 1;
  sim.slabs.sync();
  sim.lift.park(w);
  return sim;
}

function slabHits(events: SimEvent[]): Extract<SimEvent, { type: 'slabHit' }>[] {
  return events.filter((e): e is Extract<SimEvent, { type: 'slabHit' }> => e.type === 'slabHit');
}

describe('slabs', () => {
  it('end each biome with one pool of 150 rock tiles, and lock the world below the first', () => {
    const sim = new Sim(3);
    for (let b = 0; b < 7; b++) expect(sim.slabs.max[b]).toBe(SLAB_POOL_TILES * tileHp(2.5, slabTopRow(b)));
    expect(sim.slabs.current).toBe(0);
    expect(sim.world.lockedBelow).toBe(99);
    expect(SLAB_DEFS.map((d) => d.id)).toEqual(['hardpan', 'granite', 'bone', 'mirror', 'basalt', 'sealed', 'bedrock']);
  });

  it('takes pick hits into the pool and announces itself once it is uncovered', () => {
    const sim = onSlab(0);
    const met = run(sim, 2).filter((e) => e.type === 'slabMet');
    expect(met).toEqual([{ type: 'slabMet', biome: 0 }]);
    expect(run(sim, 5).some((e) => e.type === 'slabMet')).toBe(false);
    const before = sim.slabs.hp[0];
    const hits = slabHits(click(sim, 11, 97));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]).toMatchObject({ biome: 0, cause: 'pick', blocked: null });
    expect(sim.slabs.hp[0]).toBeCloseTo(before - hits.reduce((a, e) => a + e.damage, 0), 6);
    // the tile itself is untouched: it is the pool that counts
    expect(SLAB[sim.world.tileAt(11, 97)]).toBe(1);
    expect(sim.world.hp[97 * 24 + 11]).toBe(sim.world.maxHpAt(11, 97));
  });

  it('takes falling rock three times and dynamite twice as hard', () => {
    const sim = onSlab(0);
    const host = { litAt: () => true };
    const pick = sim.slabs.hit(0, 11, 97, 10, 'pick', host);
    const impact = sim.slabs.hit(0, 11, 97, 10, 'impact', host);
    const blast = sim.slabs.hit(0, 11, 97, 10, 'blast', host);
    expect([pick, impact, blast]).toEqual([10, 30, 20]);
  });

  it('Bone Plate: armored against everything but falling rock', () => {
    const sim = onSlab(2);
    const host = { litAt: () => true };
    expect(sim.slabs.hit(2, 11, 297, 10, 'pick', host)).toBe(5);
    expect(sim.slabs.hit(2, 11, 297, 10, 'blast', host)).toBe(10);
    expect(sim.slabs.hit(2, 11, 297, 10, 'impact', host)).toBe(30);
  });

  it('Mirror Plate: only takes damage where it is lit, and the lantern does not count', () => {
    const sim = onSlab(3);
    // the lift is parked at the bottom of the shaft: its lamp lights the plate under it
    expect(sim.litAt(11 * TILE + 8, 397 * TILE + 8)).toBe(true);
    expect(sim.slabs.hit(3, 11, 397, 10, 'impact', sim)).toBe(30);
    expect(slabHits(click(sim, 11, 397)).some((e) => e.damage > 0)).toBe(true);
    // with the lift gone up, nothing lights it
    sim.lift.y = 0;
    expect(sim.litAt(11 * TILE + 8, 397 * TILE + 8)).toBe(false);
    expect(sim.slabs.hit(3, 11, 397, 10, 'impact', sim)).toBe(0);
    // the pick strikes where the lantern shines, and is still turned away
    const hits = slabHits(click(sim, 11, 397));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((e) => e.damage === 0 && e.blocked === 'unlit')).toBe(true);
  });

  it('Granite Shelf: grows back when it is left alone', () => {
    const sim = onSlab(1);
    sim.slabs.hp[1] = sim.slabs.max[1] * 0.5;
    run(sim, Math.round((SLAB_REGROW_AFTER - 0.5) * TICK_HZ));
    expect(sim.slabs.hp[1]).toBe(sim.slabs.max[1] * 0.5);
    run(sim, 2 * TICK_HZ);
    expect(sim.slabs.hp[1]).toBeGreaterThan(sim.slabs.max[1] * 0.5);
    expect(sim.slabs.hp[1]).toBeLessThanOrEqual(sim.slabs.max[1]);
  });

  it('breaks: pays, drops Plate Cores and a chest, opens under the shaft and turns to rubble elsewhere', () => {
    const sim = onSlab(0);
    sim.slabs.hp[0] = 0.5;
    const events = click(sim, 11, 97);
    const brk = events.find((e) => e.type === 'slabBreak');
    // the payout: so many tiles' worth of the biome's common ore (coal, no value line yet)
    expect(brk).toMatchObject({ biome: 0, cores: 3, cash: SLAB_BOUNTY_TILES * oreDef(oresOfBiome(0)[0]).value, cols: [10, 11, 12, 13] });
    const chest = events.find((e) => e.type === 'find');
    expect(chest).toMatchObject({ kind: Find.Cache });
    if (chest?.type !== 'find') throw new Error('no chest');
    expect(chest.rarity).toBeGreaterThanOrEqual(Rarity.Rare);
    expect(sim.cores).toBe(3 + chest.cores);
    expect(sim.stats.slabs).toBe(1);
    expect(sim.slabs.isBroken(0)).toBe(true);
    for (let r = 97; r <= 99; r++) {
      expect(sim.world.isOpen(11, r)).toBe(true);
      expect(LOOSE[sim.world.tileAt(3, r)]).toBe(1);
    }
    expect(sim.world.deepestDug).toBeGreaterThanOrEqual(99);
    expect(sim.world.lockedBelow).toBe(199);
  });

  it('cannot be got around: nothing below a whole slab takes damage, not even from a blast', () => {
    const sim = onSlab(0);
    Object.assign(sim.levels, { powder: 30, blastRadius: 30 });
    sim.recompute();
    sim.explosives.charges = 1;
    run(sim, 1, { ...idle, throwAt: { x: 11 * TILE + 8, y: 96 * TILE + 12 } });
    run(sim, 2 * TICK_HZ);
    expect(sim.stats.blasts).toBe(1);
    for (let r = 100; r < 104; r++) for (let c = 8; c < 16; c++) expect(sim.world.isSolid(c, r), `${c},${r}`).toBe(true);
    expect(sim.slabs.hp[0]).toBeLessThan(sim.slabs.max[0]);
  });

  it('saves its pool, and an old save counts the slabs it has dug past as broken', () => {
    const sim = onSlab(1);
    sim.slabs.hp[1] = 1234;
    sim.cores = 5;
    sim.blueprints.add('copperPick');
    sim.recompute();
    sim.collection.set('ammonite', 2);
    const back = restore(parseSave(JSON.stringify(serialize(sim, undefined, 0)))!)!;
    expect(back.slabs.hp[1]).toBe(1234);
    expect(back.slabs.isBroken(0)).toBe(true);
    expect(back.slabs.isBroken(1)).toBe(false);
    expect(back.world.lockedBelow).toBe(199);
    expect(back.cores).toBe(5);
    expect([...back.blueprints]).toEqual(['copperPick']);
    expect(back.collection.get('ammonite')).toBe(2);
    expect(back.power).toBeCloseTo(sim.power, 9);
    // a save from milestone 4 that had dug to 150 m: where the Hardpan is now, its ground holds plain rock
    const w = new World(7);
    for (let r = 97; r <= 99; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, Tile.Rock);
    for (let r = 0; r <= 150; r++) for (const c of [11, 12]) w.setTile(c, r, Tile.Air);
    w.deepestDug = 150;
    const old = JSON.parse(JSON.stringify(serialize(new Sim(7, w), undefined, 0)));
    delete old.slabHp;
    delete old.slabsBroken;
    delete old.slabsMet;
    const legacy = restore(parseSave(JSON.stringify(old))!)!;
    expect(legacy.slabs.isBroken(0)).toBe(true);
    expect(legacy.slabs.isBroken(1)).toBe(false);
    expect(legacy.world.lockedBelow).toBe(199);
    expect(SLAB[legacy.world.tileAt(5, 197)]).toBe(2);
  });
});

describe('finds', () => {
  it('rolls rarities by their weights, never below a floor', () => {
    const rng = mulberry32(5);
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 20000; i++) counts[rollRarity(rng)]++;
    const total = FIND_RARITY_WEIGHTS.reduce((a, b) => a + b, 0);
    counts.forEach((n, r) => expect(n / 20000).toBeCloseTo(FIND_RARITY_WEIGHTS[r] / total, 1));
    for (let i = 0; i < 200; i++) expect(rollRarity(rng, Rarity.Rare)).toBeGreaterThanOrEqual(Rarity.Rare);
  });

  /** A small world with a find tile exposed at (5, 3) in the biome of `row0`. */
  function withFind(tile: number, row0: number): Sim {
    const w = new World(1, 24, row0 + 20);
    for (let r = 0; r < w.rows; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r === 0 ? Tile.Grass : Tile.Rock);
    for (let r = 0; r <= row0 + 3; r++) w.setTile(4, r, Tile.Air);
    w.setTile(5, row0 + 3, tile);
    w.deepestDug = row0 + 3;
    w.changes.length = 0;
    return new Sim(1, w);
  }

  it('a cache pays cash by its rarity', () => {
    const sim = withFind(Tile.Cache, 20);
    sim.cheatPower = 1e6;
    const ev = click(sim, 5, 23).find((e) => e.type === 'find');
    if (ev?.type !== 'find') throw new Error('no find');
    const coal = oreDef(oresOfBiome(0)[0]);
    expect(ev.kind).toBe(Find.Cache);
    expect(ev.cash).toBeCloseTo(oreTileValue(coal.value, coal.biome, 23) * CACHE_CASH[ev.rarity], 6);
    expect(sim.stats.caches).toBe(1);
  });

  it('a geode bursts into gems of the rare ore, more with Geode Cracker', () => {
    const sim = withFind(Tile.Geode, 120);
    sim.levels.geodeCracker = 3;
    sim.recompute();
    sim.cheatPower = 1e9;
    const ev = click(sim, 5, 123).find((e) => e.type === 'find');
    if (ev?.type !== 'find') throw new Error('no find');
    expect(ev.gems).toBe(GEODE_GEMS[ev.rarity] + 3);
    expect(sim.gems.count + sim.lift.load).toBe(ev.gems);
    for (let i = 0; i < sim.gems.count; i++) expect(oreDef(sim.gems.ore[i]).key).toBe('silver');
  });

  it('a fossil goes into the collection, a second one of a kind sells', () => {
    const sim = withFind(Tile.Fossil, 220);
    sim.levels.fossilBrush = 30; // x4: certain with the pick
    sim.recompute();
    sim.cheatPower = 1e9;
    const piece = fossilPiece(0, 223);
    expect(FOSSIL_IDS).toContain(piece);
    const first = click(sim, 5, 223).find((e) => e.type === 'find');
    expect(first).toMatchObject({ kind: Find.Fossil, duplicate: false });
    if (first?.type !== 'find' || !first.piece) throw new Error('no piece');
    expect(sim.collection.get(first.piece)).toBe(1);
    sim.world.setTile(5, 223, Tile.Fossil);
    const second = click(sim, 5, 223).find((e) => e.type === 'find');
    expect(second).toMatchObject({ kind: Find.Fossil, piece: first.piece, duplicate: true });
    if (second?.type === 'find') expect(second.cash).toBeGreaterThan(0);
    expect(sim.collection.get(first.piece)).toBe(2);
  });

  it('a crystal cluster lights the Mirror Plate and breaks into gems', () => {
    const sim = onSlab(3);
    const w = sim.world;
    // a pocket at the wall, away from the lift and its lamp, with a cluster in its side (and no other near)
    for (let r = 370; r < 397; r++) for (let c = 0; c < 24; c++) if (w.tileAt(c, r) === Tile.Crystal) w.setTile(c, r, Tile.Indigo);
    for (let c = 1; c <= 3; c++) for (let r = 395; r <= 396; r++) w.setTile(c, r, Tile.Air);
    w.setTile(0, 396, Tile.Crystal);
    const plate = [2 * TILE, 397 * TILE + 8] as const;
    expect(sim.litAt(...plate)).toBe(true);
    sim.cheatPower = 1e12;
    const ev = click(sim, 0, 396).find((e) => e.type === 'find');
    expect(ev).toMatchObject({ kind: Find.Crystal, gems: 6 });
    // the cluster is gone, and its light with it
    expect(sim.litAt(...plate)).toBe(false);
  });

  it('a find that falls cracks open', () => {
    const w = new World(1, 24, 40);
    for (let r = 0; r < 40; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r === 0 ? Tile.Grass : Tile.Dirt);
    for (let r = 0; r <= 12; r++) for (const c of [11, 12]) w.damage(c, r, Infinity);
    w.setTile(5, 3, Tile.Cache);
    w.changes.length = 0;
    const sim = new Sim(1, w);
    for (let c = 10; c >= 0; c--) w.damage(c, 8, Infinity);
    sim.collapse.opened(0, 8);
    const events = run(sim, 6 * TICK_HZ);
    expect(events.some((e) => e.type === 'find' && e.kind === Find.Cache)).toBe(true);
  });
});

describe('workshop', () => {
  it('builds the pick tiers in order with Plate Cores, each tripling the pick', () => {
    const sim = new Sim(1);
    const base = sim.power;
    sim.cores = BLUEPRINTS[0].cost;
    let ev = run(sim, 1, { ...idle, blueprint: 'ironPick' });
    expect(ev.some((e) => e.type === 'denied')).toBe(true);
    ev = run(sim, 1, { ...idle, blueprint: 'copperPick' });
    expect(ev).toContainEqual({ type: 'blueprint', id: 'copperPick' });
    expect(sim.cores).toBe(0);
    expect(sim.power).toBeCloseTo(base * PICK_TIER_MULT, 9);
    ev = run(sim, 1, { ...idle, blueprint: 'ironPick' });
    expect(ev.some((e) => e.type === 'denied')).toBe(true);
    sim.cores = 100;
    for (const b of BLUEPRINTS.slice(1)) run(sim, 1, { ...idle, blueprint: b.id });
    expect(sim.pickTier).toBe(7);
    expect(sim.power).toBeCloseTo(base * Math.pow(PICK_TIER_MULT, 7), 6);
  });

  it('the picks bring their passives: Copper on ore, Bone on slabs, Obsidian on crits, Core on falls', () => {
    const sim = onSlab(0);
    const host = { litAt: () => true };
    // the trophies for the depth the shaft reached come in first (they add to the pick)
    run(sim, 31);
    const plain = slabHits(click(sim, 11, 97)).reduce((a, e) => a + e.damage, 0);
    sim.blueprints.add('copperPick');
    sim.blueprints.add('ironPick');
    sim.blueprints.add('bonePick');
    sim.recompute();
    run(sim, 30);
    const bone = slabHits(click(sim, 11, 97)).reduce((a, e) => a + e.damage, 0);
    expect(bone).toBeCloseTo(plain * PICK_TIER_MULT ** 3 * 2, 6);
    const crit = sim.critMult;
    // falling rock is a share of the pick's damage a second; the Core Pick doubles that share
    const share = (): number => sim.collapsePower / pickDps(sim.power, sim.rate, sim.critChance, sim.critMult);
    const fall = share();
    sim.blueprints.add('crystalPick');
    sim.blueprints.add('obsidianPick');
    sim.blueprints.add('runePick');
    sim.blueprints.add('corePick');
    sim.recompute();
    expect(sim.critMult).toBeCloseTo(crit * 1.5, 9);
    expect(share()).toBeCloseTo(fall * 2, 9);
    void host;
  });

  it('Rune Pick: every twentieth hit is a small blast', () => {
    const w = new World(1, 24, 60);
    for (let r = 0; r < 60; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r === 0 ? Tile.Grass : Tile.Rock);
    w.changes.length = 0;
    const sim = new Sim(1, w);
    sim.blueprints.add('runePick');
    sim.recompute();
    // the tile under the pointer must last forty hits
    sim.cheatPower = 1e-9;
    let blasts = 0;
    for (let i = 0; i < 40; i++) blasts += click(sim, 12, 0).filter((e) => e.type === 'blast').length;
    expect(blasts).toBe(2);
  });

  it('Crystal Pick: a crit lights its place for a few seconds', () => {
    const sim = onSlab(3);
    // a pocket at the wall, away from the lift and its lamp
    for (let c = 1; c <= 3; c++) for (let r = 395; r <= 396; r++) sim.world.setTile(c, r, Tile.Air);
    sim.blueprints.add('crystalPick');
    sim.recompute();
    sim.critChance = 1;
    const ev = click(sim, 2, 397);
    expect(ev.some((e) => e.type === 'critFlash')).toBe(true);
    // the pointer has gone: only the flash still lights the plate
    expect(sim.litAt(2 * TILE + 8, 397 * TILE + 8)).toBe(true);
    run(sim, 4 * TICK_HZ);
    expect(sim.litAt(2 * TILE + 8, 397 * TILE + 8)).toBe(false);
  });
});
