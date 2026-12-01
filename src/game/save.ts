import { BIOME_COUNT, TICK_HZ, TILE, WORLD_ROWS } from '../config';
import type { KeyValueStore } from '../platform/storage';
import { FLAG_EVERY_M, SHIFT_FROM_M, oreTileValue } from './balance';
import { biomeIndexForRow } from './biomes';
import { PIECE_IDS } from './finds';
import { oreDef } from './ores';
import { achievementDef } from './achievements';
import { BUFFS, CONTRACT_KINDS, type Contract } from './contracts';
import { FACTORY_MAX_LEVEL, SMELT_UNITS_PER_INGOT } from './balance';
import { isDroneJob, type DroneJob } from './drones';
import { isFloorId } from './factory';
import type { RarityId } from './finds';
import { isPerkId, type PerkCard, type PerkId } from './perks';
import { Legacy, isCardId } from './prestige';
import { GROUPS, freshLevels, type Levels, type UpgradeGroup, type UpgradeId } from './shop';
import { Sim, freshStats, type Stats } from './sim';
import { tileDef } from './tiles';
import { isNodeId } from './tree';
import { isBlueprintId } from './workshop';
import { World } from './world';
import { PLAIN_RULES, type WorldRules } from './worldgen';

export const SAVE_VERSION = 2;
/** `Onboard.Basics` in ui/tutorial.ts: the guided start's first steps are behind a save that has dug. */
const ONBOARD_BASICS = 4;
export const SAVE_KEY = 'bedrock-breakers/slot1';
export const BACKUP_KEY = 'bedrock-breakers/slot1.backup';

/** Player preferences that are not part of the simulation but travel with the save. */
export interface SavedSettings {
  quality: string;
  banded: boolean;
  softGlow: boolean;
  scale: number;
  shake: number;
  muted: boolean;
  /** Mix levels (milestone 9; missing: the defaults). */
  effects?: number;
  music?: number;
  ambience?: number;
}

/**
 * The save file.
 *
 * Version 2 stores the ground itself: the tile grid from the surface to just
 * below the deepest dug row, run-length encoded (cave-ins move rock, so the
 * world can no longer be rebuilt from "which cells were dug"). Everything
 * below is regenerated from the seed.
 *
 * Version 1 (before cave-ins) stored one bit per dug cell in `dug`; such
 * saves still load.
 *
 * Not stored: damage on tiles (they heal), and anything in motion. Gems, the
 * cage's load, ore in falling rock and the moles' sacks are paid out as cash.
 * Moles start again at the bottom of the shaft; sticks of dynamite that were
 * still burning are given back as charges.
 *
 * Added in milestone 4 without a version change (missing means "none"):
 * `charges`, `freeThrow`, `trips`, `galleryRows` and `seen`. Added in
 * milestone 5: `slabHp`, `slabsBroken`, `slabsMet` (missing: slabs the
 * saved ground already covers count as broken), `cores`, `blueprints`,
 * `collection` and `biomesSeen`. Added in milestone 6: `deepRecords` and
 * `autoBuy`. Lava, heat, flares and cooldowns are not stored: lava that was
 * still molten is simply gone. Added in milestone 7: `perkLevel`, `perkXp`,
 * `perks`, `perkOffers`, `achievements`, `contracts`, `contractWait`,
 * `contractsDone` and `incomeRate`.
 * Buffs and random events are not stored: they end with the session.
 * Added in milestone 8: `legacy` (what outlasts a Tectonic Shift; the
 * museum and the trophies are still `collection` and `achievements`),
 * `rules` (how this run's world was made), `heart` and `heartBroken`.
 * Saves from before milestone 8 have 700 rows: the deeper world (the
 * Heart's chamber, the Abyss) is generated from the seed.
 * Added in milestone 9: `factory` (missing: nothing built). The ore in the
 * cage goes into the Smelter's hopper, as if it had been sold.
 */
export interface SaveData {
  v: number;
  /** Epoch milliseconds, for offline progress later. */
  savedAt: number;
  seed: number;
  cols: number;
  rows: number;
  /** Version 2: rows covered by `grid`, and the grid (base64 of count/tile pairs). */
  gridRows?: number;
  grid?: string;
  /** Version 1: which cells are open (base64 bitset). */
  dug?: string;
  cash: number;
  earned: number;
  levels: Levels;
  nextFlag: number;
  tilesBroken: number;
  stats: Stats;
  /** Seismograph charge, 0..1. */
  seismo: number;
  tutorial: number;
  /** The guided start (milestone 9; missing: a save that has dug starts after its first steps). */
  onboarding: number;
  /** Dynamite charges in store, and whether the next throw is free. */
  charges: number;
  freeThrow: boolean;
  /** Trips the cage has sold (Bonus Trip counts them). */
  trips: number;
  /** The deepest gallery the moles have finished on each side. */
  galleryRows: [number, number];
  /** Shop lines the player has seen (no "new" mark). Interface state that travels with the save. */
  seen: string[];
  /** HP left in each slab's pool, and which slabs are broken or were uncovered (bits by biome). */
  slabHp?: number[];
  slabsBroken: number;
  slabsMet: number;
  /** Plate Cores in hand, blueprints built, fossil pieces found (id, count), biomes reached (bits). */
  cores: number;
  blueprints: string[];
  collection: [string, number][];
  biomesSeen: number;
  /** Plate Cores claimed for deep cave-ins (bits per biome), and the shop groups the Auto-Buyer works on. */
  deepRecords: number[];
  autoBuy: string[];
  /** The miner's level, XP toward the next, perks taken (id, points) and offers waiting (id, rarity). */
  perkLevel: number;
  perkXp: number;
  perks: [string, number][];
  perkOffers: [string, number][][];
  /** Achievements earned (ids). */
  achievements: string[];
  /** The contracts in their slots (null: empty), ticks until each empty one refills, and how many were done. */
  contracts: (Contract | null)[];
  contractWait: number[];
  contractsDone: number;
  /** Recent income per second (contracts pay in it). */
  incomeRate: number;
  /** How the run's world was made (Shift cards, Mother Lode, the Heart). */
  rules: WorldRules;
  /** What outlasts a Tectonic Shift. */
  legacy: SavedLegacy;
  /** The Heart's pool and whether its chamber was opened (only while it is whole), and whether this run broke it. */
  heart?: { hp: number; met: boolean };
  heartBroken: boolean;
  /** The factory on the surface. */
  factory?: SavedFactory;
  settings?: SavedSettings;
}

/** The factory: floor levels (id, level), ingots in store and made this run, the Smelter's hopper and melt, the drones' jobs (update 1). */
export interface SavedFactory {
  levels: [string, number][];
  ingots: number;
  made: number;
  hopper: number;
  melt: number;
  jobs?: Partial<Record<DroneJob, number>>;
}

export interface SavedLegacy {
  shards: number;
  shardsEarned: number;
  shifts: number;
  tree: string[];
  cards: string[];
  heartBroken: boolean;
  bestDepth: number;
  pastEarned: number;
  fastestCore: number;
  caveIns: number;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function fromBase64(text: string): Uint8Array {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** The shop lines of version 0.4, which had no NEW marks: an old save counts them as seen. */
const LINES_BEFORE_MARKS: readonly string[] = [
  'pickPower',
  'reach',
  'swingSpeed',
  'winch',
  'cageSize',
  'magnet',
  'valueTopsoil',
  'valueStone',
  'collapsePower',
  'looseGround',
  'dividend',
  'aftershock',
  'longEcho',
  'stressSense',
];

/** Cash value of the ore inside rock that is in the air right now. */
function fallingValue(sim: Sim): number {
  const b = sim.collapse.bodies;
  let sum = 0;
  for (let i = 0; i < b.count; i++) {
    const ore = tileDef(b.tile[i]).ore;
    if (!ore) continue;
    const row = Math.max(0, Math.floor(b.y[i] / TILE));
    const def = oreDef(ore);
    sum += oreTileValue(def.value, def.biome, row) * sim.oreMult[biomeIndexForRow(row)];
  }
  return sum;
}

export function serialize(sim: Sim, settings: SavedSettings | undefined, now: number, seen: readonly string[] = []): SaveData {
  const grid = sim.world.encodeGrid();
  // whatever is lying around, riding the lift, in the air or in a mole's sack counts as sold
  let sacks = 0;
  for (const m of sim.crew.moles) for (const v of m.sackValue) sacks += v;
  const pending = sim.lift.value + sim.gems.totalValue() + fallingValue(sim) + sacks;
  const ex = sim.explosives;
  return {
    v: SAVE_VERSION,
    savedAt: now,
    seed: sim.world.seed,
    cols: sim.world.cols,
    rows: sim.world.rows,
    gridRows: grid.rows,
    grid: toBase64(grid.data),
    cash: sim.cash + pending,
    earned: sim.earned + pending,
    levels: { ...sim.levels },
    nextFlag: sim.nextFlag,
    tilesBroken: sim.world.tilesBroken,
    stats: { ...sim.stats },
    seismo: sim.quaking ? 0 : sim.seismo,
    tutorial: sim.tutorial,
    onboarding: sim.onboarding,
    charges: Math.min(sim.blast.maxCharges, ex.charges + ex.sticks.length),
    freeThrow: ex.freeThrow,
    trips: sim.trips,
    galleryRows: [sim.crew.cut[0], sim.crew.cut[1]],
    seen: [...seen],
    slabHp: [...sim.slabs.hp],
    slabsBroken: sim.slabs.broken,
    slabsMet: sim.slabs.met,
    cores: sim.cores,
    blueprints: [...sim.blueprints],
    collection: [...sim.collection],
    biomesSeen: sim.biomesSeen,
    deepRecords: [...sim.deepRecords],
    autoBuy: [...sim.autoBuy],
    perkLevel: sim.perks.level,
    perkXp: sim.perks.xp,
    perks: [...sim.perks.points],
    perkOffers: sim.perks.offers.map((o) => o.map((c): [string, number] => [c.id, c.rarity])),
    achievements: [...sim.achievements],
    contracts: sim.contracts.slots.map((c) => (c ? { ...c } : null)),
    contractWait: [...sim.contracts.wait],
    contractsDone: sim.contracts.done,
    incomeRate: sim.incomeRate,
    rules: { ...sim.world.rules },
    legacy: saveLegacy(sim.legacy),
    heart: sim.heart.alive ? { hp: sim.heart.hp, met: sim.heart.met } : undefined,
    heartBroken: sim.heartBroken,
    factory: saveFactory(sim),
    settings,
  };
}

function saveFactory(sim: Sim): SavedFactory {
  const f = sim.factory;
  return {
    levels: Object.entries(f.levels).filter(([, l]) => l > 0),
    ingots: f.ingots,
    made: f.made,
    // the cage's ore counts as sold: into the hopper, as far as it holds
    hopper: f.built('smelter') ? Math.min(f.hopperSize, f.hopper + sim.cargoUnits) : 0,
    melt: f.melt,
    jobs: { ...sim.drones.jobs },
  };
}

/** The factory from a save: unknown floors are dropped, levels are clamped. */
function parseFactory(x: unknown): SavedFactory | undefined {
  if (typeof x !== 'object' || x === null) return undefined;
  const d = x as Partial<SavedFactory>;
  const count = (v: unknown): number => (isNumber(v) && v >= 0 ? v : 0);
  return {
    levels: Array.isArray(d.levels)
      ? d.levels
          .filter((e): e is [string, number] => Array.isArray(e) && typeof e[0] === 'string' && isFloorId(e[0]) && isNumber(e[1]) && e[1] > 0)
          .map(([id, l]): [string, number] => [id, Math.min(FACTORY_MAX_LEVEL, Math.floor(l))])
      : [],
    ingots: Math.floor(count(d.ingots)),
    made: Math.floor(count(d.made)),
    hopper: count(d.hopper),
    melt: count(d.melt),
    jobs: parseJobs(d.jobs),
  };
}

/** The drones' jobs from a save: known jobs, whole counts (the swarm trims them to its size). */
function parseJobs(x: unknown): Partial<Record<DroneJob, number>> {
  const out: Partial<Record<DroneJob, number>> = {};
  if (typeof x !== 'object' || x === null) return out;
  for (const [k, v] of Object.entries(x)) if (isDroneJob(k) && isNumber(v) && v > 0) out[k] = Math.min(64, Math.floor(v));
  return out;
}

function saveLegacy(lg: Legacy): SavedLegacy {
  return {
    shards: lg.shards,
    shardsEarned: lg.shardsEarned,
    shifts: lg.shifts,
    tree: [...lg.tree],
    cards: [...lg.cards],
    heartBroken: lg.heartBroken,
    bestDepth: lg.bestDepth,
    pastEarned: lg.pastEarned,
    fastestCore: lg.fastestCore,
    caveIns: lg.caveIns,
  };
}

const NO_LEGACY: SavedLegacy = { shards: 0, shardsEarned: 0, shifts: 0, tree: [], cards: [], heartBroken: false, bestDepth: 0, pastEarned: 0, fastestCore: 0, caveIns: 0 };

/** The legacy from a save: unknown nodes and cards are dropped, missing numbers are zero. */
function parseLegacy(x: unknown): SavedLegacy {
  if (typeof x !== 'object' || x === null) return { ...NO_LEGACY, tree: [], cards: [] };
  const d = x as Partial<SavedLegacy>;
  const count = (v: unknown): number => (isNumber(v) && v >= 0 ? v : 0);
  return {
    shards: Math.floor(count(d.shards)),
    shardsEarned: Math.floor(count(d.shardsEarned)),
    shifts: Math.floor(count(d.shifts)),
    tree: Array.isArray(d.tree) ? d.tree.filter((id): id is string => typeof id === 'string' && isNodeId(id)) : [],
    cards: Array.isArray(d.cards) ? d.cards.filter((id): id is string => typeof id === 'string' && isCardId(id)) : [],
    heartBroken: d.heartBroken === true,
    bestDepth: count(d.bestDepth),
    pastEarned: count(d.pastEarned),
    fastestCore: Math.floor(count(d.fastestCore)),
    caveIns: Math.floor(count(d.caveIns)),
  };
}

/** World rules from a save (missing or broken: the plain rules of a first run). */
function parseRules(x: unknown): WorldRules {
  if (typeof x !== 'object' || x === null) return { ...PLAIN_RULES };
  const d = x as Partial<WorldRules>;
  const factor = (v: unknown, otherwise: number): number => (isNumber(v) && v > 0 ? v : otherwise);
  return {
    narrow: d.narrow === true,
    finds: factor(d.finds, 1),
    ore: isNumber(d.ore) ? d.ore : 0,
    hp: factor(d.hp, 1),
    rubble: factor(d.rubble, 1),
    slab: factor(d.slab, 1),
    heart: d.heart !== false,
    motherLode: d.motherLode === true,
  };
}

const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/** A whole number in [lo, hi]: the size of the world must be one this version can build. */
const isCount = (x: unknown, lo: number, hi: number): x is number => isNumber(x) && Number.isInteger(x) && x >= lo && x <= hi;
/** Wider than any shaft the game has had. */
const MAX_COLS = 64;

/**
 * Reads a save from text. Returns null for anything that is not a save this
 * version understands. Version 1 saves are accepted and upgraded in memory.
 */
export function parseSave(text: string | null): SaveData | null {
  if (!text) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const d = raw as Partial<SaveData>;
  if (d.v !== 1 && d.v !== SAVE_VERSION) return null;
  if (!isNumber(d.seed) || !isCount(d.cols, 1, MAX_COLS) || !isCount(d.rows, 1, WORLD_ROWS)) return null;
  if (d.v === 1 ? typeof d.dug !== 'string' : typeof d.grid !== 'string' || !isNumber(d.gridRows)) return null;
  if (!isNumber(d.cash) || d.cash < 0 || !isNumber(d.earned)) return null;
  // unknown lines are dropped and missing ones start at zero, so adding upgrades never breaks a save
  const levels = freshLevels();
  if (typeof d.levels === 'object' && d.levels !== null) {
    for (const id of Object.keys(levels) as UpgradeId[]) {
      const v = (d.levels as Record<string, unknown>)[id];
      if (isNumber(v) && v >= 0) levels[id] = Math.floor(v);
    }
  }
  const stats = freshStats();
  if (typeof d.stats === 'object' && d.stats !== null) {
    for (const key of Object.keys(stats) as (keyof Stats)[]) {
      const v = (d.stats as unknown as Record<string, unknown>)[key];
      if (isNumber(v) && v >= 0) stats[key] = v;
    }
  }
  return {
    v: d.v,
    savedAt: isNumber(d.savedAt) ? d.savedAt : 0,
    seed: d.seed,
    cols: d.cols,
    rows: d.rows,
    gridRows: d.gridRows,
    grid: d.grid,
    dug: d.dug,
    cash: d.cash,
    earned: d.earned,
    levels,
    nextFlag: isNumber(d.nextFlag) && d.nextFlag > 0 ? d.nextFlag : FLAG_EVERY_M,
    tilesBroken: isNumber(d.tilesBroken) ? d.tilesBroken : 0,
    stats,
    seismo: isNumber(d.seismo) ? Math.min(0.999, Math.max(0, d.seismo)) : 0,
    tutorial: isNumber(d.tutorial) ? Math.max(0, Math.floor(d.tutorial)) : 0,
    onboarding: isNumber(d.onboarding) ? Math.max(0, Math.floor(d.onboarding)) : isNumber(d.tilesBroken) && d.tilesBroken > 0 ? ONBOARD_BASICS : 0,
    charges: isNumber(d.charges) ? Math.max(0, Math.floor(d.charges)) : 0,
    freeThrow: d.freeThrow === true,
    trips: isNumber(d.trips) ? Math.max(0, Math.floor(d.trips)) : 0,
    galleryRows:
      Array.isArray(d.galleryRows) && d.galleryRows.length === 2 && d.galleryRows.every(isNumber)
        ? [Math.floor(d.galleryRows[0]), Math.floor(d.galleryRows[1])]
        : [-1, -1],
    // a save from before the shop had NEW marks knew the lines it had then
    seen: Array.isArray(d.seen) ? d.seen.filter((x): x is string => typeof x === 'string') : [...LINES_BEFORE_MARKS],
    slabHp: Array.isArray(d.slabHp) && d.slabHp.length === BIOME_COUNT && d.slabHp.every(isNumber) ? d.slabHp : undefined,
    slabsBroken: isNumber(d.slabsBroken) ? Math.floor(d.slabsBroken) : 0,
    slabsMet: isNumber(d.slabsMet) ? Math.floor(d.slabsMet) : 0,
    cores: isNumber(d.cores) ? Math.max(0, Math.floor(d.cores)) : 0,
    blueprints: Array.isArray(d.blueprints) ? d.blueprints.filter((x): x is string => typeof x === 'string') : [],
    collection: Array.isArray(d.collection)
      ? d.collection.filter((e): e is [string, number] => Array.isArray(e) && typeof e[0] === 'string' && isNumber(e[1]) && e[1] > 0)
      : [],
    biomesSeen: isNumber(d.biomesSeen) ? Math.floor(d.biomesSeen) : 0,
    deepRecords: Array.isArray(d.deepRecords) ? d.deepRecords.map((x) => (isNumber(x) ? Math.floor(x) & 0xff : 0)) : [],
    autoBuy: Array.isArray(d.autoBuy) ? d.autoBuy.filter((x): x is string => typeof x === 'string') : [],
    perkLevel: isNumber(d.perkLevel) ? Math.max(0, Math.floor(d.perkLevel)) : 0,
    perkXp: isNumber(d.perkXp) ? Math.max(0, d.perkXp) : 0,
    perks: Array.isArray(d.perks) ? d.perks.filter((e): e is [string, number] => Array.isArray(e) && typeof e[0] === 'string' && isNumber(e[1]) && e[1] > 0) : [],
    perkOffers: Array.isArray(d.perkOffers)
      ? d.perkOffers
          .filter((o): o is [string, number][] => Array.isArray(o))
          .map((o) => o.filter((c): c is [string, number] => Array.isArray(c) && typeof c[0] === 'string' && isNumber(c[1])))
          .filter((o) => o.length > 0)
      : [],
    achievements: Array.isArray(d.achievements) ? d.achievements.filter((x): x is string => typeof x === 'string') : [],
    contracts: Array.isArray(d.contracts) ? d.contracts.map(parseContract) : [],
    contractWait: Array.isArray(d.contractWait) ? d.contractWait.map((x) => (isNumber(x) ? Math.max(0, Math.floor(x)) : 0)) : [],
    contractsDone: isNumber(d.contractsDone) ? Math.max(0, Math.floor(d.contractsDone)) : 0,
    incomeRate: isNumber(d.incomeRate) ? Math.max(0, d.incomeRate) : 0,
    rules: parseRules(d.rules),
    legacy: parseLegacy(d.legacy),
    heart:
      typeof d.heart === 'object' && d.heart !== null && isNumber(d.heart.hp) ? { hp: Math.max(0, d.heart.hp), met: d.heart.met === true } : undefined,
    heartBroken: d.heartBroken === true,
    factory: parseFactory(d.factory),
    settings: d.settings,
  };
}

/** A contract from a save, or null if it is not one this version knows. */
function parseContract(x: unknown): Contract | null {
  if (typeof x !== 'object' || x === null) return null;
  const c = x as Partial<Contract>;
  if (typeof c.kind !== 'string' || !CONTRACT_KINDS.includes(c.kind)) return null;
  if (!isNumber(c.target) || !isNumber(c.progress) || !isNumber(c.cash) || !isNumber(c.ore)) return null;
  const buff = typeof c.buff === 'string' && BUFFS.includes(c.buff) ? c.buff : null;
  return { kind: c.kind, ore: c.ore, target: c.target, progress: c.progress, cash: c.cash, cores: isNumber(c.cores) ? c.cores : 0, buff };
}

/**
 * Rebuilds a simulation from a save. Returns null if the ground data does
 * not fit the world, or if anything in the file cannot be built: a damaged
 * save is refused (its slot says so), it never stops the game from starting.
 */
export function restore(data: SaveData): Sim | null {
  try {
    return build(data);
  } catch {
    return null;
  }
}

function build(data: SaveData): Sim | null {
  // saves from before milestone 8 had 700 rows: the deep world below is generated from the seed.
  // A Heart broken in this run stays broken in the rows the save does not cover.
  const rules = { ...data.rules, heart: data.rules.heart && !data.heartBroken };
  const world = new World(data.seed, data.cols, Math.max(data.rows, WORLD_ROWS), rules);
  try {
    if (data.grid !== undefined) {
      if (!world.decodeGrid(data.gridRows ?? -1, fromBase64(data.grid))) return null;
    } else if (data.dug !== undefined) {
      if (!world.applyDug(fromBase64(data.dug), data.rows)) return null;
    } else {
      return null;
    }
  } catch {
    return null;
  }
  world.tilesBroken = data.tilesBroken;
  const legacy = new Legacy();
  const lg = data.legacy;
  legacy.shards = lg.shards;
  legacy.shardsEarned = lg.shardsEarned;
  legacy.shifts = lg.shifts;
  for (const id of lg.tree) if (isNodeId(id)) legacy.tree.add(id);
  for (const id of lg.cards) if (isCardId(id)) legacy.cards.push(id);
  legacy.heartBroken = lg.heartBroken || data.heartBroken;
  legacy.bestDepth = lg.bestDepth;
  legacy.pastEarned = lg.pastEarned;
  legacy.fastestCore = lg.fastestCore;
  legacy.caveIns = lg.caveIns;
  const sim = new Sim(data.seed, world, legacy);
  sim.heartBroken = data.heartBroken;
  if (data.heart && sim.heart.alive) {
    sim.heart.hp = Math.min(sim.heart.max, data.heart.hp);
    sim.heart.met = data.heart.met;
  }
  sim.cash = data.cash;
  sim.earned = data.earned;
  sim.levels = { ...data.levels };
  sim.stats = { ...data.stats };
  sim.nextFlag = data.nextFlag;
  sim.seismo = data.seismo;
  sim.tutorial = data.tutorial;
  sim.onboarding = data.onboarding;
  sim.trips = data.trips;
  sim.crew.cut[0] = data.galleryRows[0];
  sim.crew.cut[1] = data.galleryRows[1];
  sim.crew.galleries = sim.stats.galleries;
  for (const id of data.blueprints) if (isBlueprintId(id)) sim.blueprints.add(id);
  sim.cores = data.cores;
  for (const [id, n] of data.collection) if (PIECE_IDS.includes(id)) sim.collection.set(id, Math.floor(n));
  if (data.slabHp) {
    data.slabHp.forEach((hp, b) => (sim.slabs.hp[b] = Math.max(0, Math.min(sim.slabs.max[b], hp))));
    sim.slabs.broken = data.slabsBroken;
    sim.slabs.met = data.slabsMet;
    sim.slabs.sync();
  }
  // (a save from before slabs: the ground it covers has none, and Slabs treats those as broken)
  // biomes reached before biomes were announced are not announced again
  sim.biomesSeen = data.biomesSeen || (1 << (biomeIndexForRow(Math.max(0, world.deepestDug)) + 1)) - 1;
  data.deepRecords.forEach((bits, b) => {
    if (b < BIOME_COUNT) sim.deepRecords[b] = bits;
  });
  for (const id of data.autoBuy) if (GROUPS.some((g) => g.id === id)) sim.autoBuy.add(id as UpgradeGroup);
  sim.perks.level = data.perkLevel;
  sim.perks.xp = data.perkXp;
  for (const [id, pts] of data.perks) if (isPerkId(id)) sim.perks.points.set(id, pts);
  for (const offer of data.perkOffers) {
    const cards = offer.filter(([id]) => isPerkId(id)).map(([id, r]): PerkCard => ({ id: id as PerkId, rarity: Math.max(0, Math.min(3, Math.floor(r))) as RarityId }));
    if (cards.length > 0) sim.perks.offers.push(cards);
  }
  for (const id of data.achievements) if (achievementDef(id)) sim.achievements.add(id);
  sim.contracts.setSlots(sim.blueprints.has('fourthContract') ? 4 : 3);
  data.contracts.slice(0, sim.contracts.slots.length).forEach((c, i) => (sim.contracts.slots[i] = c));
  data.contractWait.slice(0, sim.contracts.wait.length).forEach((w, i) => (sim.contracts.wait[i] = w));
  sim.contracts.done = data.contractsDone;
  sim.incomeRate = data.incomeRate;
  // a run that has reached the Core is not told again that it can Shift
  sim.shiftOpen = sim.depth >= SHIFT_FROM_M;
  if (data.factory) {
    const f = sim.factory;
    for (const [id, l] of data.factory.levels) if (isFloorId(id)) f.levels[id] = l;
    f.ingots = data.factory.ingots;
    f.made = data.factory.made;
    f.hopper = Math.min(f.hopperSize, data.factory.hopper);
    f.melt = Math.min(SMELT_UNITS_PER_INGOT, data.factory.melt);
  }
  sim.recompute();
  if (data.factory?.jobs) sim.drones.setJobs(data.factory.jobs);
  sim.explosives.charges = Math.min(data.charges, sim.blast.maxCharges);
  sim.explosives.freeThrow = data.freeThrow;
  sim.lift.park(world);
  sim.drill.park(world, sim.lift);
  sim.acknowledgeUnlocks();
  return sim;
}

// ---------------------------------------------------------------- slots

/** Save slots. Slot 1 keeps the key of the single slot before milestone 10, so an old save simply is slot 1. */
export const SLOTS = 3;
/** Which slot was played last (Continue opens it). */
export const LAST_SLOT_KEY = 'bedrock-breakers/last';

export function slotKey(slot: number): string {
  return slot <= 1 ? SAVE_KEY : `bedrock-breakers/slot${slot}`;
}

export function backupKey(slot: number): string {
  return slot <= 1 ? BACKUP_KEY : `${slotKey(slot)}.backup`;
}

/** Writes a slot, keeping its previous save as the backup. */
export function writeSave(store: KeyValueStore, data: SaveData, slot = 1): boolean {
  const previous = store.get(slotKey(slot));
  if (previous) store.set(backupKey(slot), previous);
  return store.set(slotKey(slot), JSON.stringify(data));
}

/** Loads a slot, or its backup if the main save is unreadable. */
export function readSave(store: KeyValueStore, slot = 1): SaveData | null {
  return parseSave(store.get(slotKey(slot))) ?? parseSave(store.get(backupKey(slot)));
}

export function clearSave(store: KeyValueStore, slot = 1): void {
  store.remove(slotKey(slot));
  store.remove(backupKey(slot));
}

/** The slot played last (1 when none is recorded). */
export function lastSlot(store: KeyValueStore): number {
  const n = Number(store.get(LAST_SLOT_KEY));
  return Number.isInteger(n) && n >= 1 && n <= SLOTS ? n : 1;
}

export function setLastSlot(store: KeyValueStore, slot: number): void {
  store.set(LAST_SLOT_KEY, String(slot));
}

/** What the slot picker shows of a slot. `broken`: something is stored there but neither it nor its backup reads. */
export interface SlotSummary {
  slot: number;
  empty: boolean;
  broken: boolean;
  depth: number;
  cash: number;
  shifts: number;
  /** Seconds this run has been played. */
  runSeconds: number;
  /** Epoch milliseconds of the save. */
  savedAt: number;
  heartBroken: boolean;
}

export function slotSummary(store: KeyValueStore, slot: number): SlotSummary {
  const none: SlotSummary = { slot, empty: true, broken: false, depth: 0, cash: 0, shifts: 0, runSeconds: 0, savedAt: 0, heartBroken: false };
  const data = readSave(store, slot);
  if (!data) return { ...none, broken: store.get(slotKey(slot)) !== null || store.get(backupKey(slot)) !== null };
  // the depth is where the saved ground's dug cells end: the save keeps it as the flag reached and the grid
  const depth = Math.max(0, (data.gridRows ?? 1) - 1);
  return {
    slot,
    empty: false,
    broken: false,
    depth,
    cash: data.cash,
    shifts: data.legacy.shifts,
    runSeconds: data.stats.ticks / TICK_HZ,
    savedAt: data.savedAt,
    heartBroken: data.legacy.heartBroken || data.heartBroken,
  };
}

/** A slot's save as text, to keep in a file (null for an empty slot). */
export function exportSave(store: KeyValueStore, slot: number): string | null {
  const data = readSave(store, slot);
  return data ? JSON.stringify(data) : null;
}

/** Puts a save from a file into a slot. Returns false (and changes nothing) unless the text is a save this version reads. */
export function importSave(store: KeyValueStore, slot: number, text: string): boolean {
  const data = parseSave(text);
  if (!data || !restore(data)) return false;
  return writeSave(store, data, slot);
}
