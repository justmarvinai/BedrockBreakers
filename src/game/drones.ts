import { TICK_DT, TILE } from '../config';
import { DRONE_HITS_PER_SECOND, DRONE_SPEED } from './balance';
import { POOLED, tileDef } from './tiles';
import type { World } from './world';

/** What the drones need from the game around them. */
export interface DroneHost {
  /** A drone's blow on a tile: the simulation breaks it, and its gems fly straight to the cage. */
  droneHit(col: number, row: number, damage: number): void;
}

export interface Drone {
  x: number;
  y: number;
  /** Position one tick ago (the view interpolates). */
  px: number;
  py: number;
  /** The cell it flies to or digs (-1: none). */
  target: number;
  /** Ticks to its next blow. */
  timer: number;
  /** It reached its target and is striking it. */
  digging: boolean;
}

/** Rows above the dig front a drone looks for rock in. */
const SEARCH_ROWS = 6;
const HIT_TICKS = Math.max(1, Math.round(1 / (DRONE_HITS_PER_SECOND * TICK_DT)));

/**
 * Mining drones from the factory's Drone Bay: small flying machines that
 * work the dig front by themselves. Each picks an exposed tile near the
 * front (ore first, one drone per tile), flies to it in a straight line (in
 * front of the rock: they fly, they do not tunnel) and strikes it until it
 * breaks. Their breaks go through the simulation like any other, so they
 * set off cave-ins too.
 */
export class Drones {
  readonly list: Drone[] = [];
  /** Where new drones come from: the Drone Bay (world pixels). */
  homeX = 0;
  homeY = 0;

  /** Adds or removes drones to have `n`. New ones leave from the bay. */
  setCount(n: number): void {
    while (this.list.length > n) this.list.pop();
    while (this.list.length < n) {
      this.list.push({ x: this.homeX, y: this.homeY, px: this.homeX, py: this.homeY, target: -1, timer: this.list.length * 7, digging: false });
    }
  }

  private valid(world: World, cell: number): boolean {
    if (cell < 0) return false;
    const c = cell % world.cols;
    const r = (cell - c) / world.cols;
    return r <= world.lockedBelow && world.isExposed(c, r) && !POOLED[world.tiles[cell]];
  }

  /** The best tile for drone `d`: exposed, near the dig front, ore first, the nearest, and nobody else's. */
  private choose(world: World, d: Drone): number {
    const front = Math.max(0, world.deepestDug);
    const taken = new Set(this.list.filter((o) => o !== d).map((o) => o.target));
    let best = -1;
    let bestScore = Infinity;
    for (let r = Math.max(0, front - SEARCH_ROWS); r <= Math.min(world.lockedBelow, front + 1); r++) {
      for (let c = 0; c < world.cols; c++) {
        const i = r * world.cols + c;
        if (taken.has(i) || !this.valid(world, i)) continue;
        const dx = (c + 0.5) * TILE - d.x;
        const dy = (r + 0.5) * TILE - d.y;
        // ore is worth a long way round; deeper rock comes before shallower
        const score = Math.hypot(dx, dy) - (tileDef(world.tiles[i]).ore ? 400 : 0) - r * 2;
        if (score < bestScore) {
          bestScore = score;
          best = i;
        }
      }
    }
    return best;
  }

  /** One tick. `damage` is a drone's blow. */
  update(world: World, host: DroneHost, damage: number): void {
    for (const d of this.list) {
      d.px = d.x;
      d.py = d.y;
      if (!this.valid(world, d.target)) {
        d.target = this.choose(world, d);
        d.digging = false;
      }
      if (d.target < 0) {
        // nothing to dig: wait over the shaft, near the front
        this.fly(d, d.x, Math.max(0, world.deepestDug - 2) * TILE);
        continue;
      }
      const c = d.target % world.cols;
      const r = (d.target - c) / world.cols;
      // it hovers on the open side of its tile
      const side = world.isOpen(c, r - 1) ? [0, -1] : world.isOpen(c - 1, r) ? [-1, 0] : world.isOpen(c + 1, r) ? [1, 0] : [0, 1];
      const tx = (c + 0.5 + side[0] * 0.7) * TILE;
      const ty = (r + 0.5 + side[1] * 0.7) * TILE;
      d.digging = this.fly(d, tx, ty);
      if (!d.digging) continue;
      if (--d.timer > 0) continue;
      d.timer = HIT_TICKS;
      host.droneHit(c, r, damage);
    }
  }

  /** Moves a drone toward (x, y); returns true once it is there. */
  private fly(d: Drone, x: number, y: number): boolean {
    const dx = x - d.x;
    const dy = y - d.y;
    const dist = Math.hypot(dx, dy);
    const step = DRONE_SPEED * TICK_DT * (dist > 160 ? 3 : 1);
    if (dist <= step) {
      d.x = x;
      d.y = y;
      return true;
    }
    d.x += (dx / dist) * step;
    d.y += (dy / dist) * step;
    return false;
  }
}
