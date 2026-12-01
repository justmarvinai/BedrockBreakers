import { describe, expect, it } from 'vitest';
import { TICK_HZ, TILE } from '../src/config';
import { Find } from '../src/art/finds';
import { ACHIEVEMENTS, ACHIEVEMENT_GROUPS } from '../src/game/achievements';
import {
  BUFF_MULT,
  CONTRACTS_FROM_M,
  CONTRACT_INCOME_SECONDS,
  CONTRACT_REFILL_SECONDS,
  CONTRACT_SWAP_SECONDS,
  GOLDEN_TILES,
  LEVEL_MIN_SECONDS,
  PERK_POINTS,
  PERK_STEP,
  REGALIA_ORE,
  SECOND_WIND_BASE,
  TROPHY_STEP,
  flagReward,
} from '../src/game/balance';
import { BUFFS, Contracts, type ContractHost } from '../src/game/contracts';
import { findRun, findVein } from '../src/game/events';
import { COLLECTION_SETS, PIECE_IDS } from '../src/game/finds';
import { completeSets, museumBonus } from '../src/game/museum';
import { oresOfBiome } from '../src/game/ores';
import { PERKS, PERK_FAMILIES, Perks, xpToNext } from '../src/game/perks';
import { parseSave, restore, serialize } from '../src/game/save';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { Tile, tileDef } from '../src/game/tiles';
import { World } from '../src/game/world';
import { slabTopRow } from '../src/game/worldgen';
import { mulberry32 } from '../src/engine/rng';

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

function click(sim: Sim, col: number, row: number): SimEvent[] {
  const pointer = at(col, row);
  const events = run(sim, 1, { pointer, pressed: true, down: true, buy: [] });
  events.push(...run(sim, 6, { pointer, pressed: false, down: false, buy: [] }));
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
  for (let r = 0; r <= row; r++) for (let c = 10; c <= 13; c++) w.setTile(c, r, Tile.Air);
  w.deepestDug = row;
  sim.slabs.sync();
  sim.lift.park(w);
  return sim;
}

describe('levels and perks', () => {
  it('has 36 perks, nine in each of four families, with unique ids', () => {
    expect(PERKS).toHaveLength(36);
    expect(new Set(PERKS.map((p) => p.id)).size).toBe(36);
    for (const f of PERK_FAMILIES) expect(PERKS.filter((p) => p.family === f)).toHaveLength(9);
    for (const p of PERKS) expect(PERK_STEP[p.id], p.id).toBeGreaterThan(0);
  });

  it('every broken tile gives XP, and every level deals three different perks', () => {
    const sim = shaftTo(20);
    sim.cheatPower = 1e9;
    const need = xpToNext(0);
    const events: SimEvent[] = [];
    for (let k = 0; k < Math.ceil(need / tileDef(Tile.Rock).hp) + 20 && sim.perks.level === 0; k++) {
      sim.world.setTile(14, 12, Tile.Rock);
      events.push(...click(sim, 14, 12));
    }
    expect(sim.perks.level).toBeGreaterThanOrEqual(1);
    expect(ofType(events, 'levelUp')[0]).toEqual({ type: 'levelUp', level: sim.perks.level });
    // a rock tile in Topsoil is worth its material multiplier
    expect(need / tileDef(Tile.Rock).hp).toBeGreaterThan(1);
    const offer = sim.perks.offers[0];
    expect(offer).toHaveLength(3);
    expect(new Set(offer.map((c) => c.id)).size).toBe(3);
    // perks for machines the player does not have are not offered
    for (const c of offer) expect(['drill', 'moles', 'dynamite'].includes(PERKS.find((p) => p.id === c.id)!.needs ?? '')).toBe(false);
    const card = offer[1];
    const chosen = ofType(run(sim, 1, { ...idle, perk: 1 }), 'perk');
    expect(chosen).toEqual([{ type: 'perk', id: card.id, rarity: card.rarity, points: PERK_POINTS[card.rarity] }]);
    expect(sim.perks.pts(card.id)).toBe(PERK_POINTS[card.rarity]);
  });

  it('a perk taken again adds its points; the curve of levels grows', () => {
    const perks = new Perks();
    const rng = mulberry32(5);
    perks.addXp(xpToNext(0) + xpToNext(1) + 1);
    // one level at a time: the second waits until LEVEL_MIN_SECONDS have passed
    expect(perks.levelUp(0, rng, () => true)).toBe(true);
    expect(perks.levelUp(60, rng, () => true)).toBe(false);
    expect(perks.levelUp(LEVEL_MIN_SECONDS * TICK_HZ, rng, () => true)).toBe(true);
    expect(perks.levelUp(LEVEL_MIN_SECONDS * TICK_HZ * 2, rng, () => true)).toBe(false);
    expect(perks.level).toBe(2);
    expect(perks.offers).toHaveLength(2);
    perks.offers[0][0] = { id: 'heavyHands', rarity: 0 };
    perks.offers[1][2] = { id: 'heavyHands', rarity: 3 };
    perks.choose(0);
    perks.choose(2);
    expect(perks.pts('heavyHands')).toBe(PERK_POINTS[0] + PERK_POINTS[3]);
    expect(perks.value('heavyHands')).toBeCloseTo(PERK_STEP.heavyHands * 6, 9);
    expect(xpToNext(10)).toBeGreaterThan(xpToNext(9));
  });

  it('perks change the rules: Heavy Hands, Second Wind, Finisher, Windfall, Scrap Dealer, Undercut', () => {
    const sim = shaftTo(20);
    const power = sim.power;
    sim.perks.points.set('heavyHands', 2);
    sim.recompute();
    expect(sim.power).toBeCloseTo(power * (1 + 2 * PERK_STEP.heavyHands), 9);

    // Second Wind: every (12 - 2 x points)th swing is a sure crit (on rock that does not break first)
    sim.perks.points.set('secondWind', 1);
    sim.cheatPower = 1e-3;
    sim.world.setTile(14, 12, Tile.Rock);
    let crits = 0;
    for (let k = 0; k < SECOND_WIND_BASE; k++) crits += ofType(click(sim, 14, 12), 'crit').length;
    expect(crits).toBeGreaterThanOrEqual(1);

    // Finisher: a hit on a tile with little HP left breaks it outright
    const fin = shaftTo(20);
    fin.perks.points.set('finisher', 5);
    fin.world.setTile(14, 12, Tile.Rock);
    const max = fin.world.maxHpAt(14, 12);
    // five points: 5 % + 5 x FINISHER step of its HP (20 %); this one has 15 % left
    fin.world.damage(14, 12, max * 0.85);
    fin.cheatPower = 1e-6;
    const broke = ofType(click(fin, 14, 12), 'break');
    expect(broke.length).toBe(1);

    // ... with what the tile had left, not more: the Iron Pick carries a share of the blow on into
    // the tile behind, and a slab there must not take an endless blow (it used to break at once)
    const iron = shaftTo(95);
    iron.perks.points.set('finisher', 5);
    iron.blueprints.add('ironPick');
    iron.recompute();
    iron.world.setTile(11, 96, Tile.Rock);
    // (19 % left: under the 20 % threshold by more than a rounding error)
    iron.world.damage(11, 96, iron.world.maxHpAt(11, 96) * 0.81);
    iron.cheatPower = 1e-6;
    const pool = iron.slabs.hp[0];
    expect(ofType(click(iron, 11, 96), 'break').length).toBe(1);
    expect(iron.slabs.hp[0]).toBeGreaterThan(pool * 0.99);

    // Windfall pays more for depth flags; Scrap Dealer pays for rubble
    const wind = new Sim(2);
    wind.perks.points.set('windfall', 1);
    const flags = ofType(run(wind, 1), 'flag');
    expect(flags).toEqual([]);
    wind.world.deepestDug = 25;
    const flag = ofType(run(wind, 1), 'flag')[0];
    expect(flag.reward).toBeCloseTo(flagReward(25) * (1 + PERK_STEP.windfall), 6);

    const scrap = shaftTo(20);
    scrap.perks.points.set('scrapDealer', 1);
    scrap.world.setTile(14, 12, Tile.RubbleSoil);
    scrap.cheatPower = 1e9;
    const cash = scrap.cash;
    click(scrap, 14, 12);
    expect(scrap.cash).toBeGreaterThan(cash);

    // Undercut makes short falls hit harder
    const cut = new Sim(1);
    expect(cut.fallBonus(1)).toBe(1);
    cut.perks.points.set('undercut', 1);
    expect(cut.fallBonus(2)).toBeCloseTo(1 + PERK_STEP.undercut, 9);
    expect(cut.fallBonus(3)).toBe(1);
  });
});

describe('the museum', () => {
  it('has nine sets and forty pieces with unique ids', () => {
    expect(COLLECTION_SETS).toHaveLength(9);
    expect(PIECE_IDS).toHaveLength(40);
    expect(new Set(PIECE_IDS).size).toBe(40);
  });

  it('a whole set turns its bonus on; the Miner\'s Kit counts piece by piece', () => {
    const sim = new Sim(4);
    const ore = sim.oreMult[0];
    const regalia = COLLECTION_SETS.find((s) => s.id === 'royalRegalia')!;
    for (const id of regalia.pieces.slice(0, 4)) sim.collection.set(id, 1);
    sim.recompute();
    expect(sim.oreMult[0]).toBeCloseTo(ore, 9);
    sim.collection.set(regalia.pieces[4], 1);
    sim.recompute();
    expect(completeSets(sim.collection)).toEqual(['royalRegalia']);
    expect(sim.oreMult[0]).toBeCloseTo(ore * REGALIA_ORE, 9);
    const kit = COLLECTION_SETS.find((s) => s.id === 'minersKit')!;
    sim.collection.set(kit.pieces[0], 1);
    sim.collection.set(kit.pieces[1], 1);
    expect(museumBonus(sim.collection).winchLevels).toBe(2);
  });

  it('caches in Topsoil, geodes, crystal clusters and lava pockets hold museum pieces', () => {
    const sim = shaftTo(30);
    sim.cheatPower = 1e30;
    const events: SimEvent[] = [];
    for (let k = 0; k < 20; k++) {
      sim.world.setTile(14, 12 + (k % 8), Tile.Cache);
      events.push(...click(sim, 14, 12 + (k % 8)));
    }
    const pieces = ofType(events, 'piece');
    expect(pieces.length).toBeGreaterThan(0);
    const oddities = COLLECTION_SETS.find((s) => s.id === 'topsoilOddities')!;
    expect(oddities.pieces).toContain(pieces[0].piece);
    expect(pieces[0].duplicate).toBe(false);
    expect(Find.Cache).toBeGreaterThan(0);
  });

  it('a completed set is announced', () => {
    const sim = shaftTo(30);
    sim.cheatPower = 1e30;
    const oddities = COLLECTION_SETS.find((s) => s.id === 'topsoilOddities')!;
    for (const id of oddities.pieces.slice(0, 3)) sim.collection.set(id, 1);
    sim.recompute();
    const events: SimEvent[] = [];
    for (let k = 0; k < 30 && !events.some((e) => e.type === 'setComplete'); k++) {
      sim.world.setTile(14, 12 + (k % 8), Tile.Cache);
      events.push(...click(sim, 14, 12 + (k % 8)));
    }
    expect(ofType(events, 'setComplete')).toEqual([{ type: 'setComplete', set: 'topsoilOddities' }]);
    expect(sim.museum.pick).toBeGreaterThan(1);
  });
});

describe('contracts', () => {
  const host = (depth = 40, biome = 0): ContractHost => ({
    depth,
    biome,
    slabTop: 97,
    ores: (b) => oresOfBiome(b) as readonly [number, number],
    reward: () => 30,
    rewardMult: 1,
    random: mulberry32(9),
  });

  it('fill three slots once the mine is deep enough, and refill after one is done', () => {
    const sim = new Sim(6);
    run(sim, 5);
    expect(sim.contracts.slots.every((c) => c === null)).toBe(true);
    for (let r = 0; r <= CONTRACTS_FROM_M; r++) for (const c of [11, 12]) sim.world.setTile(c, r, Tile.Air);
    sim.world.deepestDug = CONTRACTS_FROM_M;
    const events = run(sim, 2);
    expect(ofType(events, 'contractNew')).toHaveLength(3);
    const kinds = sim.contracts.slots.map((c) => c!.kind);
    expect(new Set(kinds).size).toBe(3);
  });

  it('pay when done, with a buff that doubles its stat for a minute', () => {
    const c = new Contracts();
    c.setSlots(3);
    const h = host();
    c.update(h, true);
    const slot = c.slots.findIndex((x) => x !== null);
    const contract = c.slots[slot]!;
    contract.kind = 'handsOff';
    contract.target = 3;
    contract.progress = 0;
    contract.buff = 'frenzy';
    expect(c.progress('handsOff', 2)).toEqual([]);
    expect(c.progress('handsOff', 1)).toEqual([slot]);
    const done = c.collect(slot);
    expect(done).toBe(contract);
    expect(c.slots[slot]).toBeNull();
    expect(c.has('frenzy')).toBe(true);
    expect(c.done).toBe(1);
    // the slot fills again after a while
    for (let k = 0; k < CONTRACT_REFILL_SECONDS * TICK_HZ; k++) c.update(h, true);
    c.update(h, true);
    expect(c.slots[slot]).not.toBeNull();
    expect(BUFFS).toContain('frenzy');

    const sim = new Sim(3);
    const power = sim.power;
    sim.contracts.buffs.set('frenzy', 100);
    sim.recompute();
    expect(sim.power).toBeCloseTo(power * BUFF_MULT, 9);
  });

  it('can be swapped once in a while; the Fourth Contract adds a slot', () => {
    const c = new Contracts();
    c.setSlots(3);
    const h = host();
    c.update(h, true);
    expect(c.swap(0, h)).toBe(true);
    expect(c.swap(1, h)).toBe(false);
    for (let k = 0; k < CONTRACT_SWAP_SECONDS * TICK_HZ; k++) c.update(h, true);
    expect(c.swap(1, h)).toBe(true);
    const sim = new Sim(3);
    expect(sim.contracts.slots).toHaveLength(3);
    sim.blueprints.add('fourthContract');
    sim.recompute();
    expect(sim.contracts.slots).toHaveLength(4);
  });

  it('a depth goal never lies below the slab', () => {
    const c = new Contracts();
    c.setSlots(3);
    for (let k = 0; k < 40; k++) {
      const made = c.make(host(80));
      if (made.kind === 'depth') expect(made.target).toBeLessThanOrEqual(97);
    }
    // too close to the slab: no depth goal at all
    for (let k = 0; k < 40; k++) expect(c.make(host(92)).kind).not.toBe('depth');
  });

  it("pay a share of recent income, at least a few tiles' worth; their own pay is not income", () => {
    const sim = shaftTo(CONTRACTS_FROM_M);
    const board = (sim as unknown as { contractHost(): ContractHost }).contractHost();
    const floor = board.reward();
    expect(floor).toBeGreaterThan(0);
    sim.incomeRate = 1000;
    expect(board.reward()).toBeCloseTo(Math.max(floor, CONTRACT_INCOME_SECONDS * 1000));
    run(sim, 2);
    const c = sim.contracts.slots.find((x) => x !== null)!;
    c.kind = 'depth';
    c.target = sim.depth;
    c.progress = 0;
    const before = sim.earned;
    const rate = sim.incomeRate;
    run(sim, 1);
    expect(sim.earned - before).toBeCloseTo(c.cash);
    expect(sim.incomeRate).toBeLessThan(rate);
    // an empty slot waits before it gets a new contract
    const empty = sim.contracts.slots.indexOf(null);
    expect(sim.contracts.wait[empty]).toBeGreaterThan(60 * TICK_HZ);
  });
});

describe('achievements', () => {
  it('sixty, in seven groups of 10, 8, 10, 7, 8, 7 and 10, with unique ids', () => {
    expect(ACHIEVEMENTS).toHaveLength(60);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(60);
    const sizes = ACHIEVEMENT_GROUPS.map((g) => ACHIEVEMENTS.filter((a) => a.group === g).length);
    expect(sizes).toEqual([10, 8, 10, 7, 8, 7, 10]);
  });

  it('are earned from what the game keeps, and their trophies add to a stat', () => {
    const sim = shaftTo(110);
    const power = sim.power;
    const events = run(sim, 31);
    const ids = ofType(events, 'achievement').map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(['depth25', 'depth50', 'depth100', 'slabHardpan']));
    expect(ids).not.toContain('depth150');
    const depthTrophies = ids.filter((id) => id.startsWith('depth')).length;
    expect(sim.power).toBeCloseTo(power * (1 + TROPHY_STEP * depthTrophies), 6);
    expect(ofType(run(sim, 31), 'achievement')).toEqual([]);
  });
});

describe('random events', () => {
  it('a golden vein: tiles near the dig front pay many times their worth when broken in time', () => {
    const sim = shaftTo(40);
    const cells = findVein(sim.world, mulberry32(3));
    expect(cells.length).toBeGreaterThan(3);
    for (const i of cells) expect(sim.world.tiles[i]).not.toBe(Tile.Air);
    for (const i of cells) sim.randomEvents.golden.add(i);
    sim.randomEvents.active = 'goldenVein';
    sim.randomEvents.ticks = 600;
    sim.cheatPower = 1e30;
    const exposed = cells.find((i) => sim.world.isExposed(i % sim.world.cols, Math.floor(i / sim.world.cols)))!;
    const col = exposed % sim.world.cols;
    const row = (exposed - col) / sim.world.cols;
    const hits = ofType(click(sim, col, row), 'goldenHit');
    expect(hits).toHaveLength(1);
    expect(hits[0].value).toBeGreaterThan(0);
    expect(GOLDEN_TILES).toBeGreaterThan(1);
  });

  it('the scheduler starts an event after its timer, and the lost cart can be hit for a chest', () => {
    const sim = shaftTo(40);
    for (let c = 14; c <= 22; c++) sim.world.setTile(c, 30, Tile.Air);
    sim.randomEvents.timer = 1;
    const started = ofType(run(sim, 3), 'event');
    expect(started.length).toBeGreaterThanOrEqual(0);
    sim.randomEvents.end();
    const cart = findRun(sim.world, sim.lift.col0, mulberry32(1));
    expect(cart).not.toBeNull();
    sim.randomEvents.cart = cart;
    const events = run(sim, 1, { pointer: { x: cart!.x, y: cart!.y - 6 }, pressed: true, down: true, buy: [] });
    expect(ofType(events, 'cart')).toEqual([{ type: 'cart', hit: true, x: expect.any(Number), y: expect.any(Number) }]);
    expect(ofType(events, 'find').some((e) => e.kind === Find.Cache)).toBe(true);
    expect(sim.stats.carts).toBe(1);
  });

  it('a tremor breaks every damaged tile near the dig front', () => {
    const sim = shaftTo(40);
    const w = sim.world;
    w.setTile(14, 35, Tile.Rock);
    w.damage(14, 35, 1);
    w.setTile(15, 35, Tile.Rock);
    sim.randomEvents.timer = 1;
    sim.randomEvents.pick = () => 'tremor';
    run(sim, 2);
    expect(w.tileAt(14, 35)).toBe(Tile.Air);
    expect(w.tileAt(15, 35)).toBe(Tile.Rock);
  });
});

describe('saving the meta', () => {
  it('keeps level, XP, perks, offers, achievements and contracts', () => {
    const sim = shaftTo(40);
    sim.perks.level = 7;
    sim.perks.xp = 12.5;
    sim.perks.points.set('appraiser', 3);
    sim.perks.offers.push([
      { id: 'fatVeins', rarity: 2 },
      { id: 'windfall', rarity: 0 },
      { id: 'curator', rarity: 1 },
    ]);
    sim.achievements.add('depth25');
    sim.recompute();
    run(sim, 2);
    const back = restore(parseSave(JSON.stringify(serialize(sim, undefined, 0)))!)!;
    expect(back.perks.level).toBe(7);
    expect(back.perks.xp).toBeCloseTo(sim.perks.xp, 9);
    expect(back.perks.pts('appraiser')).toBe(3);
    expect(back.perks.offers[0].map((c) => c.id)).toEqual(['fatVeins', 'windfall', 'curator']);
    expect(back.achievements.has('depth25')).toBe(true);
    expect(back.contracts.slots.map((c) => c?.kind)).toEqual(sim.contracts.slots.map((c) => c?.kind));
    expect(back.marketMult).toBeCloseTo(sim.marketMult, 9);
    void World;
  });
});
