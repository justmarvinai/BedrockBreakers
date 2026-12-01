import { HEAT_DRAIN, HEAT_DRAIN_DELAY, OVERHEAT_RESUME } from './balance';

/**
 * The pick's heat in the Magma, 0..1. Every swing there adds some (the same
 * amount per second of swinging, whatever the swing speed); it drains when
 * the pick rests. Full heat overheats the pick: it stops striking until it
 * has cooled down to OVERHEAT_RESUME. Machines and falling rock are not
 * affected: in the Magma, rock you drop beats rock you hit.
 */
export class Heat {
  level = 0;
  overheated = false;
  /** Seconds since heat was last added. */
  private idle = 99;

  /** Adds heat. Returns true when this tipped the pick into overheating. */
  add(amount: number): boolean {
    if (amount <= 0) return false;
    this.level = Math.min(1, this.level + amount);
    this.idle = 0;
    if (!this.overheated && this.level >= 1) {
      this.overheated = true;
      return true;
    }
    return false;
  }

  /**
   * One tick of `dt` seconds. `drain` multiplies how fast heat leaves
   * (Coolant Pump), `overheatDrain` multiplies it again while overheated
   * (Cool Head). Returns true when the pick has just cooled enough to strike.
   */
  update(dt: number, drain: number, overheatDrain: number): boolean {
    this.idle += dt;
    if (this.idle >= HEAT_DRAIN_DELAY || this.overheated) {
      this.level = Math.max(0, this.level - HEAT_DRAIN * drain * (this.overheated ? overheatDrain : 1) * dt);
    }
    if (this.overheated && this.level <= OVERHEAT_RESUME) {
      this.overheated = false;
      return true;
    }
    return false;
  }

  reset(): void {
    this.level = 0;
    this.overheated = false;
    this.idle = 99;
  }
}
