import { OFFLINE_CAP_SECONDS, OFFLINE_MIN_SECONDS } from './balance';
import { upgradeDef } from './shop';
import type { Sim } from './sim';

/**
 * Offline progress: while the game is closed, the mine keeps selling at a
 * share of its recent income rate (Night Shift and the tree's Night Owl
 * raise the share), for at most OFFLINE_CAP_SECONDS. Depth does not
 * advance and nothing else happens. The time away is handed in by the
 * caller: the game logic never reads the clock.
 */

export interface OfflineGain {
  /** Seconds away, and the seconds that were paid (capped). */
  seconds: number;
  paidSeconds: number;
  cash: number;
  /** Share of the income rate that was paid. */
  efficiency: number;
}

/** The share of the income rate earned while away. */
export function offlineEfficiency(sim: Sim): number {
  return Math.min(1, upgradeDef('nightShift').stat(sim.levels.nightShift) + sim.legacy.value('nightOwl'));
}

/** What the mine earned in `awaySeconds`, or null when that is too short (or nothing) to count. */
export function offlineGain(sim: Sim, awaySeconds: number): OfflineGain | null {
  if (!(awaySeconds >= OFFLINE_MIN_SECONDS)) return null;
  const paidSeconds = Math.min(awaySeconds, OFFLINE_CAP_SECONDS);
  const efficiency = offlineEfficiency(sim);
  const cash = sim.incomeRate * paidSeconds * efficiency;
  if (!(cash > 0)) return null;
  return { seconds: awaySeconds, paidSeconds, cash, efficiency };
}

/** Pays an offline gain into the run (it counts as cash earned). */
export function applyOffline(sim: Sim, gain: OfflineGain): void {
  sim.cash += gain.cash;
  sim.earned += gain.cash;
}
