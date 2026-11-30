import {
  MAGNET_MAX_LEVEL,
  REACH_MAX_LEVEL,
  SWING_MAX_LEVEL,
  cageCapacity,
  holdRate,
  liftSpeed,
  magnetTiles,
  oreValueMult,
  pickPower,
  pickReach,
  upgradeCost,
} from './balance';

export type UpgradeId = 'pickPower' | 'reach' | 'swingSpeed' | 'winch' | 'cageSize' | 'magnet' | 'valueTopsoil' | 'valueStone';

/** What has to have happened before a line can be bought. */
export type Unlock = { kind: 'start' } | { kind: 'firstSale' } | { kind: 'depth'; meters: number };

export interface UpgradeDef {
  id: UpgradeId;
  icon: string;
  baseCost: number;
  maxLevel: number;
  unlock: Unlock;
  /** The number the line improves, at a level (damage, tiles, gems ...). Its wording is in ui/strings.ts. */
  stat(level: number): number;
}

/** The shop's first eight lines. Costs are `baseCost x 1.15^level`. */
export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'pickPower', icon: 'pick', baseCost: 10, maxLevel: Infinity, unlock: { kind: 'start' }, stat: pickPower },
  { id: 'reach', icon: 'reach', baseCost: 40, maxLevel: REACH_MAX_LEVEL, unlock: { kind: 'start' }, stat: pickReach },
  { id: 'swingSpeed', icon: 'speed', baseCost: 50, maxLevel: SWING_MAX_LEVEL, unlock: { kind: 'start' }, stat: holdRate },
  { id: 'winch', icon: 'winch', baseCost: 25, maxLevel: Infinity, unlock: { kind: 'firstSale' }, stat: liftSpeed },
  { id: 'cageSize', icon: 'lift', baseCost: 40, maxLevel: Infinity, unlock: { kind: 'firstSale' }, stat: cageCapacity },
  { id: 'magnet', icon: 'magnet', baseCost: 60, maxLevel: MAGNET_MAX_LEVEL, unlock: { kind: 'firstSale' }, stat: magnetTiles },
  { id: 'valueTopsoil', icon: 'ore', baseCost: 50, maxLevel: Infinity, unlock: { kind: 'firstSale' }, stat: oreValueMult },
  { id: 'valueStone', icon: 'ore', baseCost: 600, maxLevel: Infinity, unlock: { kind: 'depth', meters: 100 }, stat: oreValueMult },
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
  return { pickPower: 0, reach: 0, swingSpeed: 0, winch: 0, cageSize: 0, magnet: 0, valueTopsoil: 0, valueStone: 0 };
}
