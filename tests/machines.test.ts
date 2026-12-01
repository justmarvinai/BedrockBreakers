import { describe, expect, it } from 'vitest';
import { TICK_HZ, TILE } from '../src/config';
import {
  CAVE_IN_MIN_TILES,
  DYNAMITE_FUSE,
  OVERDRIVE_COOLDOWN,
  QUAKE_TILES,
  chargeSeconds,
  drillShare,
  holdRate,
  pickDps,
  overdriveSeconds,
  tileHp,
} from '../src/game/balance';
import type { CaveIn } from '../src/game/collapse';
import { GemState } from '../src/game/gems';
import { MoleAct } from '../src/game/moles';
import { Ore } from '../src/game/ores';
import { parseSave, restore, serialize } from '../src/game/save';
import { GROUPS, UPGRADES, bulkCost, costOf, offered, upgradeDef, type Levels } from '../src/game/shop';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { LOOSE, Tile, tileDef } from '../src/game/tiles';
import { World } from '../src/game/world';

const idle: SimInput = { pointer: null, pressed: false, down: false, buy: [] };

function run(sim: Sim, ticks: number, input: SimInput = idle): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.step(input);
    events.push(...sim.events);
  }
  return events;
}

/** Steps until `until` holds or `max` ticks pass. Returns every event. */
function runUntil(sim: Sim, until: (events: SimEvent[]) => boolean, max: number, input: SimInput = idle): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < max; i++) {
    sim.step(input);
    events.push(...sim.events);
    if (until(events)) break;
  }
  return events;
}

/** Dirt from wall to wall (grass on top), with the two lift columns dug down to `shaft`. */
function mine(shaft = 20, rows = 60): World {
  const w = new World(1, 24, rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r === 0 ? Tile.Grass : Tile.Dirt);
  for (let r = 0; r <= shaft; r++) for (const c of [11, 12]) w.damage(c, r, Infinity);
  w.changes.length = 0;
  return w;
}

function grant(sim: Sim, levels: Partial<Levels>): void {
  Object.assign(sim.levels, levels);
  sim.recompute();
}

const at = (col: number, row: number): { x: number; y: number } => ({ x: col * TILE + 8, y: row * TILE + 8 });

describe('shop', () => {
  it('has 45 lines in nine categories, all of them offered', () => {
    expect(UPGRADES).toHaveLength(45);
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(45);
    for (const g of GROUPS) expect(UPGRADES.some((u) => u.group === g.id), g.id).toBe(true);
    expect(UPGRADES.filter(offered)).toHaveLength(45);
    // every line has its milestone extra (the ledger's lines are plain percentages)
    const plain = ['bitWidth', 'headcount', 'stockpile', 'fieldNotes', 'nightShift', 'contractBoard'];
    for (const u of UPGRADES.filter(offered)) if (!plain.includes(u.id)) expect(u.milestones.length, u.id).toBeGreaterThan(0);
    for (const u of UPGRADES) {
      let last = 0;
      for (const m of u.milestones) {
        expect(m.level, u.id).toBeGreaterThan(last);
        expect(m.level, u.id).toBeLessThanOrEqual(u.maxLevel);
        last = m.level;
      }
      if (u.unlock.kind === 'line') expect(upgradeDef(u.unlock.id), u.id).toBeDefined();
    }
  });

  it('prices a bulk buy as the sum of its levels and stops at the max level', () => {
    let sum = 0;
    for (let l = 3; l < 13; l++) sum += costOf('pickPower', l);
    expect(bulkCost('pickPower', 3, 10)).toEqual({ cost: sum, levels: 10 });
    expect(bulkCost('bitWidth', 0, 10).levels).toBe(2);
    const max = bulkCost('pickPower', 0, Infinity, 100);
    expect(max.cost).toBeLessThanOrEqual(100);
    expect(max.cost + costOf('pickPower', max.levels)).toBeGreaterThan(100);
  });

  it('buys ten levels all or nothing, and Max as many as the cash allows', () => {
    const sim = new Sim(1);
    const ten = bulkCost('pickPower', 0, 10).cost;
    sim.cash = ten - 1;
    expect(run(sim, 1, { ...idle, buy: [{ id: 'pickPower', count: 10 }] }).find((e) => e.type === 'denied')).toBeTruthy();
    expect(sim.levels.pickPower).toBe(0);
    sim.cash = ten;
    const ev = run(sim, 1, { ...idle, buy: [{ id: 'pickPower', count: 10 }] });
    expect(ev.find((e) => e.type === 'buy')).toMatchObject({ id: 'pickPower', level: 10, count: 10 });
    expect(sim.cash).toBeCloseTo(0, 6);
    sim.cash = 1000;
    const expected = 10 + bulkCost('pickPower', 10, Infinity, 1000).levels;
    run(sim, 1, { ...idle, buy: [{ id: 'pickPower', count: Infinity }] });
    expect(sim.levels.pickPower).toBe(expected);
    expect(sim.cash).toBeLessThan(costOf('pickPower', expected));
  });

  it('announces milestones and lines that open', () => {
    const sim = new Sim(1);
    sim.cash = 1e9;
    const ev = run(sim, 1, { ...idle, buy: [{ id: 'pickPower', count: 30 }] });
    expect(ev.find((e) => e.type === 'milestone')).toMatchObject({ id: 'pickPower', level: 25, extra: 'sparkStrike' });
    expect(sim.extras.has('sparkStrike')).toBe(true);
    expect(sim.unlocked('critChance')).toBe(false);
    sim.world.deepestDug = 10;
    expect(run(sim, 1).filter((e) => e.type === 'unlock').map((e) => (e.type === 'unlock' ? e.id : ''))).toContain('critChance');
    const more = run(sim, 1, { ...idle, buy: [{ id: 'critChance', count: 3 }] });
    expect(more.some((e) => e.type === 'unlock' && e.id === 'critDamage')).toBe(true);
    // a line that opens deeper is not open yet
    expect(sim.unlocked('fieldNotes')).toBe(false);
    expect(sim.unlocked('nightShift')).toBe(false);
  });
});

describe('crits, splinters, sparks and luck', () => {
  it('a crit multiplies the hit and is reported', () => {
    const w = mine(0);
    w.setTile(5, 0, Tile.Rock);
    const sim = new Sim(1, w);
    sim.critChance = 1;
    const hp = w.hpAt(5, 0);
    const ev = run(sim, 1, { pointer: at(5, 0), pressed: true, down: true, buy: [] });
    const crit = ev.find((e) => e.type === 'crit');
    expect(crit).toMatchObject({ damage: sim.critMult, double: false });
    expect(w.hpAt(5, 0)).toBeCloseTo(hp - sim.critMult, 6);
    expect(sim.stats.crits).toBe(1);
  });

  it('a tile that splinters hits its four neighbors, and Chain Splinter keeps going', () => {
    const plain = new Sim(1, mine(0));
    plain.splinterChance = 1;
    plain.cheatPower = 100;
    const ev = run(plain, 1, { pointer: at(5, 0), pressed: true, down: true, buy: [] });
    expect(ev.find((e) => e.type === 'splinter')).toBeTruthy();
    for (const [c, r] of [[4, 0], [6, 0], [5, 1]]) expect(plain.world.isOpen(c, r), `${c},${r}`).toBe(true);
    expect(plain.world.isOpen(4, 1)).toBe(false);
    const chain = new Sim(1, mine(0));
    grant(chain, { splinter: 25 });
    chain.splinterChance = 1;
    chain.cheatPower = 100;
    run(chain, 1, { pointer: at(5, 0), pressed: true, down: true, buy: [] });
    expect(chain.world.tilesBroken).toBeGreaterThan(plain.world.tilesBroken);
  });

  it('Spark Strike throws a spark at another tile, Full Swing removes the falloff', () => {
    const sim = new Sim(1, mine(0));
    grant(sim, { pickPower: 25, reach: 10 });
    expect(sim.extras.has('sparkStrike') && sim.extras.has('fullSwing')).toBe(true);
    const ev = run(sim, 1, { pointer: at(5, 0), pressed: true, down: true, buy: [] });
    expect(ev.find((e) => e.type === 'spark')).toBeTruthy();
    for (const t of sim.targets) expect(t.power).toBe(1);
  });

  it('Momentum speeds up swings the longer the button is held', () => {
    const sim = new Sim(1, mine(0));
    grant(sim, { swingSpeed: 25 });
    const hold = { pointer: at(5, 0), pressed: false, down: true, buy: [] };
    const i = 5;
    const swingsIn = (seconds: number): number => {
      let n = 0;
      for (let k = 0; k < seconds * TICK_HZ; k++) {
        sim.world.hp[i] = 1e9;
        sim.step(hold);
        if (sim.sinceSwing === 0) n++;
      }
      return n;
    };
    run(sim, 1, { ...hold, pressed: true });
    const first = swingsIn(1);
    swingsIn(2);
    const later = swingsIn(1);
    expect(first).toBeLessThanOrEqual(Math.ceil(holdRate(25) * 1.2));
    expect(later).toBeGreaterThan(first * 1.3);
  });

  it('a lucky ore tile drops twice its ore', () => {
    const w = mine(0);
    w.setTile(5, 0, Tile.Copper);
    const sim = new Sim(1, w);
    sim.luckChance = 1;
    sim.cheatPower = 100;
    const ev = run(sim, 1, { pointer: at(5, 0), pressed: true, down: true, buy: [] });
    expect(ev.find((e) => e.type === 'lucky')).toMatchObject({ mult: 2 });
    expect(sim.gems.count).toBe(8);
    expect(sim.gems.totalValue()).toBeCloseTo(2 * 15, 6);
  });
});

describe('lift extras', () => {
  /** Fills the cage and runs until it sells. */
  function sell(sim: Sim): Extract<SimEvent, { type: 'sale' }> {
    for (let i = 0; i < sim.capacity; i++) sim.lift.receive(10);
    const ev = runUntil(sim, (e) => e.some((x) => x.type === 'sale'), 60 * TICK_HZ);
    const sale = ev.find((e) => e.type === 'sale');
    if (sale?.type !== 'sale') throw new Error('no sale');
    return sale;
  }

  it('Market Contact raises the price; every 10th trip pays double with Bonus Trip', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { market: 10 });
    expect(sell(sim)).toMatchObject({ amount: 80 * 2, bonus: false });
    grant(sim, { market: 50 });
    sim.trips = 9;
    runUntil(sim, (e) => e.some((x) => x.type === 'dock'), 60 * TICK_HZ);
    expect(sell(sim)).toMatchObject({ amount: 80 * 6 * 2, bonus: true });
  });

  it('Express Sale sells 50 m below the surface', () => {
    const sim = new Sim(1, mine(70, 100));
    grant(sim, { winch: 25 });
    sim.lift.park(sim.world);
    const sale = sell(sim);
    expect(sale).toMatchObject({ express: true, y: 50 * TILE });
    expect(sim.lift.y).toBe(50 * TILE);
  });

  it('Quick Hands makes the cage leave sooner', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { quickHands: 26 });
    sim.lift.receive(5);
    const ev = runUntil(sim, (e) => e.some((x) => x.type === 'depart'), 4 * TICK_HZ);
    expect(ev.some((e) => e.type === 'depart')).toBe(true);
    expect(sim.lift.unloadSeconds).toBe(0);
  });
});

describe('drill rig', () => {
  it('bores a lane of its own beside the lift shaft, and reams the way down for the cage beside it', () => {
    const sim = new Sim(1, mine(5));
    const rest = sim.lift.restY(sim.world);
    // (a rig works with the pick's technology: a strong one needs a good pick too)
    grant(sim, { drillPower: 20, pickPower: 20 });
    expect(sim.lift.restY(sim.world)).toBe(rest);
    expect(sim.drill.lane(sim.lift.col0)).toBe(13);
    const depth = sim.depth;
    const ev = run(sim, 10 * TICK_HZ);
    expect(sim.depth).toBeGreaterThan(depth + 5);
    expect(sim.world.isOpen(13, 10) && sim.world.isOpen(14, 10)).toBe(true);
    expect(sim.world.isOpen(15, 10)).toBe(false);
    expect(sim.world.isOpen(10, 10)).toBe(false);
    expect(ev.some((e) => e.type === 'drillDown')).toBe(true);
    expect(ev.filter((e) => e.type === 'break' && e.by === 'drill').length).toBeGreaterThan(10);
    // the cage's own columns are cut down to the rig's row, and it parks there: beside the rig, never in it
    expect(sim.drill.row).toBeGreaterThan(10);
    const cage = sim.lift.restRow(sim.world);
    expect(cage).toBeGreaterThanOrEqual(sim.drill.row - 1);
    expect(cage).toBeLessThanOrEqual(sim.drill.row);
  });

  it('digs at its share of the damage per second of the pick', () => {
    const sim = new Sim(1, mine(5));
    grant(sim, { drillPower: 1 });
    run(sim, TICK_HZ);
    const before = sim.drill.row;
    run(sim, 20 * TICK_HZ);
    // a new rig is 30 % of a bare pick (1 damage, 6 swings a second): 1.8 a second on each tile under its bit;
    // dirt at 10-30 m has 7.5-12 HP, so four to seven seconds a row, plus the move down
    const rows = sim.drill.row - before;
    // (an achievement or two may add their 1 % on top)
    const share = sim.drillDps / pickDps(sim.power, sim.rate, sim.critChance, sim.critMult);
    expect(share).toBeGreaterThanOrEqual(drillShare(1));
    expect(share).toBeLessThan(drillShare(1) * 1.05);
    const perRow = (r: number): number => tileHp(1, r) / sim.drillDps;
    expect(rows).toBeGreaterThanOrEqual(Math.floor((20 / perRow(before + rows)) * 0.6));
    expect(rows).toBeLessThanOrEqual(Math.ceil(20 / perRow(before)));
  });

  it('keeps up with the pick: a better pick makes a stronger rig', () => {
    const sim = new Sim(1, mine(5));
    grant(sim, { drillPower: 10 });
    const weak = sim.drillDps;
    grant(sim, { pickPower: 20 });
    expect(sim.drillDps / weak).toBeCloseTo(sim.power / 1, 3);
  });

  it('widens its lane away from the lift with a wider bit', () => {
    const sim = new Sim(1, mine(5));
    grant(sim, { drillPower: 30, bitWidth: 2, pickPower: 20 });
    run(sim, 6 * TICK_HZ);
    for (const c of [13, 14, 15, 16]) expect(sim.world.isOpen(c, 9), `column ${c}`).toBe(true);
    expect(sim.world.isOpen(17, 9)).toBe(false);
    expect(sim.world.isOpen(10, 9)).toBe(false);
    expect(sim.lift.restRow(sim.world)).toBeGreaterThan(8);
  });

  it('Overdrive works five times as fast, then waits for its cooldown', () => {
    const fast = new Sim(1, mine(5));
    const slow = new Sim(1, mine(5));
    for (const sim of [fast, slow]) {
      // rock, so the time the rig takes to move down a row does not hide the difference
      for (let r = 6; r < sim.world.rows; r++) for (let c = 10; c <= 15; c++) sim.world.setTile(c, r, Tile.Rock);
      for (let r = 0; r < 6; r++) for (const c of [13, 14]) sim.world.setTile(c, r, Tile.Air);
      grant(sim, { drillPower: 1 });
      run(sim, TICK_HZ);
    }
    const ev = run(fast, 1, { ...idle, overdrive: true });
    expect(ev.find((e) => e.type === 'overdrive')).toMatchObject({ on: true });
    expect(run(fast, 1, { ...idle, overdrive: true }).some((e) => e.type === 'overdrive')).toBe(false);
    const seconds = overdriveSeconds(0);
    const a = fast.drill.row;
    const b = slow.drill.row;
    const rest = run(fast, seconds * TICK_HZ);
    run(slow, seconds * TICK_HZ);
    expect(fast.drill.row - a).toBeGreaterThan((slow.drill.row - b) * 3);
    expect(rest.find((e) => e.type === 'overdrive')).toMatchObject({ on: false });
    expect(fast.drill.cooldown / TICK_HZ).toBeGreaterThan(OVERDRIVE_COOLDOWN - seconds - 1);
  });
});

describe('moles', () => {
  it('climb out at the bottom of the shaft', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { headcount: 2 });
    run(sim, 1);
    expect(sim.crew.moles).toHaveLength(2);
    expect(sim.crew.moles[0].cell).toBe(20 * 24 + 11);
  });

  it('cut a gallery along the seam and bring the block down from a safe place', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { headcount: 1, claws: 30 });
    const ev = runUntil(sim, (e) => e.some((x) => x.type === 'cavein' && x.big), 60 * TICK_HZ);
    const caveIn = ev.find((e) => e.type === 'cavein' && e.big);
    expect(caveIn, 'a block came down').toBeTruthy();
    if (caveIn?.type !== 'cavein') return;
    // the first seam is at 8 m: the block above it on one side of the shaft
    expect(caveIn.row1).toBe(7);
    expect(caveIn.tiles).toBe(88);
    expect(ev.some((e) => e.type === 'molePlant')).toBe(true);
    expect(ev.some((e) => e.type === 'molePop')).toBe(true);
    // it waited in a column nothing fell into
    const mole = sim.crew.moles[0];
    const col = mole.cell % 24;
    expect(col < caveIn.col0 || col > caveIn.col1).toBe(true);
    runUntil(sim, () => !sim.collapse.busy, 20 * TICK_HZ);
    expect(ev.some((e) => e.type === 'moleDaze')).toBe(false);
    expect(sim.crew.galleries).toBe(1);
    expect(sim.stats.caveIns).toBe(1);
  });

  it('with a nose they go for ore', () => {
    const w = mine(20);
    w.setTile(10, 15, Tile.Copper);
    const sim = new Sim(1, w);
    grant(sim, { headcount: 1, claws: 30, nose: 30 });
    const ev = runUntil(sim, (e) => e.some((x) => x.type === 'break' && x.by === 'mole' && x.ore === Ore.Copper), 40 * TICK_HZ);
    expect(ev.some((e) => e.type === 'break' && e.by === 'mole' && e.ore === Ore.Copper)).toBe(true);
  });

  it('with sacks they carry gems to the cage', () => {
    const w = mine(20);
    for (let c = 2; c <= 10; c++) w.damage(c, 15, Infinity);
    const sim = new Sim(1, w);
    grant(sim, { headcount: 1, sacks: 5 });
    for (let k = 0; k < 3; k++) {
      const i = sim.gems.spawn(3 * TILE + 4 + k * 3, 16 * TILE - 1, 0, 0, Ore.Coal, 5, 0);
      // lying there for a while already
      sim.gems.age[i] = 1;
      sim.gems.state[i] = GemState.Resting;
    }
    const ev = runUntil(sim, (e) => e.filter((x) => x.type === 'gem').length >= 3, 40 * TICK_HZ);
    expect(ev.find((e) => e.type === 'moleDeliver')).toMatchObject({ count: 3 });
    expect(ev.filter((e) => e.type === 'gem')).toHaveLength(3);
  });

  it('are knocked aside, dazed, when rock lands on them', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { headcount: 1 });
    run(sim, 1);
    const mole = sim.crew.moles[0];
    const cell = mole.cell;
    sim.world.setTile(cell % 24, Math.floor(cell / 24), Tile.RubbleSoil);
    const ev = run(sim, 1);
    expect(ev.find((e) => e.type === 'moleDaze')).toBeTruthy();
    expect(mole.act).toBe(MoleAct.Daze);
    expect(sim.world.isOpen(mole.cell % 24, Math.floor(mole.cell / 24))).toBe(true);
  });
});

describe('dynamite', () => {
  function armed(levels: Partial<Levels> = {}): Sim {
    const sim = new Sim(1, mine(20));
    // (a stick hits like seconds of the pick: these tests want a pick a few levels in)
    grant(sim, { powder: 1, pickPower: 8, ...levels });
    sim.explosives.charges = sim.blast.maxCharges;
    return sim;
  }

  it('blasts buried rock around the stick when the fuse is out', () => {
    const sim = armed();
    const ev = run(sim, 1, { ...idle, throwAt: at(4, 30) });
    expect(ev.find((e) => e.type === 'throw')).toBeTruthy();
    expect(sim.explosives.charges).toBe(0);
    expect(sim.explosives.sticks[0].planted).toBe(true);
    const rest = run(sim, Math.ceil(DYNAMITE_FUSE * TICK_HZ) + 2);
    expect(rest.find((e) => e.type === 'blast')).toMatchObject({ second: false });
    for (const [c, r] of [[4, 30], [3, 30], [5, 30], [4, 29], [4, 31], [3, 29], [5, 31]]) expect(sim.world.isOpen(c, r), `${c},${r}`).toBe(true);
    expect(sim.world.isOpen(2, 30)).toBe(false);
    expect(sim.world.hpAt(2, 30)).toBe(sim.world.maxHpAt(2, 30));
    expect(sim.stats.blasts).toBe(1);
  });

  it('needs a charge, and makes them over time up to the store size', () => {
    const sim = armed({ stockpile: 2 });
    sim.explosives.charges = 0;
    expect(run(sim, 1, { ...idle, throwAt: at(4, 30) }).some((e) => e.type === 'throw')).toBe(false);
    const ev = run(sim, Math.ceil(chargeSeconds(0) * TICK_HZ) + 1);
    expect(ev.filter((e) => e.type === 'chargeReady')).toHaveLength(1);
    expect(sim.explosives.charges).toBe(1);
    run(sim, Math.ceil(chargeSeconds(0) * TICK_HZ) * 3);
    expect(sim.explosives.charges).toBe(3);
  });

  it('a falling stick lies down on the floor before it blasts', () => {
    const sim = armed();
    run(sim, 1, { ...idle, throwAt: at(11, 5) });
    run(sim, 60);
    expect(sim.explosives.sticks[0].planted).toBe(false);
    expect(sim.explosives.sticks[0].y).toBeCloseTo(21 * TILE - 3, 6);
  });

  /** A block on the left held up by one rock tile at the wall. Returns the keystone's column and row. */
  function keystone(sim: Sim): [number, number] {
    const w = sim.world;
    for (let c = 10; c >= 1; c--) w.damage(c, 8, Infinity);
    w.setTile(0, 8, Tile.Rock);
    sim.collapse.support.stress();
    expect(sim.collapse.support.load[8 * 24]).toBeGreaterThanOrEqual(CAVE_IN_MIN_TILES);
    return [0, 8];
  }

  it('Shaped Charge crushes keystones; Pillar Breaker always breaks them', () => {
    for (const [levels, breaks] of [
      [{}, false],
      [{ shapedCharge: 4 }, true],
      [{ shapedCharge: 25 }, true],
    ] as const) {
      // (a bare pick: the stick alone must not be enough)
      const sim = armed({ pickPower: 1, ...levels });
      if (!('shapedCharge' in levels)) grant(sim, { shapedCharge: 0 });
      const [c, r] = keystone(sim);
      // thrown into the gallery next to it: the keystone is near the rim of the blast
      run(sim, 1, { ...idle, throwAt: { x: 2 * TILE - 4, y: 8 * TILE + 8 } });
      run(sim, Math.ceil(DYNAMITE_FUSE * TICK_HZ) + 2);
      expect(sim.world.isOpen(c, r), JSON.stringify(levels)).toBe(breaks);
    }
  });

  it('Burning Ground keeps damaging what is left; Aftermath blasts twice', () => {
    const sim = armed({ powder: 25, blastRadius: 20 });
    sim.blast.damage = 1;
    run(sim, 1, { ...idle, throwAt: at(4, 30) });
    const ev = run(sim, Math.ceil((DYNAMITE_FUSE + 0.5) * TICK_HZ));
    const blasts = ev.filter((e) => e.type === 'blast');
    expect(blasts).toHaveLength(2);
    expect(blasts[1]).toMatchObject({ second: true });
    expect(sim.explosives.burning.length).toBeGreaterThan(0);
    const hp = sim.world.hpAt(4, 30);
    run(sim, TICK_HZ);
    expect(sim.world.hpAt(4, 30)).toBeLessThan(hp);
  });

  it('Free Throw: after a cave-in the next stick costs nothing', () => {
    const sim = armed({ fuseFactory: 25 });
    sim.explosives.charges = 0;
    sim.caveIn(fakeCaveIn(40));
    expect(sim.explosives.freeThrow).toBe(true);
    expect(run(sim, 1, { ...idle, throwAt: at(4, 30) }).some((e) => e.type === 'throw')).toBe(true);
    expect(sim.explosives.freeThrow).toBe(false);
  });

  it('throws loose gems away and dazes moles nearby', () => {
    const sim = armed({ headcount: 1 });
    // nothing to do for the mole, so it stays where it is
    sim.crew.cut[0] = sim.crew.cut[1] = 100;
    run(sim, 1);
    const g = sim.gems.spawn(11 * TILE + 8, 21 * TILE - 1, 0, 0, Ore.Coal, 1, 0);
    sim.gems.state[g] = GemState.Resting;
    run(sim, 1, { ...idle, throwAt: at(12, 20) });
    const ev = run(sim, Math.ceil(DYNAMITE_FUSE * TICK_HZ) + 2);
    expect(ev.find((e) => e.type === 'moleDaze')).toBeTruthy();
    expect(sim.gems.state[0] === GemState.Resting).toBe(false);
  });
});

function fakeCaveIn(tiles: number, chain = 0): CaveIn {
  return { tiles, mass: tiles * 4, magnitude: 2, chain, big: true, col0: 0, col1: 1, row0: 0, row1: 1, x: 0, y: 0 };
}

describe('gravity extras', () => {
  it('Jackpot pays five times now and then', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { dividend: 25 });
    let jackpots = 0;
    for (let i = 0; i < 400; i++) {
      sim.events.length = 0;
      sim.caveIn(fakeCaveIn(10));
      const e = sim.events[0];
      if (e.type === 'cavein' && e.jackpot) jackpots++;
    }
    expect(jackpots).toBeGreaterThan(20);
    expect(jackpots).toBeLessThan(65);
  });

  it('Echo Charge: a chain fills the seismograph twice as fast', () => {
    const plain = new Sim(1, mine(20));
    const echo = new Sim(1, mine(20));
    grant(echo, { longEcho: 25 });
    plain.caveIn(fakeCaveIn(100, 2));
    echo.caveIn(fakeCaveIn(100, 2));
    expect(plain.seismo).toBeCloseTo((100 * 1.5) / QUAKE_TILES, 9);
    expect(echo.seismo).toBeCloseTo((100 * 2) / QUAKE_TILES, 9);
  });

  it('Splash: falling rock hits the walls beside it', () => {
    const scene = (splash: boolean): Sim => {
      const w = mine(0, 40);
      // a free-standing pillar in column 5 over a pit five rows deep
      for (let r = 0; r < 10; r++) {
        w.damage(4, r, Infinity);
        w.damage(6, r, Infinity);
      }
      for (let r = 10; r < 15; r++) w.damage(5, r, Infinity);
      const sim = new Sim(1, w);
      if (splash) grant(sim, { collapsePower: 25 });
      runUntil(sim, (e) => e.some((x) => x.type === 'cavein'), 3 * TICK_HZ);
      runUntil(sim, () => !sim.collapse.busy, 10 * TICK_HZ);
      return sim;
    };
    const plain = scene(false);
    const splash = scene(true);
    const wallHp = (sim: Sim): number => {
      let sum = 0;
      for (let r = 10; r < 15; r++) sum += sim.world.hpAt(4, r) + sim.world.hpAt(6, r);
      return sum;
    };
    expect(wallHp(splash)).toBeLessThan(wallHp(plain));
  });

  it('Crack Supports: an impact cracks the keystones nearby', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { aftershock: 25 });
    for (let c = 10; c >= 1; c--) sim.world.damage(c, 8, Infinity);
    run(sim, 1);
    const hp = sim.world.hpAt(0, 8);
    sim.landed(1, 9, 5, 1, 0, Tile.Dirt);
    expect(sim.world.hpAt(0, 8)).toBeLessThan(hp);
  });

  it('Self-Sweep and Deep Magnet take rubble apart by themselves', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { looseGround: 25, magnet: 25 });
    sim.world.setTile(10, 20, Tile.RubbleCoal);
    sim.world.setTile(3, 5, Tile.RubbleSoil);
    sim.world.damage(3, 4, Infinity);
    const ev = run(sim, 3 * TICK_HZ);
    expect(ev.find((e) => e.type === 'magnetPull')).toBeTruthy();
    expect(sim.world.isOpen(10, 20)).toBe(true);
    expect(ev.some((e) => e.type === 'break' && e.by === 'crumble')).toBe(true);
  });
});

describe('rich veins and saving the machines', () => {
  it('Rich Veins grows the veins below the dig front and nowhere else', () => {
    const plain = new Sim(7);
    const rich = new Sim(7);
    for (const sim of [plain, rich]) for (let r = 0; r <= 30; r++) sim.world.damage(11, r, Infinity);
    grant(rich, { valueTopsoil: 25 });
    const ores = (sim: Sim, r0: number, r1: number): number => {
      let n = 0;
      for (let r = r0; r <= r1; r++) for (let c = 0; c < 24; c++) if (tileDef(sim.world.tileAt(c, r)).ore) n++;
      return n;
    };
    expect(ores(rich, 0, 31)).toBe(ores(plain, 0, 31));
    expect(ores(rich, 32, 99)).toBeGreaterThan(ores(plain, 32, 99) * 1.2);
    expect(ores(rich, 100, 199)).toBe(ores(plain, 100, 199));
    // a save brings back the same ground
    const back = restore(parseSave(JSON.stringify(serialize(rich, undefined, 0)))!)!;
    expect(Array.from(back.world.tiles)).toEqual(Array.from(rich.world.tiles));
  });

  it('round-trips levels, charges, trips, galleries and seen lines; the rig is parked', () => {
    const sim = new Sim(1, mine(20));
    grant(sim, { drillPower: 3, powder: 2, stockpile: 2, headcount: 2, critChance: 4 });
    sim.explosives.charges = 2;
    sim.explosives.freeThrow = true;
    sim.trips = 17;
    sim.crew.cut[0] = 8;
    sim.crew.cut[1] = 19;
    sim.crew.galleries = 3;
    run(sim, 2);
    const text = JSON.stringify(serialize(sim, undefined, 0, ['pickPower', 'drillPower']));
    const back = restore(parseSave(text)!)!;
    expect(back.levels).toEqual(sim.levels);
    expect(back.explosives.charges).toBe(2);
    expect(back.explosives.freeThrow).toBe(true);
    expect(back.trips).toBe(17);
    expect([...back.crew.cut]).toEqual([8, 19]);
    expect(back.crew.galleries).toBe(3);
    expect(back.stats.galleries).toBe(3);
    expect(parseSave(text)!.seen).toEqual(['pickPower', 'drillPower']);
    expect(back.drill.y).toBe(back.drill.row * TILE);
    expect(back.lift.y).toBe(back.lift.restY(back.world));
    // nothing the moles carried is lost
    const carried = new Sim(1, mine(20));
    grant(carried, { headcount: 1 });
    run(carried, 1);
    carried.crew.moles[0].sackOre.push(Ore.Coal);
    carried.crew.moles[0].sackValue.push(12);
    expect(serialize(carried, undefined, 0).cash).toBeCloseTo(12, 6);
  });

  it('rubble keeps its ore', () => {
    expect(LOOSE[Tile.RubbleCoal]).toBe(1);
    expect(tileDef(Tile.RubbleCoal).ore).toBe(Ore.Coal);
  });
});
