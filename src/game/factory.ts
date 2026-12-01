import { TICK_DT } from '../config';
import {
  ASSEMBLY_STEP,
  DRONE_EVERY,
  DRONE_MAX,
  DRONE_SHARE,
  DRONE_STEP,
  FACTORY_MAX_LEVEL,
  FORGE_STEP,
  HOPPER_SECONDS,
  REFINERY_STEP,
  SMELT_RATE,
  SMELT_STEP,
  SMELT_UNITS_PER_INGOT,
  upgradeCost,
} from './balance';

/**
 * The factory: a tower on the surface, right of the headframe, built floor
 * by floor up into the sky. The Smelter at its foot melts the ore the cage
 * delivers into ingots (the cash from the sale is not touched); every other
 * floor is bought and upgraded with ingots. One currency, five floors, each
 * a plain number or a machine: it is meant to be easy to run. It belongs to
 * the run, like the shop. Names and texts are in the string table
 * (`floor.<id>`).
 */

export type FloorId = 'smelter' | 'forge' | 'droneBay' | 'assembly' | 'refinery';

export interface FloorDef {
  id: FloorId;
  /** The depth at which it can be built (and the floor below it must stand). */
  opensAt: number;
  /** Cash to build it (0: ingots, like every upgrade). */
  buildCash: number;
  /** Ingots for its first level (or its second, for a floor built with cash); x1.15 a level. */
  baseIngots: number;
  /** Icon in the Factory tab (`icon_<icon>`). */
  icon: string;
}

/** Bottom to top. */
export const FLOORS: readonly FloorDef[] = [
  { id: 'smelter', opensAt: 30, buildCash: 250, baseIngots: 2, icon: 'smelter' },
  { id: 'forge', opensAt: 30, buildCash: 0, baseIngots: 3, icon: 'forge' },
  { id: 'droneBay', opensAt: 60, buildCash: 0, baseIngots: 6, icon: 'drone' },
  { id: 'assembly', opensAt: 120, buildCash: 0, baseIngots: 10, icon: 'assembly' },
  { id: 'refinery', opensAt: 200, buildCash: 0, baseIngots: 15, icon: 'refinery' },
];
export const FLOOR_IDS: readonly FloorId[] = FLOORS.map((f) => f.id);

const BY_ID = new Map(FLOORS.map((f) => [f.id, f]));

export function floorDef(id: FloorId): FloorDef {
  return BY_ID.get(id)!;
}

export function isFloorId(id: string): id is FloorId {
  return BY_ID.has(id as FloorId);
}

/** Mining drones at a Drone Bay level: one at the first level, another every DRONE_EVERY levels. */
export function dronesAt(level: number): number {
  return level <= 0 ? 0 : Math.min(DRONE_MAX, 1 + Math.floor((level - 1) / DRONE_EVERY));
}

/** Ore units a second the Smelter melts at a level (0 while it is not built). */
export function smeltRate(level: number): number {
  return level <= 0 ? 0 : SMELT_RATE * (1 + SMELT_STEP * (level - 1));
}

/** A drone's blow as a share of the pick's power, at a Drone Bay level (before the Assembly Line). */
export function droneShare(level: number): number {
  return level <= 0 ? 0 : DRONE_SHARE * (1 + DRONE_STEP * (level - 1));
}

/** The factors the floors give at a level: pick power (Forge), machines (Assembly Line), sale price (Refinery). */
export const forgeMult = (level: number): number => 1 + FORGE_STEP * level;
export const assemblyMult = (level: number): number => 1 + ASSEMBLY_STEP * level;
export const refineryMult = (level: number): number => 1 + REFINERY_STEP * level;

export class Factory {
  readonly levels: Record<FloorId, number> = { smelter: 0, forge: 0, droneBay: 0, assembly: 0, refinery: 0 };
  ingots = 0;
  /** Ingots made in this run. */
  made = 0;
  /** Ore units waiting in the Smelter's hopper, and units melted toward the next ingot. */
  hopper = 0;
  melt = 0;

  built(id: FloorId): boolean {
    return this.levels[id] > 0;
  }

  /** Floors standing: the tower's height. */
  get floors(): number {
    let n = 0;
    for (const id of FLOOR_IDS) if (this.levels[id] > 0) n++;
    return n;
  }

  /** What the next level of a floor costs: cash to build the Smelter, ingots for everything else. */
  cost(id: FloorId): { cash: number; ingots: number } {
    const def = floorDef(id);
    const level = this.levels[id];
    if (level === 0 && def.buildCash > 0) return { cash: def.buildCash, ingots: 0 };
    // a floor built with cash counts its upgrades from its first level
    return { cash: 0, ingots: Math.round(upgradeCost(def.baseIngots, def.buildCash > 0 ? level - 1 : level)) };
  }

  /** Is the floor there to be built or upgraded (deep enough, the floor below standing, not at the top level)? */
  open(id: FloorId, depth: number): boolean {
    const def = floorDef(id);
    const k = FLOOR_IDS.indexOf(id);
    if (this.levels[id] >= FACTORY_MAX_LEVEL || depth < def.opensAt) return false;
    return k === 0 || this.levels[FLOOR_IDS[k - 1]] > 0;
  }

  canBuy(id: FloorId, depth: number, cash: number): boolean {
    if (!this.open(id, depth)) return false;
    const c = this.cost(id);
    return cash + 1e-6 >= c.cash && this.ingots >= c.ingots;
  }

  /** Units a second the Smelter melts (0 while it is not built). */
  get rate(): number {
    return smeltRate(this.levels.smelter);
  }

  /** Units the hopper holds. */
  get hopperSize(): number {
    return Math.max(SMELT_UNITS_PER_INGOT, this.rate * HOPPER_SECONDS);
  }

  /** The cage sold `units` worth of ore: into the hopper, as far as it holds. */
  feed(units: number): void {
    if (this.levels.smelter <= 0 || !(units > 0)) return;
    this.hopper = Math.min(this.hopperSize, this.hopper + units);
  }

  /** One tick of smelting. Returns how many ingots came out. */
  update(): number {
    const rate = this.rate;
    if (rate <= 0 || this.hopper <= 0) return 0;
    const take = Math.min(this.hopper, rate * TICK_DT);
    this.hopper -= take;
    this.melt += take;
    let n = 0;
    while (this.melt >= SMELT_UNITS_PER_INGOT) {
      this.melt -= SMELT_UNITS_PER_INGOT;
      n++;
    }
    this.ingots += n;
    this.made += n;
    return n;
  }

  /** Factors from the floors: pick power (Forge), machines (Assembly Line), sale price (Refinery). */
  get pick(): number {
    return forgeMult(this.levels.forge);
  }

  get machines(): number {
    return assemblyMult(this.levels.assembly);
  }

  get market(): number {
    return refineryMult(this.levels.refinery);
  }

  get drones(): number {
    return dronesAt(this.levels.droneBay);
  }
}
