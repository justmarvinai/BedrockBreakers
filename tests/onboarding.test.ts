import { describe, expect, it } from 'vitest';
import { TICK_HZ } from '../src/config';
import { parseSave, restore, serialize } from '../src/game/save';
import { Sim } from '../src/game/sim';
import { Tile } from '../src/game/tiles';
import { World } from '../src/game/world';
import { Onboard, Tutorial } from '../src/ui/tutorial';

function world(): World {
  const w = new World(1, 24, 80);
  for (let r = 0; r < 80; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r === 0 ? Tile.Grass : Tile.Dirt);
  w.changes.length = 0;
  return w;
}

describe('the guided start', () => {
  it('walks through digging, gems, the sale and the shop, each done as soon as the player has done it', () => {
    const sim = new Sim(1, world());
    const tut = new Tutorial();
    tut.update(sim, 'shop');
    expect(sim.onboarding).toBe(Onboard.Dig);
    expect(tut.label).toBe('1/7');
    expect(tut.text).toMatch(/dig/i);
    // an arrow at the shaft's floor
    expect(tut.pointers(sim)).toEqual([{ col: sim.lift.col0, row: 0, sprite: 'point_down', inside: true }]);

    for (let c = 9; c < 13; c++) sim.world.damage(c, 0, Infinity);
    tut.update(sim, 'shop');
    expect(sim.onboarding).toBe(Onboard.Ore);
    expect(tut.label).toBe('2/7');

    sim.lift.receive(5);
    tut.update(sim, 'shop');
    expect(sim.onboarding).toBe(Onboard.Sell);

    sim.trips = 1;
    tut.update(sim, 'crew');
    expect(sim.onboarding).toBe(Onboard.Shop);
    // it points at the shop's tab, then at Pick Power's price
    expect(tut.control).toBe('tab:shop');
    tut.update(sim, 'shop');
    expect(tut.control).toBe('shop:pickPower');

    sim.levels.pickPower = 1;
    tut.update(sim, 'shop');
    expect(sim.onboarding).toBe(Onboard.Basics);
    expect(tut.control).toBe('');
  });

  it('then hands over to the first cave-in, numbered on from the first steps', () => {
    const sim = new Sim(1, world());
    sim.onboarding = Onboard.Basics;
    for (let r = 0; r < 6; r++) for (const c of [11, 12]) sim.world.damage(c, r, Infinity);
    const tut = new Tutorial();
    tut.update(sim, 'shop');
    expect(sim.tutorial).toBe(1);
    expect(tut.label).toBe('5/7');
    // the cave-in prompts hold the first steps back: a fresh player sees the first steps first
    const fresh = new Sim(1, world());
    for (let r = 0; r < 6; r++) for (const c of [11, 12]) fresh.world.damage(c, r, Infinity);
    tut.update(fresh, 'shop');
    expect(fresh.tutorial).toBe(0);
    expect(tut.label).toBe('2/7');
  });

  it('asks for a Smelter once the ground is deep enough, and stops asking once it stands or after a while', () => {
    const sim = new Sim(1, world());
    sim.onboarding = Onboard.Basics;
    sim.tutorial = 5;
    for (let r = 0; r <= 30; r++) for (const c of [11, 12]) sim.world.damage(c, r, Infinity);
    const tut = new Tutorial();
    tut.update(sim, 'shop');
    expect(sim.onboarding).toBe(Onboard.Factory);
    expect(tut.icon).toBe('icon_factory');
    expect(tut.label).toBe('');
    expect(tut.control).toBe('tab:factory');
    tut.update(sim, 'factory');
    expect(tut.control).toBe('floor:smelter');
    sim.factory.levels.smelter = 1;
    tut.update(sim, 'factory');
    expect(sim.onboarding).toBe(Onboard.Done);
    expect(tut.text).toBe('');

    const idle = new Sim(1, world());
    idle.onboarding = Onboard.Factory;
    idle.tutorial = 5;
    const quiet = new Tutorial();
    for (let i = 0; i < 41 * TICK_HZ; i++) quiet.update(idle, 'shop');
    expect(idle.onboarding).toBe(Onboard.Done);
  });

  it('is saved; a save from before it that has dug starts after the first steps', () => {
    const sim = new Sim(1, world());
    sim.onboarding = Onboard.Shop;
    sim.world.damage(11, 0, Infinity);
    const data = serialize(sim, undefined, 0);
    expect(restore(parseSave(JSON.stringify(data))!)!.onboarding).toBe(Onboard.Shop);
    const old: Partial<typeof data> = { ...data };
    delete old.onboarding;
    expect(restore(parseSave(JSON.stringify(old))!)!.onboarding).toBe(Onboard.Basics);
  });
});
