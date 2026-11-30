import { TILE } from '../config';
import type { KeyValueStore } from '../platform/storage';
import { FLAG_EVERY_M, oreTileValue } from './balance';
import { biomeIndexForRow } from './biomes';
import { oreDef } from './ores';
import { freshLevels, type Levels, type UpgradeId } from './shop';
import { Sim, freshStats, type Stats } from './sim';
import { tileDef } from './tiles';
import { World } from './world';

export const SAVE_VERSION = 2;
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
 * cage's load and ore in falling rock are paid out as cash.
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
  settings?: SavedSettings;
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

export function serialize(sim: Sim, settings: SavedSettings | undefined, now: number): SaveData {
  const grid = sim.world.encodeGrid();
  // whatever is lying around, riding the lift or in the air counts as sold
  const pending = sim.lift.value + sim.gems.totalValue() + fallingValue(sim);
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
    settings,
  };
}

const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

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
  if (!isNumber(d.seed) || !isNumber(d.cols) || !isNumber(d.rows)) return null;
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
    settings: d.settings,
  };
}

/** Rebuilds a simulation from a save. Returns null if the ground data does not fit the world. */
export function restore(data: SaveData): Sim | null {
  const world = new World(data.seed, data.cols, data.rows);
  try {
    if (data.grid !== undefined) {
      if (!world.decodeGrid(data.gridRows ?? -1, fromBase64(data.grid))) return null;
    } else if (data.dug !== undefined) {
      if (!world.applyDug(fromBase64(data.dug))) return null;
    } else {
      return null;
    }
  } catch {
    return null;
  }
  world.tilesBroken = data.tilesBroken;
  const sim = new Sim(data.seed, world);
  sim.cash = data.cash;
  sim.earned = data.earned;
  sim.levels = { ...data.levels };
  sim.stats = { ...data.stats };
  sim.nextFlag = data.nextFlag;
  sim.seismo = data.seismo;
  sim.tutorial = data.tutorial;
  sim.recompute();
  sim.lift.park(world);
  return sim;
}

/** Writes the save, keeping the previous one as a backup. */
export function writeSave(store: KeyValueStore, data: SaveData): boolean {
  const previous = store.get(SAVE_KEY);
  if (previous) store.set(BACKUP_KEY, previous);
  return store.set(SAVE_KEY, JSON.stringify(data));
}

/** Loads the save, or the backup if the main one is unreadable. */
export function readSave(store: KeyValueStore): SaveData | null {
  return parseSave(store.get(SAVE_KEY)) ?? parseSave(store.get(BACKUP_KEY));
}

export function clearSave(store: KeyValueStore): void {
  store.remove(SAVE_KEY);
  store.remove(BACKUP_KEY);
}
