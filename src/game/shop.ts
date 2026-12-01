import {
  AFTERSHOCK_MAX_LEVEL,
  BIT_WIDTH_MAX_LEVEL,
  CONTRACTS_FROM_M,
  CONTRACT_BOARD_STEP,
  FIELD_NOTES_STEP,
  BLAST_RADIUS_MAX_LEVEL,
  CRIT_MAX_LEVEL,
  FUSE_FACTORY_MAX_LEVEL,
  HEADCOUNT_MAX_LEVEL,
  LANTERN_MAX_LEVEL,
  LEDGER_MAX_LEVEL,
  LEGS_MAX_LEVEL,
  LONG_ECHO_MAX_LEVEL,
  LOOSE_GROUND_MAX_LEVEL,
  LUCK_MAX_LEVEL,
  MAGNET_MAX_LEVEL,
  NOSE_MAX_LEVEL,
  OVERDRIVE_MAX_LEVEL,
  QUICK_HANDS_MAX_LEVEL,
  REACH_MAX_LEVEL,
  SACKS_MAX_LEVEL,
  SPLINTER_MAX_LEVEL,
  STOCKPILE_MAX_LEVEL,
  STRESS_SENSE_MAX_LEVEL,
  SWING_MAX_LEVEL,
  HEAVY_HEAD_MAX_LEVEL,
  MARKET_MAX_LEVEL,
  DIVIDEND_MAX_LEVEL,
  ORE_VALUE_MAX_LEVEL,
  valueLineCost,
  aftershockRadius,
  bitWidth,
  blastDamage,
  blastRadius,
  cageCapacity,
  chainWindow,
  chargeSeconds,
  collapsePower,
  critChance,
  critMultiplier,
  drillDps,
  gravityDividend,
  holdRate,
  lanternRadius,
  liftSpeed,
  looseGround,
  luckChance,
  magnetTiles,
  marketMult,
  maxCharges,
  moleDps,
  moleSpeed,
  noseChance,
  oreValueMult,
  overdriveSeconds,
  pickPower,
  pickReach,
  quickHands,
  shapedCharge,
  splinterChance,
  stressSense,
  upgradeCost,
} from './balance';

export type UpgradeId =
  // pick
  | 'pickPower'
  | 'reach'
  | 'swingSpeed'
  | 'critChance'
  | 'critDamage'
  | 'splinter'
  | 'luck'
  // lift
  | 'winch'
  | 'cageSize'
  | 'magnet'
  | 'market'
  | 'quickHands'
  // drills
  | 'drillPower'
  | 'bitWidth'
  | 'overdrive'
  // crew
  | 'headcount'
  | 'claws'
  | 'legs'
  | 'sacks'
  | 'nose'
  // explosives
  | 'powder'
  | 'blastRadius'
  | 'fuseFactory'
  | 'stockpile'
  | 'shapedCharge'
  // gravity
  | 'collapsePower'
  | 'looseGround'
  | 'dividend'
  | 'aftershock'
  | 'longEcho'
  | 'stressSense'
  // geology: one ore-value line per biome
  | 'valueTopsoil'
  | 'valueStone'
  | 'valueFossil'
  | 'valueCrystal'
  | 'valueMagma'
  | 'valueRuins'
  | 'valueCore'
  // biome kit
  | 'lanternOil'
  | 'geodeCracker'
  | 'fossilBrush'
  | 'heatShield'
  // ledger
  | 'fieldNotes'
  | 'nightShift'
  | 'contractBoard';

/** The shop category a line is listed in, in display order. */
export type UpgradeGroup = 'pick' | 'lift' | 'drills' | 'crew' | 'explosives' | 'gravity' | 'geology' | 'kit' | 'ledger';

export const GROUPS: readonly { id: UpgradeGroup; icon: string }[] = [
  { id: 'pick', icon: 'pick' },
  { id: 'lift', icon: 'lift' },
  { id: 'drills', icon: 'drill' },
  { id: 'crew', icon: 'mole' },
  { id: 'explosives', icon: 'dynamite' },
  { id: 'gravity', icon: 'collapse' },
  { id: 'geology', icon: 'ore' },
  { id: 'kit', icon: 'lantern' },
  { id: 'ledger', icon: 'journal' },
];

/** Systems of later milestones that some lines are waiting for. Such a line is never offered yet. */
export type LaterSystem = 'geodes' | 'fossils' | 'heat' | 'levels' | 'offline' | 'contracts';

/** What has to have happened before a line can be bought. */
export type Unlock =
  | { kind: 'start' }
  | { kind: 'firstSale' }
  | { kind: 'depth'; meters: number }
  | { kind: 'caveIn' }
  | { kind: 'line'; id: UpgradeId; level: number }
  | { kind: 'system'; system: LaterSystem };

/** Visible extras that a line gives at a milestone level. Each has a name and a line of text in the string table. */
export type ExtraId =
  | 'sparkStrike'
  | 'fullSwing'
  | 'momentum'
  | 'crackle'
  | 'doubleCrit'
  | 'chainSplinter'
  | 'triple'
  | 'expressSale'
  | 'cageTier1'
  | 'cageTier2'
  | 'cageTier3'
  | 'deepMagnet'
  | 'bonusTrip'
  | 'instantUnload'
  | 'sparkBit'
  | 'secondBit'
  | 'overdriveLift'
  | 'moleCrit'
  | 'leap'
  | 'collector'
  | 'veinFollow'
  | 'burningGround'
  | 'aftermath'
  | 'freeThrow'
  | 'pillarBreaker'
  | 'splash'
  | 'selfSweep'
  | 'jackpot'
  | 'crackSupports'
  | 'echoCharge'
  | 'fallNumbers'
  | 'richVeins'
  | 'brightLantern'
  | 'luckyCrack'
  | 'cleanCut'
  | 'coolHead';

export interface Milestone {
  level: number;
  extra: ExtraId;
}

export interface UpgradeDef {
  id: UpgradeId;
  group: UpgradeGroup;
  icon: string;
  baseCost: number;
  maxLevel: number;
  unlock: Unlock;
  /** The number the line improves, at a level (damage, tiles, gems ...). Its wording is in ui/strings.ts. */
  stat(level: number): number;
  /** Levels that add a visible extra, in rising order. */
  milestones: readonly Milestone[];
  /** For the geology lines: the biome whose ore the line values. */
  biome?: number;
}

const start: Unlock = { kind: 'start' };
const firstSale: Unlock = { kind: 'firstSale' };
const depth = (meters: number): Unlock => ({ kind: 'depth', meters });
const after = (id: UpgradeId, level: number): Unlock => ({ kind: 'line', id, level });
const later = (system: LaterSystem): Unlock => ({ kind: 'system', system });
const at = (level: number, extra: ExtraId): Milestone => ({ level, extra });

type Row = [UpgradeId, string, number, number, Unlock, (level: number) => number, Milestone[]];

function group(id: UpgradeGroup, rows: Row[]): UpgradeDef[] {
  return rows.map(([lineId, icon, baseCost, maxLevel, unlock, stat, milestones]) => ({
    id: lineId,
    group: id,
    icon,
    baseCost,
    maxLevel,
    unlock,
    stat,
    milestones,
  }));
}

const caveIn: Unlock = { kind: 'caveIn' };
const ORE_LINES: [UpgradeId, number, number][] = [
  ['valueTopsoil', valueLineCost(0), 0],
  ['valueStone', valueLineCost(1), 100],
  ['valueFossil', valueLineCost(2), 200],
  ['valueCrystal', valueLineCost(3), 300],
  ['valueMagma', valueLineCost(4), 400],
  ['valueRuins', valueLineCost(5), 500],
  ['valueCore', valueLineCost(6), 600],
];

/**
 * Every line of the shop: 45, in nine categories. Costs are
 * `baseCost x 1.15^level`. Six lines wait for systems of later milestones
 * (geodes, fossils, heat, levels, offline progress, contracts) and are not
 * offered until those exist.
 */
export const UPGRADES: readonly UpgradeDef[] = [
  ...group('pick', [
    ['pickPower', 'pick', 10, Infinity, start, pickPower, [at(25, 'sparkStrike')]],
    ['reach', 'reach', 40, REACH_MAX_LEVEL, start, pickReach, [at(10, 'fullSwing')]],
    ['swingSpeed', 'speed', 50, SWING_MAX_LEVEL, start, holdRate, [at(25, 'momentum')]],
    ['critChance', 'eye', 75, CRIT_MAX_LEVEL, depth(10), critChance, [at(25, 'crackle')]],
    ['critDamage', 'hammer', 150, HEAVY_HEAD_MAX_LEVEL, after('critChance', 3), critMultiplier, [at(50, 'doubleCrit')]],
    ['splinter', 'splinter', 120, SPLINTER_MAX_LEVEL, depth(30), splinterChance, [at(25, 'chainSplinter')]],
    ['luck', 'clover', 150, LUCK_MAX_LEVEL, depth(20), luckChance, [at(50, 'triple')]],
  ]),
  ...group('lift', [
    ['winch', 'winch', 25, Infinity, firstSale, liftSpeed, [at(25, 'expressSale')]],
    ['cageSize', 'lift', 40, Infinity, firstSale, cageCapacity, [at(10, 'cageTier1'), at(25, 'cageTier2'), at(50, 'cageTier3')]],
    ['magnet', 'magnet', 60, MAGNET_MAX_LEVEL, firstSale, magnetTiles, [at(25, 'deepMagnet')]],
    ['market', 'market', 250, MARKET_MAX_LEVEL, depth(40), marketMult, [at(50, 'bonusTrip')]],
    ['quickHands', 'hands', 90, QUICK_HANDS_MAX_LEVEL, depth(15), quickHands, [at(25, 'instantUnload')]],
  ]),
  ...group('drills', [
    ['drillPower', 'drill', 100, Infinity, depth(25), drillDps, [at(25, 'sparkBit'), at(50, 'secondBit')]],
    ['bitWidth', 'bit', 2500, BIT_WIDTH_MAX_LEVEL, after('drillPower', 10), bitWidth, []],
    ['overdrive', 'overdrive', 200, OVERDRIVE_MAX_LEVEL, after('drillPower', 1), overdriveSeconds, [at(25, 'overdriveLift')]],
  ]),
  ...group('crew', [
    ['headcount', 'mole', 400, HEADCOUNT_MAX_LEVEL, depth(50), (l) => l, []],
    ['claws', 'claws', 150, Infinity, after('headcount', 1), moleDps, [at(25, 'moleCrit')]],
    ['legs', 'legs', 120, LEGS_MAX_LEVEL, after('headcount', 1), moleSpeed, [at(25, 'leap')]],
    ['sacks', 'sack', 200, SACKS_MAX_LEVEL, after('headcount', 2), (l) => l, [at(10, 'collector')]],
    ['nose', 'nose', 300, NOSE_MAX_LEVEL, after('headcount', 3), noseChance, [at(25, 'veinFollow')]],
  ]),
  ...group('explosives', [
    ['powder', 'dynamite', 500, Infinity, depth(75), blastDamage, [at(25, 'burningGround')]],
    ['blastRadius', 'blast', 400, BLAST_RADIUS_MAX_LEVEL, after('powder', 1), blastRadius, [at(20, 'aftermath')]],
    ['fuseFactory', 'fuse', 350, FUSE_FACTORY_MAX_LEVEL, after('powder', 1), chargeSeconds, [at(25, 'freeThrow')]],
    ['stockpile', 'crate', 800, STOCKPILE_MAX_LEVEL, after('powder', 1), maxCharges, []],
    ['shapedCharge', 'shaped', 600, Infinity, after('powder', 3), shapedCharge, [at(25, 'pillarBreaker')]],
  ]),
  ...group('gravity', [
    ['collapsePower', 'collapse', 30, Infinity, caveIn, collapsePower, [at(25, 'splash')]],
    ['looseGround', 'rubble', 45, LOOSE_GROUND_MAX_LEVEL, caveIn, (l) => 1 - looseGround(l), [at(25, 'selfSweep')]],
    ['dividend', 'dividend', 60, DIVIDEND_MAX_LEVEL, caveIn, gravityDividend, [at(25, 'jackpot')]],
    ['aftershock', 'aftershock', 80, AFTERSHOCK_MAX_LEVEL, caveIn, aftershockRadius, [at(25, 'crackSupports')]],
    ['longEcho', 'echo', 70, LONG_ECHO_MAX_LEVEL, caveIn, chainWindow, [at(25, 'echoCharge')]],
    ['stressSense', 'stress', 50, STRESS_SENSE_MAX_LEVEL, caveIn, stressSense, [at(10, 'fallNumbers')]],
  ]),
  ...ORE_LINES.map(
    ([id, baseCost, meters], biome): UpgradeDef => ({
      id,
      group: 'geology',
      icon: 'ore',
      baseCost,
      maxLevel: ORE_VALUE_MAX_LEVEL,
      unlock: meters === 0 ? firstSale : depth(meters),
      stat: oreValueMult,
      milestones: [at(25, 'richVeins')],
      biome,
    }),
  ),
  ...group('kit', [
    ['lanternOil', 'lantern', 2000, LANTERN_MAX_LEVEL, depth(200), lanternRadius, [at(25, 'brightLantern')]],
    ['geodeCracker', 'geode', 1500, Infinity, depth(100), (l) => l, [at(25, 'luckyCrack')]],
    ['fossilBrush', 'fossil', 9000, 30, depth(200), (l) => 1 + 0.1 * l, [at(25, 'cleanCut')]],
    ['heatShield', 'heat', valueLineCost(4), 30, depth(400), (l) => Math.pow(0.95, l), [at(25, 'coolHead')]],
  ]),
  ...group('ledger', [
    ['fieldNotes', 'notes', 500, LEDGER_MAX_LEVEL, depth(50), (l) => 1 + FIELD_NOTES_STEP * l, []],
    ['nightShift', 'moon', 2000, 25, later('offline'), (l) => Math.min(1, 0.5 + 0.02 * l), []],
    ['contractBoard', 'scroll', 1000, LEDGER_MAX_LEVEL, depth(CONTRACTS_FROM_M), (l) => 1 + CONTRACT_BOARD_STEP * l, []],
  ]),
];

const BY_ID = new Map(UPGRADES.map((u) => [u.id, u]));

export function upgradeDef(id: UpgradeId): UpgradeDef {
  return BY_ID.get(id)!;
}

export function isUpgradeId(id: string): id is UpgradeId {
  return BY_ID.has(id as UpgradeId);
}

export function costOf(id: UpgradeId, level: number): number {
  return upgradeCost(upgradeDef(id).baseCost, level);
}

/** Lines that can ever be offered in this version (not waiting for a later system). */
export function offered(u: UpgradeDef): boolean {
  return u.unlock.kind !== 'system';
}

/**
 * What buying up to `count` levels from `level` costs, stopping at the
 * line's max level, and (with `cash`) at the last level that can be paid
 * for. `count` may be Infinity ("as many as possible", needs `cash`).
 */
export function bulkCost(id: UpgradeId, level: number, count: number, cash = Infinity): { cost: number; levels: number } {
  const def = upgradeDef(id);
  let cost = 0;
  let levels = 0;
  // a hard cap on the loop: MAX buys at most this many levels per click
  const limit = Math.min(count, def.maxLevel - level, 1000);
  while (levels < limit) {
    const next = upgradeCost(def.baseCost, level + levels);
    if (cost + next > cash + 1e-6) break;
    cost += next;
    levels++;
  }
  return { cost, levels };
}

/** The next milestone of a line above `level`, if any. */
export function nextMilestone(id: UpgradeId, level: number): Milestone | null {
  return upgradeDef(id).milestones.find((m) => m.level > level) ?? null;
}

export type Levels = Record<UpgradeId, number>;

export function freshLevels(): Levels {
  const levels = {} as Levels;
  for (const u of UPGRADES) levels[u.id] = 0;
  return levels;
}
