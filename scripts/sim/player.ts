import { TILE, WORLD_COLS } from '../../src/config';
import { RUNE_LOCK_COLS } from '../../src/game/balance';
import { FLOOR_IDS, type FloorId } from '../../src/game/factory';
import { DRONE_JOBS, type DroneJob } from '../../src/game/drones';
import { GROUPS, UPGRADES, offered, upgradeDef, type UpgradeGroup, type UpgradeId } from '../../src/game/shop';
import type { BuyOrder, Sim, SimInput } from '../../src/game/sim';
import { SlabRule } from '../../src/game/slabs';
import { Tile, tileDef } from '../../src/game/tiles';
import { TREE, canTake, type NodeId } from '../../src/game/tree';
import { BLUEPRINTS, canBuild, type BlueprintId } from '../../src/game/workshop';
import { HEART_CELLS, Seam, seamAt, slabTopRow } from '../../src/game/worldgen';

/**
 * Who plays: `bot` is the upper bound (the pick never rests, every purchase
 * the moment it can be paid, abilities on cooldown); `player` is a model of
 * an attentive person (digs in stretches, pauses to shop and look, needs a
 * moment to aim at the next tile, uses abilities now and then, chooses
 * cards at random); `idle` never swings the pick or uses an ability and
 * only shops now and then. The targets in docs/BALANCE.md are for people: they are checked
 * against `player`, and `bot` shows how far a perfect hand gets.
 *
 * Two variants of `player` look for a dominant strategy: `digger` never
 * cuts along the seams to bring rock down, `hands` buys no machines (rig,
 * moles, dynamite). Neither should beat the whole game.
 *
 * `afk` plays nearly hands-free (update 1): it never digs, and checks in
 * every 10-15 minutes to set the automation up (the Workshop's Automation
 * blueprints first, the Auto-Buyer on every group, the drones' jobs) and
 * to spend what the automation does not.
 */
export type ProfileName = 'bot' | 'player' | 'idle' | 'digger' | 'hands' | 'afk';

export interface Profile {
  readonly name: ProfileName;
  readonly digs: boolean;
  /** A stretch of digging lasts between these many seconds, then a pause between those (seconds). */
  readonly digSeconds: readonly [number, number];
  readonly pauseSeconds: readonly [number, number];
  /**
   * Seconds to move the pointer to a tile four or more tiles away once one
   * breaks; a nearer one takes its share of that (the button stays held,
   * so a drag along the rock costs little).
   */
  readonly aimSeconds: number;
  /** Looks at the shop, Workshop, factory and cards at least this often while digging (seconds); and at every pause. */
  readonly lookSeconds: readonly [number, number];
  /**
   * At a look the cheapest level is bought again and again while the cash
   * lasts (with the shop's x10, x100 and Max buttons that is a few clicks).
   * The bot buys one level a tick instead.
   */
  readonly spendAll: boolean;
  /** Dynamite, Overdrive and the Workshop abilities: checked this often (seconds; 0 = every tick). */
  readonly abilitySeconds: number;
  /** Cuts along the soft seams to bring the rock down. */
  readonly caver: boolean;
  /** Shop groups it never buys from. */
  readonly skips: readonly UpgradeGroup[];
  /** Perk cards, Shift cards and tree nodes at random (otherwise the first card and the cheapest node). */
  readonly randomChoices: boolean;
  /** Sets the automation up at its looks: Automation blueprints first, the Auto-Buyer on every group. */
  readonly automates?: boolean;
}

const NEVER: readonly [number, number] = [Infinity, Infinity];

const PERSON: Profile = {
  name: 'player',
  digs: true,
  digSeconds: [25, 75],
  pauseSeconds: [6, 20],
  aimSeconds: 0.35,
  lookSeconds: [20, 45],
  spendAll: true,
  abilitySeconds: 8,
  caver: true,
  skips: [],
  randomChoices: true,
};

export const PROFILES: Readonly<Record<ProfileName, Profile>> = {
  bot: {
    name: 'bot',
    digs: true,
    digSeconds: NEVER,
    pauseSeconds: [0, 0],
    aimSeconds: 0,
    lookSeconds: [0, 0],
    spendAll: false,
    abilitySeconds: 0,
    caver: true,
    skips: [],
    randomChoices: false,
  },
  player: PERSON,
  digger: { ...PERSON, name: 'digger', caver: false },
  hands: { ...PERSON, name: 'hands', skips: ['drills', 'crew', 'explosives'] },
  idle: {
    name: 'idle',
    digs: false,
    digSeconds: [0, 0],
    pauseSeconds: NEVER,
    aimSeconds: 0,
    lookSeconds: [60, 120],
    spendAll: true,
    abilitySeconds: Infinity,
    caver: false,
    // (it buys the pick's lines too: the machines work with the pick's technology)
    skips: [],
    randomChoices: true,
  },
  afk: {
    name: 'afk',
    digs: false,
    digSeconds: [0, 0],
    pauseSeconds: NEVER,
    aimSeconds: 0,
    lookSeconds: [600, 900],
    spendAll: true,
    abilitySeconds: Infinity,
    caver: false,
    skips: [],
    randomChoices: true,
    automates: true,
  },
};

/**
 * How a scripted player hands out the swarm's jobs: about a quarter of the
 * drones as Sappers and a quarter as Haulers, one Breaker in five; the rest
 * mine.
 */
export function wantedJobs(drones: number): Record<DroneJob, number> {
  const sapper = Math.floor(drones / 4);
  const hauler = Math.floor(drones / 4);
  const breaker = Math.min(drones - sapper - hauler, Math.floor(drones / 5));
  return { sapper, hauler, breaker };
}

/** A small seeded random source: the player's own choices replay exactly for a seed. */
export function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Cell = readonly [number, number];

const TICK_HZ = 60;
const MID = WORLD_COLS / 2 - 0.5;
/** Once the dig is this deep, the Heart's chamber is open and the Heart is the target. */
const HEART_FIGHT_ROW = 702;

/** The Heart's chamber is open and the Heart still beats. */
function atHeart(sim: Sim): boolean {
  return sim.heart.alive && sim.world.deepestDug >= HEART_FIGHT_ROW;
}

/** A boss fight is on: the dig has come down to the first whole slab, or to the Heart. */
export function atBoss(sim: Sim): boolean {
  const b = sim.slabs.current;
  return atHeart(sim) || (b >= 0 && sim.world.deepestDug >= slabTopRow(b) - 1);
}

/**
 * One player at the controls of one Sim: `input()` is what it does this
 * tick. It plays through `SimInput` only, like the interface does.
 */
export class Player {
  private target: Cell | null = null;
  /** Ticks left of the current stretch of digging (or of the pause when `resting`). */
  private stretch = 0;
  private resting = false;
  private aimLeft = 0;
  private lookIn = 0;
  private abilityIn = 0;
  private wantPress = true;
  private readonly cutLeft = new Map<number, number>();
  private readonly cutRight = new Map<number, number>();
  /** Shards are waiting to be spent on the tree (a new run after a Shift). */
  private spendShards = false;
  /** Things to do one a tick (an Auto-Buyer switch, a drone's job): a look can ask for several. */
  private readonly queue: Partial<SimInput>[] = [];
  private readonly rnd: () => number;

  constructor(
    readonly profile: Profile,
    seed: number,
  ) {
    this.rnd = random(seed * 7919 + profile.name.length);
    this.stretch = this.span(profile.digSeconds);
  }

  private span(range: readonly [number, number]): number {
    if (!Number.isFinite(range[0])) return Number.MAX_SAFE_INTEGER;
    return Math.round((range[0] + (range[1] - range[0]) * this.rnd()) * TICK_HZ);
  }

  /** A new run (after a Shift): a fresh dig, and the shards to spend first. */
  newRun(): void {
    this.target = null;
    this.cutLeft.clear();
    this.cutRight.clear();
    this.spendShards = true;
    this.lookIn = 0;
    this.wantPress = true;
  }

  /** What the player does this tick. */
  input(sim: Sim, tick: number): SimInput {
    const p = this.profile;
    const input: SimInput = { pointer: null, pressed: false, down: false, buy: [] };
    // a new run opens on the tree: one node a tick until nothing more can be taken
    if (this.spendShards) {
      const node = this.node(sim);
      if (node) input.treeNode = node;
      else this.spendShards = false;
    }
    // stretches of digging and pauses (the pauses are where a person shops and looks around)
    let look = false;
    if (p.digs) {
      if (--this.stretch <= 0) {
        this.resting = !this.resting;
        this.stretch = this.span(this.resting ? p.pauseSeconds : p.digSeconds);
        if (this.resting) look = true;
        else this.wantPress = true;
      }
      // nobody looks away from a boss: a pause lets the Heart heal and the Granite Shelf regrow (it still shops now and then)
      if (this.resting && atBoss(sim)) {
        this.resting = false;
        this.stretch = this.span(p.digSeconds);
        this.wantPress = true;
      }
    }
    if (--this.lookIn <= 0) {
      look = true;
    }
    if (look) {
      this.lookIn = Math.max(1, this.span(p.lookSeconds));
      this.shop(sim, input);
      this.organize(sim);
    }
    const next = this.queue.shift();
    if (next) Object.assign(input, next);
    if (Number.isFinite(p.abilitySeconds) && --this.abilityIn <= 0) {
      this.abilityIn = Math.max(1, Math.round(p.abilitySeconds * TICK_HZ));
      this.abilities(sim, input);
    }
    if (p.digs && !this.resting) this.dig(sim, input, tick);
    return input;
  }

  // ------------------------------------------------------------ digging

  private dig(sim: Sim, input: SimInput, tick: number): void {
    const sealed = sim.slabs.current >= 0 && sim.slabs.rule(sim.slabs.current) === SlabRule.Sealed && sim.slabs.locksLeft(sim.slabs.current) > 0;
    if (sealed || !this.valid(sim, this.target)) {
      const was = this.target;
      this.target = this.choose(sim);
      // a person needs a moment to put the pointer on the next tile: longer the farther it is
      const t = this.target;
      if (was && t && this.profile.aimSeconds > 0) {
        const dist = Math.max(Math.abs(t[0] - was[0]), Math.abs(t[1] - was[1]));
        this.aimLeft = Math.round(this.profile.aimSeconds * TICK_HZ * Math.min(1, dist / 4));
      }
    }
    if (this.aimLeft > 0) {
      // (the button stays down while the pointer moves; nothing is under it yet)
      this.aimLeft--;
      input.down = true;
      return;
    }
    const t = this.target;
    if (!t) return;
    input.pointer = { x: t[0] * TILE + 8, y: t[1] * TILE + 8 };
    input.down = true;
    // a press now and then (digging starts on a press edge); the bot re-presses every 10 s like before
    input.pressed = this.wantPress || tick % 600 === 0;
    this.wantPress = false;
    // while the pick works the player keeps an eye on the cards
    if (sim.perks.offers.length > 0 && tick % 120 === 0) input.perk = this.pick(3);
  }

  private valid(sim: Sim, t: Cell | null): boolean {
    return t !== null && sim.world.isSolid(t[0], t[1]) && (sim.world.isExposed(t[0], t[1]) || t[1] === 0);
  }

  /**
   * The next tile: the Heart once its chamber is open; a sealed slab's rune
   * locks; ore near the dig front; the soft seams toward the walls (to drop
   * the rock between them); then straight down the middle.
   */
  private choose(sim: Sim): Cell | null {
    const w = sim.world;
    if (atHeart(sim)) {
      for (const [c, r] of HEART_CELLS) if (w.isExposed(c, r)) return [c, r];
    }
    const front = Math.max(0, w.deepestDug);
    const sb = sim.slabs.current;
    if (sb >= 0 && sim.slabs.rule(sb) === SlabRule.Sealed && sim.slabs.locksLeft(sb) > 0 && front >= slabTopRow(sb) - 1) {
      const top = slabTopRow(sb);
      for (const L of RUNE_LOCK_COLS) {
        if (w.tileAt(L, top) !== Tile.RuneLock) continue;
        if (w.isExposed(L, top)) return [L, top];
        const dir = L < MID ? -1 : 1;
        const from = dir < 0 ? Math.floor(MID) - 1 : Math.ceil(MID) + 1;
        for (let c = from; dir < 0 ? c >= L : c <= L; c += dir) {
          if (w.isSolid(c, top - 1) && w.isExposed(c, top - 1)) return [c, top - 1];
        }
      }
    }
    const caver = this.profile.caver;
    const half = Math.floor(w.cols / 2);
    for (let r = Math.max(0, front - 14); r <= front + 1; r++) {
      for (let k = 0; k < half; k++) {
        for (const c of [half - 1 - k, half + k]) {
          if (c < 0 || c >= w.cols) continue;
          if (tileDef(w.tileAt(c, r)).ore && w.isExposed(c, r) && (caver || Math.abs(c - MID) < 6)) return [c, r];
        }
      }
    }
    if (caver) {
      const seed = w.seed;
      for (let r = 1; r < front; r++) {
        const kind = seamAt(seed, r);
        if (kind === Seam.None) continue;
        if (kind !== Seam.Right) {
          let c = this.cutLeft.get(r) ?? half - 3;
          while (c >= 0 && w.isOpen(c, r)) c--;
          this.cutLeft.set(r, c);
          if (c >= 0 && !this.cutLeft.has(-r - 1)) {
            if (c === 0) this.cutLeft.set(-r - 1, 1);
            if (w.isExposed(c, r)) return [c, r];
          }
        }
        if (kind !== Seam.Left) {
          let c = this.cutRight.get(r) ?? half + 2;
          while (c < w.cols && w.isOpen(c, r)) c++;
          this.cutRight.set(r, c);
          if (c < w.cols && !this.cutRight.has(-r - 1)) {
            if (c === w.cols - 1) this.cutRight.set(-r - 1, 1);
            if (w.isExposed(c, r)) return [c, r];
          }
        }
      }
    }
    for (let r = 0; r <= front + 1; r++) {
      for (const c of [half - 1, half, half - 2, half + 1]) if (w.isSolid(c, r) && (w.isExposed(c, r) || r === 0)) return [c, r];
    }
    return null;
  }

  // ------------------------------------------------------------ shopping

  /**
   * One look at everything there is to spend on: the shop, the Workshop, the
   * factory, the perk cards. The shop: the cheapest level, again and again
   * while the cash lasts (the bot: one level a tick).
   */
  private shop(sim: Sim, input: SimInput): void {
    let cash = sim.cash;
    const seen = new Map<UpgradeId, number>();
    for (let guard = 0; guard < 5000; guard++) {
      const id = this.cheapest(sim, cash, seen);
      if (!id) break;
      cash -= sim.cost(id) * Math.pow(1.15, seen.get(id) ?? 0);
      seen.set(id, (seen.get(id) ?? 0) + 1);
      if (!this.profile.spendAll) break;
    }
    const buy: BuyOrder[] = [...seen].map(([id, count]) => ({ id, count }));
    input.buy = buy;
    input.blueprint = this.blueprint(sim);
    input.floor = this.floor(sim);
    if (sim.perks.offers.length > 0) input.perk = this.pick(3);
  }

  /**
   * At a look: the drones' jobs toward `wantedJobs`, and for a player who
   * automates, the Auto-Buyer switched on for every group it can buy in.
   */
  private organize(sim: Sim): void {
    this.queue.length = 0;
    const want = wantedJobs(sim.drones.list.length);
    for (const job of DRONE_JOBS) {
      const have = sim.drones.jobs[job];
      for (let k = have; k > want[job]; k--) this.queue.push({ droneJob: { job, delta: -1 } });
    }
    for (const job of DRONE_JOBS) {
      const have = sim.drones.jobs[job];
      for (let k = have; k < want[job]; k++) this.queue.push({ droneJob: { job, delta: 1 } });
    }
    if (this.profile.automates && sim.blueprints.has('autoBuyer')) {
      for (const g of GROUPS) if (!sim.autoBuy.has(g.id)) this.queue.push({ autoBuy: g.id });
    }
  }

  /** The cheapest line it can pay for; a new machine first (machines are the news of the game). */
  private cheapest(sim: Sim, cash: number, seen: ReadonlyMap<UpgradeId, number>): UpgradeId | null {
    const price = (id: UpgradeId): number => sim.cost(id) * Math.pow(1.15, seen.get(id) ?? 0);
    const can = (id: UpgradeId): boolean => sim.canBuy(id) && price(id) <= cash;
    const skips = this.profile.skips;
    for (const id of ['drillPower', 'headcount', 'powder'] as const) {
      if (sim.levels[id] === 0 && !seen.has(id) && can(id) && !skips.includes(upgradeDef(id).group)) return id;
    }
    let best: UpgradeId | null = null;
    for (const u of UPGRADES) {
      if (!offered(u) || !can(u.id) || skips.includes(u.group)) continue;
      if (!best || price(u.id) < price(best)) best = u.id;
    }
    return best;
  }

  /** A node of the Tectonic Tree: the cheapest for the bot, any that can be taken for a person. */
  private node(sim: Sim): NodeId | null {
    const lg = sim.legacy;
    const open = TREE.filter((n) => canTake(n.id, lg.tree, lg.shards));
    if (open.length === 0) return null;
    if (this.profile.randomChoices) return open[Math.floor(this.rnd() * open.length)].id;
    open.sort((a, b) => a.cost - b.cost);
    return open[0].id;
  }

  /** The next pick as soon as there are the cores for it; then the cheapest other blueprint. Who automates builds the Automation group first. */
  private blueprint(sim: Sim): BlueprintId | null {
    const open = BLUEPRINTS.filter((b) => canBuild(b.id, sim.blueprints) && sim.cores >= b.cost);
    if (this.profile.automates) {
      const auto = BLUEPRINTS.find((b) => b.group === 'automation' && !sim.blueprints.has(b.id));
      if (auto) return sim.cores >= auto.cost ? auto.id : null;
    }
    const pick = open.find((b) => b.group === 'picks');
    if (pick) return pick.id;
    // a pick that is not affordable yet is saved for
    if (BLUEPRINTS.some((b) => b.group === 'picks' && canBuild(b.id, sim.blueprints))) return null;
    open.sort((a, b) => a.cost - b.cost);
    return open[0]?.id ?? null;
  }

  private floor(sim: Sim): FloorId | null {
    let best: FloorId | null = null;
    let bestCost = Infinity;
    for (const id of FLOOR_IDS) {
      if (!sim.factory.canBuy(id, sim.depth, sim.cash)) continue;
      const c = sim.factory.cost(id);
      const cost = c.cash > 0 ? 0 : c.ingots;
      if (cost < bestCost) {
        bestCost = cost;
        best = id;
      }
    }
    return best;
  }

  /** One of `n` choices: the first for the bot, any for a person. */
  pick(n: number): number {
    return this.profile.randomChoices ? Math.floor(this.rnd() * n) : 0;
  }

  // ------------------------------------------------------------ abilities

  private abilities(sim: Sim, input: SimInput): void {
    if (!this.profile.digs) return;
    const w = sim.world;
    const front = Math.max(0, w.deepestDug);
    // aimed at the middle of the dig front (the bot's target when it has one)
    const t = this.target ?? [Math.floor(w.cols / 2), front];
    const at = { x: t[0] * TILE + 8, y: t[1] * TILE + 8 };
    if (sim.hasDynamite && sim.explosives.ready) input.throwAt = at;
    if (sim.drill.installed && sim.drill.cooldown === 0) input.overdrive = true;
    if (sim.blueprints.has('pillarCharges') && sim.cooldowns.pillar <= 0) input.pillarAt = at;
    if (sim.blueprints.has('seismicHammer') && sim.cooldowns.hammer <= 0) input.hammer = true;
  }
}
