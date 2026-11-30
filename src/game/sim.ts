import { BIOME_COUNT, CLICK_MIN_INTERVAL, METERS_PER_TILE, TICK_DT, TILE } from '../config';
import type { MatId } from '../art/materials';
import { mulberry32 } from '../engine/rng';
import {
  CAVE_IN_BOUNTY,
  CHAIN_MULT,
  FLAG_EVERY_M,
  GEMS_PER_COMMON,
  GEMS_PER_RARE,
  QUAKE_CHAIN_BONUS,
  QUAKE_CRACKS,
  QUAKE_CRACK_DAMAGE,
  QUAKE_CRACK_TICKS,
  QUAKE_SECONDS,
  QUAKE_TILES,
  QUAKE_VALUE,
  SWEEP_RADIUS,
  aftershockRadius,
  cageCapacity,
  chainWindow,
  collapsePower,
  flagReward,
  gravityDividend,
  holdRate,
  liftSpeed,
  looseGround,
  magnetTiles,
  oreTileValue,
  oreValueMult,
  pickPower,
  pickReach,
  stressSense,
} from './balance';
import { biomeIndexForRow } from './biomes';
import { Collapse, type CaveIn, type CollapseHost } from './collapse';
import { digTargets, type DigTarget } from './digging';
import { GemState, Gems } from './gems';
import { Lift } from './lift';
import { oreDef, type OreId } from './ores';
import { costOf, freshLevels, upgradeDef, type Levels, type UpgradeId } from './shop';
import { tileDef, type TileId } from './tiles';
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

/** What destroyed a tile. */
export type BreakCause = 'pick' | 'shatter' | 'impact' | 'quake';

/** Things that happened during a step, for effects, sound and the interface. */
export type SimEvent =
  | { type: 'hit'; col: number; row: number; x: number; y: number; mat: MatId }
  | { type: 'break'; col: number; row: number; x: number; y: number; mat: MatId; ore: OreId; by: BreakCause }
  | { type: 'gem'; ore: OreId; streak: number }
  | { type: 'depart' }
  | { type: 'dock' }
  | { type: 'sale'; amount: number; gems: number }
  | { type: 'buy'; id: UpgradeId; level: number }
  | { type: 'denied'; id: UpgradeId }
  | { type: 'flag'; depth: number; reward: number }
  /** Rock lost its support and trembles; (x, y) is the middle of it. */
  | { type: 'tremble'; tiles: number; x: number; y: number }
  /** The rock let go. `bounty`: cash paid for it on the spot (0 for a crumble). */
  | ({ type: 'cavein'; bounty: number } & CaveIn)
  /** Falling rock came down in one column. (x, y): the middle of the ground it hit. */
  | { type: 'impact'; col: number; row: number; x: number; y: number; energy: number; count: number; shattered: number; mat: MatId }
  | { type: 'quake'; on: boolean };

/** Records for the journal. */
export interface Stats {
  caveIns: number;
  tilesFallen: number;
  shattered: number;
  biggestTiles: number;
  biggestMagnitude: number;
  /** Most cave-ins in one chain. */
  bestChain: number;
  quakes: number;
}

export function freshStats(): Stats {
  return { caveIns: 0, tilesFallen: 0, shattered: 0, biggestTiles: 0, biggestMagnitude: 0, bestChain: 0, quakes: 0 };
}

const FLY_ACCEL = 1100;
const FLY_MAX = 560;
/** Gems nobody collected are tagged by themselves after this long, so nothing is ever lost. */
const AUTO_TAG_SECONDS = 60;
const QUAKE_TICKS = Math.round(QUAKE_SECONDS / TICK_DT);
/** Rows above the dig front in which a quake cracks tiles. */
const QUAKE_BAND = 18;

/**
 * The game's rules, with no rendering, input devices, audio or clock:
 * `step()` advances exactly one tick from a SimInput and leaves a list of
 * events behind. The game, the unit tests and (later) the balance simulator
 * all drive this same class.
 */
export class Sim implements CollapseHost {
  readonly world: World;
  readonly gems = new Gems();
  readonly lift: Lift;
  readonly collapse: Collapse;
  cash = 0;
  /** Lifetime cash earned from sales and rewards. */
  earned = 0;
  levels: Levels = freshLevels();
  stats: Stats = freshStats();
  ticks = 0;
  /** Depth in meters of the next flag to reach. */
  nextFlag = FLAG_EVERY_M;
  /** How far the first-cave-in tutorial has got (0 = not started; see ui/tutorial.ts). */
  tutorial = 0;
  /** Cell under the pointer and the tiles the next hit would damage. */
  hover: { col: number; row: number } | null = null;
  targets: DigTarget[] = [];
  /**
   * What would come down if the hovered tile were removed: how many tiles
   * and their total HP. The cells are in `collapse.support.fallMask`.
   */
  readonly preview = { tiles: 0, mass: 0 };
  /** Seconds since the pick last struck (drives the swing animation). */
  sinceSwing = 9;
  readonly events: SimEvent[] = [];
  /** Debug-only damage multiplier (`?debug`). */
  cheatPower = 1;
  /** Seismograph charge, 0..1. Full means a quake. */
  seismo = 0;
  /** Ticks of quake left (0 = calm). */
  quakeTicks = 0;

  // derived from upgrade levels, refreshed by recompute()
  power = 1;
  reach = 0;
  rate = 6;
  liftPxPerSec = 96;
  capacity = 8;
  magnetPx = 64;
  readonly oreMult = new Array<number>(BIOME_COUNT).fill(1);
  collapsePower = 0.8;
  aftershock = 0;
  chainTicks = 120;
  gravityBonus = 1.25;
  /** Tiles around the pointer in which keystones show by themselves (0 = not owned). */
  stressRange = 0;

  private digging = false;
  private holdTimer = 0;
  private clickCooldown = 0;
  private streak = 0;
  private streakTimer = 0;
  private previewCell = -1;
  private previewVersion = -1;
  private readonly rng: () => number;

  constructor(seed: number, world?: World) {
    this.world = world ?? new World(seed);
    this.lift = new Lift(this.world.cols);
    this.rng = mulberry32(this.world.seed ^ 0x5bd1e995);
    this.collapse = new Collapse(this.world, this, this.lift.col0);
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
    this.collapsePower = collapsePower(l.collapsePower);
    this.world.setLooseScale(looseGround(l.looseGround));
    this.gravityBonus = 1 + gravityDividend(l.dividend);
    this.aftershock = aftershockRadius(l.aftershock);
    this.chainTicks = Math.round(chainWindow(l.longEcho) / TICK_DT);
    this.stressRange = stressSense(l.stressSense);
  }

  /** Depth of the dig front in meters. */
  get depth(): number {
    return (this.world.deepestDug + 1) * METERS_PER_TILE;
  }

  get quaking(): boolean {
    return this.quakeTicks > 0;
  }

  unlocked(id: UpgradeId): boolean {
    const u = upgradeDef(id).unlock;
    if (u.kind === 'firstSale') return this.earned > 0;
    if (u.kind === 'depth') return this.depth >= u.meters;
    if (u.kind === 'caveIn') return this.stats.caveIns > 0;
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
    if (this.quakeTicks > 0) this.quake();
    this.collapse.update();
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
    this.look();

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

  /** Works out what would fall if the hovered tile were removed (only when that changed). */
  private look(): void {
    const w = this.world;
    const h = this.hover;
    const cell = h && w.isExposed(h.col, h.row) ? h.row * w.cols + h.col : -1;
    if (cell === this.previewCell && w.version === this.previewVersion) return;
    this.previewCell = cell;
    this.previewVersion = w.version;
    const support = this.collapse.support;
    if (cell < 0 || !h) {
      support.clearFalls();
      this.preview.tiles = 0;
      this.preview.mass = 0;
      return;
    }
    this.preview.tiles = support.whatFalls(h.col, h.row);
    this.preview.mass = support.fallMass;
  }

  /** One pick hit on the current targets. */
  private swing(p: { x: number; y: number }): void {
    if (this.targets.length === 0 || !this.hover) return;
    this.sinceSwing = 0;
    for (const t of this.targets) {
      const def = tileDef(this.world.tileAt(t.col, t.row));
      const res = this.world.damage(t.col, t.row, this.power * this.cheatPower * t.power);
      if (!res.hit) continue;
      if (res.broken) {
        this.broke(t.col, t.row, res.tile, 'pick', 1);
      } else {
        // sparks fly from where the pick actually landed
        const center = t.col === this.hover.col && t.row === this.hover.row;
        const x = center ? p.x : t.col * TILE + TILE / 2;
        const y = center ? p.y : t.row * TILE + TILE / 2;
        this.events.push({ type: 'hit', col: t.col, row: t.row, x, y, mat: def.material });
      }
    }
  }

  /** A tile is gone: report it, free its ore, and let whatever rested on it know. */
  private broke(col: number, row: number, tile: TileId, by: BreakCause, mult: number): void {
    const def = tileDef(tile);
    this.events.push({ type: 'break', col, row, x: col * TILE + TILE / 2, y: row * TILE + TILE / 2, mat: def.material, ore: def.ore, by });
    if (def.ore) this.spill(def.ore, col, row, mult);
    // a tile that shattered on landing never occupied the cell it came down in
    if (by !== 'shatter') this.collapse.opened(col, row);
  }

  /** An ore tile bursts into gems. `mult`: extra value (cave-in bonus, chain). */
  private spill(ore: OreId, col: number, row: number, mult: number): void {
    const def = oreDef(ore);
    const count = def.rare ? GEMS_PER_RARE : GEMS_PER_COMMON;
    const quake = this.quakeTicks > 0 ? QUAKE_VALUE : 1;
    const total = oreTileValue(def.value, def.biome, row) * this.oreMult[biomeIndexForRow(row)] * mult * quake;
    for (let i = 0; i < count; i++) {
      const x = col * TILE + 4 + this.rng() * 8;
      const y = row * TILE + 5 + this.rng() * 6;
      const vx = (this.rng() - 0.5) * 150;
      const vy = -70 - this.rng() * 120;
      if (this.gems.spawn(x, y, vx, vy, ore, total / count, Math.floor(this.rng() * 2)) < 0) {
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

  // ----------------------------------------------- cave-ins (CollapseHost)

  random(): number {
    return this.rng();
  }

  trembling(tiles: number, col: number, row: number): void {
    this.events.push({ type: 'tremble', tiles, x: (col + 0.5) * TILE, y: (row + 0.5) * TILE });
  }

  caveIn(info: CaveIn): void {
    if (!info.big) {
      this.events.push({ type: 'cavein', bounty: 0, ...info });
      return;
    }
    const quake = this.quakeTicks > 0 ? QUAKE_VALUE : 1;
    const bounty = info.mass * CAVE_IN_BOUNTY * this.gravityBonus * Math.pow(CHAIN_MULT, info.chain) * quake;
    this.pay(bounty);
    this.events.push({ type: 'cavein', bounty, ...info });
    const s = this.stats;
    s.caveIns++;
    s.tilesFallen += info.tiles;
    s.biggestTiles = Math.max(s.biggestTiles, info.tiles);
    s.biggestMagnitude = Math.max(s.biggestMagnitude, info.magnitude);
    s.bestChain = Math.max(s.bestChain, info.chain + 1);
    if (this.quakeTicks > 0) return;
    this.seismo += (info.tiles * (1 + QUAKE_CHAIN_BONUS * info.chain)) / QUAKE_TILES;
    if (this.seismo >= 1) this.startQuake();
  }

  landed(col: number, row: number, energy: number, count: number, shattered: number, tile: TileId): void {
    this.stats.shattered += shattered;
    const mat = tileDef(tile).material;
    this.events.push({ type: 'impact', col, row, x: col * TILE + TILE / 2, y: (row + 1) * TILE, energy, count, shattered, mat });
  }

  destroyed(col: number, row: number, tile: TileId, by: 'shatter' | 'impact', mult: number): void {
    this.broke(col, row, tile, by, mult);
  }

  // -------------------------------------------------------------- quake

  /** Starts a quake now (a full seismograph does it by itself). */
  startQuake(): void {
    this.seismo = 1;
    this.quakeTicks = QUAKE_TICKS;
    this.stats.quakes++;
    this.events.push({ type: 'quake', on: true });
  }

  /** One tick of quake: every so often a few exposed tiles near the dig front crack by themselves. */
  private quake(): void {
    const w = this.world;
    this.quakeTicks--;
    this.seismo = this.quakeTicks / QUAKE_TICKS;
    if (this.quakeTicks === 0) {
      this.events.push({ type: 'quake', on: false });
      return;
    }
    if (this.quakeTicks % QUAKE_CRACK_TICKS !== 0) return;
    const top = Math.max(0, w.deepestDug - QUAKE_BAND);
    const span = Math.min(w.rows - 1, w.deepestDug + 1) - top + 1;
    for (let k = 0; k < QUAKE_CRACKS; k++) {
      for (let tries = 0; tries < 16; tries++) {
        const col = Math.floor(this.rng() * w.cols);
        const row = top + Math.floor(this.rng() * span);
        if (!w.isExposed(col, row)) continue;
        const res = w.damage(col, row, w.maxHpAt(col, row) * QUAKE_CRACK_DAMAGE);
        if (res.broken) this.broke(col, row, res.tile, 'quake', 1);
        break;
      }
    }
  }

  // --------------------------------------------------------------- gems

  private updateGems(pointer: { x: number; y: number } | null): void {
    const g = this.gems;
    const lift = this.lift;
    const w = this.world;
    g.physics(w);
    if (this.streakTimer > 0) this.streakTimer -= TICK_DT;

    const cageX = lift.centerX;
    const cageY = lift.y - 9;
    const magnetY = lift.restY(w) - 9;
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
        // buried by falling rubble: it is collected rather than lost
        if (!tag && w.isSolid(Math.floor(g.x[i] / TILE), Math.floor((g.y[i] - 2) / TILE))) tag = true;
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
