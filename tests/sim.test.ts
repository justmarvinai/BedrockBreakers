import { describe, expect, it } from 'vitest';
import { TILE } from '../src/config';
import {
  BASE_TILE_HP,
  cageCapacity,
  flagReward,
  holdRate,
  liftSpeed,
  magnetTiles,
  ORE_BASE_VALUE,
  ORE_VALUE_PER_BIOME,
  oreTileValue,
  oreValue,
  pickPower,
  pickReach,
  upgradeCost,
} from '../src/game/balance';
import { formatCash, formatNumber } from '../src/game/format';
import { Lift } from '../src/game/lift';
import { Ore, oreDef } from '../src/game/ores';
import { BACKUP_KEY, SAVE_KEY, parseSave, readSave, restore, serialize, writeSave } from '../src/game/save';
import { UPGRADES, costOf } from '../src/game/shop';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { Tile, tileDef } from '../src/game/tiles';
import { World } from '../src/game/world';
import { MemoryStore } from '../src/platform/storage';

const idle: SimInput = { pointer: null, pressed: false, down: false, buy: [] };

/** Steps the simulation and returns every event that happened. */
function run(sim: Sim, ticks: number, input: SimInput = idle): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.step(input);
    events.push(...sim.events);
  }
  return events;
}

/** Digs one cell with real pick hits and returns the events. */
function digCell(sim: Sim, col: number, row: number): SimEvent[] {
  const pointer = { x: col * TILE + 8, y: row * TILE + 8 };
  const events: SimEvent[] = [];
  for (let guard = 0; guard < 4000 && sim.world.isSolid(col, row); guard++) {
    sim.step({ pointer, pressed: guard % 6 === 0, down: true, buy: [] });
    events.push(...sim.events);
  }
  return events;
}

describe('number formatting', () => {
  it('follows 999, 1.2K, 3.4M ... 1.0e15', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(7)).toBe('7');
    expect(formatNumber(999)).toBe('999');
    expect(formatNumber(1000)).toBe('1.0K');
    expect(formatNumber(1234)).toBe('1.2K');
    expect(formatNumber(999_999)).toBe('999.9K');
    expect(formatNumber(1_000_000)).toBe('1.0M');
    expect(formatNumber(3_400_000)).toBe('3.4M');
    expect(formatNumber(5.6e9)).toBe('5.6B');
    expect(formatNumber(7.8e12)).toBe('7.8T');
    expect(formatNumber(999.9e12)).toBe('999.9T');
    expect(formatNumber(1e15)).toBe('1.0e15');
    expect(formatNumber(2.56e18)).toBe('2.5e18');
    expect(formatNumber(9.99e20)).toBe('9.9e20');
  });

  it('rounds down, keeps small decimals, handles signs', () => {
    expect(formatNumber(1999)).toBe('1.9K');
    expect(formatNumber(2.5)).toBe('2.5');
    expect(formatNumber(2.04)).toBe('2');
    expect(formatNumber(-1500)).toBe('-1.5K');
    expect(formatCash(12.9)).toBe('$12');
    expect(formatCash(1234.5)).toBe('$1.2K');
  });

  it('never breaks at power-of-ten boundaries', () => {
    for (let e = 0; e <= 30; e++) {
      for (const m of [1, 9.99, 0.999999]) {
        const s = formatNumber(m * Math.pow(10, e));
        expect(s).toMatch(/^\d+(\.\d)?([KMBT]|e\d+)?$/);
      }
    }
  });
});

describe('balance curves', () => {
  it('upgrade effects grow and respect their caps', () => {
    expect(pickPower(0)).toBe(1);
    expect(pickPower(10)).toBeGreaterThan(pickPower(9));
    expect(pickReach(0)).toBe(0);
    expect(pickReach(1)).toBe(1);
    expect(pickReach(999)).toBe(5);
    expect(holdRate(0)).toBe(6);
    expect(holdRate(999)).toBe(20);
    expect(liftSpeed(5)).toBeGreaterThan(liftSpeed(4));
    expect(cageCapacity(0)).toBe(8);
    expect(cageCapacity(3)).toBe(20);
    expect(magnetTiles(0)).toBe(4);
    expect(magnetTiles(999)).toBe(24);
  });

  it('every shop line costs base x 1.15^level', () => {
    for (const u of UPGRADES) {
      expect(costOf(u.id, 0)).toBe(u.baseCost);
      expect(costOf(u.id, 7)).toBe(Math.ceil(u.baseCost * Math.pow(1.15, 7)));
      expect(u.stat(1), `${u.id} changes with its level`).not.toBe(u.stat(0));
    }
    expect(upgradeCost(100, 1)).toBe(115);
  });


  it('ore is worth more in deeper biomes, and flags keep pace with the ore', () => {
    expect(oreTileValue(36, 1, 150)).toBe(36);
    expect(oreTileValue(36, 1, 250)).toBe(36 * ORE_VALUE_PER_BIOME);
    expect(oreTileValue(3, 0, 50)).toBe(3);
    expect(oreValue(2, false)).toBeCloseTo(ORE_BASE_VALUE * ORE_VALUE_PER_BIOME ** 2, 6);
    expect(oreValue(2, true)).toBeCloseTo(oreValue(2, false) * 5, 6);
    expect(flagReward(100)).toBe(ORE_VALUE_PER_BIOME * flagReward(0));
  });
});

describe('ore veins', () => {
  it('place about 6 % common and 1.5 % rare ore, in the right ground', () => {
    const w = new World(77);
    for (const [from, to, common, rare] of [
      [5, 100, Tile.Coal, Tile.Copper],
      [100, 200, Tile.Iron, Tile.Silver],
    ] as const) {
      let c = 0;
      let r = 0;
      let host = 0;
      for (let row = from; row < to; row++) {
        for (let col = 0; col < w.cols; col++) {
          const t = w.tileAt(col, row);
          if (t === common) c++;
          else if (t === rare) r++;
          if (tileDef(t).material === tileDef(common).material) host++;
        }
      }
      expect(c / host, `common in rows ${from}-${to}`).toBeGreaterThan(0.04);
      expect(c / host).toBeLessThan(0.09);
      expect(r / host, `rare in rows ${from}-${to}`).toBeGreaterThan(0.008);
      expect(r / host).toBeLessThan(0.028);
    }
    // stone ore never appears in topsoil dirt and the surface row is always grass
    for (let col = 0; col < w.cols; col++) expect(w.tileAt(col, 0)).toBe(Tile.Grass);
  });

  it('guarantee some coal right under the grass', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const w = new World(seed, 24, 20);
      let coal = 0;
      for (let row = 1; row <= 4; row++) for (let col = 0; col < w.cols; col++) if (w.tileAt(col, row) === Tile.Coal) coal++;
      expect(coal, `seed ${seed}`).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('lift', () => {
  it('rests at the bottom of the open center shaft', () => {
    const w = new World(5, 24, 60);
    const lift = new Lift(w.cols);
    expect(lift.col0).toBe(11);
    expect(lift.restY(w)).toBe(0); // nothing dug: at the surface
    for (let r = 0; r < 6; r++) {
      w.damage(11, r, Infinity);
      w.damage(12, r, Infinity);
    }
    w.damage(11, 6, Infinity); // only half of row 6
    expect(lift.restY(w)).toBe(6 * TILE);
  });

  it('carries a load up, sells it and comes back', () => {
    const w = new World(5, 24, 60);
    for (let r = 0; r < 10; r++) {
      w.damage(11, r, Infinity);
      w.damage(12, r, Infinity);
    }
    const lift = new Lift(w.cols);
    lift.park(w);
    expect(lift.y).toBe(10 * TILE);
    lift.reserved = 2;
    lift.receive(5);
    lift.receive(7);
    const seen: string[] = [];
    let sold = 0;
    for (let i = 0; i < 2000 && seen[seen.length - 1] !== 'dock'; i++) {
      const e = lift.update(w, 96, 2);
      if (e) {
        seen.push(e.type);
        if (e.type === 'sale') sold = e.amount;
      }
    }
    expect(seen).toEqual(['depart', 'sale', 'dock']);
    expect(sold).toBe(12);
    expect(lift.load).toBe(0);
    expect(lift.phase).toBe('docked');
    expect(lift.y).toBe(10 * TILE);
  });

  it('waits for gems that are already on their way', () => {
    const w = new World(5, 24, 60);
    const lift = new Lift(w.cols);
    lift.reserved = 1;
    lift.load = 5;
    for (let i = 0; i < 600; i++) expect(lift.update(w, 96, 2)).toBeNull();
  });
});

describe('simulation', () => {
  it('digs with real hits and reports what happened', () => {
    const sim = new Sim(9);
    const events = digCell(sim, 5, 0);
    expect(sim.world.isOpen(5, 0)).toBe(true);
    expect(events.filter((e) => e.type === 'hit')).toHaveLength(BASE_TILE_HP - 1); // a hit of 1 a swing, then the break
    expect(events.filter((e) => e.type === 'break')).toHaveLength(1);
    expect(sim.depth).toBe(1);
  });

  it('does nothing without a pointer, and never digs buried tiles', () => {
    const sim = new Sim(9);
    run(sim, 120, { pointer: null, pressed: true, down: true, buy: [] });
    expect(sim.world.tilesBroken).toBe(0);
    run(sim, 120, { pointer: { x: 5 * TILE + 8, y: 3 * TILE + 8 }, pressed: false, down: true, buy: [] });
    expect(sim.world.tilesBroken).toBe(0);
  });

  it('turns an ore tile into gems, hauls them up and pays out', () => {
    const sim = new Sim(9);
    // open the center shaft a little and plant a coal tile beside it
    for (let r = 0; r < 3; r++) {
      sim.world.damage(11, r, Infinity);
      sim.world.damage(12, r, Infinity);
    }
    sim.world.damage(13, 2, Infinity);
    sim.world.tiles[2 * sim.world.cols + 14] = Tile.Coal;
    sim.world.hp[2 * sim.world.cols + 14] = sim.world.maxHpAt(14, 2);
    sim.lift.park(sim.world);

    const dug = digCell(sim, 14, 2);
    expect(dug.find((e) => e.type === 'break')).toMatchObject({ ore: Ore.Coal });
    expect(sim.gems.count).toBe(3);
    expect(sim.gems.totalValue()).toBeCloseTo(oreDef(Ore.Coal).value);

    const events = run(sim, 60 * 20);
    expect(events.filter((e) => e.type === 'gem')).toHaveLength(3);
    const sale = events.find((e) => e.type === 'sale');
    expect(sale).toMatchObject({ gems: 3 });
    expect(sim.cash).toBeCloseTo(3);
    expect(sim.earned).toBeCloseTo(3);
    expect(sim.gems.count).toBe(0);
    expect(events.map((e) => e.type)).toContain('dock');
  });

  it('leaves gems beyond the magnet on the ground until the pointer sweeps them', () => {
    const sim = new Sim(9);
    sim.world.damage(1, 0, Infinity);
    sim.world.damage(2, 0, Infinity);
    const far = sim.gems.spawn(1 * TILE + 8, 4, 0, 0, Ore.Coal, 2, 0);
    expect(far).toBe(0);
    run(sim, 180);
    expect(sim.gems.count).toBe(1); // 10 tiles from the cage, magnet reaches 4
    const events = run(sim, 240, { pointer: { x: 1 * TILE + 8, y: 8 }, pressed: false, down: false, buy: [] });
    expect(events.some((e) => e.type === 'gem')).toBe(true);
  });

  it('sells upgrades at their price and refuses what cannot be afforded', () => {
    const sim = new Sim(9);
    sim.step({ ...idle, buy: ['pickPower'] });
    expect(sim.events).toEqual([{ type: 'denied', id: 'pickPower' }]);
    sim.cash = 25;
    sim.step({ ...idle, buy: ['pickPower', 'pickPower'] });
    expect(sim.levels.pickPower).toBe(2);
    expect(sim.cash).toBe(25 - 10 - 12);
    expect(sim.power).toBeCloseTo(pickPower(2));
    // lift lines are locked until the first sale; the Stone line until 100 m
    sim.cash = 1e6;
    expect(sim.unlocked('winch')).toBe(false);
    expect(sim.canBuy('winch')).toBe(false);
    sim.earned = 1;
    expect(sim.canBuy('winch')).toBe(true);
    expect(sim.unlocked('valueStone')).toBe(false);
  });

  it('pays a reward at every depth flag, once', () => {
    const sim = new Sim(9);
    for (let r = 0; r < 26; r++) sim.world.damage(3, r, Infinity);
    const events = run(sim, 3);
    const flags = events.filter((e) => e.type === 'flag');
    expect(flags).toEqual([{ type: 'flag', depth: 25, reward: flagReward(25) }]);
    expect(sim.cash).toBe(flagReward(25));
    expect(sim.nextFlag).toBe(50);
  });

  it('is deterministic for a seed and an input script', () => {
    const play = (): number => {
      const sim = new Sim(31);
      for (let i = 0; i < 12; i++) digCell(sim, 11 + (i % 2), Math.floor(i / 2));
      run(sim, 600);
      return sim.cash * 1000 + sim.gems.count + sim.world.tilesBroken;
    };
    expect(play()).toBe(play());
  });
});

describe('saving', () => {
  function played(): Sim {
    const sim = new Sim(1234);
    for (let r = 0; r < 30; r++) {
      sim.world.damage(11, r, Infinity);
      sim.world.damage(12, r, Infinity);
    }
    sim.cash = 321.5;
    sim.earned = 900;
    sim.levels.pickPower = 4;
    sim.levels.magnet = 2;
    sim.recompute();
    run(sim, 5);
    return sim;
  }

  it('round-trips the world, cash, levels and flags', () => {
    const sim = played();
    const data = serialize(sim, undefined, 1000);
    const back = restore(parseSave(JSON.stringify(data))!)!;
    expect(back.world.seed).toBe(1234);
    expect(Array.from(back.world.tiles)).toEqual(Array.from(sim.world.tiles));
    expect(back.world.deepestDug).toBe(29);
    expect(back.cash).toBe(sim.cash);
    expect(back.earned).toBe(sim.earned);
    expect(back.levels).toEqual(sim.levels);
    expect(back.power).toBeCloseTo(pickPower(4));
    expect(back.nextFlag).toBe(sim.nextFlag);
    expect(back.lift.y).toBe(30 * TILE);
  });

  it('banks gems and the cage load as cash', () => {
    const sim = played();
    sim.gems.spawn(100, 100, 0, 0, Ore.Coal, 7, 0);
    sim.lift.value = 5;
    const data = serialize(sim, undefined, 0);
    expect(data.cash).toBeCloseTo(sim.cash + 12);
  });

  it('rejects garbage and saves from another version', () => {
    expect(parseSave(null)).toBeNull();
    expect(parseSave('not json')).toBeNull();
    expect(parseSave('{"v":999}')).toBeNull();
    expect(parseSave(JSON.stringify({ v: 1, seed: 1, cols: 24, rows: 700, dug: 'x', cash: -5, earned: 0 }))).toBeNull();
    const data = serialize(played(), undefined, 0);
    expect(restore({ ...data, cols: 20 })).toBeNull(); // dug data does not fit
  });

  it('tolerates unknown and missing upgrade lines', () => {
    const data = serialize(played(), undefined, 0) as unknown as Record<string, unknown>;
    data.levels = { pickPower: 3, futureLine: 9 };
    const parsed = parseSave(JSON.stringify(data))!;
    expect(parsed.levels.pickPower).toBe(3);
    expect(parsed.levels.magnet).toBe(0);
    expect('futureLine' in parsed.levels).toBe(false);
  });

  it('keeps a backup and falls back to it', () => {
    const store = new MemoryStore();
    const sim = played();
    const first = sim.cash;
    writeSave(store, serialize(sim, undefined, 1));
    sim.cash = 5000;
    writeSave(store, serialize(sim, undefined, 2));
    expect(readSave(store)!.cash).toBe(5000);
    expect(parseSave(store.get(BACKUP_KEY))!.cash).toBe(first);
    store.set(SAVE_KEY, '{broken');
    expect(readSave(store)!.cash).toBe(first);
  });
});
