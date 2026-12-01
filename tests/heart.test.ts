import { describe, expect, it } from 'vitest';
import { ABYSS_TOP, BIOME_COUNT, HEART_TOP, MAIN_ROWS, TICK_HZ, TILE, WORLD_ROWS } from '../src/config';
import {
  ABYSS_HP_STEP,
  HEART_BEAT_SECONDS,
  HEART_HEAL,
  HEART_IDLE_HEAL,
  HEART_IDLE_SECONDS,
  HEART_POOL_MULT,
  HP_GROWTH_PER_ROW,
  SLAB_BLAST_MULT,
  SLAB_IMPACT_MULT,
  depthValue,
  oreTileValue,
  slabPool,
  tileHp,
} from '../src/game/balance';
import { Legacy } from '../src/game/prestige';
import { parseSave, restore, serialize } from '../src/game/save';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { ANCHOR, POOLED, RIGID, Tile } from '../src/game/tiles';
import { World } from '../src/game/world';
import { HEART_CELLS, HEART_CHAMBER_TOP, PLAIN_RULES, generateTile, slabTopRow } from '../src/game/worldgen';

const idle: SimInput = { pointer: null, pressed: false, down: false, buy: [] };
const BEAT = Math.round(HEART_BEAT_SECONDS * TICK_HZ);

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

function click(sim: Sim, col: number, row: number): SimEvent[] {
  const pointer = { x: col * TILE + 8, y: row * TILE + 8 };
  const events = run(sim, 1, { pointer, pressed: true, down: true, buy: [] });
  events.push(...run(sim, 6, { pointer, pressed: false, down: false, buy: [] }));
  return events;
}

/** Every slab broken and a shaft (columns 10-13) dug down through the chamber's ceiling. */
function atHeart(seed = 7, legacy?: Legacy): Sim {
  const sim = new Sim(seed, undefined, legacy);
  const w = sim.world;
  for (let b = 0; b < BIOME_COUNT; b++) sim.slabs.breakSlab(b);
  for (let r = 0; r < HEART_CHAMBER_TOP; r++) for (let c = 10; c <= 13; c++) w.setTile(c, r, Tile.Air);
  w.deepestDug = HEART_CHAMBER_TOP - 1;
  sim.slabs.sync();
  sim.lift.park(w);
  return sim;
}

describe('the deep world', () => {
  it('runs on under The Bedrock: the Heart in its chamber, then the Abyss', () => {
    expect(WORLD_ROWS).toBeGreaterThan(ABYSS_TOP + 300);
    expect(HEART_TOP).toBe(MAIN_ROWS);
    expect(slabTopRow(BIOME_COUNT - 1) + 3).toBe(HEART_TOP);
    for (const seed of [1, 7, 99]) {
      const w = new World(seed);
      expect(w.rows).toBe(WORLD_ROWS);
      for (const [c, r] of HEART_CELLS) expect(w.tileAt(c, r)).toBe(Tile.Heart);
      expect(HEART_CELLS).toHaveLength(22);
      // a chamber around it, under a solid ceiling and on a solid floor
      for (let c = 0; c < w.cols; c++) {
        expect(w.isSolid(c, HEART_TOP), 'ceiling').toBe(true);
        expect(w.isSolid(c, ABYSS_TOP - 1), 'floor').toBe(true);
        expect(w.tileAt(c, ABYSS_TOP - 1)).not.toBe(Tile.Heart);
      }
      let open = 0;
      for (let r = HEART_CHAMBER_TOP; r < HEART_CHAMBER_TOP + 6; r++) for (let c = 0; c < w.cols; c++) if (w.isOpen(c, r)) open++;
      expect(open).toBeGreaterThan(60);
      // no slabs, finds or seams down there
      for (let r = HEART_TOP; r < w.rows; r += 7) {
        for (let c = 0; c < w.cols; c++) expect(POOLED[w.tileAt(c, r)] === 1 && w.tileAt(c, r) !== Tile.Heart).toBe(false);
      }
    }
  });

  it('a world made after the Heart broke has none, only its empty chamber', () => {
    const rules = { ...PLAIN_RULES, heart: false };
    for (const [c, r] of HEART_CELLS) expect(generateTile(7, c, r, 0, rules)).toBe(Tile.Air);
  });

  it('gets harder faster than it gets richer in the Abyss', () => {
    const top = tileHp(1e6, ABYSS_TOP);
    const deeper = tileHp(1e6, ABYSS_TOP + 100);
    // every 100 m is x10 HP; the Abyss adds ABYSS_HP_STEP on top
    expect(deeper / top).toBeCloseTo(Math.pow(HP_GROWTH_PER_ROW, 100) * ABYSS_HP_STEP, 3);
    expect(depthValue(ABYSS_TOP - 1)).toBe(1);
    expect(depthValue(ABYSS_TOP + 100)).toBeCloseTo(12, 6);
    expect(oreTileValue(100, 6, ABYSS_TOP + 100) / oreTileValue(100, 6, ABYSS_TOP)).toBeCloseTo(12, 6);
    expect(deeper / top).toBeGreaterThan(12);
  });

  it('cannot be dug below the chamber while the Heart is whole', () => {
    const sim = atHeart();
    expect(sim.world.lockedBelow).toBe(ABYSS_TOP - 1);
    expect(sim.world.damage(5, ABYSS_TOP, 1e30).hit).toBe(false);
    expect(sim.world.damage(5, ABYSS_TOP - 1, 1).hit).toBe(true);
  });
});

describe('the Heart', () => {
  it('has one pool, many times The Bedrock, and takes no damage of its own', () => {
    const sim = atHeart();
    const h = sim.heart;
    expect(h.alive).toBe(true);
    expect(h.max).toBeCloseTo(slabPool(slabTopRow(BIOME_COUNT - 1)) * HEART_POOL_MULT, 3);
    const [c, r] = HEART_CELLS[0];
    expect(sim.world.damage(c, r, 1e30).hit).toBe(false);
    expect(POOLED[Tile.Heart]).toBe(1);
    expect(ANCHOR[Tile.Heart]).toBe(1);
  });

  it('is announced when its chamber opens, and the pick hits its pool', () => {
    const sim = atHeart();
    const ev = run(sim, 2);
    expect(ofType(ev, 'heartMet')).toHaveLength(1);
    expect(ofType(run(sim, 2), 'heartMet')).toHaveLength(0);
    sim.power = 1000;
    const hits = ofType(click(sim, 10, HEART_CHAMBER_TOP + 1), 'heartHit');
    expect(hits).toHaveLength(1);
    expect(hits[0].cause).toBe('pick');
    expect(hits[0].damage).toBeGreaterThan(0);
    expect(sim.heart.hp).toBeCloseTo(sim.heart.max - hits[0].damage, 3);
    expect(sim.world.tileAt(10, HEART_CHAMBER_TOP + 1)).toBe(Tile.Heart);
  });

  it('takes falling rock x3 and dynamite x2, and ignores an endless blow', () => {
    const sim = atHeart();
    const h = sim.heart;
    const [c, r] = HEART_CELLS[0];
    sim.slabStrike(c, r, 100);
    // (the pool is in the 1e17s: what it lost shows in the hit, not to the unit in max - hp)
    const hit = sim.events.find((e) => e.type === 'heartHit');
    expect(hit && hit.type === 'heartHit' ? hit.damage : 0).toBeCloseTo(100 * SLAB_IMPACT_MULT, 6);
    const before = h.hp;
    expect(h.hit(100, 'blast')).toBeCloseTo(100 * SLAB_BLAST_MULT, 6);
    expect(h.hp).toBeLessThan(before);
    expect(h.hit(Infinity, 'pick')).toBe(0);
    expect(h.spent).toBe(false);
  });

  it('heals with every beat, much more when it is left alone', () => {
    const sim = atHeart();
    const h = sim.heart;
    run(sim, BEAT * 2);
    h.hp = h.max * 0.5;
    h.idle = 0;
    h.beatTick = 0;
    // the next beat comes while it was hit a moment ago
    const first = ofType(run(sim, BEAT), 'heartBeat');
    expect(first).toHaveLength(1);
    expect(first[0].heal).toBeCloseTo(h.max * HEART_HEAL, 3);
    // left alone for longer than HEART_IDLE_SECONDS, it heals faster
    const later = ofType(run(sim, Math.ceil(HEART_IDLE_SECONDS * TICK_HZ) + BEAT), 'heartBeat');
    expect(later[later.length - 1].heal).toBeCloseTo(h.max * HEART_IDLE_HEAL, 3);
    expect(h.hp).toBeLessThanOrEqual(h.max);
  });

  it('never falls: it is an anchor for the rock around it', () => {
    const sim = atHeart();
    const w = sim.world;
    // dig away the floor under its point, and the ground beside the chamber
    for (let r = HEART_CHAMBER_TOP + 6; r < ABYSS_TOP; r++) for (let c = 0; c < w.cols; c++) w.setTile(c, r, Tile.Air);
    w.deepestDug = ABYSS_TOP - 1;
    const support = sim.collapse.support;
    support.analyze();
    const loose = new Set(Array.from(support.loose.subarray(0, support.looseCount)));
    for (const [c, r] of HEART_CELLS) expect(loose.has(r * w.cols + c)).toBe(false);
    for (let k = 0; k < 4; k++) sim.collapse.opened(11, ABYSS_TOP - 1);
    run(sim, 3 * TICK_HZ);
    for (const [c, r] of HEART_CELLS) expect(w.tileAt(c, r)).toBe(Tile.Heart);
    expect(RIGID[Tile.Heart]).toBe(1);
  });

  it('breaks at zero: it opens, pays, leaves a chest, and the Abyss can be dug', () => {
    const sim = atHeart();
    const w = sim.world;
    sim.heart.hp = 10;
    const cash = sim.cash;
    sim.power = 1e6;
    const ev = click(sim, 10, HEART_CHAMBER_TOP + 1);
    const broke = ofType(ev, 'heartBreak');
    expect(broke).toHaveLength(1);
    expect(broke[0].cash).toBeGreaterThan(0);
    expect(broke[0].cores).toBeGreaterThan(0);
    expect(ofType(ev, 'find').length).toBeGreaterThan(0);
    expect(sim.cash).toBeGreaterThan(cash + broke[0].cash - 1);
    for (const [c, r] of HEART_CELLS) expect(w.tileAt(c, r)).toBe(Tile.Air);
    expect(sim.heart.alive).toBe(false);
    expect(sim.heartBroken).toBe(true);
    expect(sim.legacy.heartBroken).toBe(true);
    expect(w.lockedBelow).toBe(w.rows - 1);
    expect(w.damage(5, ABYSS_TOP + 3, 1).hit).toBe(true);
    // no more beats, and the shards of this run count it
    expect(ofType(run(sim, BEAT + 2), 'heartBeat')).toHaveLength(0);
    const plain = atHeart(8);
    plain.earned = sim.earned;
    expect(sim.shardsNow).toBeGreaterThan(plain.shardsNow);
  });

  it('stays broken through a save, even where the save does not cover the ground', () => {
    const sim = atHeart();
    sim.heart.hp = 10;
    sim.power = 1e6;
    click(sim, 10, HEART_CHAMBER_TOP + 1);
    expect(sim.heartBroken).toBe(true);
    expect(sim.world.deepestDug).toBeLessThan(HEART_CELLS[HEART_CELLS.length - 1][1]);
    const back = restore(parseSave(JSON.stringify(serialize(sim, undefined, 0)))!)!;
    expect(back).not.toBeNull();
    for (const [c, r] of HEART_CELLS) expect(back.world.tileAt(c, r)).toBe(Tile.Air);
    expect(back.heart.alive).toBe(false);
    expect(back.heartBroken).toBe(true);
    expect(back.legacy.heartBroken).toBe(true);
    expect(back.world.lockedBelow).toBe(back.world.rows - 1);
  });

  it('keeps its wounds and its call-out through a save', () => {
    const sim = atHeart();
    run(sim, 2);
    sim.heart.hp = sim.heart.max * 0.4;
    const back = restore(parseSave(JSON.stringify(serialize(sim, undefined, 0)))!)!;
    expect(back.heart.alive).toBe(true);
    expect(back.heart.hp).toBeCloseTo(sim.heart.max * 0.4, 3);
    expect(back.heart.met).toBe(true);
    expect(ofType(run(back, 2), 'heartMet')).toHaveLength(0);
    expect(back.world.lockedBelow).toBe(ABYSS_TOP - 1);
  });
});
