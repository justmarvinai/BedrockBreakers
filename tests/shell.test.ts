import { afterEach, describe, expect, it } from 'vitest';
import { ACTIONS, DEFAULT_KEYS, SETTINGS_KEY, copyKeys, defaultSettings, loadSettings, parseSettings, rebind, saveSettings } from '../src/app/settings';
import { VERSION } from '../src/config';
import { ACHIEVEMENTS, ACHIEVEMENT_GROUPS } from '../src/game/achievements';
import { BIOMES } from '../src/game/biomes';
import { BUFFS, CONTRACT_KINDS } from '../src/game/contracts';
import { EVENT_KINDS } from '../src/game/events';
import { FLOORS } from '../src/game/factory';
import { COLLECTION_SETS, PIECE_IDS } from '../src/game/finds';
import { formatNumber, setNotation } from '../src/game/format';
import { PERKS, PERK_FAMILIES } from '../src/game/perks';
import {
  BACKUP_KEY,
  LAST_SLOT_KEY,
  SAVE_KEY,
  SLOTS,
  clearSave,
  exportSave,
  importSave,
  lastSlot,
  readSave,
  serialize,
  setLastSlot,
  slotKey,
  slotSummary,
  writeSave,
} from '../src/game/save';
import { GROUPS, UPGRADES } from '../src/game/shop';
import { Sim } from '../src/game/sim';
import { SLAB_DEFS } from '../src/game/slabs';
import { BRANCHES } from '../src/game/tree';
import { BLUEPRINTS } from '../src/game/workshop';
import { MemoryStore } from '../src/platform/storage';
import {
  ALL_STRINGS,
  achievementGroupName,
  achievementName,
  achievementText,
  actionName,
  agoText,
  biomeText,
  blueprintName,
  blueprintShort,
  blueprintText,
  branchName,
  buffName,
  buffText,
  contractGoal,
  eventName,
  extraName,
  extraText,
  floorEffect,
  groupName,
  keyLabel,
  moleName,
  perkEffect,
  perkFamilyName,
  perkName,
  phaseName,
  pieceName,
  pieceText,
  rarityName,
  setBonus,
  setName,
  slabName,
  slabRule,
} from '../src/ui/strings';
import pkg from '../package.json';

/** Text that came out of the table whole: found, every argument filled in. */
function whole(text: string, what: string): void {
  expect(text, what).not.toMatch(/\{\d\}|undefined|NaN/);
  expect(text.length, what).toBeGreaterThan(0);
}

describe('settings', () => {
  it('reads what was stored, and the defaults for anything missing or broken', () => {
    const s = parseSettings({ quality: 'ultra', shake: 0.25, music: 7, notation: 'scientific', keys: { dynamite: ['KeyQ'], mute: 'M' }, tips: ['stress', 3] });
    expect(s.quality).toBe('ultra');
    expect(s.shake).toBe(0.25);
    expect(s.music).toBe(defaultSettings().music);
    expect(s.notation).toBe('scientific');
    expect(s.keys.dynamite).toEqual(['KeyQ']);
    expect(s.keys.mute).toEqual(DEFAULT_KEYS.mute);
    expect(s.tips).toEqual(['stress']);
    expect(parseSettings(null)).toEqual(defaultSettings());
    expect(parseSettings({ quality: 'extreme', scale: 2.5 }).quality).toBe('auto');
    // Escape and the debug keys cannot be taken by an action
    expect(parseSettings({ keys: { home: ['Escape', 'F3', 'KeyH'] } }).keys.home).toEqual(['KeyH']);
  });

  it('remember a hidden dock, and Tab slides it', () => {
    expect(defaultSettings().dockHidden).toBe(false);
    expect(parseSettings({ dockHidden: true }).dockHidden).toBe(true);
    expect(parseSettings({ dockHidden: 'yes' }).dockHidden).toBe(false);
    expect(ACTIONS).toContain('dock');
    expect(DEFAULT_KEYS.dock).toEqual(['Tab']);
    // settings stored before the dock could hide get the key too
    expect(parseSettings({ keys: { dynamite: ['KeyQ'] } }).keys.dock).toEqual(['Tab']);
  });

  it('are kept apart from the slots, taken over once from an old save', () => {
    const store = new MemoryStore();
    const old = { quality: 'low', banded: true, softGlow: false, scale: 3, shake: 1, muted: true, effects: 0.5, music: 0.25, ambience: 1 };
    const first = loadSettings(store, old);
    expect(first.quality).toBe('low');
    expect(first.scale).toBe(3);
    expect(first.music).toBe(0.25);
    first.music = 0.75;
    saveSettings(store, first);
    expect(store.get(SETTINGS_KEY)).not.toBeNull();
    // once stored, the old save's copy is ignored
    expect(loadSettings(store, old).music).toBe(0.75);
  });

  it('give a key to one action only', () => {
    const keys = copyKeys(DEFAULT_KEYS);
    expect(rebind(keys, 'dynamite', 'KeyQ')).toBeNull();
    expect(keys.dynamite).toEqual(['KeyQ']);
    // the mute key moves to dynamite: mute is left without one
    expect(rebind(keys, 'dynamite', 'KeyM')).toBe('mute');
    expect(keys.dynamite).toEqual(['KeyM']);
    expect(keys.mute).toEqual([]);
    // the default table itself is never changed
    expect(DEFAULT_KEYS.dynamite).toEqual(['Digit1', 'Numpad1']);
    for (const a of ACTIONS) expect(actionName(a), a).not.toContain('action.');
  });
});

describe('save slots', () => {
  const save = (seed: number, cash: number): ReturnType<typeof serialize> => {
    const sim = new Sim(seed);
    sim.cash = cash;
    return serialize(sim, undefined, 1_000);
  };

  it('keep three games, slot 1 under the old key, each with a backup', () => {
    const store = new MemoryStore();
    expect(SLOTS).toBe(3);
    expect(slotKey(1)).toBe(SAVE_KEY);
    expect(slotKey(2)).not.toBe(SAVE_KEY);
    for (let i = 1; i <= SLOTS; i++) expect(writeSave(store, save(i, i * 100), i)).toBe(true);
    for (let i = 1; i <= SLOTS; i++) expect(readSave(store, i)?.cash).toBe(i * 100);
    // a second write keeps the first as the backup
    writeSave(store, save(1, 150), 1);
    expect(store.get(BACKUP_KEY)).not.toBeNull();
    clearSave(store, 2);
    expect(readSave(store, 2)).toBeNull();
    expect(readSave(store, 3)?.cash).toBe(300);
  });

  it('remember the slot played last', () => {
    const store = new MemoryStore();
    expect(lastSlot(store)).toBe(1);
    setLastSlot(store, 3);
    expect(lastSlot(store)).toBe(3);
    store.set(LAST_SLOT_KEY, '9');
    expect(lastSlot(store)).toBe(1);
  });

  it('sum up a slot for the slot screen', () => {
    const store = new MemoryStore();
    expect(slotSummary(store, 2)).toMatchObject({ slot: 2, empty: true, broken: false });
    writeSave(store, save(5, 1234), 2);
    const sum = slotSummary(store, 2);
    expect(sum.empty).toBe(false);
    expect(sum.cash).toBe(1234);
    expect(sum.shifts).toBe(0);
    store.set(slotKey(3), '{ not a save');
    expect(slotSummary(store, 3)).toMatchObject({ empty: true, broken: true });
  });

  it('go to a file and back, and refuse a file that is not a save', () => {
    const store = new MemoryStore();
    writeSave(store, save(7, 4321), 1);
    const text = exportSave(store, 1);
    expect(text).not.toBeNull();
    expect(exportSave(store, 2)).toBeNull();
    expect(importSave(store, 3, text ?? '')).toBe(true);
    expect(readSave(store, 3)?.cash).toBe(4321);
    expect(importSave(store, 2, 'hello')).toBe(false);
    expect(importSave(store, 2, JSON.stringify({ version: 2 }))).toBe(false);
    expect(readSave(store, 2)).toBeNull();
  });
});

describe('number notation', () => {
  afterEach(() => setNotation('letters'));

  it('writes big numbers in letters, scientific or engineering form', () => {
    expect(formatNumber(1234567)).toBe('1.2M');
    setNotation('scientific');
    expect(formatNumber(1234567)).toBe('1.2e6');
    expect(formatNumber(999)).toBe('999');
    setNotation('engineering');
    expect(formatNumber(12345678)).toBe('12.3e6');
    expect(formatNumber(1234)).toBe('1.2e3');
    expect(formatNumber(1.5e18)).toBe('1.5e18');
    setNotation('letters');
    // past the letters, scientific
    expect(formatNumber(2.5e16)).toBe('2.5e16');
  });
});

describe('the string table is complete', () => {
  it('has words for everything the data names', () => {
    for (const g of GROUPS) whole(groupName(g.id), g.id);
    for (const u of UPGRADES) for (const m of u.milestones) {
      whole(extraName(m.extra), m.extra);
      whole(extraText(m.extra), m.extra);
    }
    for (const b of BLUEPRINTS) {
      whole(blueprintName(b.id), b.id);
      whole(blueprintShort(b.id, '3'), b.id);
      whole(blueprintText(b.id, '3'), b.id);
    }
    for (const s of SLAB_DEFS) {
      whole(slabName(s.id), s.id);
      whole(slabRule(s.id), s.id);
    }
    for (let p = 0; p < 5; p++) whole(phaseName(p), `phase ${p}`);
    for (const set of COLLECTION_SETS) {
      whole(setName(set.id), set.id);
      whole(setBonus(set.id), set.id);
    }
    for (const id of PIECE_IDS) {
      whole(pieceName(id), id);
      whole(pieceText(id), id);
    }
    for (let r = 0; r < 4; r++) whole(rarityName(r), `rarity ${r}`);
    for (const b of BIOMES) whole(biomeText(b.id), b.id);
    for (let i = 0; i < 8; i++) whole(moleName(i), `mole ${i}`);
    for (const f of PERK_FAMILIES) whole(perkFamilyName(f), f);
    for (const p of PERKS) {
      whole(perkName(p.id), p.id);
      whole(perkEffect(p.id, 1), p.id);
    }
    for (const g of ACHIEVEMENT_GROUPS) whole(achievementGroupName(g), g);
    for (const a of ACHIEVEMENTS) {
      whole(achievementName(a.id), a.id);
      whole(achievementText(a.id), a.id);
    }
    for (const b of BUFFS) {
      whole(buffName(b), b);
      whole(buffText(b), b);
    }
    for (const k of CONTRACT_KINDS) whole(contractGoal(k, 10, 'coal'), k);
    for (const e of EVENT_KINDS) whole(eventName(e), e);
    for (const b of BRANCHES) whole(branchName(b), b);
    for (const f of FLOORS) whole(floorEffect(f.id, 1), f.id);
    for (const codes of Object.values(DEFAULT_KEYS)) for (const code of codes) expect(keyLabel(code), code).not.toContain('key.');
    whole(agoText(3 * 3600 * 1000), 'ago');
  });

  it('every id built at run time is in the table', () => {
    // a lookup that misses returns its id: such ids would show as dotted words
    const ids = Object.keys(ALL_STRINGS);
    const has = (prefix: string): boolean => ids.some((id) => id.startsWith(prefix));
    for (let i = 1; i <= 4; i++) expect(has(`onboard.${i}`), `onboard.${i}`).toBe(true);
    for (let i = 1; i <= 4; i++) expect(has(`tutorial.${i}`), `tutorial.${i}`).toBe(true);
    for (const set of COLLECTION_SETS) expect(has(`museum.from.${set.find}`), `museum.from.${set.find}`).toBe(true);
  });
});

describe('the version', () => {
  it('is the same in the game and in package.json', () => {
    expect(VERSION).toBe(pkg.version);
  });
});
