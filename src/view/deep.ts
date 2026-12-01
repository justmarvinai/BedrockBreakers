import type { AtlasRect } from '../art/atlas';
import { LAVA_FRAMES, TORCH_FRAMES } from '../art/deep';
import { ihash } from '../art/noise';
import { Find } from '../art/finds';
import { RAMPS, rgb01 } from '../art/ramps';
import { HEART_ROWS, HEART_TOP, TICK_DT, TILE } from '../config';
import { FLARE_LIGHT_RADIUS } from '../game/balance';
import { Biome, biomeIndexForRow } from '../game/biomes';
import { oreDef } from '../game/ores';
import type { Sim } from '../game/sim';
import { SlabRule } from '../game/slabs';
import { FIND, Tile, tileDef } from '../game/tiles';
import { HEART_CELLS, slabTopRow } from '../game/worldgen';
import type { Frame, Light } from '../render/frame';
import type { Assets } from './assets';
import type { Fx } from './fx';

/** One pool or stream of lava in view: its cells' bounds, for its light and its haze. */
interface Pool {
  c0: number;
  c1: number;
  r0: number;
  r1: number;
  cells: number;
}

/** At most this many lava lights, rune lights and torches a frame. */
const LAVA_LIGHTS = 8;
const RUNE_LIGHTS = 10;
const TORCHES = 8;
/** One masonry face in this many that looks into open space carries a torch. */
const TORCH_EVERY = 4;
/** The Core's heart beats this often (seconds). */
const HEARTBEAT = 1.6;

/**
 * The deep biomes in the view: molten lava (sprites over open cells, its
 * light and its haze), embers, flares, rune stones that pulse one after
 * another, the Core's heartbeat, and the Workshop's sight aids (the Ore
 * Scanner and the Seam Finder). Reads the simulation, changes nothing.
 */
export class DeepView {
  private readonly lava: AtlasRect[] = [];
  private readonly lavaTop: AtlasRect[] = [];
  private readonly flare: AtlasRect;
  private readonly white: AtlasRect;
  private readonly torch: AtlasRect[] = [];
  private readonly pools: Pool[] = [];
  /** Torches on the ruin walls in view this frame: where the flame is, and which way the wall faces. */
  private readonly torches: { x: number; y: number; side: number }[] = [];
  private seconds = 0;
  /** 0..1: how strongly the Core's heart is beating right now (a double pulse). */
  beat = 0;
  private lastBeat = -1;

  constructor(assets: Assets) {
    for (let f = 0; f < LAVA_FRAMES; f++) {
      this.lava.push(assets.rect(`lava_${f}`));
      this.lavaTop.push(assets.rect(`lava_top_${f}`));
    }
    this.flare = assets.rect('flare');
    this.white = assets.rect('white');
    for (let f = 0; f < TORCH_FRAMES; f++) this.torch.push(assets.rect(`torch_${f}`));
  }

  /**
   * One tick: embers off the lava, sparks off flares, the heartbeat.
   * Returns true on the tick the heart beats (for its sound and its ripple).
   */
  update(sim: Sim, fx: Fx, viewTop: number, viewH: number): boolean {
    this.seconds += TICK_DT;
    const w = sim.world;
    const lava = sim.lava;
    // embers rise off molten lava in view
    for (let k = 0; k < 3 && lava.count > 0; k++) {
      const i = lava.all[Math.floor(Math.random() * lava.count)];
      const col = i % w.cols;
      const row = (i - col) / w.cols;
      const y = row * TILE;
      if (y < viewTop - 16 || y > viewTop + viewH + 16) continue;
      if (lava.has(col, row - 1) || Math.random() < 0.5) continue;
      fx.embers(col * TILE + 8, y + 2);
    }
    for (const f of sim.flares) if (Math.random() < 0.6) fx.fuse(f.x, f.y - 7);
    // the Core: a double beat, felt more the deeper the view is
    const midRow = Math.floor((viewTop + viewH / 2) / TILE);
    if (biomeIndexForRow(midRow) < Biome.Core) {
      this.beat = 0;
      return false;
    }
    // while the Heart is whole, its own beat (the one that heals it) is the beat the view shows
    const heart = sim.heart;
    const phase = heart.alive ? heart.phase : (this.seconds % HEARTBEAT) / HEARTBEAT;
    const pulse = (t: number, at: number): number => Math.max(0, 1 - Math.abs(t - at) * 14);
    this.beat = Math.max(pulse(phase, 0.05), pulse(phase, 0.2) * 0.7);
    if (heart.alive) return heart.beatTick === 0;
    const n = Math.floor(this.seconds / HEARTBEAT);
    if (n === this.lastBeat) return false;
    this.lastBeat = n;
    return true;
  }

  /** Lava and flares, into the world pass (self-lit, glowing). */
  drawWorld(frame: Frame, sim: Sim, alpha: number): void {
    const b = frame.batch;
    const w = sim.world;
    const lava = sim.lava;
    const f = Math.floor(this.seconds * 5) % LAVA_FRAMES;
    const r0 = Math.max(0, Math.floor(frame.originY / TILE));
    const r1 = Math.min(w.rows - 1, Math.floor((frame.originY + frame.th) / TILE));
    if (lava.count > 0) {
      for (const i of lava.all) {
        const col = i % w.cols;
        const row = (i - col) / w.cols;
        if (row < r0 || row > r1) continue;
        const s = lava.has(col, row - 1) ? this.lava[f] : this.lavaTop[f];
        b.quad(col * TILE - frame.originX, row * TILE - frame.originY, TILE, TILE, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, 0.5, 0, 0);
      }
    }
    // torches on the walls of the ruins, wherever a room has been opened
    this.findTorches(sim, r0, r1);
    for (const t of this.torches) {
      const tf = this.torch[(Math.floor(this.seconds * 9) + Math.floor(t.x)) % TORCH_FRAMES];
      const tx = Math.round(t.x - tf.w / 2) - frame.originX;
      b.quad(tx, Math.round(t.y) - 3 - frame.originY, tf.w, tf.h, tf.x, tf.y, tf.x + tf.w, tf.y + tf.h, 1, 1, 1, 1, 0, 1, 1, 0);
    }
    const s = this.flare;
    for (const fl of sim.flares) {
      const y = fl.prevY + (fl.y - fl.prevY) * alpha;
      b.quad(Math.round(fl.x) - 2 - frame.originX, Math.round(y) - s.h + 3 - frame.originY, s.w, s.h, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, 1.4, 1, 0);
    }
  }

  /**
   * The lights of the deep: lava pools (flickering, the nearest cast
   * shadows), flares, and exposed rune stones pulsing one after another.
   * Also queues the haze over the lava.
   */
  lights(frame: Frame, sim: Sim, viewTop: number, viewH: number, out: Light[]): void {
    const w = sim.world;
    this.findPools(sim, viewTop, viewH);
    const mid = viewTop + viewH / 2;
    this.pools.sort((a, b) => Math.abs((a.r0 + a.r1) * 8 - mid) - Math.abs((b.r0 + b.r1) * 8 - mid));
    const [lr, lg, lb] = rgb01(RAMPS.lava[4]);
    this.pools.slice(0, LAVA_LIGHTS).forEach((p, i) => {
      const x = ((p.c0 + p.c1 + 1) / 2) * TILE;
      const y = p.r0 * TILE + 4;
      const flick = 0.88 + Math.sin(this.seconds * 9 + i * 1.7) * 0.07 + Math.sin(this.seconds * 23 + i) * 0.05;
      out.push({ x, y, radius: 64 + Math.min(60, p.cells * 8), r: lr, g: lg, b: lb, intensity: 1.05 * flick, height: 12, shadow: i < 2 });
      frame.glow(x, y + 2, 10 + Math.min(18, p.cells * 2), 1, 0.45, 0.12, 0.45);
      // the air above the lava wavers
      const width = (p.c1 - p.c0 + 1) * TILE + 8;
      frame.haze(p.c0 * TILE - 4, p.r0 * TILE - 34, width, 36, 1.35);
    });
    // the Heart: a light inside it that swells with every beat
    const heart = sim.heart;
    if (heart.alive && HEART_TOP * TILE < viewTop + viewH + 64 && (HEART_TOP + HEART_ROWS) * TILE > viewTop - 64) {
      let sx = 0;
      let sy = 0;
      for (const [c, r] of HEART_CELLS) {
        sx += c;
        sy += r;
      }
      const x = (sx / HEART_CELLS.length + 0.5) * TILE;
      const y = (sy / HEART_CELLS.length + 0.5) * TILE;
      const [hr, hg, hb] = rgb01(RAMPS.corePink[4]);
      const beat = this.beat;
      out.push({ x, y: y - 20, radius: 130 + beat * 30, r: hr, g: hg, b: hb, intensity: 0.4 + beat * 0.9, height: 48, shadow: true });
      frame.glow(x, y, 12 + beat * 8, 1, 0.35, 0.55, 0.15 + beat * 0.3);
    }
    // a venting plate: the air over it wavers along its whole width
    const slab = sim.slabs.current;
    if (slab >= 0 && sim.slabs.met & (1 << slab) && sim.slabs.rule(slab) === SlabRule.Vents) {
      frame.haze(0, slabTopRow(slab) * TILE - 30, w.cols * TILE, 30, 1.2);
    }
    this.torches.forEach((t, i) => {
      const flick = 0.82 + Math.sin(this.seconds * 11 + i * 2.1) * 0.08 + Math.sin(this.seconds * 27 + i) * 0.06;
      out.push({ x: t.x + t.side * 4, y: t.y, radius: 104, r: 1, g: 0.7, b: 0.38, intensity: 1.15 * flick, height: 14, shadow: i < 2 });
      frame.glow(t.x, t.y, 6, 1, 0.6, 0.25, 0.5);
    });
    for (const f of sim.flares) {
      const flick = 0.85 + Math.random() * 0.3;
      out.push({ x: f.x, y: f.y - 6, radius: FLARE_LIGHT_RADIUS, r: 1, g: 0.45, b: 0.38, intensity: 1.25 * flick, height: 16, shadow: true });
      frame.glow(f.x, f.y - 7, 9, 1, 0.5, 0.4, 0.8);
    }
    // rune stones: the exposed ones in view pulse one after another
    const r0 = Math.max(0, Math.floor(viewTop / TILE) - 1);
    const r1 = Math.min(w.rows - 1, Math.floor((viewTop + viewH) / TILE) + 1);
    if (biomeIndexForRow(r1) < Biome.Ruins || biomeIndexForRow(r0) > Biome.Ruins) return;
    const [gr, gg, gb] = rgb01(RAMPS.rune[4]);
    let n = 0;
    for (let r = r0; r <= r1 && n < RUNE_LIGHTS; r++) {
      for (let c = 0; c < w.cols && n < RUNE_LIGHTS; c++) {
        if (FIND[w.tiles[r * w.cols + c]] !== Find.Rune || !w.isExposed(c, r)) continue;
        const wave = Math.max(0, Math.sin(this.seconds * 1.8 - (c + r * 0.7) * 0.5));
        out.push({ x: c * TILE + 8, y: r * TILE + 8, radius: 44, r: gr, g: gg, b: gb, intensity: 0.25 + 0.6 * wave * wave, height: 10, shadow: false });
        n++;
      }
    }
  }

  /**
   * Torches: on masonry faces that look into open space, one in TORCH_EVERY
   * (by a hash of the cell, so a torch stays where it is), nearest the
   * middle of the view first.
   */
  private findTorches(sim: Sim, r0: number, r1: number): void {
    const torches = this.torches;
    torches.length = 0;
    const w = sim.world;
    if (biomeIndexForRow(r1) < Biome.Ruins || biomeIndexForRow(r0) > Biome.Ruins) return;
    for (let r = r0; r <= r1 && torches.length < TORCHES; r++) {
      if (biomeIndexForRow(r) !== Biome.Ruins) continue;
      for (let c = 0; c < w.cols && torches.length < TORCHES; c++) {
        if (w.tiles[r * w.cols + c] !== Tile.Masonry || ihash(c, r, w.seed + 77) % TORCH_EVERY !== 0) continue;
        const side = w.isOpen(c + 1, r) ? 1 : w.isOpen(c - 1, r) ? -1 : 0;
        // a torch hangs on a wall, with room above its flame
        if (side === 0 || !w.isOpen(c + side, r - 1)) continue;
        torches.push({ x: (c + (side > 0 ? 1 : 0)) * TILE + side * 3, y: r * TILE + 4, side });
      }
    }
  }

  /** Groups the lava cells in view into pools: runs of cells in a row, merged with the run above or below. */
  private findPools(sim: Sim, viewTop: number, viewH: number): void {
    const pools = this.pools;
    pools.length = 0;
    const lava = sim.lava;
    if (lava.count === 0) return;
    const w = sim.world;
    const r0 = Math.max(0, Math.floor(viewTop / TILE) - 3);
    const r1 = Math.min(w.rows - 1, Math.floor((viewTop + viewH) / TILE) + 3);
    for (const i of lava.all) {
      const col = i % w.cols;
      const row = (i - col) / w.cols;
      if (row < r0 || row > r1) continue;
      const near = pools.find((p) => col >= p.c0 - 1 && col <= p.c1 + 1 && row >= p.r0 - 1 && row <= p.r1 + 1);
      if (near) {
        near.c0 = Math.min(near.c0, col);
        near.c1 = Math.max(near.c1, col);
        near.r0 = Math.min(near.r0, row);
        near.r1 = Math.max(near.r1, row);
        near.cells++;
      } else pools.push({ c0: col, c1: col, r0: row, r1: row, cells: 1 });
    }
  }

  /**
   * The Ore Scanner and the Seam Finder, over the lit scene: ore in rock
   * the player has not reached shows as a small mark in its color; soft
   * seams show as a faint line. Exposed tiles need no help.
   */
  drawSight(frame: Frame, sim: Sim): void {
    const scanner = sim.blueprints.has('oreScanner');
    const seams = sim.blueprints.has('seamFinder');
    if (!scanner && !seams) return;
    const w = sim.world;
    const s = this.white;
    const r0 = Math.max(0, Math.floor(frame.originY / TILE));
    const r1 = Math.min(w.lockedBelow, Math.floor((frame.originY + frame.th) / TILE));
    const pulse = 0.65 + Math.sin(this.seconds * 3) * 0.2;
    const mark = (x: number, y: number, mw: number, mh: number, r: number, g: number, b: number, a: number): void => {
      frame.batch.quad(x - frame.originX, y - frame.originY, mw, mh, s.x + 1, s.y + 1, s.x + 2, s.y + 2, r, g, b, a, 0, 0, 0, 0);
    };
    for (let r = r0; r <= r1; r++) {
      for (let c = 0; c < w.cols; c++) {
        const t = w.tiles[r * w.cols + c];
        if (t === Tile.Air || w.isExposed(c, r)) continue;
        const def = tileDef(t);
        if (scanner && def.ore) {
          const [lr, lg, lb] = oreDef(def.ore).light;
          // a small diamond in the middle of the tile
          mark(c * TILE + 7, r * TILE + 5, 2, 6, lr, lg, lb, 0.55 * pulse);
          mark(c * TILE + 5, r * TILE + 7, 6, 2, lr, lg, lb, 0.55 * pulse);
        } else if (seams && (t === Tile.Sand || t === Tile.Shale)) {
          mark(c * TILE + 1, r * TILE + 7, TILE - 2, 1, 1, 0.84, 0.42, 0.3);
        }
      }
    }
  }
}
