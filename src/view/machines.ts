import type { AtlasRect } from '../art/atlas';
import { BIT_FRAMES, SCORCH_VARIANTS } from '../art/sprites';
import { TICK_DT, TILE } from '../config';
import { MoleAct, type Mole } from '../game/moles';
import type { Sim } from '../game/sim';
import type { Frame, Light } from '../render/frame';
import type { Assets } from './assets';

interface Scorch {
  x: number;
  y: number;
  variant: number;
  age: number;
}

/** Seconds a scorch mark takes to fade away. */
const SCORCH_SECONDS = 30;
const MAX_SCORCH = 24;

/**
 * Draws the machines into the world: the drill rig with its spinning bit
 * and cables, the moles with their helmet lamps, the charges they plant,
 * sticks of dynamite, tiles that burn, and the soot blasts leave. Like
 * every view it only reads the simulation.
 */
export class MachineView {
  private readonly rig: AtlasRect;
  private readonly bits: AtlasRect[] = [];
  private readonly twin: AtlasRect[] = [];
  private readonly side: AtlasRect[] = [];
  private readonly white: AtlasRect;
  private readonly frames = new Map<string, AtlasRect>();
  private readonly scorches: Scorch[] = [];
  private seconds = 0;

  constructor(private readonly assets: Assets) {
    this.rig = assets.rect('rig');
    this.white = assets.rect('white');
    for (let f = 0; f < BIT_FRAMES; f++) {
      this.bits.push(assets.rect(`bit_${f}`));
      this.twin.push(assets.rect(`bit_twin_${f}`));
      this.side.push(assets.rect(`bit_side_${f}`));
    }
    for (const name of assets.names()) if (name.startsWith('mole_') || name === 'dynamite') this.frames.set(name, assets.rect(name));
  }

  /** Leaves a soot mark where a blast went off. */
  scorch(x: number, y: number): void {
    if (this.scorches.length >= MAX_SCORCH) this.scorches.shift();
    this.scorches.push({ x, y, variant: Math.floor(Math.random() * SCORCH_VARIANTS), age: 0 });
  }

  /** Forgets the soot (new game). */
  clear(): void {
    this.scorches.length = 0;
  }

  /** One simulation tick (ages the soot). */
  update(): void {
    this.seconds += TICK_DT;
    for (let i = this.scorches.length - 1; i >= 0; i--) {
      this.scorches[i].age += TICK_DT;
      if (this.scorches[i].age >= SCORCH_SECONDS) this.scorches.splice(i, 1);
    }
  }

  private sprite(frame: Frame, s: AtlasRect, x: number, y: number, flip = false, flash = 0, glow = 1): void {
    const u0 = flip ? s.x + s.w : s.x;
    const u1 = flip ? s.x : s.x + s.w;
    frame.batch.quad(Math.round(x) - frame.originX, Math.round(y) - frame.originY, s.w, s.h, u0, s.y, u1, s.y + s.h, 1, 1, 1, 1, flash, glow, 1, 0);
  }

  /** World y of the rig's top edge for this frame. */
  rigY(sim: Sim, alpha: number): number {
    const d = sim.drill;
    return d.prevY + (d.y - d.prevY) * alpha;
  }

  /** Everything lit: call inside the world pass with the atlas bound. */
  draw(frame: Frame, sim: Sim, alpha: number, cableTop: number): void {
    const top = frame.originY - TILE * 2;
    const bottom = frame.originY + frame.th + TILE;
    const d = sim.drill;
    // the rig hangs in its own lane, beside the lift's columns
    const col0 = d.lane(sim.lift.col0);

    if (d.installed) {
      const y = Math.round(this.rigY(sim, alpha));
      const shake = d.overdriving ? Math.round(Math.sin(this.seconds * 90)) : 0;
      const x = col0 * TILE - 1 + shake;
      // two steel cables from the headframe to the eyes on the roof of the rig
      if (y > cableTop) {
        for (const cx of [col0 * TILE + 4, col0 * TILE + 28]) {
          const y0 = Math.max(cableTop, top);
          if (y > y0) {
            const w = this.white;
            frame.batch.quad(cx + shake - frame.originX, y0 - frame.originY, 1, y - y0, w.x + 1, w.y + 1, w.x + 2, w.y + 2, 0.24, 0.26, 0.32, 1, 0, 0, 1, 1);
          }
        }
      }
      if (y > top && y < bottom) {
        const f = Math.floor(d.spin * 18) % BIT_FRAMES;
        const hot = d.overdriving ? 0.3 + Math.sin(this.seconds * 30) * 0.1 : 0;
        const glow = d.overdriving ? 3 : 1;
        const [c0, c1] = d.span(sim.lift.col0);
        // side bits first (toward the lift's columns), the housing over their struts
        for (let c = c0; c <= c1; c++) {
          if (c === col0 || c === col0 + 1) continue;
          const s = this.side[f];
          this.sprite(frame, s, c * TILE + 8 - s.w / 2 + shake, y + 9, c > col0, hot, glow);
        }
        const bit = sim.extras.has('secondBit') ? this.twin[f] : this.bits[f];
        this.sprite(frame, bit, col0 * TILE + 16 - Math.floor(bit.w / 2) + shake, y + 13, false, hot, glow);
        this.sprite(frame, this.rig, x, y);
      }
    }

    // the moles
    for (const m of sim.crew.moles) {
      const mx = m.px + (m.x - m.px) * alpha;
      const my = m.py + (m.y - m.py) * alpha;
      if (my < top || my > bottom) continue;
      const [name, flip] = this.pose(m, sim);
      const s = this.frames.get(`mole_${name}`);
      if (s) this.sprite(frame, s, mx, my, flip);
      if (m.sackOre.length > 0 && name !== 'climb_0' && name !== 'climb_1') {
        const sack = this.frames.get('mole_sack');
        if (sack) this.sprite(frame, sack, mx, my, m.facing < 0);
      }
    }

    // charges the moles planted
    const charge = this.frames.get('mole_charge');
    if (charge) {
      for (const c of sim.crew.charges) {
        const col = c.cell % sim.world.cols;
        const row = (c.cell - col) / sim.world.cols;
        this.sprite(frame, charge, col * TILE + 10, row * TILE + 6, false, c.armed && Math.floor(this.seconds * 8) % 2 === 0 ? 0.4 : 0);
      }
    }

    // sticks of dynamite
    const stick = this.frames.get('dynamite');
    if (stick) {
      for (const s of sim.explosives.sticks) {
        const sx = s.px + (s.x - s.px) * alpha;
        const sy = s.py + (s.y - s.py) * alpha;
        const blink = s.fuse < 0.4 && Math.floor(this.seconds * 16) % 2 === 0 ? 0.6 : 0;
        this.sprite(frame, stick, sx - stick.w / 2, sy - stick.h / 2, false, blink);
      }
    }
  }

  /** Which frame a mole shows, and whether it is mirrored. */
  private pose(m: Mole, sim: Sim): [string, boolean] {
    const flip = m.facing < 0;
    const t = m.t;
    switch (m.act) {
      case MoleAct.Daze:
        return [`daze_${Math.floor(t * 4) % 2}`, flip];
      case MoleAct.Dig:
        return [`dig_${Math.floor(t * 8) % 2}`, flip];
      case MoleAct.Plant:
        return ['plant', flip];
      case MoleAct.Fall:
        return ['fall', flip];
      case MoleAct.Climb: {
        // against whichever wall is beside it; in open space it just hangs on
        const w = sim.world;
        const col = Math.round(m.x / TILE);
        const row = Math.round(m.y / TILE);
        const right = w.isSolid(col + 1, row);
        const left = w.isSolid(col - 1, row);
        if (right || left) return [`climb_${Math.floor(t * 6) % 2}`, !right];
        return [`walk_${Math.floor(t * 6) % 2}`, flip];
      }
      case MoleAct.Walk:
        return [`walk_${Math.floor(t * 8) % 2}`, flip];
      default:
        return [Math.floor(t * 1.3) % 7 === 0 ? 'idle_1' : 'idle_0', flip];
    }
  }

  /** The machines' lights: the rig's lamp, a hot bit, helmet lamps, burning fuses. */
  light(frame: Frame, sim: Sim, alpha: number, out: Light[]): void {
    const d = sim.drill;
    const col0 = sim.drill.lane(sim.lift.col0);
    if (d.installed) {
      const y = this.rigY(sim, alpha);
      out.push({ x: col0 * TILE + 5, y: y + 8, radius: 54, r: 1, g: 0.82, b: 0.5, intensity: 0.45, height: 18, shadow: false });
      if (d.overdriving) {
        const flick = 0.85 + Math.sin(this.seconds * 37) * 0.15;
        out.push({ x: col0 * TILE + 16, y: y + 24, radius: 80, r: 1, g: 0.55, b: 0.2, intensity: 1.3 * flick, height: 12, shadow: true });
        frame.glow(col0 * TILE + 16, y + 22, 14, 1, 0.6, 0.25, 0.9);
      }
    }
    for (const m of sim.crew.moles) {
      const mx = m.px + (m.x - m.px) * alpha;
      const my = m.py + (m.y - m.py) * alpha;
      out.push({ x: mx + (m.facing < 0 ? 3 : 12), y: my + 5, radius: 30, r: 1, g: 0.85, b: 0.55, intensity: 0.4, height: 10, shadow: false });
    }
    for (const s of sim.explosives.sticks) {
      const flick = 0.7 + Math.random() * 0.5;
      out.push({ x: s.x, y: s.y - 6, radius: 36, r: 1, g: 0.7, b: 0.3, intensity: 0.7 * flick, height: 10, shadow: false });
    }
    for (const c of sim.crew.charges) {
      if (!c.armed) continue;
      const col = c.cell % sim.world.cols;
      const row = (c.cell - col) / sim.world.cols;
      out.push({ x: col * TILE + 11, y: row * TILE + 5, radius: 24, r: 1, g: 0.7, b: 0.3, intensity: 0.5 + Math.random() * 0.3, height: 8, shadow: false });
    }
    // burning ground glows
    let n = 0;
    for (const b of sim.explosives.burning) {
      if (n++ > 30) break;
      const col = b.cell % sim.world.cols;
      const row = (b.cell - col) / sim.world.cols;
      frame.glow(col * TILE + 8, row * TILE + 8, 9, 1, 0.45, 0.15, 0.35 + Math.random() * 0.2);
    }
  }

  /** Soot from blasts, over the lit scene. Call in the effects pass with alpha blending and the atlas bound. */
  drawScorch(frame: Frame): void {
    for (const sc of this.scorches) {
      const s = this.assets.rect(`scorch_${sc.variant}`);
      const fade = Math.min(1, sc.age * 8) * (1 - sc.age / SCORCH_SECONDS);
      frame.batch.quad(
        Math.round(sc.x - s.w / 2) - frame.originX, Math.round(sc.y - s.h / 2) - frame.originY, s.w, s.h,
        s.x, s.y, s.x + s.w, s.y + s.h,
        1, 1, 1, 0.7 * fade,
        0, 0, 0, 0,
      );
    }
  }
}
