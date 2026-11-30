import type { KeyValueStore } from '../platform/storage';
import { FLAG_EVERY_M } from './balance';
import { freshLevels, type Levels, type UpgradeId } from './shop';
import { Sim } from './sim';
import { World } from './world';

export const SAVE_VERSION = 1;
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
 * The save file. The world is not stored tile by tile: it is regenerated
 * from the seed, and `dug` says which cells are open (one bit per cell).
 * Partly damaged tiles heal on load; gems and the cage's load are banked as cash.
 */
export interface SaveData {
  v: number;
  /** Epoch milliseconds, for offline progress later. */
  savedAt: number;
  seed: number;
  cols: number;
  rows: number;
  dug: string;
  cash: number;
  earned: number;
  levels: Levels;
  nextFlag: number;
  tilesBroken: number;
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

export function serialize(sim: Sim, settings: SavedSettings | undefined, now: number): SaveData {
  return {
    v: SAVE_VERSION,
    savedAt: now,
    seed: sim.world.seed,
    cols: sim.world.cols,
    rows: sim.world.rows,
    dug: toBase64(sim.world.dugBits()),
    // whatever is lying around or riding the lift counts as sold
    cash: sim.cash + sim.lift.value + sim.gems.totalValue(),
    earned: sim.earned + sim.lift.value + sim.gems.totalValue(),
    levels: { ...sim.levels },
    nextFlag: sim.nextFlag,
    tilesBroken: sim.world.tilesBroken,
    settings,
  };
}

const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/**
 * Reads a save from text. Returns null for anything that is not a save this
 * version understands. Older versions are upgraded here (none exist yet).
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
  if (d.v !== SAVE_VERSION) return null;
  if (!isNumber(d.seed) || !isNumber(d.cols) || !isNumber(d.rows) || typeof d.dug !== 'string') return null;
  if (!isNumber(d.cash) || d.cash < 0 || !isNumber(d.earned)) return null;
  // unknown lines are dropped and missing ones start at zero, so adding upgrades never breaks a save
  const levels = freshLevels();
  if (typeof d.levels === 'object' && d.levels !== null) {
    for (const id of Object.keys(levels) as UpgradeId[]) {
      const v = (d.levels as Record<string, unknown>)[id];
      if (isNumber(v) && v >= 0) levels[id] = Math.floor(v);
    }
  }
  return {
    v: SAVE_VERSION,
    savedAt: isNumber(d.savedAt) ? d.savedAt : 0,
    seed: d.seed,
    cols: d.cols,
    rows: d.rows,
    dug: d.dug,
    cash: d.cash,
    earned: d.earned,
    levels,
    nextFlag: isNumber(d.nextFlag) && d.nextFlag > 0 ? d.nextFlag : FLAG_EVERY_M,
    tilesBroken: isNumber(d.tilesBroken) ? d.tilesBroken : 0,
    settings: d.settings,
  };
}

/** Rebuilds a simulation from a save. Returns null if the dug data does not fit the world. */
export function restore(data: SaveData): Sim | null {
  let bits: Uint8Array;
  try {
    bits = fromBase64(data.dug);
  } catch {
    return null;
  }
  const world = new World(data.seed, data.cols, data.rows);
  if (!world.applyDug(bits)) return null;
  world.tilesBroken = data.tilesBroken;
  const sim = new Sim(data.seed, world);
  sim.cash = data.cash;
  sim.earned = data.earned;
  sim.levels = { ...data.levels };
  sim.nextFlag = data.nextFlag;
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
