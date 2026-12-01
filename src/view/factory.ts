import type { AtlasRect } from '../art/atlas';
import { CONVEYOR_BELT, FACTORY_COLORS, FACTORY_LIGHTS, FACTORY_SPOTS, FIRE_FRAMES, ROOF_H, STACK_W } from '../art/factory';
import { RAMPS, blue, green, red, type Color } from '../art/ramps';
import { FACTORY_X, FLOOR_H, FLOOR_W, TICK_DT } from '../config';
import { FLOOR_IDS, type FloorId } from '../game/factory';
import type { Sim } from '../game/sim';
import type { Frame, Light } from '../render/frame';
import type { Assets } from './assets';
import type { Fx } from './fx';

/** The tower stands this many pixels into the ground, like the headframe. */
const SINK = 2;
/** The conveyor's sprite: its left edge (world x) and top (world y), from the headframe's foot up to the hopper. */
const CONVEYOR_X = FACTORY_X - 25;
const CONVEYOR_Y = -22;
/** Seconds an ore chunk takes up the conveyor, and how many ride at once. */
const BELT_SECONDS = 1.4;
const MAX_CHUNKS = 12;
/** The Forge's hammer and the Refinery's press: seconds per stroke. */
const RAM_SECONDS = 1.4;
const PRESS_SECONDS = 1.1;
/** Seconds the casting table glows after a pour. */
const POUR_SECONDS = 0.9;

/** World y of the top of floor k (0 = the Smelter, at the foot of the tower). */
export function floorTop(k: number): number {
  return -(k + 1) * FLOOR_H + SINK;
}

/**
 * Draws the factory on the surface: the floors that are built, their
 * moving parts, the roof and the stack, scaffolding where the next floor
 * can go up, the conveyor from the headframe, and the mining drones
 * wherever they are. It reads the simulation; what it keeps is only for
 * show (ore riding the conveyor, the glow of a fresh pour).
 */
export class FactoryView {
  private seconds = 0;
  /** Ore chunks on the conveyor: seconds since each was loaded (negative: waiting to be loaded), and its color. */
  private readonly chunks: { t: number; c: Color }[] = [];
  private poured = POUR_SECONDS;
  /** Floors just built, and seconds since (they flash). */
  private readonly fresh = new Map<FloorId, number>();
  private ramCycle = -1;
  private smokeTimer = 0;
  private readonly white: AtlasRect;

  constructor(private readonly assets: Assets) {
    this.white = assets.rect('white');
  }

  /** Forgets what was only for show (a new game, a Shift). */
  clear(): void {
    this.chunks.length = 0;
    this.fresh.clear();
    this.poured = POUR_SECONDS;
  }

  /** The cage sold `gems` gems and the Smelter takes the ore: chunks ride the conveyor. */
  sold(sim: Sim, gems: number): void {
    if (!sim.factory.built('smelter')) return;
    const n = Math.min(MAX_CHUNKS - this.chunks.length, Math.max(1, Math.round(gems / 3)));
    const bits = FACTORY_COLORS.oreBit;
    for (let i = 0; i < n; i++) this.chunks.push({ t: -i * 0.14, c: bits[(i * 7 + this.chunks.length) % bits.length] });
  }

  /** An ingot came out. */
  pour(): void {
    this.poured = 0;
  }

  /** A floor was built: it flashes, and the dust flies. */
  built(id: FloorId, fx: Fx): void {
    this.fresh.set(id, 0);
    const k = FLOOR_IDS.indexOf(id);
    const y = floorTop(k);
    fx.floorBuilt(FACTORY_X, FACTORY_X + FLOOR_W, y, y + FLOOR_H);
  }

  /** The next floor that can be built (scaffolding stands there), or -1. */
  private scaffoldAt(sim: Sim): number {
    const f = sim.factory;
    const k = f.floors;
    if (k >= FLOOR_IDS.length) return -1;
    return f.open(FLOOR_IDS[k], sim.depth) ? k : -1;
  }

  /** Levels of the tower, scaffolding included. */
  private levels(sim: Sim): number {
    return sim.factory.floors + (this.scaffoldAt(sim) >= 0 ? 1 : 0);
  }

  /** World y of the tower's highest point (0 when nothing stands): the camera may rise to see it. */
  top(sim: Sim): number {
    const n = this.levels(sim);
    if (n === 0) return 0;
    return floorTop(n - 1) - (sim.factory.floors > 0 ? ROOF_H + 10 : 0);
  }

  /** One tick: the conveyor, the hammer's landings, the stack's smoke. Returns whether the hammer landed (a clank). */
  update(sim: Sim, fx: Fx, camY: number, viewH: number): boolean {
    this.seconds += TICK_DT;
    this.poured += TICK_DT;
    for (const [id, t] of this.fresh) {
      if (t > 1) this.fresh.delete(id);
      else this.fresh.set(id, t + TICK_DT);
    }
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      this.chunks[i].t += TICK_DT;
      if (this.chunks[i].t >= BELT_SECONDS) this.chunks.splice(i, 1);
    }
    const f = sim.factory;
    const visible = camY < 40 && this.top(sim) < camY + viewH;
    if (f.floors === 0 || !visible) return false;
    // smoke: a steady plume while the furnace has ore, a thin one when it waits
    this.smokeTimer -= TICK_DT;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = f.hopper > 0 ? 0.22 : 0.9;
      fx.smoke(FACTORY_X + FLOOR_W + STACK_W / 2, this.stackTop(sim) - 2);
    }
    if (!f.built('forge')) return false;
    const cycle = Math.floor(this.seconds / RAM_SECONDS);
    const landed = this.ramPhase() >= 0.98 && cycle !== this.ramCycle;
    if (landed) {
      this.ramCycle = cycle;
      const s = FACTORY_SPOTS.bar;
      fx.forgeHit(FACTORY_X + s.x + s.w / 2, floorTop(1) + s.y);
    }
    return landed;
  }

  /** 0..1 through the hammer's stroke: a slow lift, then a fast drop. */
  private ramPhase(): number {
    return (this.seconds % RAM_SECONDS) / RAM_SECONDS;
  }

  private stackTop(sim: Sim): number {
    return floorTop(this.levels(sim) - 1) - ROOF_H - 8;
  }

  private sprite(frame: Frame, name: string, x: number, y: number, glow = 1, flash = 0): void {
    const s = this.assets.rect(name);
    frame.batch.quad(Math.round(x) - frame.originX, Math.round(y) - frame.originY, s.w, s.h, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, flash, glow, 1, 0);
  }

  /** The bottom `rows` rows of a sprite (the hopper's fill, the gauge's level). */
  private spriteRows(frame: Frame, name: string, x: number, y: number, rows: number, glow = 1): void {
    const s = this.assets.rect(name);
    const h = Math.max(0, Math.min(s.h, Math.round(rows)));
    if (h === 0) return;
    frame.batch.quad(Math.round(x) - frame.originX, Math.round(y + s.h - h) - frame.originY, s.w, h, s.x, s.y + s.h - h, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, glow, 1, 0);
  }

  /** A flat rectangle of one color (glowing if `glow` > 0). */
  private rect(frame: Frame, x: number, y: number, w: number, h: number, c: Color, glow = 0): void {
    const s = this.white;
    frame.batch.quad(
      Math.round(x) - frame.originX, Math.round(y) - frame.originY, w, h,
      s.x + 1, s.y + 1, s.x + 2, s.y + 2,
      red(c) / 255, green(c) / 255, blue(c) / 255, 1,
      0, glow, 1, 1,
    );
  }

  /** The tower, the conveyor and the scaffolding: call in the world pass with the atlas bound. */
  draw(frame: Frame, sim: Sim): void {
    const f = sim.factory;
    const scaffold = this.scaffoldAt(sim);
    const n = f.floors;
    const top = this.top(sim);
    const onScreen = frame.originY < 8 && top < frame.originY + frame.th;
    if (onScreen && (n > 0 || scaffold >= 0)) {
      if (n > 0) this.drawStack(frame, sim);
      for (let k = 0; k < n; k++) this.drawFloor(frame, sim, FLOOR_IDS[k], k);
      // in front of the Smelter's wall, so it reaches over the hopper
      if (n > 0) this.drawConveyor(frame);
      if (scaffold >= 0) this.sprite(frame, 'scaffold', FACTORY_X - 1, floorTop(scaffold) - 1);
      if (n > 0) this.drawRoof(frame, sim);
    }
  }

  private drawConveyor(frame: Frame): void {
    this.sprite(frame, 'conveyor', CONVEYOR_X, CONVEYOR_Y);
    const b = CONVEYOR_BELT;
    for (const ch of this.chunks) {
      if (ch.t < 0) continue;
      const t = ch.t / BELT_SECONDS;
      const x = CONVEYOR_X + 1 + b.x0 + (b.x1 - b.x0) * t;
      const y = CONVEYOR_Y + 1 + b.y0 + (b.y1 - b.y0) * t - 2;
      this.rect(frame, x, y, 2, 2, ch.c);
    }
  }

  private drawStack(frame: Frame, sim: Sim): void {
    const s = this.assets.rect('stack');
    const x = FACTORY_X + FLOOR_W - 3;
    const top = this.stackTop(sim);
    for (let y = SINK; y > top + 4; y -= FLOOR_H) {
      const y0 = Math.max(top + 4, y - FLOOR_H);
      const h = y - y0;
      frame.batch.quad(x - frame.originX, y0 - frame.originY, s.w, h, s.x, s.y + s.h - h, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, 1, 1, 0);
    }
    this.sprite(frame, 'stack_top', x + 3 - 2, top);
  }

  private drawRoof(frame: Frame, sim: Sim): void {
    const y = floorTop(this.levels(sim) - 1) - ROOF_H;
    this.sprite(frame, 'factory_roof', FACTORY_X - 1, y - 1);
    const b = FACTORY_SPOTS.beacon;
    const on = Math.floor(this.seconds / 0.7) % 2 === 0;
    this.sprite(frame, 'beacon', FACTORY_X + b.x - 2, y + b.y - 1, on ? 1.2 : 0.08);
  }

  private drawFloor(frame: Frame, sim: Sim, id: FloorId, k: number): void {
    const x = FACTORY_X;
    const y = floorTop(k);
    const fresh = this.fresh.get(id);
    this.sprite(frame, `floor_${id}`, x, y, 1, fresh !== undefined ? Math.max(0, 0.6 * (1 - fresh)) : 0);
    const s = this.seconds;
    const f = sim.factory;
    const spots = FACTORY_SPOTS;
    switch (id) {
      case 'smelter': {
        const hp = spots.hopper;
        const fill = f.hopper > 0 ? Math.max(1, (f.hopper / f.hopperSize) * hp.h) : 0;
        this.spriteRows(frame, 'hopper_ore', x + hp.x, y + hp.y, fill);
        const working = f.hopper > 0;
        this.sprite(frame, `smelter_fire_${Math.floor(s * (working ? 9 : 4)) % FIRE_FRAMES}`, x + spots.mouth.x, y + spots.mouth.y, working ? 1 : 0.55);
        // the molds glow after a pour
        if (this.poured < POUR_SECONDS) {
          const k2 = 1 - this.poured / POUR_SECONDS;
          for (const mx of [79, 85]) this.rect(frame, x + mx, y + 27, 3, 1, RAMPS.lava[5], 0.6 + k2 * 0.8);
        }
        const pile = Math.min(8, f.ingots);
        for (let i = 0; i < pile; i++) {
          const row = Math.floor(i / 2);
          const col = i % 2;
          this.sprite(frame, 'ingot', x + spots.pile.x + col * 8 + (row % 2), y + spots.pile.y + 1 - (row + 1) * 4);
        }
        break;
      }
      case 'forge': {
        const r = spots.ram;
        const p = this.ramPhase();
        const lift = p < 0.8 ? p / 0.8 : 1 - ((p - 0.8) / 0.2) ** 2;
        this.sprite(frame, 'forge_ram', x + r.x, y + r.bottom - (r.bottom - r.top) * lift);
        // the hot bar on the anvil flares when the ram lands, then cools a little
        const heat = p < 0.15 ? 1 - p / 0.15 : 0;
        const bar = spots.bar;
        this.rect(frame, x + bar.x, y + bar.y, bar.w, 1, heat > 0.3 ? RAMPS.lava[6] : RAMPS.lava[5], 0.7 + heat);
        this.rect(frame, x + bar.x, y + bar.y + 1, bar.w, 1, RAMPS.lava[3], 0.5 + heat * 0.5);
        const c = spots.coals;
        for (let i = 0; i < 9; i++) {
          const flick = Math.sin(s * (3 + i) + i * 1.7) > 0.2;
          this.rect(frame, x + c.x + 2 + i * 2, y + c.y, 2, 1, flick ? RAMPS.lava[5] : RAMPS.lava[3], flick ? 0.9 : 0.5);
        }
        break;
      }
      case 'droneBay': {
        // the pad lights chase along each pad while the bay is busy
        const step = Math.floor(s * 10);
        for (const cx of spots.pads) this.rect(frame, x + cx - 9 + ((step * 2) % 20), y + 34, 1, 1, FACTORY_COLORS.padChase, 1.2);
        break;
      }
      case 'assembly': {
        const b = spots.belt;
        const len = b.x1 - b.x0 + 1;
        const shift = (s * 12) % 6;
        for (let cx = b.x0 + shift; cx <= b.x1; cx += 6) this.rect(frame, x + cx, y + b.y, 1, 1, FACTORY_COLORS.cleat);
        for (let i = 0; i < 4; i++) {
          const px = b.x0 + ((i * 25 + s * 12) % (len - 8));
          const kind = i % 2;
          this.sprite(frame, `part_${kind}`, x + px, y + b.y - (kind === 0 ? 6 : 5));
        }
        spots.arms.forEach((ax, i) => {
          const down = Math.floor(s / 0.6 + i) % 2 === 0;
          this.sprite(frame, `arm_${down ? 0 : 1}`, x + ax - 8, y + 3);
        });
        break;
      }
      case 'refinery': {
        const pr = spots.press;
        const p = (s % PRESS_SECONDS) / PRESS_SECONDS;
        const down = p < 0.12 ? p / 0.12 : p < 0.3 ? 1 : Math.max(0, 1 - (p - 0.3) / 0.5);
        this.sprite(frame, 'press_head', x + pr.x, y + pr.top + (pr.bottom - pr.top) * down);
        const g = spots.gauge;
        this.spriteRows(frame, 'gauge_glow', x + g.x, y + g.y, g.h - 2 + Math.sin(s * 1.3) * 2);
        break;
      }
    }
  }

  /** The mining drones, wherever they are (drawn after the machines and the cage, so they fly in front). */
  drawDrones(frame: Frame, sim: Sim, alpha: number): void {
    const list = sim.drones.list;
    if (list.length === 0) return;
    const top = frame.originY - 12;
    const bottom = frame.originY + frame.th + 12;
    list.forEach((d, i) => {
      const x = d.px + (d.x - d.px) * alpha;
      const y = d.py + (d.y - d.py) * alpha;
      if (y < top || y > bottom) return;
      // a hovering drone bobs; a digging one shakes with its bit
      const bob = d.digging ? Math.round(Math.sin(this.seconds * 40 + i) * 0.6) : Math.round(Math.sin(this.seconds * 4 + i * 1.3));
      this.sprite(frame, `drone_${d.role}_${Math.floor(this.seconds * 24 + i) % 2}`, x - 7, y - 5 + bob);
    });
  }

  /** The factory's lights and the drones' lamps. */
  light(frame: Frame, sim: Sim, alpha: number, out: Light[]): void {
    const f = sim.factory;
    const top = this.top(sim);
    if (f.floors > 0 && frame.originY < 8 && top < frame.originY + frame.th) {
      const s = this.seconds;
      const working = f.hopper > 0;
      const flick = 0.9 + Math.sin(s * 11) * 0.06 + Math.sin(s * 23) * 0.04;
      const m = FACTORY_SPOTS.mouth;
      const [fr, fg, fb] = FACTORY_LIGHTS.furnace;
      out.push({ x: FACTORY_X + m.x + 8, y: floorTop(0) + m.y + 8, radius: 50, r: fr, g: fg, b: fb, intensity: (working ? 0.9 : 0.45) * flick, height: 16, shadow: false });
      if (f.built('forge')) {
        const c = FACTORY_SPOTS.coals;
        const [hr, hg, hb] = FACTORY_LIGHTS.hearth;
        out.push({ x: FACTORY_X + c.x + 10, y: floorTop(1) + c.y, radius: 30, r: hr, g: hg, b: hb, intensity: 0.5 * flick, height: 10, shadow: false });
      }
      if (f.built('droneBay')) {
        const [pr, pg, pb] = FACTORY_LIGHTS.pad;
        for (const cx of FACTORY_SPOTS.pads) out.push({ x: FACTORY_X + cx, y: floorTop(2) + 32, radius: 18, r: pr, g: pg, b: pb, intensity: 0.25, height: 8, shadow: false });
      }
      if (f.built('refinery')) {
        const g = FACTORY_SPOTS.gauge;
        const [gr, gg, gb] = FACTORY_LIGHTS.gauge;
        out.push({ x: FACTORY_X + g.x + 3, y: floorTop(4) + g.y + 8, radius: 20, r: gr, g: gg, b: gb, intensity: 0.2, height: 8, shadow: false });
      }
      if (Math.floor(s / 0.7) % 2 === 0) {
        const b = FACTORY_SPOTS.beacon;
        const [br, bg, bb] = FACTORY_LIGHTS.beacon;
        out.push({ x: FACTORY_X + b.x, y: floorTop(this.levels(sim) - 1) - ROOF_H + b.y + 1, radius: 28, r: br, g: bg, b: bb, intensity: 0.8, height: 12, shadow: false });
      }
    }
    const [dr, dg, db] = FACTORY_LIGHTS.drone;
    for (const d of sim.drones.list) {
      const x = d.px + (d.x - d.px) * alpha;
      const y = d.py + (d.y - d.py) * alpha;
      if (y < frame.originY - 40 || y > frame.originY + frame.th + 40) continue;
      out.push({ x, y: y + 2, radius: 36, r: dr, g: dg, b: db, intensity: 0.55, height: 10, shadow: false });
    }
  }
}
