import type { Session } from '../app/session';
import { TICK_HZ, TILE } from '../config';
import { summarize, type Summary } from '../engine/perf';
import type { SimInput } from '../game/sim';

/** How long the benchmark runs, and the warm-up it leaves out (terrain baking, shader warm-up). */
const SECONDS = 30;
const WARMUP_SECONDS = 3;
/** The pit it digs before it starts: this many rows deep. */
const PIT_ROWS = 44;
/** Ticks between the script's clicks: a little more than the pick's shortest interval. */
const CLICK_TICKS = 5;

export interface BenchReport {
  seconds: number;
  quality: string;
  view: string;
  renderer: string;
  frame: Summary;
  /** GPU time per frame (null where the browser does not offer a timer). */
  gpu: Summary | null;
  peakQuads: number;
  peakLights: number;
  caveIns: number;
  blasts: number;
}

/**
 * `?bench`: a 30-second stress scene for measuring the game on real
 * hardware (the headless software renderer says nothing about speed). It
 * digs a ragged pit, hands over every machine (rig, moles, dynamite, five
 * drones), then throws dynamite every second, brings a block of rock down
 * every five seconds and swings a crit-heavy pick, while it records every
 * frame's time (and the GPU's, where the browser can say). At the end the
 * numbers are shown on screen and logged as JSON. A debug tool: it edits
 * the run directly, and the run is never saved.
 */
export class Bench {
  private ticks = 0;
  private readonly frames: number[] = [];
  private readonly gpu: number[] = [];
  private peakQuads = 0;
  private peakLights = 0;
  private blasts = 0;
  private cuts: { col: number; row: number }[] = [];
  private side = 0;
  report: BenchReport | null = null;

  constructor(private readonly game: Session) {
    const sim = game.sim;
    const w = sim.world;
    for (let r = 0; r < PIT_ROWS; r++) {
      const half = 3 + ((r * 7) % 4);
      for (let c = 12 - half; c < 12 + half; c++) if (w.isSolid(c, r)) w.damage(c, r, Infinity);
    }
    Object.assign(sim.levels, { pickPower: 20, critChance: 15, splinter: 10, luck: 10, drillPower: 8, bitWidth: 2, headcount: 4, claws: 6, powder: 4, stockpile: 3, cageSize: 10, magnet: 5 });
    Object.assign(sim.factory.levels, { smelter: 5, forge: 5, droneBay: 21, assembly: 5 });
    sim.cash = 1e9;
    sim.onboarding = 6;
    sim.tutorial = 5;
    sim.perks.levelAt = Infinity;
    // every swing breaks what it hits: more breaks, more chips, more cave-ins
    sim.cheatPower = 1e9;
    sim.recompute();
    game.refresh();
  }

  get running(): boolean {
    return this.report === null;
  }

  /** One tick of the script: what the "player" does now. */
  input(): Partial<SimInput> {
    if (!this.running) return {};
    const t = this.ticks++;
    const sim = this.game.sim;
    const w = sim.world;
    const front = Math.max(0, w.deepestDug);
    if (t >= SECONDS * TICK_HZ) {
      this.finish();
      return {};
    }
    // every five seconds a cut from the pit to the wall, ten rows above the floor, on alternate sides: a block comes down
    if (t % (5 * TICK_HZ) === 2 * TICK_HZ) {
      const row = Math.max(4, front - 10);
      const cols: number[] = [];
      // from the pit out to the wall: the pick only reaches rock that is open on a side
      if (this.side % 2 === 0) for (let c = 11; c >= 0; c--) cols.push(c);
      else for (let c = 12; c < w.cols; c++) cols.push(c);
      this.side++;
      for (const c of cols) if (w.isSolid(c, row)) this.cuts.push({ col: c, row });
    }
    // (one cut a click: the pick takes about four ticks between clicks)
    if (this.cuts.length > 0) {
      if (t % CLICK_TICKS !== 0) return {};
      const cell = this.cuts.shift()!;
      return { pointer: { x: cell.col * TILE + 8, y: cell.row * TILE + 8 }, pressed: true, down: true };
    }
    // dynamite every second, near the front
    if (t % TICK_HZ === 0) {
      this.blasts++;
      sim.explosives.charges = Math.max(sim.explosives.charges, 1);
      const x = (4 + ((t * 7) % 16)) * TILE;
      return { throwAt: { x, y: (front - 2) * TILE } };
    }
    // and in between, a pick swinging along the pit's floor
    if (t % (CLICK_TICKS * 2) === 0) {
      const col = 6 + ((t >> 3) % 12);
      return { pointer: { x: col * TILE + 8, y: (front + 1) * TILE + 8 }, pressed: true, down: true };
    }
    return {};
  }

  /** One rendered frame. */
  frame(ms: number, gpuMs: number, quads: number, lights: number): void {
    if (!this.running || this.ticks < WARMUP_SECONDS * TICK_HZ) return;
    this.frames.push(ms);
    if (gpuMs >= 0) this.gpu.push(gpuMs);
    this.peakQuads = Math.max(this.peakQuads, quads);
    this.peakLights = Math.max(this.peakLights, lights);
  }

  private finish(): void {
    const g = this.game;
    this.report = {
      seconds: SECONDS - WARMUP_SECONDS,
      quality: g.frame.quality.name,
      view: `${g.display.w}x${g.display.h} at ${g.display.scale}x`,
      renderer: g.device.caps.renderer,
      frame: summarize(this.frames),
      gpu: this.gpu.length > 0 ? summarize(this.gpu) : null,
      peakQuads: this.peakQuads,
      peakLights: this.peakLights,
      caveIns: g.sim.stats.caveIns,
      blasts: this.blasts,
    };
    console.log('BENCH ' + JSON.stringify(this.report));
  }
}
