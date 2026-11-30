/**
 * The Workshop: one-time blueprints paid in Plate Cores, which come from
 * slabs and from the best chests. Milestone 5 builds the pick tiers: each
 * triples pick power, changes the cursor and the hit's colors, and adds a
 * passive that stays when the next tier comes. Each needs the one before.
 * The other blueprints of CONTENT.md follow in milestone 6.
 */

export type BlueprintId = 'copperPick' | 'ironPick' | 'bonePick' | 'crystalPick' | 'obsidianPick' | 'runePick' | 'corePick';

export interface BlueprintDef {
  /** Stable id: `blueprint.<id>.name` and `.text` in the string table. */
  id: BlueprintId;
  /** Price in Plate Cores. */
  cost: number;
  /** The blueprint that has to be owned first. */
  requires: BlueprintId | null;
  /** Pick tier it gives (1 = Copper ... 7 = Core). */
  tier: number;
}

/** Pick power multiplier of every tier. */
export const PICK_TIER_MULT = 3;

export const BLUEPRINTS: readonly BlueprintDef[] = [
  { id: 'copperPick', cost: 3, requires: null, tier: 1 },
  { id: 'ironPick', cost: 3, requires: 'copperPick', tier: 2 },
  { id: 'bonePick', cost: 4, requires: 'ironPick', tier: 3 },
  { id: 'crystalPick', cost: 4, requires: 'bonePick', tier: 4 },
  { id: 'obsidianPick', cost: 5, requires: 'crystalPick', tier: 5 },
  { id: 'runePick', cost: 5, requires: 'obsidianPick', tier: 6 },
  { id: 'corePick', cost: 6, requires: 'runePick', tier: 7 },
];

const BY_ID = new Map(BLUEPRINTS.map((b) => [b.id, b]));

export function blueprintDef(id: BlueprintId): BlueprintDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown blueprint ${id}`);
  return def;
}

export function isBlueprintId(id: string): id is BlueprintId {
  return BY_ID.has(id as BlueprintId);
}

/** The highest pick tier owned (0 = the starting wooden pick). */
export function pickTier(owned: ReadonlySet<BlueprintId>): number {
  let tier = 0;
  for (const b of BLUEPRINTS) if (owned.has(b.id)) tier = Math.max(tier, b.tier);
  return tier;
}

/** Can this blueprint be bought now (not owned, its predecessor owned)? Cores are checked by the caller. */
export function canBuild(id: BlueprintId, owned: ReadonlySet<BlueprintId>): boolean {
  const def = blueprintDef(id);
  return !owned.has(id) && (def.requires === null || owned.has(def.requires));
}

/** Every Nth pick hit of a Rune Pick is a small blast. */
export const RUNE_EVERY = 20;
/** Crystal Pick: a crit's flash lights its surroundings this long, this far (pixels). */
export const CRIT_FLASH_SECONDS = 3;
export const CRIT_FLASH_RADIUS = 72;
/** Iron Pick: the tile behind the one hit takes this share. */
export const IRON_BEHIND = 0.5;
