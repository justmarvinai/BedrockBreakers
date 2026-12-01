import { TICK_DT, TILE } from '../config';
import { DRONE_HITS_PER_SECOND, DRONE_SPEED } from './balance';
import { POOLED, tileDef } from './tiles';
import type { World } from './world';

/**
 * What a drone does. Miners dig; the other jobs do one thing, and a drone
 * with nothing of its job to do digs like a Miner meanwhile, so no drone
 * ever just waits while there is rock.
 */
export type DroneRole = 'miner' | 'sapper' | 'hauler' | 'breaker';
export const DRONE_ROLES: readonly DroneRole[] = ['miner', 'sapper', 'hauler', 'breaker'];
/** The jobs the player hands out in the Factory tab; the drones left over mine. */
export type DroneJob = Exclude<DroneRole, 'miner'>;
export const DRONE_JOBS: readonly DroneJob[] = ['sapper', 'hauler', 'breaker'];

export function isDroneJob(id: string): id is DroneJob {
  return (DRONE_JOBS as readonly string[]).includes(id);
}

/** What the drones need from the game around them. */
export interface DroneHost {
  /** A drone's blow on rock: the simulation breaks it, and its gems fly straight to the cage. */
  droneHit(col: number, row: number, damage: number): void;
  /** A Breaker's blow on a slab tile or a rune lock: it goes into the slab, by the slab's rules. */
  droneBreak(col: number, row: number, damage: number): void;
  /** The keystone the Sappers go for: the exposed one near the dig front that holds the most rock (-1: none). */
  sapperTarget(): number;
  /** The cells Breakers strike now: a sealed slab's rune locks, else the plate's exposed tiles (none before a slab). */
  breakerTargets(): readonly number[];
  /** The loose gem nearest (x, y) that nothing brings in yet, or null. */
  strayGem(x: number, y: number): { x: number; y: number } | null;
  /** A Hauler sends the loose gems around (x, y) to the cage; returns how many. */
  haul(x: number, y: number): number;
}

export interface Drone {
  x: number;
  y: number;
  /** Position one tick ago (the view interpolates). */
  px: number;
  py: number;
  /** The cell it flies to or strikes (-1: none; HAUL: a gem to gather, at gx, gy). */
  target: number;
  /** Ticks to its next blow. */
  timer: number;
  /** It reached its target and is striking it. */
  digging: boolean;
  role: DroneRole;
  /** A Hauler's gem (world pixels) while `target` is HAUL. */
  gx: number;
  gy: number;
}

/** `Drone.target` of a Hauler on its way to a gem. */
export const HAUL = -2;
/** Rows above the dig front a drone looks for rock in. */
const SEARCH_ROWS = 6;
const HIT_TICKS = Math.max(1, Math.round(1 / (DRONE_HITS_PER_SECOND * TICK_DT)));
const NONE: readonly number[] = [];

/**
 * The swarm from the factory's Drone Bay: small flying machines that work
 * the mine by themselves, each at its job. A Miner picks an exposed tile
 * near the dig front (ore first, one drone per tile), flies to it (in front
 * of the rock: they fly, they do not tunnel) and strikes it until it
 * breaks. A Sapper strikes the keystone that holds the most rock, so the
 * mine comes down; a Hauler sends loose gems to the cage; a Breaker
 * strikes the slab the dig has reached, its rune locks first. Every blow
 * goes through the simulation like any other.
 */
export class Drones {
  readonly list: Drone[] = [];
  /** Drones the player put on each job; the rest mine. */
  readonly jobs: Record<DroneJob, number> = { sapper: 0, hauler: 0, breaker: 0 };
  /** Where new drones come from: the Drone Bay (world pixels). */
  homeX = 0;
  homeY = 0;

  /** Drones on no job: they mine. */
  get miners(): number {
    return this.list.length - this.jobs.sapper - this.jobs.hauler - this.jobs.breaker;
  }

  /** How many drones do this job now. */
  count(role: DroneRole): number {
    return role === 'miner' ? this.miners : this.jobs[role];
  }

  /** Adds or removes drones to have `n`. New ones leave from the bay as Miners; jobs shrink with the swarm. */
  setCount(n: number): void {
    while (this.list.length > n) this.list.pop();
    while (this.list.length < n) {
      this.list.push({ x: this.homeX, y: this.homeY, px: this.homeX, py: this.homeY, target: -1, timer: this.list.length * 7, digging: false, role: 'miner', gx: 0, gy: 0 });
    }
    this.fitJobs();
  }

  /** Moves one drone onto a job (`delta` 1, from the Miners) or back to mining (-1). Returns false when it cannot. */
  assign(job: DroneJob, delta: 1 | -1): boolean {
    if (delta > 0 ? this.miners <= 0 : this.jobs[job] <= 0) return false;
    this.jobs[job] += delta;
    this.applyRoles();
    return true;
  }

  /** Sets the jobs as a save had them (as far as the swarm is big enough). */
  setJobs(jobs: Partial<Record<DroneJob, number>>): void {
    for (const j of DRONE_JOBS) this.jobs[j] = Math.max(0, Math.floor(jobs[j] ?? 0));
    this.fitJobs();
  }

  /** Jobs never outnumber the drones: the last ones handed out go first. */
  private fitJobs(): void {
    for (const j of [...DRONE_JOBS].reverse()) {
      const over = this.jobs.sapper + this.jobs.hauler + this.jobs.breaker - this.list.length;
      if (over > 0) this.jobs[j] = Math.max(0, this.jobs[j] - over);
    }
    this.applyRoles();
  }

  /** Gives every drone its role: Sappers first in the list, then Haulers, Breakers, and the rest mine. */
  private applyRoles(): void {
    let k = 0;
    for (const d of this.list) {
      const role: DroneRole =
        k < this.jobs.sapper ? 'sapper' : k < this.jobs.sapper + this.jobs.hauler ? 'hauler' : k < this.jobs.sapper + this.jobs.hauler + this.jobs.breaker ? 'breaker' : 'miner';
      if (d.role !== role) {
        d.role = role;
        d.target = -1;
        d.digging = false;
      }
      k++;
    }
  }

  private valid(world: World, cell: number): boolean {
    if (cell < 0) return false;
    const c = cell % world.cols;
    const r = (cell - c) / world.cols;
    return r <= world.lockedBelow && world.isExposed(c, r) && !POOLED[world.tiles[cell]];
  }

  /** The best tile for a Miner: exposed, near the dig front, ore first, the nearest, and nobody else's. */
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

  /** The cell of `cells` nearest drone `d`, the one fewest others strike first (Breakers spread along the plate). */
  private nearest(world: World, d: Drone, cells: readonly number[]): number {
    let best = -1;
    let bestScore = Infinity;
    for (const i of cells) {
      const c = i % world.cols;
      const r = (i - c) / world.cols;
      let crowd = 0;
      for (const o of this.list) if (o !== d && o.target === i) crowd++;
      const score = Math.hypot((c + 0.5) * TILE - d.x, (r + 0.5) * TILE - d.y) + crowd * 48;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  /** One tick. `damage` is a drone's blow. */
  update(world: World, host: DroneHost, damage: number): void {
    for (const d of this.list) {
      d.px = d.x;
      d.py = d.y;
      // a Hauler gathers gems while there are any; then it digs
      if (d.role === 'hauler' && this.hauling(host, d)) continue;
      // a Sapper's keystone, a Breaker's slab: the job comes first
      const key = d.role === 'sapper' ? host.sapperTarget() : -1;
      const plate = d.role === 'breaker' ? host.breakerTargets() : NONE;
      const onJob = key >= 0 ? d.target === key : plate.length > 0 ? plate.includes(d.target) : this.valid(world, d.target);
      if (!onJob) {
        d.target = key >= 0 ? key : plate.length > 0 ? this.nearest(world, d, plate) : this.choose(world, d);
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
      if (plate.length > 0) host.droneBreak(c, r, damage);
      else host.droneHit(c, r, damage);
    }
  }

  /** A Hauler's tick: to the nearest stray gem, then gather what lies around it. False: there is none (it digs). */
  private hauling(host: DroneHost, d: Drone): boolean {
    if (d.target !== HAUL) {
      const g = host.strayGem(d.x, d.y);
      if (!g) return false;
      d.target = HAUL;
      d.gx = g.x;
      d.gy = g.y;
      d.digging = false;
    }
    if (this.fly(d, d.gx, d.gy - 6)) {
      host.haul(d.gx, d.gy);
      d.target = -1;
    }
    return true;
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
