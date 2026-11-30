import {
  AFTERSHOCK_MAX_LEVEL,
  LONG_ECHO_MAX_LEVEL,
  LOOSE_GROUND_MAX_LEVEL,
  MAGNET_MAX_LEVEL,
  REACH_MAX_LEVEL,
  STRESS_SENSE_MAX_LEVEL,
  SWING_MAX_LEVEL,
  aftershockRadius,
  cageCapacity,
  chainWindow,
  collapsePower,
  gravityDividend,
  holdRate,
  liftSpeed,
  looseGround,
  magnetTiles,
  oreValueMult,
  pickPower,
  pickReach,
  stressSense,
  upgradeCost,
} from './balance';

export type UpgradeId =
  | 'pickPower'
  | 'reach'
  | 'swingSpeed'
  | 'winch'
  | 'cageSize'
  | 'magnet'
  | 'valueTopsoil'
  | 'valueStone'
  | 'collapsePower'
  | 'looseGround'
  | 'dividend'
  | 'aftershock'
  | 'longEcho'
  | 'stressSense';

/** The shop page a line is listed on. */
export type UpgradeGroup = 'mine' | 'gravity';

/** What has to have happened before a line can be bought. */
export type Unlock = { kind: 'start' } | { kind: 'firstSale' } | { kind: 'depth'; meters: number } | { kind: 'caveIn' };

export interface UpgradeDef {
  id: UpgradeId;
  group: UpgradeGroup;
  icon: string;
  baseCost: number;
  maxLevel: number;
  unlock: Unlock;
  /** The number the line improves, at a level (damage, tiles, gems ...). Its wording is in ui/strings.ts. */
  stat(level: number): number;
}

const mine = { group: 'mine' } as const;
const gravity = { group: 'gravity', unlock: { kind: 'caveIn' } } as const;

/** Every line the shop sells so far. Costs are `baseCost x 1.15^level`. */
export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'pickPower', ...mine, icon: 'pick', baseCost: 10, maxLevel: Infinity, unlock: { kind: 'start' }, stat: pickPower },
  { id: 'reach', ...mine, icon: 'reach', baseCost: 40, maxLevel: REACH_MAX_LEVEL, unlock: { kind: 'start' }, stat: pickReach },
  { id: 'swingSpeed', ...mine, icon: 'speed', baseCost: 50, maxLevel: SWING_MAX_LEVEL, unlock: { kind: 'start' }, stat: holdRate },
  { id: 'winch', ...mine, icon: 'winch', baseCost: 25, maxLevel: Infinity, unlock: { kind: 'firstSale' }, stat: liftSpeed },
  { id: 'cageSize', ...mine, icon: 'lift', baseCost: 40, maxLevel: Infinity, unlock: { kind: 'firstSale' }, stat: cageCapacity },
  { id: 'magnet', ...mine, icon: 'magnet', baseCost: 60, maxLevel: MAGNET_MAX_LEVEL, unlock: { kind: 'firstSale' }, stat: magnetTiles },
  { id: 'valueTopsoil', ...mine, icon: 'ore', baseCost: 50, maxLevel: Infinity, unlock: { kind: 'firstSale' }, stat: oreValueMult },
  { id: 'valueStone', ...mine, icon: 'ore', baseCost: 600, maxLevel: Infinity, unlock: { kind: 'depth', meters: 100 }, stat: oreValueMult },
  // gravity: everything that makes cave-ins pay
  { id: 'collapsePower', ...gravity, icon: 'collapse', baseCost: 30, maxLevel: Infinity, stat: collapsePower },
  { id: 'looseGround', ...gravity, icon: 'rubble', baseCost: 45, maxLevel: LOOSE_GROUND_MAX_LEVEL, stat: (l) => 1 - looseGround(l) },
  { id: 'dividend', ...gravity, icon: 'dividend', baseCost: 60, maxLevel: Infinity, stat: gravityDividend },
  { id: 'aftershock', ...gravity, icon: 'aftershock', baseCost: 80, maxLevel: AFTERSHOCK_MAX_LEVEL, stat: aftershockRadius },
  { id: 'longEcho', ...gravity, icon: 'echo', baseCost: 70, maxLevel: LONG_ECHO_MAX_LEVEL, stat: chainWindow },
  { id: 'stressSense', ...gravity, icon: 'stress', baseCost: 50, maxLevel: STRESS_SENSE_MAX_LEVEL, stat: stressSense },
];

const BY_ID = new Map(UPGRADES.map((u) => [u.id, u]));

export function upgradeDef(id: UpgradeId): UpgradeDef {
  return BY_ID.get(id)!;
}

export function costOf(id: UpgradeId, level: number): number {
  return upgradeCost(upgradeDef(id).baseCost, level);
}

export type Levels = Record<UpgradeId, number>;

export function freshLevels(): Levels {
  const levels = {} as Levels;
  for (const u of UPGRADES) levels[u.id] = 0;
  return levels;
}
