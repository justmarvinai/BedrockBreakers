import { describe, expect, it } from 'vitest';
import { TILE } from '../src/config';
import { parseSave, restore, serialize, type SaveData } from '../src/game/save';
import { UPGRADES } from '../src/game/shop';
import { Sim, type SimInput } from '../src/game/sim';

/** A small deterministic random source, so a failure can be replayed. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random play: cash, purchases, a dig at an exposed tile, machines left running. */
function play(sim: Sim, rnd: () => number, ticks: number): void {
  sim.cash += Math.floor(rnd() * 10 ** (2 + Math.floor(rnd() * 4)));
  const buy = UPGRADES.filter(() => rnd() < 0.25).map((u) => u.id);
  sim.step({ pointer: null, pressed: false, down: false, buy });
  const w = sim.world;
  for (let t = 0; t < ticks; t++) {
    let input: SimInput = { pointer: null, pressed: false, down: false, buy: [] };
    if (rnd() < 0.7) {
      const col = Math.floor(rnd() * w.cols);
      const row = Math.max(0, Math.min(w.rows - 1, w.deepestDug + 1 - Math.floor(rnd() * 3)));
      input = { pointer: { x: col * TILE + 8, y: row * TILE + 8 }, pressed: t % 7 === 0, down: true, buy: [] };
    }
    sim.step(input);
  }
}

/** A save as text, without the clock (the moment of saving is not part of the game). */
function text(data: SaveData): string {
  return JSON.stringify({ ...data, savedAt: 0 });
}

describe('saves under fuzzing', () => {
  it('any moment of play saves, loads and saves again to the same file', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const rnd = random(seed * 7919);
      const sim = new Sim(seed);
      for (let round = 0; round < 6; round++) {
        play(sim, rnd, 120 + Math.floor(rnd() * 240));
        const first = serialize(sim, undefined, 1000);
        const back = restore(parseSave(JSON.stringify(first))!);
        expect(back, `seed ${seed} round ${round}`).not.toBeNull();
        // what the player owns comes back (gems and the cage's load are banked as cash)
        expect(back!.cash).toBeCloseTo(first.cash, 6);
        expect(back!.levels).toEqual(sim.levels);
        expect(Array.from(back!.world.tiles)).toEqual(Array.from(sim.world.tiles));
        // and a loaded game saves to exactly the same file, every time after
        const second = serialize(back!, undefined, 1000);
        const third = serialize(restore(parseSave(JSON.stringify(second))!)!, undefined, 1000);
        expect(text(third), `seed ${seed} round ${round}`).toBe(text(second));
      }
    }
  }, 30_000);

  it('a damaged file is refused or loaded, never a crash', () => {
    const rnd = random(99);
    const sim = new Sim(3);
    play(sim, rnd, 400);
    const good = JSON.stringify(serialize(sim, undefined, 1000));
    const data = JSON.parse(good) as Record<string, unknown>;
    const keys = Object.keys(data);
    const junk: unknown[] = [null, -1, 1e308, 'x', [], {}, true, NaN];
    // (a file that loads builds a whole world: about 15 ms a case)
    for (let i = 0; i < 120; i++) {
      let mangled: string;
      const kind = i % 4;
      if (kind === 0) {
        // cut short
        mangled = good.slice(0, Math.floor(rnd() * good.length));
      } else if (kind === 1) {
        // a field missing
        const copy = { ...data };
        delete copy[keys[Math.floor(rnd() * keys.length)]];
        mangled = JSON.stringify(copy);
      } else if (kind === 2) {
        // a field of the wrong kind
        const copy = { ...data };
        copy[keys[Math.floor(rnd() * keys.length)]] = junk[Math.floor(rnd() * junk.length)];
        mangled = JSON.stringify(copy);
      } else {
        // a character changed
        const at = Math.floor(rnd() * good.length);
        mangled = good.slice(0, at) + String.fromCharCode(32 + Math.floor(rnd() * 90)) + good.slice(at + 1);
      }
      expect(() => {
        const parsed = parseSave(mangled);
        if (parsed) restore(parsed);
      }, `case ${i}`).not.toThrow();
    }
  }, 30_000);
});
