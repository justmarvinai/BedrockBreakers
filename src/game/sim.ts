import { BIOME_COUNT, CLICK_MIN_INTERVAL, METERS_PER_TILE, TICK_DT, TILE } from '../config';
import type { MatId } from '../art/materials';
import { mulberry32 } from '../engine/rng';
import {
  FLAG_EVERY_M,
  GEMS_PER_COMMON,
  GEMS_PER_RARE,
  SWEEP_RADIUS,
  cageCapacity,
  flagReward,
  holdRate,
  liftSpeed,
  magnetTiles,
  oreTileValue,
  oreValueMult,
  pickPower,
  pickReach,
} from './balance';
import { biomeIndexForRow } from './biomes';
import { digTargets, type DigTarget } from './digging';
import { GemState, Gems } from './gems';
import { Lift } from './lift';
import { oreDef, type OreId } from './ores';
import { costOf, freshLevels, upgradeDef, type Levels, type UpgradeId } from './shop';
import { tileDef } from './tiles';
import { World } from './world';

/** What the player did this tick. The simulation knows nothing about mice or screens. */
export interface SimInput {
  /** Pointer in world pixels while it is over the shaft, otherwise null. */
  pointer: { x: number; y: number } | null;
  /** The button went down this tick / is held. */
  pressed: boolean;
  down: boolean;
  /** Upgrade lines the player asked to buy this tick. */
  buy: readonly UpgradeId[];
}

/** Things that happened during a step, for effects, sound and the interface. */
export type SimEvent =
  | { type: 'hit'; col: number; row: number; x: number; y: number; mat: MatId }
  | { type: 'break'; col: number; row: number; x: number; y: number; mat: MatId; ore: OreId }
  | { type: 'gem'; ore: OreId; streak: number }
  | { type: 'depart' }
  | { type: 'dock' }
  | { type: 'sale'; amount: number; gems: number }
  | { type: 'buy'; id: UpgradeId; level: number }
  | { type: 'denied'; id: UpgradeId }
  | { type: 'flag'; depth: number; reward: number };

const FLY_ACCEL = 1100;
const FLY_MAX = 560;
/** Gems nobody collected are tagged by themselves after this long, so nothing is ever lost. */
const AUTO_TAG_SECONDS = 60;

/**
 * The game's rules, with no rendering, input devices, audio or clock:
 * `step()` advances exactly one tick from a SimInput and leaves a list of
 * events behind. The game, the unit tests and (later) the balance simulator
 * all drive this same class.
 */
export class Sim {
  readonly world: World;
  readonly gems = new Gems();
  readonly lift: Lift;
  cash = 0;
  /** Lifetime cash earned from sales and rewards. */
  earned = 0;
  levels: Levels = freshLevels();
  ticks = 0;
  /** Depth in meters of the next flag to reach. */
  nextFlag = FLAG_EVERY_M;
  /** Cell under the pointer and the tiles the next hit would damage. */
  hover: { col: number; row: number } | null = null;
  targets: DigTarget[] = [];
  /** Seconds since the pick last struck (drives the swing animation). */
  sinceSwing = 9;
  readonly events: SimEvent[] = [];
  /** Debug-only damage multiplier (`?debug`). */
  cheatPower = 1;

  // derived from upgrade levels, refreshed by recompute()
  power = 1;
  reach = 0;
  rate = 6;
  liftPxPerSec = 96;
  capacity = 8;
  magnetPx = 64;
  readonly oreMult = new Array<number>(BIOME_COUNT).fill(1);

  private digging = false;
  private holdTimer = 0;
  private clickCooldown = 0;
  private streak = 0;
  private streakTimer = 0;
  private readonly random: () => number;

  constructor(seed: number, world?: World) {
    this.world = world ?? new World(seed);
    this.lift = new Lift(this.world.cols);
    this.random = mulberry32(this.world.seed ^ 0x5bd1e995);
    this.recompute();
  }

  /** Refreshes the derived stats after levels changed. */
  recompute(): void {
    const l = this.levels;
    this.power = pickPower(l.pickPower);
    this.reach = pickReach(l.reach);
    this.rate = holdRate(l.swingSpeed);
    this.liftPxPerSec = liftSpeed(l.winch) * TILE;
    this.capacity = cageCapacity(l.cageSize);
    this.magnetPx = magnetTiles(l.magnet) * TILE;
    this.oreMult.fill(1);
    this.oreMult[0] = oreValueMult(l.valueTopsoil);
    // biomes below Stone borrow its ore for now, and its value line with it
    for (let b = 1; b < BIOME_COUNT; b++) this.oreMult[b] = oreValueMult(l.valueStone);
  }

  /** Depth of the dig front in meters. */
  get depth(): number {
    return (this.world.deepestDug + 1) * METERS_PER_TILE;
  }

  unlocked(id: UpgradeId): boolean {
    const u = upgradeDef(id).unlock;
    if (u.kind === 'firstSale') return this.earned > 0;
    if (u.kind === 'depth') return this.depth >= u.meters;
    return true;
  }

  cost(id: UpgradeId): number {
    return costOf(id, this.levels[id]);
  }

  maxed(id: UpgradeId): boolean {
    return this.levels[id] >= upgradeDef(id).maxLevel;
  }

  canBuy(id: UpgradeId): boolean {
    // gem values are fractions of a tile's worth; do not let a rounding error block a purchase
    return this.unlocked(id) && !this.maxed(id) && this.cash + 1e-6 >= this.cost(id);
  }

  private buy(id: UpgradeId): void {
    if (!this.canBuy(id)) {
      this.events.push({ type: 'denied', id });
      return;
    }
    this.cash = Math.max(0, this.cash - this.cost(id));
    this.levels[id]++;
    this.recompute();
    this.events.push({ type: 'buy', id, level: this.levels[id] });
  }

  private pay(amount: number): void {
    this.cash += amount;
    this.earned += amount;
  }

  /** Advances the game by one tick (1/60 s). */
  step(input: SimInput): void {
    this.events.length = 0;
    this.ticks++;
    this.sinceSwing += TICK_DT;
    for (const id of input.buy) this.buy(id);
    this.dig(input);
    this.updateGems(input.pointer);
    const e = this.lift.update(this.world, this.liftPxPerSec, this.capacity);
    if (e) {
      if (e.type === 'sale') this.pay(e.amount);
      this.events.push(e);
    }
    while (this.depth >= this.nextFlag) {
      const reward = flagReward(this.nextFlag);
      this.pay(reward);
      this.events.push({ type: 'flag', depth: this.nextFlag, reward });
      this.nextFlag += FLAG_EVERY_M;
    }
  }

  // ------------------------------------------------------------ digging

  private dig(input: SimInput): void {
    const p = input.pointer;
    if (p) {
      const col = Math.floor(p.x / TILE);
      const row = Math.floor(p.y / TILE);
      this.hover = { col, row };
      this.targets = digTargets(this.world, col, row, this.reach);
    } else {
      this.hover = null;
      this.targets = [];
    }

    // click = instant hit, hold = repeated hits
    this.clickCooldown -= TICK_DT;
    if (input.pressed) this.digging = p !== null;
    if (!input.down && !input.pressed) this.digging = false;
    if (!this.digging || !p) {
      this.holdTimer = 0;
      return;
    }
    if (input.pressed) {
      if (this.clickCooldown <= 0) {
        this.swing(p);
        this.clickCooldown = CLICK_MIN_INTERVAL;
      }
      this.holdTimer = 0;
      return;
    }
    this.holdTimer += TICK_DT;
    const period = 1 / this.rate;
    if (this.holdTimer >= period) {
      this.holdTimer -= period;
      this.swing(p);
    }
  }

  /** One pick hit on the current targets. */
  private swing(p: { x: number; y: number }): void {
    if (this.targets.length === 0 || !this.hover) return;
    this.sinceSwing = 0;
    for (const t of this.targets) {
      const def = tileDef(this.world.tileAt(t.col, t.row));
      const res = this.world.damage(t.col, t.row, this.power * this.cheatPower * t.power);
      if (!res.hit) continue;
      const cx = t.col * TILE + TILE / 2;
      const cy = t.row * TILE + TILE / 2;
      if (res.broken) {
        this.events.push({ type: 'break', col: t.col, row: t.row, x: cx, y: cy, mat: def.material, ore: def.ore });
        if (def.ore) this.spill(def.ore, t.col, t.row);
      } else {
        // sparks fly from where the pick actually landed
        const center = t.col === this.hover.col && t.row === this.hover.row;
        this.events.push({ type: 'hit', col: t.col, row: t.row, x: center ? p.x : cx, y: center ? p.y : cy, mat: def.material });
      }
    }
  }

  /** An ore tile bursts into gems. */
  private spill(ore: OreId, col: number, row: number): void {
    const def = oreDef(ore);
    const count = def.rare ? GEMS_PER_RARE : GEMS_PER_COMMON;
    const total = oreTileValue(def.value, def.biome, row) * this.oreMult[biomeIndexForRow(row)];
    for (let i = 0; i < count; i++) {
      const x = col * TILE + 4 + this.random() * 8;
      const y = row * TILE + 5 + this.random() * 6;
      const vx = (this.random() - 0.5) * 150;
      const vy = -70 - this.random() * 120;
      if (this.gems.spawn(x, y, vx, vy, ore, total / count, Math.floor(this.random() * 2)) < 0) {
        // pool full: bank the oldest loose gem to make room
        const old = this.gems.oldestIdle();
        if (old >= 0) {
          this.pay(this.gems.value[old]);
          this.gems.remove(old);
          this.gems.spawn(x, y, vx, vy, ore, total / count, 0);
        } else {
          this.pay(total / count);
        }
      }
    }
  }

  // --------------------------------------------------------------- gems

  private updateGems(pointer: { x: number; y: number } | null): void {
    const g = this.gems;
    const lift = this.lift;
    g.physics(this.world);
    if (this.streakTimer > 0) this.streakTimer -= TICK_DT;

    const cageX = lift.centerX;
    const cageY = lift.y - 9;
    const magnetY = lift.restY(this.world) - 9;
    const m2 = this.magnetPx * this.magnetPx;
    const s2 = SWEEP_RADIUS * SWEEP_RADIUS;

    for (let i = 0; i < g.count; i++) {
      if (g.state[i] === GemState.Flying) {
        g.px[i] = g.x[i];
        g.py[i] = g.y[i];
        const dx = cageX - g.x[i];
        const dy = cageY - g.y[i];
        const dist = Math.hypot(dx, dy);
        // vx doubles as the current flight speed
        g.vx[i] = Math.min(FLY_MAX, g.vx[i] + FLY_ACCEL * TICK_DT);
        const move = g.vx[i] * TICK_DT;
        if (dist <= Math.max(7, move)) {
          this.streak = this.streakTimer > 0 ? this.streak + 1 : 0;
          this.streakTimer = 0.45;
          lift.receive(g.value[i]);
          this.events.push({ type: 'gem', ore: g.ore[i], streak: this.streak });
          g.remove(i);
          i--;
          continue;
        }
        g.x[i] += (dx / dist) * move;
        g.y[i] += (dy / dist) * move;
        continue;
      }

      if (!g.tagged[i]) {
        const mx = g.x[i] - cageX;
        const my = g.y[i] - magnetY;
        let tag = mx * mx + my * my <= m2 || g.age[i] > AUTO_TAG_SECONDS;
        if (!tag && pointer) {
          const sx = g.x[i] - pointer.x;
          const sy = g.y[i] - pointer.y;
          tag = sx * sx + sy * sy <= s2;
        }
        if (tag) g.tagged[i] = 1;
      }
      // a gem has to have left the rock before it is pulled in, or the burst is never seen
      if (g.tagged[i] && g.age[i] > 0.28 && lift.accepting && lift.load + lift.reserved < this.capacity) {
        g.state[i] = GemState.Flying;
        g.vx[i] = 90;
        lift.reserved++;
      }
    }
  }
}
