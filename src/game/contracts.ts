import {
  BUFF_SECONDS,
  CONTRACT_BUFF_CHANCE,
  CONTRACT_CORE_CHANCE,
  CONTRACT_REFILL_SECONDS,
  CONTRACT_REWARD_TILES,
  CONTRACT_SWAP_SECONDS,
} from './balance';
import { TICK_DT } from '../config';

/**
 * Contracts: three slots (four with the Fourth Contract) of short goals.
 * Each pays cash, and sometimes a Plate Core or a buff of a minute. A slot
 * is refilled a few seconds after its contract is done; one contract can
 * be swapped for another now and then. The goals are made for where the
 * mine is: its depth, its biome's ores and finds.
 */

export type ContractKind = 'deliver' | 'depth' | 'caveIn' | 'handsOff' | 'finds';
export const CONTRACT_KINDS: readonly ContractKind[] = ['deliver', 'depth', 'caveIn', 'handsOff', 'finds'];

/** Buffs a contract can pay: double pick damage, ore value, lift speed or Collapse Power. */
export type BuffId = 'frenzy' | 'goldRush' | 'quickLift' | 'heavyFall';
export const BUFFS: readonly BuffId[] = ['frenzy', 'goldRush', 'quickLift', 'heavyFall'];

export interface Contract {
  kind: ContractKind;
  /** The ore to deliver (`deliver` only, else 0). */
  ore: number;
  target: number;
  progress: number;
  cash: number;
  cores: number;
  buff: BuffId | null;
}

/** What a new contract is made from. */
export interface ContractHost {
  /** Depth of the dig front in meters, the biome there, and the first row of the slab that ends it. */
  readonly depth: number;
  readonly biome: number;
  readonly slabTop: number;
  /** The biome's common and rare ore. */
  ores(biome: number): readonly [number, number];
  /** Cash for one tile of the common ore at the dig front (with its value line). */
  tileWorth(): number;
  /** Contract Board: a factor on every reward. */
  readonly rewardMult: number;
  random(): number;
}

// how a kind is weighted, how much it pays (factor on CONTRACT_REWARD_TILES)
const WEIGHT: Record<ContractKind, number> = { deliver: 30, depth: 20, caveIn: 20, handsOff: 15, finds: 15 };
const PAY: Record<ContractKind, number> = { deliver: 1, depth: 1, caveIn: 1.2, handsOff: 1, finds: 1.1 };
/** Biomes with finds enough for a "finds" contract (Topsoil has few caches, the Core none). */
const FIND_BIOMES = new Set([1, 2, 3, 4, 5]);

export class Contracts {
  readonly slots: (Contract | null)[] = [];
  /** Ticks until each empty slot gets a contract. */
  readonly wait: number[] = [];
  /** Ticks until a contract may be swapped again. */
  swapCooldown = 0;
  /** Contracts done in all. */
  done = 0;
  /** Buffs running, and ticks they have left. */
  readonly buffs = new Map<BuffId, number>();

  /** Sets the number of slots (more appear empty, to be filled). */
  setSlots(n: number): void {
    while (this.slots.length < n) {
      this.slots.push(null);
      this.wait.push(0);
    }
  }

  has(buff: BuffId): boolean {
    return (this.buffs.get(buff) ?? 0) > 0;
  }

  /**
   * One tick: empty slots fill when their wait is over, buffs run down.
   * Returns the slots that got a contract and the buffs that ended.
   */
  update(host: ContractHost, open: boolean): { filled: number[]; ended: BuffId[] } {
    const filled: number[] = [];
    const ended: BuffId[] = [];
    if (this.swapCooldown > 0) this.swapCooldown--;
    for (const [id, left] of this.buffs) {
      if (left <= 1) {
        this.buffs.delete(id);
        ended.push(id);
      } else this.buffs.set(id, left - 1);
    }
    if (!open) return { filled, ended };
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i]) continue;
      if (this.wait[i] > 0) {
        this.wait[i]--;
        continue;
      }
      this.slots[i] = this.make(host);
      filled.push(i);
    }
    return { filled, ended };
  }

  /**
   * Progress on every contract of a kind. `amount` adds to the progress
   * (deliveries, tiles, finds) or, for `depth` and `caveIn`, is a value
   * that has to reach the target. Returns the slots this finished.
   */
  progress(kind: ContractKind, amount: number, ore = 0): number[] {
    const out: number[] = [];
    this.slots.forEach((c, i) => {
      if (!c || c.kind !== kind || c.progress >= c.target) return;
      if (kind === 'deliver' && c.ore !== ore) return;
      if (kind === 'depth' || kind === 'caveIn') c.progress = Math.max(c.progress, Math.min(c.target, amount));
      else c.progress = Math.min(c.target, c.progress + amount);
      if (c.progress >= c.target) out.push(i);
    });
    return out;
  }

  /** Takes a finished contract out of its slot. Returns it; the slot refills after a while. */
  collect(i: number): Contract | null {
    const c = this.slots[i];
    if (!c) return null;
    this.slots[i] = null;
    this.wait[i] = Math.round(CONTRACT_REFILL_SECONDS / TICK_DT);
    this.done++;
    if (c.buff) this.buffs.set(c.buff, Math.round(BUFF_SECONDS / TICK_DT));
    return c;
  }

  /** Swaps the contract in slot `i` for a new one, if the swap is ready. */
  swap(i: number, host: ContractHost): boolean {
    if (this.swapCooldown > 0 || !this.slots[i]) return false;
    this.slots[i] = this.make(host);
    this.swapCooldown = Math.round(CONTRACT_SWAP_SECONDS / TICK_DT);
    return true;
  }

  /** A new contract for where the mine is now, of a kind no other slot has if possible. */
  make(host: ContractHost): Contract {
    const taken = new Set(this.slots.filter((c): c is Contract => c !== null).map((c) => c.kind));
    const room = host.slabTop - host.depth;
    const allowed = CONTRACT_KINDS.filter((k) => (k !== 'depth' || room >= 12) && (k !== 'finds' || FIND_BIOMES.has(host.biome)));
    const fresh = allowed.filter((k) => !taken.has(k));
    const pool = fresh.length > 0 ? fresh : allowed;
    let total = 0;
    for (const k of pool) total += WEIGHT[k];
    let x = host.random() * total;
    let kind = pool[pool.length - 1];
    for (const k of pool) {
      x -= WEIGHT[k];
      if (x < 0) {
        kind = k;
        break;
      }
    }
    const b = host.biome;
    let ore = 0;
    let target: number;
    let pay = PAY[kind];
    switch (kind) {
      case 'deliver': {
        const rare = host.random() < 0.25;
        ore = host.ores(b)[rare ? 1 : 0];
        target = rare ? 12 : 30;
        if (rare) pay *= 1.5;
        break;
      }
      case 'depth':
        target = Math.min(host.slabTop, Math.ceil((host.depth + 10 + Math.floor(host.random() * 3) * 5) / 5) * 5);
        break;
      case 'caveIn':
        target = 20 + 5 * b + Math.floor(host.random() * 3) * 5;
        break;
      case 'handsOff':
        target = 80 + 20 * b;
        break;
      case 'finds':
        target = b === 3 ? 4 : 2;
        break;
    }
    const cash = CONTRACT_REWARD_TILES * pay * host.tileWorth() * host.rewardMult;
    const cores = host.random() < CONTRACT_CORE_CHANCE ? 1 : 0;
    const buff = host.random() < CONTRACT_BUFF_CHANCE ? BUFFS[Math.floor(host.random() * BUFFS.length)] : null;
    // a depth goal starts where the mine is
    return { kind, ore, target, progress: kind === 'depth' ? host.depth : 0, cash, cores, buff };
  }
}
