import { describe, expect, it } from 'vitest';
import { FACTORY_X, FLOOR_H, FLOOR_W, TICK_HZ } from '../src/config';
import { DRONE_MAX, FACTORY_MAX_LEVEL, HOPPER_SECONDS, PERK_PICKER_SECONDS, SMELT_UNITS_PER_INGOT } from '../src/game/balance';
import type { PerkCard } from '../src/game/perks';
import { Drones, type DroneJob } from '../src/game/drones';
import { Factory, dronesAt, droneShare, smeltRate } from '../src/game/factory';
import { parseSave, restore, serialize } from '../src/game/save';
import { Ore } from '../src/game/ores';
import { Sim, rarestCard, type SimEvent, type SimInput } from '../src/game/sim';
import { Tile } from '../src/game/tiles';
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

/** Dirt from wall to wall (grass on top), with the two lift columns dug down to `shaft`. */
function mine(shaft = 40, rows = 80): World {
  const w = new World(1, 24, rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r === 0 ? Tile.Grass : Tile.Dirt);
  for (let r = 0; r <= shaft; r++) for (const c of [11, 12]) w.damage(c, r, Infinity);
  w.changes.length = 0;
  return w;
}

describe('the factory', () => {
  it('builds the Smelter with cash and everything else with ingots, x1.15 a level', () => {
    const f = new Factory();
    expect(f.cost('smelter')).toEqual({ cash: 250, ingots: 0 });
    f.levels.smelter = 1;
    expect(f.cost('smelter')).toEqual({ cash: 0, ingots: 2 });
    f.levels.smelter = 3;
    expect(f.cost('smelter')).toEqual({ cash: 0, ingots: Math.ceil(2 * 1.15 ** 2) });
    expect(f.cost('forge')).toEqual({ cash: 0, ingots: 3 });
    f.levels.forge = 4;
    expect(f.cost('forge').ingots).toBe(Math.ceil(3 * 1.15 ** 4));
  });

  it('opens a floor at its depth, on top of the one below, up to the top level', () => {
    const f = new Factory();
    expect(f.open('smelter', 29)).toBe(false);
    expect(f.open('smelter', 30)).toBe(true);
    expect(f.open('forge', 30)).toBe(false);
    f.levels.smelter = 1;
    expect(f.open('forge', 30)).toBe(true);
    expect(f.open('droneBay', 59)).toBe(false);
    f.levels.forge = 1;
    expect(f.open('droneBay', 60)).toBe(true);
    f.levels.forge = FACTORY_MAX_LEVEL;
    expect(f.open('forge', 1000)).toBe(false);
    expect(f.floors).toBe(2);
  });

  it('melts its hopper into ingots at its rate; the hopper holds two minutes of work', () => {
    const f = new Factory();
    f.feed(50);
    expect(f.hopper).toBe(0);
    f.levels.smelter = 1;
    expect(f.hopperSize).toBe(smeltRate(1) * HOPPER_SECONDS);
    f.feed(1e6);
    expect(f.hopper).toBe(f.hopperSize);
    f.hopper = 25;
    let made = 0;
    for (let i = 0; i < 30 * TICK_HZ; i++) made += f.update();
    expect(made).toBe(Math.floor(25 / SMELT_UNITS_PER_INGOT));
    expect(f.ingots).toBe(made);
    expect(f.made).toBe(made);
    expect(f.hopper).toBe(0);
    expect(f.melt).toBeCloseTo(25 % SMELT_UNITS_PER_INGOT, 6);
    expect(smeltRate(5)).toBeCloseTo(2, 6);
  });

  it('adds a drone every two levels of the Drone Bay, a swarm of thirteen at most', () => {
    expect([0, 1, 2, 3, 5, 11, 24, 25].map(dronesAt)).toEqual([0, 1, 1, 2, 3, 6, 12, 13]);
    expect(dronesAt(FACTORY_MAX_LEVEL)).toBe(DRONE_MAX);
    expect(droneShare(0)).toBe(0);
    expect(droneShare(2)).toBeGreaterThan(droneShare(1));
  });
});

describe('the swarm', () => {
  it('hands drones out to jobs and back; the rest mine, and jobs never outnumber the drones', () => {
    const d = new Drones();
    d.setCount(5);
    expect(d.miners).toBe(5);
    expect(d.assign('sapper', 1)).toBe(true);
    expect(d.assign('sapper', 1)).toBe(true);
    expect(d.assign('hauler', 1)).toBe(true);
    expect(d.count('miner')).toBe(2);
    expect(d.list.map((x) => x.role)).toEqual(['sapper', 'sapper', 'hauler', 'miner', 'miner']);
    expect(d.assign('breaker', 1)).toBe(true);
    expect(d.assign('breaker', 1)).toBe(true);
    expect(d.assign('breaker', 1)).toBe(false);
    expect(d.assign('hauler', -1)).toBe(true);
    expect(d.assign('hauler', -1)).toBe(false);
    expect(d.miners).toBe(1);
    // a smaller swarm gives up the last jobs first
    d.setCount(2);
    expect(d.jobs).toEqual({ sapper: 2, hauler: 0, breaker: 0 });
    d.setCount(6);
    expect(d.miners).toBe(4);
    // (Breakers give way first, then Haulers, then Sappers)
    d.setJobs({ hauler: 9, breaker: 1 });
    expect(d.jobs).toEqual({ sapper: 0, hauler: 6, breaker: 0 });
    expect(d.miners).toBe(0);
  });

  /** A run with a Drone Bay of `drones`, a pick that makes their blows count, and the swarm's first `job` on a job. */
  function swarm(world: World, drones: number, job?: DroneJob): Sim {
    const sim = new Sim(1, world);
    sim.levels.pickPower = 15;
    sim.factory.levels.droneBay = 1 + (drones - 1) * 2;
    sim.recompute();
    if (job) run(sim, 1, { ...idle, droneJob: { job, delta: 1 } });
    return sim;
  }

  it('a Sapper strikes the keystone that holds the most rock, and the rock comes down', () => {
    const w = mine(40);
    // the rock left of the shaft stands on one tile of row 21
    for (let c = 0; c <= 10; c++) if (c !== 5) w.damage(c, 21, Infinity);
    w.changes.length = 0;
    const sim = swarm(w, 1, 'sapper');
    expect(sim.drones.list[0].role).toBe('sapper');
    expect(sim.sapperTarget()).toBe(21 * 24 + 5);
    const events = run(sim, 30 * TICK_HZ);
    const hits = events.filter((e) => e.type === 'droneHit');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]).toMatchObject({ sapper: true, x: 5 * 16 + 8, y: 21 * 16 + 8 });
    expect(events.some((e) => e.type === 'cavein' && e.tiles >= 100)).toBe(true);
  });

  it('a Hauler sends loose gems to the cage; with none left it digs', () => {
    const sim = swarm(mine(40), 1, 'hauler');
    // a pocket left of the shaft, far from the cage and its magnet, with gems in it
    for (let c = 1; c <= 5; c++) for (const r of [18, 19, 20]) sim.world.damage(c, r, Infinity);
    for (let k = 0; k < 6; k++) sim.gems.spawn(2 * 16 + k * 8, 19 * 16, 0, 0, Ore.Coal, 1, 0);
    const events = run(sim, 20 * TICK_HZ);
    const hauls = events.filter((e) => e.type === 'haul');
    expect(hauls.length).toBeGreaterThan(0);
    expect(hauls.reduce((n, e) => n + (e.type === 'haul' ? e.count : 0), 0)).toBeGreaterThanOrEqual(6);
    expect(sim.strayGem(0, 0)).toBeNull();
    // nothing left to haul: it strikes rock
    expect(run(sim, 10 * TICK_HZ).some((e) => e.type === 'droneHit')).toBe(true);
  });

  it('a Breaker strikes the slab the dig has reached, and before that it digs; the drones light the Mirror Plate', () => {
    const sim = new Sim(4);
    const w = sim.world;
    sim.levels.pickPower = 15;
    sim.factory.levels.droneBay = 1;
    sim.recompute();
    run(sim, 1, { ...idle, droneJob: { job: 'breaker', delta: 1 } });
    expect(sim.breakerTargets()).toEqual([]);
    // the shaft comes down to the Hardpan
    const top = slabTopRow(0);
    for (let r = 0; r < top; r++) for (const c of [11, 12]) if (w.isSolid(c, r)) w.damage(c, r, Infinity);
    const cells = sim.breakerTargets();
    expect(cells.length).toBeGreaterThan(0);
    for (const i of cells) expect(Math.floor(i / w.cols)).toBe(top);
    const pool = sim.slabs.hp[0];
    const events = run(sim, 40 * TICK_HZ);
    expect(events.some((e) => e.type === 'droneBreak' && e.slab)).toBe(true);
    expect(sim.slabs.hp[0]).toBeLessThan(pool);
    const d = sim.drones.list[0];
    expect(sim.litAt(d.x, d.y + 8)).toBe(true);
  });

  it('keeps the jobs in the save', () => {
    const sim = swarm(mine(40), 5);
    run(sim, 1, { ...idle, droneJob: { job: 'hauler', delta: 1 } });
    run(sim, 1, { ...idle, droneJob: { job: 'breaker', delta: 1 } });
    run(sim, 1, { ...idle, droneJob: { job: 'breaker', delta: 1 } });
    const back = restore(parseSave(JSON.stringify(serialize(sim, undefined, 0)))!)!;
    expect(back.drones.jobs).toEqual({ sapper: 0, hauler: 1, breaker: 2 });
    expect(back.drones.miners).toBe(2);
  });
});

describe('the Automation blueprints', () => {
  it('the Perk Picker gives the player time, then takes the rarest card', () => {
    expect(rarestCard([{ id: 'heavyHands', rarity: 0 }, { id: 'fatVeins', rarity: 2 }, { id: 'appraiser', rarity: 2 }] as PerkCard[])).toBe(1);
    const sim = new Sim(1, mine(40));
    sim.blueprints.add('perkPicker');
    sim.recompute();
    sim.perks.addXp(1e9);
    run(sim, 2);
    expect(sim.perks.offers.length).toBeGreaterThan(0);
    const offer = sim.perks.offers[0];
    const want = offer[rarestCard(offer)].id;
    expect(run(sim, Math.round(PERK_PICKER_SECONDS * TICK_HZ) - 10).some((e) => e.type === 'perk')).toBe(false);
    const events = run(sim, 20);
    expect(events.find((e) => e.type === 'perk')).toMatchObject({ id: want });
  });

  it('the Pick Smith builds the next pick once there are cores for it', () => {
    const sim = new Sim(1, mine(40));
    sim.blueprints.add('pickSmith');
    sim.cores = 2;
    run(sim, 2 * TICK_HZ);
    expect(sim.blueprints.has('copperPick')).toBe(false);
    sim.cores = 7;
    run(sim, 2 * TICK_HZ);
    expect(sim.blueprints.has('copperPick')).toBe(true);
    expect(sim.blueprints.has('ironPick')).toBe(true);
    expect(sim.cores).toBe(1);
  });

  it('the Factory Foreman spends ingots on the cheapest floor, never cash', () => {
    const sim = new Sim(1, mine(40));
    sim.blueprints.add('foreman');
    sim.cash = 1e9;
    sim.factory.ingots = 1000;
    run(sim, 3 * TICK_HZ);
    // the Smelter's foundation is cash: the Foreman leaves it to the player, and nothing stands on nothing
    expect(sim.factory.floors).toBe(0);
    sim.factory.levels.smelter = 1;
    sim.recompute();
    run(sim, 5 * TICK_HZ);
    expect(sim.factory.levels.forge).toBeGreaterThan(0);
    expect(sim.factory.ingots).toBeLessThan(1000);
    // (a depth flag may pay meanwhile: the cash only ever grows)
    expect(sim.cash).toBeGreaterThanOrEqual(1e9);
  });
});

describe('the factory in the game', () => {
  it('builds the Smelter at 30 m with cash, then the Forge with ingots, which makes the pick stronger', () => {
    const shallow = new Sim(1, mine(20));
    shallow.cash = 1000;
    expect(run(shallow, 1, { ...idle, floor: 'smelter' }).some((e) => e.type === 'denied')).toBe(true);
    expect(shallow.factory.floors).toBe(0);

    const sim = new Sim(1, mine(40));
    // (the depth flags down to 40 m pay out on the first tick)
    run(sim, 1);
    sim.cash = 1000;
    const ev = run(sim, 1, { ...idle, floor: 'smelter' });
    expect(ev.find((e) => e.type === 'floor')).toMatchObject({ id: 'smelter', level: 1 });
    expect(sim.cash).toBeCloseTo(750, 6);
    expect(run(sim, 1, { ...idle, floor: 'forge' }).some((e) => e.type === 'denied')).toBe(true);
    sim.factory.ingots = 3;
    const before = sim.power;
    run(sim, 1, { ...idle, floor: 'forge' });
    expect(sim.factory.levels.forge).toBe(1);
    expect(sim.factory.ingots).toBe(0);
    expect(sim.power).toBeCloseTo(before * 1.1, 6);
    // the Drone Bay waits for 60 m
    sim.factory.ingots = 100;
    expect(run(sim, 1, { ...idle, floor: 'droneBay' }).some((e) => e.type === 'denied')).toBe(true);
  });

  it('the Refinery raises the price and the Assembly Line the machines', () => {
    const sim = new Sim(1, mine(40));
    const market = sim.marketMult;
    sim.levels.drillPower = 1;
    sim.recompute();
    const drill = sim.drillDps;
    sim.factory.levels.assembly = 5;
    sim.factory.levels.refinery = 5;
    sim.recompute();
    expect(sim.marketMult).toBeCloseTo(market * 1.2, 6);
    expect(sim.drillDps).toBeCloseTo(drill * 1.5, 6);
  });

  it('a drone flies down from the bay, digs ore at the front, and the ore it frees is sold and smelted into ingots', () => {
    const sim = new Sim(1, mine(40));
    // four coal tiles beside the bottom of the shaft, and a pick (the drones strike with a share of it) that breaks them at once
    for (let r = 36; r < 40; r++) sim.world.setTile(13, r, Tile.Coal);
    sim.levels.pickPower = 15;
    sim.factory.levels.smelter = 1;
    sim.factory.levels.forge = 1;
    sim.factory.levels.droneBay = 1;
    sim.recompute();
    expect(sim.drones.list).toHaveLength(1);
    const d = sim.drones.list[0];
    expect(d.x).toBe(FACTORY_X + FLOOR_W / 2);
    expect(d.y).toBeLessThan(-FLOOR_H);
    const events: SimEvent[] = [];
    for (let i = 0; i < 120 * TICK_HZ && sim.factory.made === 0; i++) events.push(...run(sim, 1));
    expect(events.some((e) => e.type === 'droneHit')).toBe(true);
    expect(events.filter((e) => e.type === 'break' && e.by === 'drone' && e.ore === Ore.Coal).length).toBe(4);
    expect(events.some((e) => e.type === 'sale')).toBe(true);
    // twelve gems of Topsoil ore are twelve units: one ingot, and two units toward the next
    expect(events.some((e) => e.type === 'ingot')).toBe(true);
    expect(sim.factory.made).toBe(1);
  });

  it('keeps the factory in the save, with the ore in the cage going into the hopper', () => {
    const sim = new Sim(1, mine(40));
    sim.factory.levels.smelter = 4;
    sim.factory.levels.forge = 2;
    sim.factory.ingots = 17;
    sim.factory.made = 40;
    sim.factory.hopper = 12.5;
    sim.factory.melt = 3;
    sim.cargoUnits = 6;
    sim.recompute();
    const back = restore(parseSave(JSON.stringify(serialize(sim, undefined, 0)))!)!;
    expect(back.factory.levels).toMatchObject({ smelter: 4, forge: 2, droneBay: 0 });
    expect(back.factory.ingots).toBe(17);
    expect(back.factory.made).toBe(40);
    expect(back.factory.hopper).toBeCloseTo(18.5, 6);
    expect(back.factory.melt).toBeCloseTo(3, 6);
    expect(back.power).toBeCloseTo(sim.power, 6);
    // a save from before the factory has none
    const old = serialize(sim, undefined, 0);
    delete old.factory;
    expect(restore(parseSave(JSON.stringify(old))!)!.factory.floors).toBe(0);
  });
});
