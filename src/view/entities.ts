import type { AtlasRect } from '../art/atlas';
import { GEM_VARIANTS } from '../art/sprites';
import { SHAFT_W } from '../config';
import { GemState } from '../game/gems';
import { ORES, Ore, oreDef } from '../game/ores';
import type { Sim } from '../game/sim';
import type { Frame, Light } from '../render/frame';
import type { Assets } from './assets';

/** Most gems drawn inside the cage; the rest are under them. */
const CARGO_SHOWN = 9;
/** Halos are cheap but not free: at most this many flying gems get one. */
const GLOW_BUDGET = 40;

/**
 * Draws the moving things of the simulation into the world pass: the
 * headframe, the lift (rope, cage, what it carries) and loose ore. It only
 * reads the simulation; the one thing it remembers is which ores went into
 * the cage, so the pile inside shows what was collected.
 */
export class EntityView {
  private readonly cargo: number[] = [];
  private readonly gemRects: AtlasRect[] = [];
  private readonly headframe: AtlasRect;
  private readonly rope: AtlasRect;

  constructor(private readonly assets: Assets) {
    this.headframe = assets.rect('headframe');
    this.rope = assets.rect('rope');
    for (let o = 1; o < ORES.length; o++) {
      for (let v = 0; v < GEM_VARIANTS; v++) this.gemRects[o * GEM_VARIANTS + v] = assets.rect(`gem_${o}_${v}`);
    }
  }

  /** World y where the rope leaves the sheave wheel (cables hang from there too). */
  get ropeTop(): number {
    return -this.headframe.h + 2 + 17;
  }

  /** A gem of this ore landed in the cage. */
  loaded(ore: number): void {
    this.cargo.push(ore);
  }

  /** The cage was emptied (sold, or the game was reset). */
  emptied(): void {
    this.cargo.length = 0;
  }

  private sprite(frame: Frame, s: AtlasRect, x: number, y: number, flash = 0, glow = 1): void {
    frame.batch.quad(
      Math.round(x) - frame.originX, Math.round(y) - frame.originY, s.w, s.h,
      s.x, s.y, s.x + s.w, s.y + s.h,
      1, 1, 1, 1,
      flash, glow, 1, 0,
    );
  }

  private gemRect(ore: number, variant: number): AtlasRect {
    return this.gemRects[ore * GEM_VARIANTS + (variant % GEM_VARIANTS)] ?? this.gemRects[GEM_VARIANTS];
  }

  /** Headframe, rope and cage. `liftY`: world y of the cage floor, already interpolated. */
  drawLift(frame: Frame, sim: Sim, liftY: number): void {
    const { assets, rope } = this;
    const hf = this.headframe;
    const hfTop = -hf.h + 2;
    this.sprite(frame, hf, Math.floor(SHAFT_W / 2 - hf.w / 2), hfTop);

    const lift = sim.lift;
    const squash = lift.squash > 3 ? '_squash' : '';
    const tier = sim.cageTier > 0 ? `_t${sim.cageTier}` : '';
    const front = assets.rect(`cage_front${tier}${squash}`);
    const cageX = lift.centerX - front.w / 2;
    const cageTop = liftY - front.h + 1;

    // Rope from under the sheave wheel to the cage. Segments are counted up
    // from the cage, so the rope's twist travels with it.
    const ropeTop = hfTop + 17;
    const viewTop = frame.originY;
    const viewBottom = viewTop + frame.th;
    let y1 = cageTop + 1;
    if (y1 > viewBottom) y1 -= Math.ceil((y1 - viewBottom) / rope.h) * rope.h;
    while (y1 > ropeTop && y1 > viewTop) {
      const y0 = Math.max(ropeTop, y1 - rope.h);
      const cut = rope.h - (y1 - y0);
      frame.batch.quad(
        lift.centerX - 1 - frame.originX, y0 - frame.originY, rope.w, y1 - y0,
        rope.x, rope.y + cut, rope.x + rope.w, rope.y + rope.h,
        1, 1, 1, 1,
        0, 1, 1, 0,
      );
      y1 = y0;
    }

    // the cage is two layers, with the ore it carries between them
    this.sprite(frame, assets.rect(`cage_back${tier}${squash}`), cageX, cageTop);
    // a bigger cage shows more of its load
    const shown = Math.min(lift.load, CARGO_SHOWN + sim.cageTier * 3);
    for (let k = 0; k < shown; k++) {
      const ore = this.cargo[this.cargo.length - shown + k] ?? Ore.Coal;
      this.sprite(frame, this.gemRect(ore, k), lift.centerX - 11 + ((k * 7) % 15), liftY - 11 - Math.floor(k / 3) * 3);
    }
    this.sprite(frame, front, cageX, cageTop, lift.squash > 3 ? 0.12 : 0);
  }

  /** Loose ore: bouncing, lying around, or on its way to the cage. */
  drawGems(frame: Frame, sim: Sim, alpha: number, seconds: number): void {
    const g = sim.gems;
    const top = frame.originY - 12;
    const bottom = frame.originY + frame.th + 12;
    for (let i = 0; i < g.count; i++) {
      const x = g.px[i] + (g.x[i] - g.px[i]) * alpha;
      const y = g.py[i] + (g.y[i] - g.py[i]) * alpha;
      if (y < top || y > bottom) continue;
      // a fresh gem flashes white; one that is waiting for the cage pulses; one in flight burns bright
      const flash = g.age[i] < 0.1 ? 0.7 : 0;
      const glow = g.state[i] === GemState.Flying ? 2.6 : g.tagged[i] ? 1.5 + Math.sin(seconds * 9 + i) * 0.5 : 1;
      // (x, y) is the point the gem rests on: bottom center of its sprite
      this.sprite(frame, this.gemRect(g.ore[i], g.variant[i]), x - 4, y - 8, flash, glow);
    }
  }

  /** The lights of the entities: the lamp in the cage, and a halo around every gem in flight. */
  light(frame: Frame, sim: Sim, alpha: number, liftY: number, out: Light[]): void {
    // dimmed in daylight, where it would only wash the cage out
    const lamp = 0.25 + 0.4 * Math.min(1, Math.max(0, liftY / 80));
    out.push({ x: sim.lift.centerX, y: liftY - 16, radius: 96, r: 1, g: 0.78, b: 0.46, intensity: lamp, height: 40, shadow: true });

    const g = sim.gems;
    let budget = GLOW_BUDGET;
    for (let i = 0; i < g.count && budget > 0; i++) {
      if (g.state[i] !== GemState.Flying) continue;
      const c = oreDef(g.ore[i]).light;
      const x = g.px[i] + (g.x[i] - g.px[i]) * alpha;
      const y = g.py[i] + (g.y[i] - g.py[i]) * alpha;
      frame.glow(x, y - 4, 10, c[0], c[1], c[2], 0.55);
      budget--;
    }
  }
}
