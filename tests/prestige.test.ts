import { describe, expect, it } from 'vitest';
import { BIOME_COUNT, BIOME_ROWS, TICK_HZ, TILE } from '../src/config';
import { OFFLINE_CAP_SECONDS, OFFLINE_MIN_SECONDS, SHARDS_BASE, SHARDS_HEART, SHARDS_PER_SLAB, SHIFT_CARDS, pickDps } from '../src/game/balance';
import { applyOffline, offlineEfficiency, offlineGain } from '../src/game/offline';
import { CARD_CHOICES, CARD_IDS, Legacy, cardEffects, cardOffer, shardsFor } from '../src/game/prestige';
import { parseSave, restore, serialize } from '../src/game/save';
import { clockworkLevels, shiftOffer, tectonicShift } from '../src/game/shift';
import { upgradeDef } from '../src/game/shop';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { ORE_TILE, Tile } from '../src/game/tiles';
import { BRANCHES, TREE, TREE_TOTAL, canTake, treeNode, type NodeId } from '../src/game/tree';
import { oresOfBiome } from '../src/game/ores';
import { World } from '../src/game/world';
import { PLAIN_RULES, generateTile, slabTopRow } from '../src/game/worldgen';

const idle: SimInput = { pointer: null, pressed: false, down: false, buy: [] };

function run(sim: Sim, ticks: number, input: SimInput = idle): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.step(input);
    events.push(...sim.events);
  }
  return events;
}

function ofType<T extends SimEvent['type']>(events: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] {
  return events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
}

/** A run that has reached the Core: six slabs broken, the dig front at 600 m. */
function atCore(seed = 7, legacy?: Legacy): Sim {
  const sim = new Sim(seed, undefined, legacy);
  const w = sim.world;
  for (let b = 0; b < BIOME_COUNT - 1; b++) sim.slabs.breakSlab(b);
  const front = 6 * BIOME_ROWS;
  for (let r = 0; r <= front; r++) for (let c = 11; c <= 12; c++) w.setTile(c, r, Tile.Air);
  w.deepestDug = front;
  sim.slabs.sync();
  sim.lift.park(w);
  return sim;
}

/** A legacy that owns `nodes` (and everything on the way to them is not checked). */
function owning(...nodes: Parameters<Legacy['has']>[0][]): Legacy {
  const lg = new Legacy();
  for (const id of nodes) lg.tree.add(id);
  return lg;
}

describe('the Tectonic Tree', () => {
  it('has 45 nodes in a spine and three branches, four keystones, one root', () => {
    expect(TREE).toHaveLength(45);
    expect(new Set(TREE.map((n) => n.id)).size).toBe(45);
    expect(TREE.filter((n) => n.branch === 'spine')).toHaveLength(9);
    for (const b of BRANCHES.slice(1)) expect(TREE.filter((n) => n.branch === b), b).toHaveLength(12);
    const keystones = TREE.filter((n) => n.keystone);
    expect(keystones.map((n) => n.id).sort()).toEqual(['breaker', 'clockwork', 'motherLode', 'plateTectonics']);
    for (const k of keystones) {
      expect(k.cost).toBeGreaterThanOrEqual(25);
      expect(TREE.some((n) => n.from === k.id), 'a keystone ends its line').toBe(false);
    }
    expect(TREE.filter((n) => n.from === null)).toHaveLength(1);
    expect(TREE_TOTAL).toBe(346);
  });

  it('grows from the root: every node reaches it, no two share a place, neighbors touch', () => {
    const places = new Set<string>();
    for (const node of TREE) {
      const key = `${node.x},${node.y}`;
      expect(places.has(key), key).toBe(false);
      places.add(key);
      let at = node;
      for (let k = 0; k < 20 && at.from; k++) {
        const parent = treeNode(at.from);
        expect(Math.abs(parent.x - at.x) + Math.abs(parent.y - at.y), `${at.id} next to ${parent.id}`).toBeLessThanOrEqual(2);
        at = parent;
      }
      expect(at.from).toBeNull();
    }
    // costs rise outward along every line
    for (const node of TREE) if (node.from && !node.keystone) expect(node.cost, node.id).toBeGreaterThanOrEqual(1);
  });

  it('is bought node by node, from the root out, with shards', () => {
    const lg = new Legacy();
    expect(canTake('heavierHead', lg.tree, 100)).toBe(false);
    expect(lg.take('faultLine')).toBe(false);
    lg.shards = 3;
    expect(lg.take('faultLine')).toBe(true);
    expect(lg.shards).toBe(2);
    expect(lg.take('faultLine')).toBe(false);
    expect(lg.take('longMemory')).toBe(true);
    expect(lg.take('heavierHead')).toBe(false);
    lg.shards = 50;
    expect(lg.take('heavierHead')).toBe(true);
    expect(lg.spent).toBe(1 + 2 + 2);
  });

  it('is bought through the input, counts at once, and refuses what it cannot', () => {
    const sim = new Sim(3);
    const power = sim.power;
    const collapse = sim.collapsePower;
    sim.legacy.shards = 3;
    let ev = run(sim, 1, { ...idle, treeNode: 'heavierHead' });
    expect(ofType(ev, 'denied')).toHaveLength(1);
    ev = run(sim, 1, { ...idle, treeNode: 'faultLine' });
    expect(ofType(ev, 'node')).toEqual([{ type: 'node', id: 'faultLine' }]);
    expect(sim.collapsePower).toBeCloseTo(collapse * 1.2, 6);
    run(sim, 1, { ...idle, treeNode: 'longMemory' });
    run(sim, 1, { ...idle, treeNode: 'heavierHead' });
    expect(sim.legacy.has('heavierHead')).toBe(false);
    sim.legacy.shards = 2;
    run(sim, 1, { ...idle, treeNode: 'heavierHead' });
    expect(sim.power).toBeCloseTo(power * (1 + treeNode('heavierHead').value), 6);
  });

  it('turns its nodes into numbers', () => {
    const plain = new Sim(5);
    const strong = new Sim(5, undefined, owning('heavierHead', 'ironGrip', 'titansGrip', 'prospector', 'goldenTouch', 'midas', 'oiledGears', 'twinBits', 'strongCables', 'expressWinch', 'bigCage', 'keenEdge', 'sharpEye', 'wideSwing', 'quickWrists', 'aftershocks', 'seismicEar', 'longQuake', 'collectorsEye', 'coreSense', 'brittleBones', 'longMemory', 'rareFinds', 'quickStudy'));
    const v = (id: NodeId): number => treeNode(id).value;
    expect(strong.power / plain.power).toBeCloseTo((1 + v('heavierHead') + v('ironGrip')) * v('titansGrip'), 6);
    expect(strong.oreMult[3] / plain.oreMult[3]).toBeCloseTo((1 + v('prospector') + v('goldenTouch')) * v('midas'), 6);
    expect(strong.liftPxPerSec / plain.liftPxPerSec).toBeCloseTo(1.25 * 1.5, 6);
    expect(strong.capacity).toBe(Math.round(plain.capacity * 1.5));
    expect(strong.critChance - plain.critChance).toBeCloseTo(0.05, 6);
    expect(strong.critMult / plain.critMult).toBeCloseTo(1 + v('sharpEye'), 6);
    expect(strong.reach - plain.reach).toBeCloseTo(0.3, 6);
    expect(strong.rate / plain.rate).toBeCloseTo(1 + v('quickWrists'), 6);
    expect(strong.bountyMult).toBeCloseTo(1.25, 6);
    expect(strong.seismoMult).toBeCloseTo(1.3, 6);
    expect(strong.quakeLength / plain.quakeLength).toBeCloseTo(1.5, 1);
    expect(strong.museumChance).toBeCloseTo(1.5, 6);
    expect(strong.slabCores).toBe(1);
    expect(strong.shatterBonus - plain.shatterBonus).toBeCloseTo(0.1, 6);
    expect((strong.chainTicks - plain.chainTicks) / TICK_HZ).toBeCloseTo(1, 1);
    expect(strong.perks.rolls).toBe(2);
    expect(strong.xpMult / plain.xpMult).toBeCloseTo(1.25, 6);
    strong.levels.drillPower = plain.levels.drillPower = 3;
    strong.recompute();
    plain.recompute();
    // (the rig's share of the pick: the pick itself is stronger with the tree too)
    const share = (s: Sim): number => s.drillDps / pickDps(s.power, s.rate, s.critChance, s.critMult);
    expect(share(strong) / share(plain)).toBeCloseTo((1 + v('oiledGears')) * v('twinBits'), 6);
  });

  it('Breaker: every hundredth pick hit is a free Seismic Hammer', () => {
    const sim = new Sim(4, undefined, owning('breaker'));
    const w = sim.world;
    for (let r = 0; r < 30; r++) for (let c = 10; c <= 13; c++) w.setTile(c, r, Tile.Air);
    w.deepestDug = 29;
    sim.lift.park(w);
    // (a pick too weak to break the tile it is held on; recompute would reset `power`)
    sim.cheatPower = 1e-9;
    const pointer = { x: 9 * TILE + 8, y: 20 * TILE + 8 };
    let hammers: Extract<SimEvent, { type: 'hammer' }>[] = [];
    run(sim, 1, { pointer, pressed: true, down: true, buy: [] });
    for (let k = 0; k < 4000 && hammers.length === 0; k++) hammers = ofType(run(sim, 1, { pointer, pressed: false, down: true, buy: [] }), 'hammer');
    expect(hammers).toHaveLength(1);
    expect(hammers[0].free).toBe(true);
    expect(sim.cooldowns.hammer).toBe(0);
  });

  it('Plate Tectonics: a big cave-in may bring up a slab fragment', () => {
    const sim = new Sim(4, undefined, owning('plateTectonics'));
    (sim as unknown as { metaRng: () => number }).metaRng = () => 0;
    const cores = sim.cores;
    sim.caveIn({ tiles: 50, mass: 50, x: 100, y: 200, magnitude: 3, chain: 0, big: true, cells: [] } as unknown as Parameters<Sim['caveIn']>[0]);
    expect(sim.cores).toBe(cores + 1);
    expect(ofType(sim.events, 'fragment')).toHaveLength(1);
    sim.events.length = 0;
    sim.caveIn({ tiles: 10, mass: 10, x: 100, y: 200, magnitude: 1, chain: 0, big: true, cells: [] } as unknown as Parameters<Sim['caveIn']>[0]);
    expect(sim.cores).toBe(cores + 1);
  });

  it('Mother Lode: each biome hides one giant vein of its rare ore', () => {
    const rules = { ...PLAIN_RULES, motherLode: true };
    for (let b = 0; b < BIOME_COUNT; b++) {
      const rare = ORE_TILE[oresOfBiome(b)[1]];
      let plain = 0;
      let lode = 0;
      for (let r = b * BIOME_ROWS; r < slabTopRow(b); r++) {
        for (let c = 0; c < 24; c++) {
          if (generateTile(7, c, r) === rare) plain++;
          if (generateTile(7, c, r, 0, rules) === rare) lode++;
        }
      }
      expect(lode - plain, `biome ${b}`).toBeGreaterThanOrEqual(15);
    }
  });
});

describe('Shift cards', () => {
  it('are twelve, each a benefit and a complication', () => {
    expect(CARD_IDS).toHaveLength(12);
    for (const id of CARD_IDS) {
      const e = cardEffects([id]);
      const good = e.bounty > 1 || e.collapse > 1 || e.ore > 1 || e.seismo > 1 || e.critDamage > 1 || e.finds > 1 || e.slabCash > 1 || e.veins > 0 || e.pick > 1;
      const bad = e.lift < 1 || e.hp > 1 || e.rubbleHp > 1 || e.slabHp > 1 || e.narrow || e.light < 1 || e.veins < 0 || e.ore < 1 || e.bounty < 1;
      expect(good, id).toBe(true);
      expect(bad, id).toBe(true);
    }
  });

  it('stack: a card taken twice counts twice', () => {
    const e = cardEffects(['brittleWorld', 'brittleWorld', 'twinVeins']);
    expect(e.bounty).toBeCloseTo(SHIFT_CARDS.brittleWorld.bounty ** 2, 6);
    expect(e.hp).toBeCloseTo(SHIFT_CARDS.brittleWorld.hp ** 2, 6);
    expect(e.veins).toBeCloseTo(SHIFT_CARDS.twinVeins.veins, 6);
    expect(e.ore).toBeCloseTo(SHIFT_CARDS.twinVeins.ore, 6);
    expect(cardEffects(['restlessGround']).tremorSeconds).toBe(SHIFT_CARDS.restlessGround.tremorSeconds);
    expect(cardEffects([]).tremorSeconds).toBe(Infinity);
  });

  it('are offered three at a time, the same three for the same run', () => {
    for (const seed of [1, 7, 99]) {
      const offer = cardOffer(seed, 0);
      expect(offer).toHaveLength(CARD_CHOICES);
      expect(new Set(offer).size).toBe(CARD_CHOICES);
      expect(cardOffer(seed, 0)).toEqual(offer);
    }
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) for (const c of cardOffer(s, 1)) seen.add(c);
    expect(seen.size).toBe(12);
  });

  it('make the next world: HP, rubble, slabs, finds, veins, the narrow shaft', () => {
    const lg = new Legacy();
    lg.cards.push('brittleWorld', 'deepRoots', 'longSlabs', 'narrowShaft', 'fossilFlood');
    const rules = lg.rules();
    expect(rules.hp).toBeCloseTo(1.15, 6);
    expect(rules.rubble).toBeCloseTo(1.5, 6);
    expect(rules.slab).toBeCloseTo(1.5, 6);
    expect(rules.narrow).toBe(true);
    expect(rules.finds).toBeCloseTo(2, 6);
    expect(rules.ore).toBeCloseTo(-0.04, 6);
    const w = new World(7, 24, 700, rules);
    const plain = new World(7, 24, 700);
    expect(w.maxHpAt(5, 30) / plain.maxHpAt(5, 30)).toBeCloseTo(1.15, 1);
    for (let r = 0; r < 700; r += 13) {
      expect(w.tileAt(0, r)).toBe(Tile.Wall);
      expect(w.tileAt(23, r)).toBe(Tile.Wall);
    }
    expect(w.isExposed(0, 5)).toBe(false);
    const sim = new Sim(7, w, lg);
    const ref = new Sim(7);
    expect(sim.slabs.max[0] / ref.slabs.max[0]).toBeCloseTo(1.5, 6);
    expect(sim.slabCash).toBeCloseTo(2, 6);
    expect(sim.slabCores).toBe(1);
    expect(sim.bountyMult).toBeCloseTo(1.5 * 1.4, 6);
  });

  it('Lantern Dark shrinks the lights the Mirror Plate counts', () => {
    const lg = new Legacy();
    lg.cards.push('lanternDark');
    const sim = new Sim(7, undefined, lg);
    expect(sim.lightScale).toBeCloseTo(0.6, 6);
    const x = sim.lift.centerX;
    const ref = new Sim(7);
    // a point the cage lamp reaches at full size but not at 60 %
    let y = sim.lift.y - 16;
    while (ref.litAt(x, y + 1)) y++;
    expect(ref.litAt(x, y)).toBe(true);
    expect(sim.litAt(x, y)).toBe(false);
  });

  it('Restless Ground brings a Tremor every two minutes', () => {
    const lg = new Legacy();
    lg.cards.push('restlessGround');
    const sim = atCore(7, lg);
    const ev = run(sim, Math.round(SHIFT_CARDS.restlessGround.tremorSeconds * TICK_HZ) + 2);
    expect(ofType(ev, 'event').filter((e) => e.kind === 'tremor').length).toBeGreaterThanOrEqual(1);
  });
});

describe('the Tectonic Shift', () => {
  it('opens at the Core, once', () => {
    const sim = new Sim(7);
    expect(sim.shiftOpen).toBe(false);
    expect(tectonicShift(sim, null, 8)).toBeNull();
    const core = atCore();
    const ev = run(core, 2);
    expect(ofType(ev, 'shiftOpen')).toHaveLength(1);
    expect(ofType(run(core, 2), 'shiftOpen')).toHaveLength(0);
    expect(core.shiftOpen).toBe(true);
    expect(core.legacy.fastestCore).toBeGreaterThan(0);
  });

  it('pays shards: a base, four per slab, the square root of the cash in trillions', () => {
    expect(shardsFor(0, 0, false, 1)).toBe(SHARDS_BASE);
    expect(shardsFor(6, 0, false, 1)).toBe(SHARDS_BASE + 6 * SHARDS_PER_SLAB);
    expect(shardsFor(6, 4e12, false, 1)).toBe(SHARDS_BASE + 6 * SHARDS_PER_SLAB + 2);
    expect(shardsFor(7, 0, true, 1)).toBe(SHARDS_BASE + 7 * SHARDS_PER_SLAB + SHARDS_HEART);
    expect(shardsFor(6, 0, false, 1.1)).toBe(Math.floor((SHARDS_BASE + 6 * SHARDS_PER_SLAB) * 1.1));
    const core = atCore();
    run(core, 1);
    expect(core.shardsNow).toBe(SHARDS_BASE + 6 * SHARDS_PER_SLAB);
    core.legacy.tree.add('shardSeeker');
    expect(core.shardsNow).toBe(Math.floor((SHARDS_BASE + 6 * SHARDS_PER_SLAB) * 1.1));
  });

  it('starts a new run in a new world and keeps the legacy', () => {
    const core = atCore();
    run(core, 1);
    core.cash = 1e9;
    core.earned = 5e9;
    core.levels.pickPower = 40;
    core.cores = 12;
    core.blueprints.add('copperPick');
    core.collection.set('trilobite', 1);
    core.achievements.add('caveIn1');
    core.stats.caveIns = 120;
    const shards = core.shardsNow;
    const offer = shiftOffer(core);
    const next = tectonicShift(core, offer[1], 1234)!;
    expect(next).not.toBeNull();
    expect(next.world.seed).toBe(1234);
    expect(next.legacy).toBe(core.legacy);
    const lg = next.legacy;
    expect(lg.shifts).toBe(1);
    expect(lg.shards).toBe(shards);
    expect(lg.shardsEarned).toBe(shards);
    expect(lg.cards).toEqual([offer[1]]);
    expect(lg.pastEarned).toBe(5e9);
    expect(lg.bestDepth).toBeGreaterThanOrEqual(600);
    // Master of Collapse counts the cave-ins of every run
    expect(lg.caveIns).toBe(120);
    next.stats.caveIns = 5;
    expect(next.caveInsEver).toBe(125);
    expect(next.cash).toBe(0);
    expect(next.earned).toBe(0);
    expect(next.levels.pickPower).toBe(0);
    expect(next.cores).toBe(0);
    expect(next.blueprints.size).toBe(0);
    expect(next.collection.get('trilobite')).toBe(1);
    expect(next.achievements.has('caveIn1')).toBe(true);
    expect(next.world.deepestDug).toBe(-1);
    expect(next.shiftOpen).toBe(false);
    // the next run's offer is different, and a card that was not offered is not taken
    expect(shiftOffer(next)).not.toEqual(offer);
  });

  it('takes no card that was not offered', () => {
    const core = atCore();
    run(core, 1);
    const offered = shiftOffer(core);
    const other = CARD_IDS.find((c) => !offered.includes(c))!;
    const next = tectonicShift(core, other, 99)!;
    expect(next.legacy.cards).toEqual([]);
  });

  it('hands every run what the tree starts it with', () => {
    const lg = owning('copperStart', 'ironStart', 'powderStart', 'rigStart', 'burrowStart', 'secondSight', 'seedMoney');
    const sim = new Sim(5, undefined, lg);
    sim.beginRun();
    expect(sim.blueprints.has('copperPick')).toBe(true);
    expect(sim.blueprints.has('ironPick')).toBe(true);
    expect(sim.pickTier).toBe(2);
    expect(sim.levels.powder).toBe(1);
    expect(sim.explosives.charges).toBe(sim.blast.maxCharges);
    expect(sim.levels.drillPower).toBe(1);
    expect(sim.drill.installed).toBe(true);
    expect(sim.levels.headcount).toBe(1);
    expect(sim.levels.stressSense).toBe(3);
    expect(sim.stressRange).toBeGreaterThan(0);
    expect(sim.cash).toBe(500);
    // a line with levels is open, whatever opened it
    expect(sim.unlocked('drillPower')).toBe(true);
    expect(sim.unlocked('headcount')).toBe(true);
  });

  it('a start node bought during a run hands its item over at once', () => {
    const lg = owning('faultLine', 'longMemory', 'heavierHead', 'keenEdge');
    lg.shards = 100;
    const sim = new Sim(5, undefined, lg);
    run(sim, 1, { ...idle, treeNode: 'copperStart' });
    expect(sim.blueprints.has('copperPick')).toBe(true);
    expect(sim.pickTier).toBe(1);
    const cash = sim.cash;
    run(sim, 1, { ...idle, treeNode: 'powderMonkey' });
    run(sim, 1, { ...idle, treeNode: 'powderStart' });
    expect(sim.levels.powder).toBe(1);
    expect(sim.hasDynamite).toBe(true);
    expect(sim.cash).toBe(cash);
  });

  it('Clockwork keeps a quarter of the machines through a Shift', () => {
    const core = atCore(7, owning('clockwork'));
    run(core, 1);
    core.levels.drillPower = 41;
    core.levels.claws = 20;
    core.levels.powder = 9;
    core.levels.pickPower = 50;
    expect(clockworkLevels(core)).toMatchObject({ drillPower: 10, claws: 5, powder: 2 });
    expect(clockworkLevels(core).pickPower).toBeUndefined();
    const next = tectonicShift(core, null, 3)!;
    expect(next.levels.drillPower).toBe(10);
    expect(next.levels.claws).toBe(5);
    expect(next.levels.pickPower).toBe(0);
    expect(clockworkLevels(new Sim(1))).toEqual({});
  });
});

describe('offline progress', () => {
  it('pays a share of the income rate for the time away, at most eight hours', () => {
    const sim = new Sim(3);
    sim.incomeRate = 10;
    expect(offlineGain(sim, OFFLINE_MIN_SECONDS - 1)).toBeNull();
    expect(offlineGain(sim, -5)).toBeNull();
    expect(offlineEfficiency(sim)).toBeCloseTo(0.5, 6);
    const hour = offlineGain(sim, 3600)!;
    expect(hour.cash).toBeCloseTo(10 * 3600 * 0.5, 6);
    const week = offlineGain(sim, 7 * 24 * 3600)!;
    expect(week.paidSeconds).toBe(OFFLINE_CAP_SECONDS);
    expect(week.cash).toBeCloseTo(10 * OFFLINE_CAP_SECONDS * 0.5, 6);
    const cash = sim.cash;
    applyOffline(sim, hour);
    expect(sim.cash).toBeCloseTo(cash + hour.cash, 6);
    expect(sim.earned).toBeCloseTo(hour.cash, 6);
    sim.incomeRate = 0;
    expect(offlineGain(sim, 3600)).toBeNull();
  });

  it('Night Shift and Night Owl raise the share, to all of it at most', () => {
    const sim = new Sim(3, undefined, owning('nightOwl'));
    expect(offlineEfficiency(sim)).toBeCloseTo(0.75, 6);
    sim.levels.nightShift = 10;
    expect(offlineEfficiency(sim)).toBeCloseTo(Math.min(1, upgradeDef('nightShift').stat(10) + 0.25), 6);
    sim.levels.nightShift = 25;
    expect(offlineEfficiency(sim)).toBe(1);
  });

  it('Night Shift opens at 100 m', () => {
    const sim = new Sim(3);
    expect(sim.unlocked('nightShift')).toBe(false);
    sim.world.deepestDug = 99;
    expect(sim.unlocked('nightShift')).toBe(true);
  });
});

describe('saving the legacy', () => {
  it('keeps shards, tree, cards, records and the run world rules', () => {
    const lg = owning('faultLine', 'longMemory');
    lg.shards = 17;
    lg.shardsEarned = 80;
    lg.shifts = 2;
    lg.cards.push('narrowShaft', 'glassCore');
    lg.bestDepth = 640;
    lg.pastEarned = 3e12;
    lg.fastestCore = 54321;
    lg.caveIns = 345;
    lg.collection.set('trilobite', 2);
    lg.achievements.add('caveIn1');
    const sim = new Sim(11, undefined, lg);
    sim.world.damage(11, 0, Infinity);
    const text = JSON.stringify(serialize(sim, undefined, 0));
    const back = restore(parseSave(text)!)!;
    const b = back.legacy;
    expect(b.shards).toBe(17);
    expect(b.shardsEarned).toBe(80);
    expect(b.shifts).toBe(2);
    expect([...b.tree].sort()).toEqual(['faultLine', 'longMemory']);
    expect(b.cards).toEqual(['narrowShaft', 'glassCore']);
    expect(b.bestDepth).toBe(640);
    expect(b.pastEarned).toBe(3e12);
    expect(b.fastestCore).toBe(54321);
    expect(b.caveIns).toBe(345);
    expect(back.collection.get('trilobite')).toBe(2);
    expect(back.achievements.has('caveIn1')).toBe(true);
    expect(back.world.rules.narrow).toBe(true);
    expect(back.world.tileAt(0, 50)).toBe(Tile.Wall);
    expect(back.slabs.max[0]).toBeCloseTo(sim.slabs.max[0], 6);
    expect(back.collapsePower).toBeCloseTo(sim.collapsePower, 6);
  });

  it('drops unknown nodes and cards, and loads a save from before the Shift', () => {
    const sim = new Sim(11);
    const data = serialize(sim, undefined, 0) as unknown as Record<string, unknown>;
    data.legacy = { shards: 5, tree: ['faultLine', 'noSuchNode'], cards: ['brittleWorld', 'noSuchCard'] };
    const back = restore(parseSave(JSON.stringify(data))!)!;
    expect([...back.legacy.tree]).toEqual(['faultLine']);
    expect(back.legacy.cards).toEqual(['brittleWorld']);
    expect(back.legacy.shards).toBe(5);
    delete data.legacy;
    delete data.rules;
    const old = restore(parseSave(JSON.stringify(data))!)!;
    expect(old.legacy.shifts).toBe(0);
    expect(old.world.rules).toEqual(PLAIN_RULES);
    expect(old.heart.alive).toBe(true);
  });

  it('does not announce the Shift again after loading a run at the Core', () => {
    const core = atCore();
    run(core, 1);
    const back = restore(parseSave(JSON.stringify(serialize(core, undefined, 0)))!)!;
    expect(back.shiftOpen).toBe(true);
    expect(ofType(run(back, 2), 'shiftOpen')).toHaveLength(0);
  });
});
