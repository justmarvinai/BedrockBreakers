import { TICK_DT, TILE } from '../config';
import {
  CAVE_IN_MIN_TILES,
  GALLERY_MAX_BLOCK,
  GALLERY_MIN_BLOCK,
  GALLERY_PLAIN_GAP,
  MOLE_CHARGE_FUSE,
  MOLE_CHARGE_MAX,
  MOLE_DAZE_SECONDS,
} from './balance';
import { GemState, type Gems } from './gems';
import type { Lift } from './lift';
import { Support } from './support';
import { RIGID, Tile, tileDef } from './tiles';
import type { World } from './world';
import { Seam, seamAt } from './worldgen';

/** What a mole is doing, for the animation. */
export const MoleAct = { Idle: 0, Walk: 1, Climb: 2, Fall: 3, Dig: 4, Plant: 5, Daze: 6 } as const;

type GalleryStage = 'go' | 'cut' | 'plant' | 'flee' | 'wait';

export type MoleJob =
  | { kind: 'gallery'; side: number; row: number; stage: GalleryStage; charge: number; unsafe: number }
  | { kind: 'ore'; cell: number }
  | { kind: 'gather' }
  | { kind: 'deliver' };

export interface Mole {
  /** 0..7: decides its name and when it thinks. */
  readonly index: number;
  /** The cell it stands in (while walking: the one it is leaving). */
  cell: number;
  /** Top-left of its 16 x 16 box in world pixels, now and one tick ago. */
  x: number;
  y: number;
  px: number;
  py: number;
  facing: number;
  act: number;
  job: MoleJob | null;
  /** Cells still to walk, next first. */
  path: number[];
  /** The cell it is digging or planting on (-1 = none). */
  target: number;
  /** The last cell it checked for being a keystone, so each is checked once. */
  checked: number;
  timer: number;
  /** Seconds until it looks for new work. */
  think: number;
  /** What it carries: the ore and value of each gem. */
  sackOre: number[];
  sackValue: number[];
  /** Animation clock in seconds. */
  t: number;
}

/** A little charge a mole plants on a keystone. It pops once the mole is out of the way. */
export interface MoleCharge {
  cell: number;
  mole: number;
  armed: boolean;
  fuse: number;
  age: number;
}

export type MoleEvent =
  | { type: 'molePlant'; x: number; y: number }
  | { type: 'molePop'; x: number; y: number }
  | { type: 'moleDaze'; x: number; y: number }
  | { type: 'moleDeliver'; x: number; y: number; count: number };

/** What the crew needs from the game around it. */
export interface CrewHost {
  readonly lift: Lift;
  readonly gems: Gems;
  random(): number;
  /** Claws hit a tile. Returns true when it broke. */
  moleHit(col: number, row: number, damage: number): boolean;
  /** A charge popped on a tile: it breaks. */
  molePop(col: number, row: number): void;
  /** A mole hands its sack over next to the cage. */
  moleDeliver(x: number, y: number, ores: readonly number[], values: readonly number[]): void;
  moleEvent(e: MoleEvent): void;
}

/** The crew's upgrades, read every tick. */
export interface CrewSkills {
  count: number;
  /** Claw damage per second. */
  dps: number;
  /** Tiles per second. */
  speed: number;
  /** Gems one mole carries (0 = moles do not carry). */
  sack: number;
  /** Chance to go after ore when looking for work. */
  nose: number;
  /** Mole Crit: chance and damage factor (chance 0 = no crits). */
  critChance: number;
  critMult: number;
  leap: boolean;
  collector: boolean;
  veinFollow: boolean;
}

const PLANT_SECONDS = 0.5;
/** Pixels around a mole in which it picks up gems. */
const REACH_PX = 12;

/**
 * The moles. They are the horizontal half of the mine's machinery: the
 * drill bores the shaft down, the moles cut galleries sideways from it,
 * one block of rock at a time, so blocks come down without the player.
 *
 * A gallery runs along a soft seam (or a plain row, if no seam is in reach)
 * from the shaft to the casing. The mole digs tile by tile and checks each
 * one first: the tile that holds the block above alone gets a charge
 * instead of claws. The mole plants it, walks to a column nothing will fall
 * into, and only then does the charge pop.
 *
 * Moles walk on any open cell that touches rock (they climb walls), drop
 * down freely, and are knocked aside, dazed but unharmed, when rock lands
 * on them. With Nose they go after ore; with Sacks they carry gems to the
 * cage.
 */
export class Crew {
  readonly moles: Mole[] = [];
  readonly charges: MoleCharge[] = [];
  /** The deepest gallery row finished on each side: [left, right]. */
  readonly cut: [number, number] = [-1, -1];
  /** Galleries finished so far. */
  galleries = 0;
  /** Its own support solver, so its questions never disturb the hover preview. */
  private readonly probe: Support;
  private readonly cols: number;
  private readonly rows: number;
  private readonly prev: Int32Array;
  private readonly seen: Int32Array;
  private readonly queue: Int32Array;
  private readonly gemCells: Uint8Array;
  private readonly marked: number[] = [];
  private searchId = 0;
  private tick = 0;

  constructor(private readonly world: World) {
    this.cols = world.cols;
    this.rows = world.rows;
    const n = world.cols * world.rows;
    this.probe = new Support(world);
    this.prev = new Int32Array(n);
    this.seen = new Int32Array(n);
    this.queue = new Int32Array(n);
    this.gemCells = new Uint8Array(n);
  }

  // ------------------------------------------------------------ the grid

  private solidAt(col: number, row: number): boolean {
    if (col < 0 || col >= this.cols || row >= this.rows) return true;
    if (row < 0) return false;
    return this.world.tiles[row * this.cols + col] !== Tile.Air;
  }

  /**
   * An open cell with rock around it, corners included: a mole can hold on
   * there. (Corners matter: where a gallery meets the shaft, the only rock
   * left near the mouth is diagonal.)
   */
  clingable(cell: number): boolean {
    const col = cell % this.cols;
    const row = (cell - col) / this.cols;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) if ((dx !== 0 || dy !== 0) && this.solidAt(col + dx, row + dy)) return true;
    }
    return false;
  }

  /**
   * Breadth-first search over the cells a mole can walk, from `from` to the
   * nearest cell where `goal` holds. Returns the cells to walk (empty when
   * `from` itself is a goal), or null.
   */
  private search(from: number, goal: (cell: number) => boolean, leap: boolean, budget = 6000): number[] | null {
    if (goal(from)) return [];
    const { cols, world } = this;
    const maxRow = Math.min(this.rows - 1, world.deepestDug + 1);
    const id = ++this.searchId;
    const q = this.queue;
    let head = 0;
    let tail = 0;
    this.seen[from] = id;
    this.prev[from] = -1;
    q[tail++] = from;
    while (head < tail && head < budget) {
      const cell = q[head++];
      const col = cell % cols;
      const row = (cell - col) / cols;
      for (let k = 0; k < 4; k++) {
        const nc = col + (k === 0 ? -1 : k === 1 ? 1 : 0);
        const nr = row + (k === 2 ? -1 : k === 3 ? 1 : 0);
        if (nc < 0 || nc >= cols || nr < 0 || nr > maxRow) continue;
        const n = nr * cols + nc;
        if (this.seen[n] === id || world.tiles[n] !== Tile.Air) continue;
        // dropping down is always possible; everything else needs a hold, unless the mole can leap
        if (k !== 3 && !leap && !this.clingable(n)) continue;
        this.seen[n] = id;
        this.prev[n] = cell;
        if (goal(n)) {
          const path: number[] = [];
          for (let c = n; c !== from; c = this.prev[c]) path.push(c);
          return path.reverse();
        }
        q[tail++] = n;
      }
    }
    return null;
  }

  /** Marks the cells that hold gems a mole may pick up. Returns whether there are any. */
  private markGems(gems: Gems): boolean {
    for (const c of this.marked) this.gemCells[c] = 0;
    this.marked.length = 0;
    for (let i = 0; i < gems.count; i++) {
      if (gems.state[i] === GemState.Flying || gems.tagged[i] || gems.age[i] < 0.6) continue;
      const col = Math.floor(gems.x[i] / TILE);
      const row = Math.floor((gems.y[i] - 2) / TILE);
      if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) continue;
      const cell = row * this.cols + col;
      if (this.gemCells[cell]) continue;
      this.gemCells[cell] = 1;
      this.marked.push(cell);
    }
    return this.marked.length > 0;
  }

  /** An ore tile next to `cell` (four directions), or -1. */
  private oreBeside(cell: number): number {
    const { cols, world } = this;
    const col = cell % cols;
    for (const n of [cell - cols, cell + cols, col > 0 ? cell - 1 : -1, col < cols - 1 ? cell + 1 : -1]) {
      if (n < 0 || n >= world.tiles.length) continue;
      const t = world.tiles[n];
      if (t !== Tile.Air && tileDef(t).ore) return n;
    }
    return -1;
  }

  /** Cell next to which a mole hands gems over to the parked cage. */
  private cageCell(lift: Lift): number {
    const row = Math.max(0, Math.floor((lift.restY(this.world) - 8) / TILE));
    return Math.min(this.rows - 1, row) * this.cols + lift.col0;
  }

  private near(a: number, b: number, d: number): boolean {
    const ac = a % this.cols;
    const bc = b % this.cols;
    return Math.abs(ac - bc) <= d && Math.abs((a - ac) / this.cols - (b - bc) / this.cols) <= d;
  }

  // ------------------------------------------------------------ the plan

  /**
   * The next gallery on a side (-1 left, +1 right): the first soft seam on
   * that side between GALLERY_MIN_BLOCK and GALLERY_MAX_BLOCK rows below the
   * last one, otherwise a plain row GALLERY_PLAIN_GAP below it. Rows that
   * are open already, or have no block of rock above them, are passed over.
   * Null until the shaft reaches the row.
   */
  plan(side: number, lift: Lift): { row: number; mouth: number } | null {
    const { world, cols } = this;
    const k = side < 0 ? 0 : 1;
    const shaft = lift.restRow(world);
    for (let guard = 0; guard < 80; guard++) {
      let row = -1;
      const own = side < 0 ? Seam.Left : Seam.Right;
      for (let r = Math.max(1, this.cut[k] + GALLERY_MIN_BLOCK); r <= this.cut[k] + GALLERY_MAX_BLOCK && r < this.rows; r++) {
        const s = seamAt(world.seed, r);
        if (s === Seam.Full || s === own) {
          row = r;
          break;
        }
      }
      if (row < 0) row = Math.max(1, this.cut[k] + GALLERY_PLAIN_GAP);
      if (row > shaft - 1) return null;
      // where the rock starts on this side of the shaft
      let c = side < 0 ? lift.col0 - 1 : lift.col0 + 2;
      while (c >= 0 && c < cols && world.tiles[row * cols + c] === Tile.Air) c += side;
      if (c < 0 || c >= cols) {
        this.cut[k] = row;
        continue;
      }
      let rigid = 0;
      for (let x = c; x >= 0 && x < cols; x += side) if (RIGID[world.tiles[(row - 1) * cols + x]]) rigid++;
      if (rigid < 3) {
        this.cut[k] = row;
        continue;
      }
      return { row, mouth: row * cols + c - side };
    }
    return null;
  }

  // ------------------------------------------------------------- update

  /** One tick. */
  update(host: CrewHost, skills: CrewSkills): void {
    this.tick++;
    this.spawn(host.lift, skills.count);
    this.charge(host);
    const { world } = this;
    for (const m of this.moles) {
      m.px = m.x;
      m.py = m.y;
      m.t += TICK_DT;
      if (m.act === MoleAct.Daze) {
        m.timer -= TICK_DT;
        if (m.timer > 0) continue;
        m.act = MoleAct.Idle;
      }
      if (world.tiles[m.cell] !== Tile.Air) {
        this.daze(m, host, true);
        continue;
      }
      if (skills.collector && skills.sack > m.sackOre.length && (this.tick + m.index) % 6 === 0) this.pickUp(m, host.gems, skills.sack);
      if (this.move(m, skills)) continue;
      // nothing to hold on to: drop
      if (!this.clingable(m.cell) && !this.solidAt(m.cell % this.cols, (m.cell - (m.cell % this.cols)) / this.cols + 1)) {
        m.path = [m.cell + this.cols];
        continue;
      }
      this.work(m, host, skills);
    }
  }

  /** Walks one tick along the path. Returns true while it is still on the way. */
  private move(m: Mole, skills: CrewSkills): boolean {
    if (m.path.length === 0) return false;
    if (this.world.tiles[m.path[0]] !== Tile.Air) {
      // the way is blocked: back to the cell it came from, then think again
      m.path = this.world.tiles[m.cell] === Tile.Air ? [m.cell] : [];
      if (m.job && m.job.kind !== 'gallery') m.job = null;
      if (m.path.length === 0) return false;
    }
    const target = m.path[0];
    const col = target % this.cols;
    const tx = col * TILE;
    const ty = ((target - col) / this.cols) * TILE;
    const dx = tx - m.x;
    const dy = ty - m.y;
    let step = skills.speed * TILE * TICK_DT;
    if (dy > 0) step *= skills.leap ? 2.5 : 1.5;
    if (dx !== 0) {
      m.facing = Math.sign(dx);
      m.act = MoleAct.Walk;
    } else {
      m.act = dy < 0 || this.clingable(target) ? MoleAct.Climb : MoleAct.Fall;
    }
    if (Math.abs(dx) + Math.abs(dy) <= step) {
      m.x = tx;
      m.y = ty;
      m.cell = target;
      m.path.shift();
      return m.path.length > 0;
    }
    m.x += Math.sign(dx) * Math.min(step, Math.abs(dx));
    m.y += Math.sign(dy) * Math.min(step, Math.abs(dy));
    return true;
  }

  private work(m: Mole, host: CrewHost, skills: CrewSkills): void {
    if (!m.job) {
      m.act = MoleAct.Idle;
      m.think -= TICK_DT;
      if (m.think > 0) return;
      m.think = 0.5 + (m.index % 3) * 0.15;
      m.job = this.pick(m, host, skills);
      return;
    }
    switch (m.job.kind) {
      case 'deliver':
        if (this.near(m.cell, this.cageCell(host.lift), 1)) {
          host.moleDeliver(m.x + 8, m.y + 12, m.sackOre, m.sackValue);
          host.moleEvent({ type: 'moleDeliver', x: m.x + 8, y: m.y + 8, count: m.sackOre.length });
          m.sackOre = [];
          m.sackValue = [];
        }
        m.job = null;
        return;
      case 'gather':
        this.pickUp(m, host.gems, skills.sack);
        m.job = null;
        return;
      case 'ore':
        this.digOre(m, m.job, host, skills);
        return;
      case 'gallery':
        this.gallery(m, m.job, host, skills);
        return;
    }
  }

  /** Looks for the most useful thing to do. */
  private pick(m: Mole, host: CrewHost, skills: CrewSkills): MoleJob | null {
    const from = m.cell;
    const leap = skills.leap;
    // a full sack, or a sack with nothing left to add: to the cage
    if (m.sackOre.length > 0 && (m.sackOre.length >= skills.sack || !this.markGems(host.gems))) {
      const cage = this.cageCell(host.lift);
      const path = this.search(from, (c) => this.near(c, cage, 1), leap);
      if (path) {
        m.path = path;
        return { kind: 'deliver' };
      }
    }
    // loose gems to carry
    if (skills.sack > m.sackOre.length && this.markGems(host.gems)) {
      const path = this.search(from, (c) => this.gemCells[c] === 1, leap, 2500);
      if (path) {
        m.path = path;
        return { kind: 'gather' };
      }
    }
    // a nose for ore
    if (skills.nose > 0 && host.random() < skills.nose) {
      let ore = -1;
      const path = this.search(
        from,
        (c) => {
          ore = this.oreBeside(c);
          return ore >= 0;
        },
        leap,
        3000,
      );
      if (path && ore >= 0) {
        m.path = path;
        return { kind: 'ore', cell: ore };
      }
    }
    // the next gallery, on a side nobody is cutting yet
    for (const side of m.index % 2 === 0 ? [-1, 1] : [1, -1]) {
      if (this.moles.some((o) => o !== m && o.job?.kind === 'gallery' && o.job.side === side)) continue;
      const plan = this.plan(side, host.lift);
      if (!plan) continue;
      const path = this.search(from, (c) => c === plan.mouth, leap);
      if (path) {
        m.path = path;
        return { kind: 'gallery', side, row: plan.row, stage: 'go', charge: -1, unsafe: 0 };
      }
    }
    return null;
  }

  private claw(skills: CrewSkills, host: CrewHost): number {
    const crit = skills.critChance > 0 && host.random() < skills.critChance;
    return skills.dps * TICK_DT * (crit ? skills.critMult : 1);
  }

  private digOre(m: Mole, job: { kind: 'ore'; cell: number }, host: CrewHost, skills: CrewSkills): void {
    const { cols, world } = this;
    const t = world.tiles[job.cell];
    const col = job.cell % cols;
    const row = (job.cell - col) / cols;
    const mc = m.cell % cols;
    // it digs straight ahead, up or down, never diagonally
    if (t === Tile.Air || !tileDef(t).ore || Math.abs(col - mc) + Math.abs(row - (m.cell - mc) / cols) !== 1) {
      m.job = null;
      return;
    }
    if (col !== m.cell % cols) m.facing = Math.sign(col - (m.cell % cols));
    m.act = MoleAct.Dig;
    m.target = job.cell;
    if (!host.moleHit(col, row, this.claw(skills, host))) return;
    m.target = -1;
    // Vein Follow: step into the hole and go on with the ore next to it
    const next = skills.veinFollow ? this.oreBeside(job.cell) : -1;
    if (next >= 0) {
      m.path = [job.cell];
      job.cell = next;
    } else {
      m.job = null;
    }
  }

  private gallery(m: Mole, job: Extract<MoleJob, { kind: 'gallery' }>, host: CrewHost, skills: CrewSkills): void {
    const { cols, world } = this;
    const col = m.cell % cols;
    const row = (m.cell - col) / cols;
    switch (job.stage) {
      case 'go':
        if (row !== job.row) {
          m.job = null;
          return;
        }
        job.stage = 'cut';
        m.checked = -1;
        return;
      case 'cut': {
        const nc = col + job.side;
        if (nc < 0 || nc >= cols || row !== job.row || world.tiles[row * cols + nc] === Tile.Wall) {
          // reached the casing without finding a keystone: the gallery is open all the same
          this.finish(job);
          m.job = null;
          return;
        }
        const next = row * cols + nc;
        if (world.tiles[next] === Tile.Air) {
          m.path = [next];
          return;
        }
        m.facing = job.side;
        if (m.checked !== next) {
          m.checked = next;
          // the tile that holds the block alone gets a charge, not claws
          const already = this.probe.analyze();
          const falls = this.probe.whatFalls(nc, row) - already;
          if (falls >= CAVE_IN_MIN_TILES) {
            let unsafe = 0;
            for (let i = 0; i < this.probe.fallCount; i++) unsafe |= 1 << (this.probe.falls[i] % cols);
            job.unsafe = unsafe;
            job.stage = 'plant';
            m.target = next;
            m.timer = PLANT_SECONDS;
            m.act = MoleAct.Plant;
            return;
          }
        }
        m.act = MoleAct.Dig;
        m.target = next;
        if (host.moleHit(nc, row, this.claw(skills, host))) {
          m.target = -1;
          m.path = [next];
        }
        return;
      }
      case 'plant': {
        m.act = MoleAct.Plant;
        m.timer -= TICK_DT;
        if (m.timer > 0) return;
        const cell = m.target;
        m.target = -1;
        this.charges.push({ cell, mole: m.index, armed: false, fuse: MOLE_CHARGE_FUSE, age: 0 });
        const cc = cell % cols;
        host.moleEvent({ type: 'molePlant', x: cc * TILE + 8, y: ((cell - cc) / cols) * TILE + 8 });
        job.charge = cell;
        job.stage = 'flee';
        const unsafe = job.unsafe;
        // out of every column that will come down; failing that, at least back to the shaft
        m.path =
          this.search(m.cell, (c) => (unsafe & (1 << (c % cols))) === 0 && this.clingable(c), skills.leap) ??
          this.search(m.cell, (c) => c % cols === host.lift.col0 || c % cols === host.lift.col0 + 1, true) ??
          [];
        return;
      }
      case 'flee': {
        const charge = this.charges.find((c) => c.cell === job.charge);
        if (charge) charge.armed = true;
        job.stage = 'wait';
        m.act = MoleAct.Idle;
        return;
      }
      case 'wait':
        m.act = MoleAct.Idle;
        if (!this.charges.some((c) => c.cell === job.charge)) {
          this.finish(job);
          m.job = null;
        }
        return;
    }
  }

  private finish(job: { side: number; row: number }): void {
    const k = job.side < 0 ? 0 : 1;
    this.cut[k] = Math.max(this.cut[k], job.row);
    this.galleries++;
  }

  /** Takes loose gems within reach into the sack. */
  private pickUp(m: Mole, gems: Gems, capacity: number): void {
    const cx = m.x + 8;
    const cy = m.y + 14;
    for (let i = gems.count - 1; i >= 0 && m.sackOre.length < capacity; i--) {
      if (gems.state[i] === GemState.Flying || gems.tagged[i] || gems.age[i] < 0.6) continue;
      if (Math.abs(gems.x[i] - cx) > REACH_PX || Math.abs(gems.y[i] - cy) > REACH_PX) continue;
      m.sackOre.push(gems.ore[i]);
      m.sackValue.push(gems.value[i]);
      gems.remove(i);
    }
  }

  /** Charges: armed ones burn down; any that waited too long pops anyway. */
  private charge(host: CrewHost): void {
    const cols = this.cols;
    for (let i = this.charges.length - 1; i >= 0; i--) {
      const c = this.charges[i];
      c.age += TICK_DT;
      if (c.armed) c.fuse -= TICK_DT;
      if (!(c.armed && c.fuse <= 0) && c.age < MOLE_CHARGE_MAX) continue;
      const col = c.cell % cols;
      const row = (c.cell - col) / cols;
      this.charges.splice(i, 1);
      if (this.world.tiles[c.cell] !== Tile.Air) host.molePop(col, row);
      host.moleEvent({ type: 'molePop', x: col * TILE + 8, y: row * TILE + 8 });
    }
  }

  /**
   * Knocks a mole out of the way: rock landed on it (`moved`: it is put in
   * the nearest open cell, looking upward first) or a blast went off near it.
   */
  daze(m: Mole, host: CrewHost, moved: boolean): void {
    const { cols, world } = this;
    if (moved) {
      const col = m.cell % cols;
      const row = (m.cell - col) / cols;
      let dest = -1;
      for (let r = row - 1; r >= Math.max(0, row - 10) && dest < 0; r--) if (world.tiles[r * cols + col] === Tile.Air) dest = r * cols + col;
      for (let d = 1; d <= 6 && dest < 0; d++) {
        for (let dy = -d; dy <= d && dest < 0; dy++) {
          for (const dx of [-d + Math.abs(dy), d - Math.abs(dy)]) {
            const c = col + dx;
            const r = row + dy;
            if (c >= 0 && c < cols && r >= 0 && r < this.rows && world.tiles[r * cols + c] === Tile.Air) {
              dest = r * cols + c;
              break;
            }
          }
        }
      }
      if (dest < 0) dest = this.spawnCell(host.lift);
      if (dest < 0) return;
      const dc = dest % cols;
      m.cell = dest;
      m.x = m.px = dc * TILE;
      m.y = m.py = ((dest - dc) / cols) * TILE;
    }
    m.path = [];
    m.target = -1;
    m.act = MoleAct.Daze;
    m.timer = MOLE_DAZE_SECONDS;
    if (m.job && !(m.job.kind === 'gallery' && (m.job.stage === 'wait' || m.job.stage === 'flee'))) m.job = null;
    if (m.job?.kind === 'gallery' && m.job.stage === 'flee') {
      // it will not get further: light the fuse where it is
      const charge = this.charges.find((c) => m.job?.kind === 'gallery' && c.cell === m.job.charge);
      if (charge) charge.armed = true;
      m.job.stage = 'wait';
    }
    host.moleEvent({ type: 'moleDaze', x: m.x + 8, y: m.y + 8 });
  }

  /** Dazes every mole within `radius` pixels of (x, y). */
  dazeNear(x: number, y: number, radius: number, host: CrewHost): void {
    for (const m of this.moles) {
      if (m.act !== MoleAct.Daze && Math.hypot(m.x + 8 - x, m.y + 8 - y) <= radius) this.daze(m, host, false);
    }
  }

  private spawnCell(lift: Lift): number {
    const { world, cols } = this;
    const r = lift.restRow(world);
    if (r >= 0) return r * cols + lift.col0 + (this.moles.length % 2);
    for (let row = 0; row <= Math.min(this.rows - 1, world.deepestDug); row++) {
      for (let c = 0; c < cols; c++) if (world.tiles[row * cols + c] === Tile.Air) return row * cols + c;
    }
    return -1;
  }

  /** Brings the number of moles up to `count`. New ones climb out at the bottom of the shaft. */
  private spawn(lift: Lift, count: number): void {
    while (this.moles.length < count) {
      const cell = this.spawnCell(lift);
      if (cell < 0) return;
      const col = cell % this.cols;
      const index = this.moles.length;
      this.moles.push({
        index,
        cell,
        x: col * TILE,
        y: ((cell - col) / this.cols) * TILE,
        px: col * TILE,
        py: ((cell - col) / this.cols) * TILE,
        facing: index % 2 === 0 ? -1 : 1,
        act: MoleAct.Idle,
        job: null,
        path: [],
        target: -1,
        checked: -1,
        timer: 0,
        think: 0.3 + index * 0.25,
        sackOre: [],
        sackValue: [],
        t: index * 0.37,
      });
    }
  }
}
