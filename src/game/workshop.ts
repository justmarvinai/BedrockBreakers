/**
 * The Workshop: one-time blueprints paid in Plate Cores, which come from
 * slabs, the best chests, relics and the first big cave-ins of each deep
 * biome. Five groups:
 *
 * - Picks: each tier doubles pick power, changes the cursor and the hit's
 *   colors, and adds a passive that stays when the next tier comes. Each
 *   needs the one before.
 * - Machines: things that work by themselves (a second cage, a conveyor...).
 * - Abilities: buttons on the ability bar, each with its own cooldown.
 * - Comfort: help with seeing the mine (the stress lens, the seam finder...).
 * - Automation (update 1): the routine decisions, made for the player: the
 *   Auto-Buyer, the Perk Picker, the Pick Smith, the Factory Foreman.
 *
 * A run does not earn enough cores for all of them: picks come first, and
 * the rest is a choice.
 */

export type PickBlueprint = 'copperPick' | 'ironPick' | 'bonePick' | 'crystalPick' | 'obsidianPick' | 'runePick' | 'corePick';
export type MachineBlueprint = 'secondCage' | 'conveyor' | 'oreScanner' | 'lanternRig' | 'coolantPump' | 'slabBit' | 'rubbleChute';
export type AbilityBlueprint = 'pillarCharges' | 'seismicHammer' | 'flare' | 'autoMortar' | 'autoOverdrive';
export type ComfortBlueprint = 'sweeperMoles' | 'stressLens' | 'seamFinder' | 'fourthContract';
export type AutomationBlueprint = 'autoBuyer' | 'perkPicker' | 'pickSmith' | 'foreman';
export type BlueprintId = PickBlueprint | MachineBlueprint | AbilityBlueprint | ComfortBlueprint | AutomationBlueprint;

export type BlueprintGroup = 'picks' | 'machines' | 'abilities' | 'comfort' | 'automation';
export const BLUEPRINT_GROUPS: readonly BlueprintGroup[] = ['picks', 'machines', 'abilities', 'comfort', 'automation'];

export interface BlueprintDef {
  /** Stable id: `blueprint.<id>.name`, `.short` and `.text` in the string table. */
  id: BlueprintId;
  group: BlueprintGroup;
  /** Price in Plate Cores. */
  cost: number;
  /** The blueprint that has to be owned first. */
  requires: BlueprintId | null;
  /** Pick tier it gives (1 = Copper ... 7 = Core); 0 for everything else. */
  tier: number;
  /** Icon in the Workshop (`icon_<icon>`). */
  icon: string;
}

/**
 * Pick power multiplier of every tier (x128 at the Core Pick). It was x3:
 * with every machine now a share of the pick, seven tiers of x3 ran the
 * first run past the Core in half an hour (milestone 11).
 */
export const PICK_TIER_MULT = 2;

const pick = (id: PickBlueprint, cost: number, requires: PickBlueprint | null, tier: number): BlueprintDef => ({
  id, group: 'picks', cost, requires, tier, icon: `pick_t${tier}`,
});
const other = (id: BlueprintId, group: BlueprintGroup, cost: number, icon: string, requires: BlueprintId | null = null): BlueprintDef => ({
  id, group, cost, requires, tier: 0, icon,
});

export const BLUEPRINTS: readonly BlueprintDef[] = [
  // the later tiers cost more: the deep biomes add Plate Cores from big cave-ins and relics
  pick('copperPick', 3, null, 1),
  pick('ironPick', 3, 'copperPick', 2),
  pick('bonePick', 5, 'ironPick', 3),
  pick('crystalPick', 6, 'bonePick', 4),
  pick('obsidianPick', 7, 'crystalPick', 5),
  pick('runePick', 8, 'obsidianPick', 6),
  pick('corePick', 9, 'runePick', 7),
  other('coolantPump', 'machines', 2, 'coolant'),
  other('lanternRig', 'machines', 2, 'lantern'),
  other('oreScanner', 'machines', 2, 'scanner'),
  other('conveyor', 'machines', 2, 'conveyor'),
  other('rubbleChute', 'machines', 2, 'chute'),
  other('slabBit', 'machines', 2, 'drill'),
  other('secondCage', 'machines', 3, 'cage2'),
  other('flare', 'abilities', 2, 'flare'),
  other('pillarCharges', 'abilities', 3, 'pillar'),
  other('autoOverdrive', 'abilities', 2, 'overdrive'),
  other('autoMortar', 'abilities', 3, 'mortar'),
  other('seismicHammer', 'abilities', 4, 'seismic'),
  other('seamFinder', 'comfort', 1, 'seam'),
  other('stressLens', 'comfort', 1, 'lens'),
  other('sweeperMoles', 'comfort', 2, 'sweeper'),
  other('fourthContract', 'comfort', 2, 'scroll'),
  other('autoBuyer', 'automation', 3, 'autobuy'),
  other('perkPicker', 'automation', 2, 'levelup'),
  other('pickSmith', 'automation', 2, 'anvil'),
  other('foreman', 'automation', 2, 'factory'),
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
