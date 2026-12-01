import type { AtlasRect } from '../art/atlas';
import { CART_FRAMES, GOLDEN_VARIANTS } from '../art/meta';
import { ihash } from '../art/noise';
import { TICK_DT, TILE } from '../config';
import type { Sim } from '../game/sim';
import type { Frame, Light } from '../render/frame';
import type { Assets } from './assets';
import type { Fx } from './fx';

/** At most this many golden tiles carry a light of their own. */
const GOLDEN_LIGHTS = 8;

/**
 * What the random events put into the world: the golden vein (a seam of
 * gold over each of its tiles, glowing and glinting, with a light) and the
 * lost cart rolling along its floor. Reads the simulation, changes nothing.
 */
export class MetaView {
  private readonly cart: AtlasRect[] = [];
  private readonly golden: AtlasRect[] = [];
  private seconds = 0;

  constructor(assets: Assets) {
    for (let f = 0; f < CART_FRAMES; f++) this.cart.push(assets.rect(`cart_${f}`));
    for (let v = 0; v < GOLDEN_VARIANTS; v++) this.golden.push(assets.rect(`golden_${v}`));
  }

  /** One tick: golden tiles in view glint now and then. */
  update(sim: Sim, fx: Fx, viewTop: number, viewH: number): void {
    this.seconds += TICK_DT;
    const ev = sim.randomEvents;
    if (ev.golden.size === 0) return;
    const w = sim.world;
    for (const i of ev.golden) {
      if (Math.random() > 0.06) continue;
      const col = i % w.cols;
      const row = (i - col) / w.cols;
      const y = row * TILE;
      if (y < viewTop - TILE || y > viewTop + viewH) continue;
      fx.goldGlint(col * TILE + 2 + Math.random() * 12, y + 2 + Math.random() * 12);
    }
  }

  /** The golden vein's seams and the cart, into the world pass. */
  drawWorld(frame: Frame, sim: Sim, alpha: number): void {
    const b = frame.batch;
    const w = sim.world;
    const ev = sim.randomEvents;
    if (ev.golden.size > 0) {
      // flat over the rock and an occluder like it, so no light leaks through; it glows in a slow pulse
      const glow = 0.45 + 0.25 * Math.sin(this.seconds * 5);
      for (const i of ev.golden) {
        const col = i % w.cols;
        const row = (i - col) / w.cols;
        if (!w.isSolid(col, row)) continue;
        const s = this.golden[ihash(col, row, w.seed) % GOLDEN_VARIANTS];
        b.quad(col * TILE - frame.originX, row * TILE - frame.originY, TILE, TILE, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, glow, 1, 2);
      }
    }
    const cart = ev.cart;
    if (cart) {
      const x = cart.prevX + (cart.x - cart.prevX) * alpha;
      // the wheels turn with the distance rolled, and the tub rattles on the joints of the floor
      const f = Math.floor(Math.abs(x) / 3) % CART_FRAMES;
      const s = this.cart[f];
      const rattle = Math.floor(Math.abs(x) / 7) % 3 === 0 ? -1 : 0;
      b.quad(Math.round(x - s.w / 2) - frame.originX, Math.round(cart.y) - s.h + 1 + rattle - frame.originY, s.w, s.h, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, 1, 1, 0);
    }
  }

  /** The golden tiles' light, and a small lamp that makes the cart findable in the dark. */
  lights(frame: Frame, sim: Sim, out: Light[]): void {
    const w = sim.world;
    const ev = sim.randomEvents;
    let n = 0;
    for (const i of ev.golden) {
      if (n >= GOLDEN_LIGHTS) break;
      const col = i % w.cols;
      const row = (i - col) / w.cols;
      if (!w.isSolid(col, row)) continue;
      const x = col * TILE + 8;
      const y = row * TILE + 8;
      const pulse = 0.7 + 0.25 * Math.sin(this.seconds * 5 + n);
      out.push({ x, y, radius: 40, r: 1, g: 0.8, b: 0.35, intensity: 0.75 * pulse, height: 10, shadow: false });
      frame.glow(x, y, 9, 1, 0.75, 0.3, 0.35 * pulse);
      n++;
    }
    const cart = ev.cart;
    if (cart) {
      out.push({ x: cart.x, y: cart.y - 10, radius: 60, r: 1, g: 0.82, b: 0.5, intensity: 0.85, height: 20, shadow: false });
      frame.glow(cart.x, cart.y - 12, 8, 1, 0.8, 0.4, 0.3);
    }
  }
}
