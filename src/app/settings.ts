import type { Notation } from '../game/format';
import type { SavedSettings } from '../game/save';
import type { KeyValueStore } from '../platform/storage';
import { QUALITY_ORDER, type QualityName } from '../render/quality';

export type { Notation };
export const NOTATIONS: readonly Notation[] = ['letters', 'scientific', 'engineering'];

/** Everything the player can press a key for (besides the mouse, Escape and the developer keys). */
export type ActionId =
  | 'dynamite'
  | 'overdrive'
  | 'flare'
  | 'pillar'
  | 'hammer'
  | 'stress'
  | 'lookUp'
  | 'lookDown'
  | 'pageUp'
  | 'pageDown'
  | 'home'
  | 'mute'
  | 'dock';

export const ACTIONS: readonly ActionId[] = ['dynamite', 'overdrive', 'flare', 'pillar', 'hammer', 'stress', 'lookUp', 'lookDown', 'pageUp', 'pageDown', 'home', 'mute', 'dock'];

/** Key codes (`KeyboardEvent.code`) for each action. */
export type Bindings = Record<ActionId, string[]>;

export const DEFAULT_KEYS: Readonly<Bindings> = {
  dynamite: ['Digit1', 'Numpad1'],
  overdrive: ['Digit2', 'Numpad2'],
  flare: ['Digit3', 'Numpad3'],
  pillar: ['Digit4', 'Numpad4'],
  hammer: ['Digit5', 'Numpad5'],
  stress: ['ShiftLeft', 'ShiftRight'],
  lookUp: ['KeyW', 'ArrowUp'],
  lookDown: ['KeyS', 'ArrowDown'],
  pageUp: ['PageUp'],
  pageDown: ['PageDown'],
  home: ['Home'],
  mute: ['KeyM'],
  dock: ['Tab'],
};

/** Keys that are the game's own and cannot be bound: Escape (back, pause) and the developer keys. */
export const RESERVED_KEYS: ReadonlySet<string> = new Set(['Escape', 'F3', 'F4']);

export interface Settings {
  quality: QualityName | 'auto';
  banded: boolean;
  softGlow: boolean;
  /** Forced pixel scale, 0 = automatic. */
  scale: number;
  /** Screen shake and flashes, 0..1. */
  shake: number;
  flash: number;
  /** Heat haze, shock rings and ripples (also off at Low quality). */
  distortion: boolean;
  muted: boolean;
  /** Levels: everything, and the three mixes, 0..1. */
  master: number;
  effects: number;
  music: number;
  ambience: number;
  notation: Notation;
  /** The run waits while a menu is open (the pause menu, settings). */
  pauseInMenus: boolean;
  /** The guided start's prompts. */
  prompts: boolean;
  /** The dock (the panel on the right) is slid away: the mine fills the screen. */
  dockHidden: boolean;
  keys: Bindings;
  /** First-time tips already shown (ids). They are the player's, not a run's. */
  tips: string[];
}

export function defaultSettings(): Settings {
  return {
    quality: 'auto',
    banded: false,
    softGlow: false,
    scale: 0,
    shake: 0.5,
    flash: 0.7,
    distortion: true,
    muted: false,
    master: 1,
    effects: 1,
    music: 0.5,
    ambience: 0.75,
    notation: 'letters',
    pauseInMenus: true,
    prompts: true,
    dockHidden: false,
    keys: copyKeys(DEFAULT_KEYS),
    tips: [],
  };
}

export function copyKeys(keys: Readonly<Bindings>): Bindings {
  const out = {} as Bindings;
  for (const a of ACTIONS) out[a] = [...keys[a]];
  return out;
}

/** Settings live under their own key: they are the player's, not one save slot's. */
export const SETTINGS_KEY = 'bedrock-breakers/settings';

const level = (v: unknown, otherwise: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1 ? v : otherwise);
const flag = (v: unknown, otherwise: boolean): boolean => (typeof v === 'boolean' ? v : otherwise);

/** Settings from stored text (or an old save's settings): every field is checked, anything odd takes its default. */
export function parseSettings(raw: unknown): Settings {
  const s = defaultSettings();
  if (typeof raw !== 'object' || raw === null) return s;
  const d = raw as Partial<Settings>;
  if (d.quality === 'auto' || (QUALITY_ORDER as readonly string[]).includes(d.quality as string)) s.quality = d.quality as Settings['quality'];
  s.banded = flag(d.banded, s.banded);
  s.softGlow = flag(d.softGlow, s.softGlow);
  if (typeof d.scale === 'number' && Number.isInteger(d.scale) && d.scale >= 0 && d.scale <= 8) s.scale = d.scale;
  s.shake = level(d.shake, s.shake);
  s.flash = level(d.flash, s.flash);
  s.distortion = flag(d.distortion, s.distortion);
  s.muted = flag(d.muted, s.muted);
  s.master = level(d.master, s.master);
  s.effects = level(d.effects, s.effects);
  s.music = level(d.music, s.music);
  s.ambience = level(d.ambience, s.ambience);
  if (NOTATIONS.includes(d.notation as Notation)) s.notation = d.notation as Notation;
  s.pauseInMenus = flag(d.pauseInMenus, s.pauseInMenus);
  s.prompts = flag(d.prompts, s.prompts);
  s.dockHidden = flag(d.dockHidden, s.dockHidden);
  if (typeof d.keys === 'object' && d.keys !== null) {
    for (const a of ACTIONS) {
      const list = (d.keys as Record<string, unknown>)[a];
      if (Array.isArray(list)) s.keys[a] = list.filter((k): k is string => typeof k === 'string' && k.length > 0 && !RESERVED_KEYS.has(k)).slice(0, 4);
    }
  }
  if (Array.isArray(d.tips)) s.tips = d.tips.filter((x): x is string => typeof x === 'string').slice(0, 64);
  return s;
}

/**
 * The stored settings; the first time, the ones an old save carried (they
 * travelled with the single save slot before milestone 10).
 */
export function loadSettings(store: KeyValueStore, fromSave?: SavedSettings): Settings {
  const text = store.get(SETTINGS_KEY);
  if (text) {
    try {
      return parseSettings(JSON.parse(text));
    } catch {
      // unreadable: fall through to the defaults
    }
  }
  return parseSettings(fromSave ?? null);
}

export function saveSettings(store: KeyValueStore, s: Settings): boolean {
  return store.set(SETTINGS_KEY, JSON.stringify(s));
}

/**
 * Binds `code` to `action` alone: the action takes only this key, and no
 * other action keeps it. Returns the action that lost it (or null).
 */
export function rebind(keys: Bindings, action: ActionId, code: string): ActionId | null {
  let took: ActionId | null = null;
  for (const a of ACTIONS) {
    if (a === action) continue;
    const i = keys[a].indexOf(code);
    if (i >= 0) {
      keys[a].splice(i, 1);
      took = a;
    }
  }
  keys[action] = [code];
  return took;
}
