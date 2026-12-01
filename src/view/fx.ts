import { chipColors, isStone, Mat, type MatId } from '../art/materials';
import { RAMPS, RARITY_COLORS, rgb01 } from '../art/ramps';
import { TICK_DT } from '../config';
import { DustField } from '../render/dust';
import type { Frame, Light } from '../render/frame';
import { Chips, GpuParticles, type Solidity } from '../render/particles';

interface Flash {
  x: number;
  y: number;
  /** Pixels per second it drifts up (a blast's light rises with its smoke, so shadows move). */
  rise: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
  age: number;
  life: number;
}

/** A column of light standing over an opened chest or geode. */
interface Beam {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  age: number;
  life: number;
  height: number;
}

interface Ring {
  x: number;
  y: number;
  age: number;
  life: number;
  reach: number;
  strength: number;
}

const rand = (a: number, b: number): number => a + Math.random() * (b - a);

/**
 * The effect director: turns game events ("a tile was hit") into light,
 * particles, dust, shake and screen effects. Each entry here is one row of
 * the effect catalog in docs/RENDERING.md. Purely cosmetic, so it may use
 * Math.random.
 */
/** The most falling rock moves the view, in art pixels (at full shake and full trauma). */
const SHAKE_MAX = 2.5;

export class Fx {
  readonly particles: GpuParticles;
  readonly chips = new Chips();
  readonly dust: DustField;
  /** 0..1; shake grows with its square, so small hits barely move the view. */
  private trauma = 0;
  private seismic = 0;
  shakeX = 0;
  shakeY = 0;
  flash = 0;
  chroma = 0;
  /** Player settings, 0..1. */
  shakeScale = 1;
  flashScale = 1;
  private readonly flashes: Flash[] = [];
  private readonly rings: Ring[] = [];
  private readonly beams: Beam[] = [];
  /** Color of the current pick tier's sparks (null: the plain orange of the wooden pick). */
  pickTint: readonly [number, number, number] | null = null;
  private seconds = 0;

  constructor(private readonly frame: Frame) {
    this.particles = new GpuParticles(frame.gl, 20000);
    this.dust = new DustField(frame);
  }

  /** How hard the ground is shaking right now, 0..1 (drives the seismograph needle, not the camera). */
  get tremor(): number {
    return Math.max(this.trauma, this.seismic);
  }

  /**
   * Falling rock shakes the view, and nothing else does: a few art pixels
   * at most, mostly up and down, and only the biggest falls are felt
   * (the shake grows with the square of `trauma`). Digging, blasts, crits
   * and bosses flash and spark instead.
   */
  private rockShake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** The ground moves without the view moving: the seismograph's needle swings. */
  private groundShake(amount: number): void {
    this.seismic = Math.min(1, this.seismic + amount);
  }

  private light(x: number, y: number, radius: number, r: number, g: number, b: number, intensity: number, life: number, rise = 0): void {
    this.flashes.push({ x, y, rise, radius, r, g, b, intensity, age: 0, life });
  }

  private sparks(x: number, y: number, count: number, speed: number, up = 0): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283;
      const v = rand(0.3, 1) * speed;
      const c = RAMPS.spark[1 + Math.floor(Math.random() * 3)];
      this.particles.spawn(
        x, y, Math.cos(a) * v, Math.sin(a) * v - up, rand(0.18, 0.5), 340, 1,
        ((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, rand(1.6, 3.2), 2.2, 0.5,
      );
    }
  }

  private puff(x: number, y: number, mat: MatId, amount: number): void {
    if (this.frame.quality.dustField && this.dust.enabled) {
      this.dust.splat(x, y, 26 * amount, 0.5 * amount, 26, 0, -8);
      return;
    }
    // particle fallback for Low and Medium quality
    const [r, g, b] = dustColor(mat);
    for (let i = 0; i < Math.round(9 * amount); i++) {
      const a = Math.random() * 6.283;
      const v = rand(6, 30);
      this.particles.spawn(x + rand(-4, 4), y + rand(-4, 4), Math.cos(a) * v, Math.sin(a) * v - 10, rand(0.5, 1.1), -14, 2, r, g, b, 0.16, 3, 0, 1.6);
    }
  }

  /** Sparks in the color of the pick's tier, on top of the usual ones. */
  private tierSparks(x: number, y: number, count: number): void {
    const t = this.pickTint;
    if (!t) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283;
      const v = rand(60, 170);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 30, rand(0.2, 0.45), 260, 1, t[0], t[1], t[2], rand(2, 3), 2.2, 0.4);
    }
  }

  /** A pick strike that did not break the tile. */
  hit(x: number, y: number, mat: MatId): void {
    this.sparks(x, y, 6, 120, 30);
    this.tierSparks(x, y, 4);
    this.light(x, y, 44, 1, 0.82, 0.5, 0.8, 0.1);
    const colors = chipColors(mat);
    for (let i = 0; i < 2; i++) {
      this.chips.spawn(x + rand(-3, 3), y + rand(-3, 3), rand(-60, 60), rand(-130, -30), rand(0.5, 0.9), 1, colors[i % colors.length]);
    }
  }

  /** A tile breaks apart. */
  breakTile(x: number, y: number, mat: MatId): void {
    const colors = chipColors(mat);
    for (let i = 0; i < 13; i++) {
      const a = Math.random() * 6.283;
      const v = rand(30, 150);
      this.chips.spawn(
        x + rand(-6, 6), y + rand(-6, 6), Math.cos(a) * v, Math.sin(a) * v - 70,
        rand(0.6, 1.5), Math.random() < 0.35 ? 2 : 1, colors[Math.floor(Math.random() * colors.length)],
      );
    }
    this.sparks(x, y, isStone(mat) ? 10 : 4, 150, 40);
    this.tierSparks(x, y, 6);
    this.puff(x, y, mat, 1);
    this.light(x, y, 58, 1, 0.86, 0.6, 0.7, 0.14);
  }

  /** A big blast (effects lab now; dynamite and cave-in impacts later). */
  blast(x: number, y: number, scale = 1): void {
    this.groundShake(0.6 * scale);
    this.sparks(x, y, Math.round(140 * scale), 300 * scale, 60);
    for (let i = 0; i < 26 * scale; i++) {
      // embers that hang in the air
      const a = Math.random() * 6.283;
      const v = rand(10, 90);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, rand(0.8, 2), -30, 1, 1, 0.55, 0.15, rand(1.4, 2.4), 1.6, 0.8);
    }
    for (let i = 0; i < 40 * scale; i++) {
      const a = Math.random() * 6.283;
      const v = rand(60, 280);
      this.chips.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 90, rand(0.8, 1.8), Math.random() < 0.5 ? 2 : 1, RAMPS.rock[2 + Math.floor(Math.random() * 3)]);
    }
    if (this.frame.quality.dustField && this.dust.enabled) {
      this.dust.splat(x, y, 90 * scale, 1.1, 120 * scale, 0, -20);
    } else {
      for (let i = 0; i < 4; i++) this.puff(x + rand(-14, 14), y + rand(-14, 14), Mat.Rock, 1.5);
    }
    this.light(x, y, 190 * scale, 1, 0.78, 0.42, 3.2, 0.34);
    this.rings.push({ x, y, age: 0, life: 0.5, reach: 150 * scale, strength: 7 * scale });
    this.flash = Math.max(this.flash, 0.5 * this.flashScale);
    this.chroma = Math.max(this.chroma, 3 * this.flashScale);
  }

  /** An ore tile bursts: a pulse of light in the ore's color and a spray of glints. */
  oreBurst(x: number, y: number, light: readonly [number, number, number], strength: number): void {
    this.light(x, y, 70, light[0], light[1], light[2], 1.1 + strength, 0.22);
    for (let i = 0; i < 10 + strength * 10; i++) {
      const a = Math.random() * 6.283;
      const v = rand(40, 170);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 50, rand(0.25, 0.6), 240, 1, light[0], light[1], light[2], rand(1.6, 3), 2.4, 0.6);
    }
  }

  /** One glint from an ore that is still in the rock. */
  twinkle(x: number, y: number, light: readonly [number, number, number], strength: number): void {
    this.particles.spawn(x, y, 0, 0, rand(0.25, 0.5), 0, 1, light[0], light[1], light[2], 1.2 + strength * 2.2, 0.1, 0);
  }

  /** The glowing wake of a gem flying to the cage. */
  trail(x: number, y: number, light: readonly [number, number, number]): void {
    this.particles.spawn(x, y, rand(-8, 8), rand(-8, 8), rand(0.18, 0.34), 0, 1, light[0], light[1], light[2], 1.3, 1, 0);
  }

  /** A gem lands in the cage. */
  catch(x: number, y: number, light: readonly [number, number, number]): void {
    this.light(x, y, 30, light[0], light[1], light[2], 0.7, 0.1);
    for (let i = 0; i < 4; i++) {
      this.particles.spawn(x, y, rand(-50, 50), rand(-90, -20), rand(0.2, 0.4), 300, 1, light[0], light[1], light[2], 2, 2, 0.4);
    }
  }

  /** Coins fountain out when the cage sells. */
  coins(x: number, y: number, amount: number): void {
    const n = Math.min(60, 12 + Math.round(Math.log10(1 + amount) * 9));
    for (let i = 0; i < n; i++) {
      this.particles.spawn(x + rand(-5, 5), y, rand(-70, 70), rand(-220, -90), rand(0.6, 1.2), 420, Math.random() < 0.4 ? 2 : 1, 1, 0.82, 0.3, rand(1.6, 2.8), 0.6, 0.5);
    }
    this.light(x, y - 8, 80, 1, 0.8, 0.35, 1.6, 0.3);
  }

  /** A tile is smashed by falling rock: it flies apart, without the sparks and flash of a pick hit. */
  shatter(x: number, y: number, mat: MatId): void {
    const colors = chipColors(mat);
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * 6.283;
      const v = rand(30, 140);
      this.chips.spawn(
        x + rand(-6, 6), y + rand(-6, 6), Math.cos(a) * v, Math.sin(a) * v - 60,
        rand(0.5, 1.3), Math.random() < 0.35 ? 2 : 1, colors[Math.floor(Math.random() * colors.length)],
      );
    }
    if (isStone(mat)) this.sparks(x, y, 3, 120, 30);
  }

  /** Dust and grit trickling from rock that is about to fall. */
  trickle(x: number, y: number, mat: MatId): void {
    const [r, g, b] = dustColor(mat);
    for (let i = 0; i < 3; i++) {
      this.particles.spawn(x + rand(-7, 7), y, rand(-6, 6), rand(10, 50), rand(0.35, 0.8), 260, 1, r, g, b, 0.5, 1.2, 0);
    }
    if (Math.random() < 0.4) {
      const colors = chipColors(mat);
      this.chips.spawn(x + rand(-6, 6), y, rand(-20, 20), rand(0, 40), rand(0.5, 0.9), 1, colors[Math.floor(Math.random() * colors.length)]);
    }
  }

  /**
   * Falling rock comes down in one column. `weight` 0..1 scales everything
   * with how much landed and how hard; `shattered` pieces fly apart as chips.
   */
  slam(x: number, y: number, mat: MatId, weight: number, shattered: number): void {
    const colors = chipColors(mat);
    const chips = Math.min(14, 3 + Math.round(weight * 5) + shattered * 3);
    for (let i = 0; i < chips; i++) {
      const a = -Math.PI * rand(0.08, 0.92);
      const v = rand(50, 150 + weight * 110);
      this.chips.spawn(
        x + rand(-7, 7), y - rand(1, 10), Math.cos(a) * v, Math.sin(a) * v,
        rand(0.5, 1.3), Math.random() < 0.3 + weight * 0.3 ? 2 : 1, colors[Math.floor(Math.random() * colors.length)],
      );
    }
    if (this.frame.quality.dustField && this.dust.enabled) {
      // a curtain that rolls outward along the floor
      this.dust.splat(x, y - 6, 16 + weight * 18, 0.16 + weight * 0.22, 40 + weight * 70, 0, -10);
    } else {
      this.puff(x, y - 6, mat, 0.8 + weight * 1.2);
    }
    if (isStone(mat) && weight > 0.3) this.sparks(x, y - 2, 3 + Math.round(weight * 5), 140, 50);
    this.rockShake(0.02 + weight * 0.05);
  }

  /** A cave-in lets go or hits the ground: shake, and for big ones a shock ring and a flash. `size` 0..1. */
  quakeHit(x: number, y: number, size: number, ring: boolean): void {
    this.rockShake(0.12 + size * 0.6);
    if (!ring) return;
    this.rings.push({ x, y, age: 0, life: 0.45 + size * 0.25, reach: 70 + size * 170, strength: 3 + size * 6 });
    // rock does not light up when it lands: the picture jolts instead
    if (size > 0.5) {
      this.flash = Math.max(this.flash, (size - 0.4) * 0.3 * this.flashScale);
      this.chroma = Math.max(this.chroma, size * 2.2 * this.flashScale);
    }
  }

  /** While a quake lasts: embers and grit everywhere, and the ground never quite stops moving. */
  quaking(x: number, y: number): void {
    this.seismic = Math.max(this.seismic, 0.3);
    this.particles.spawn(x, y, rand(-20, 20), rand(-60, -10), rand(0.8, 1.8), -20, 1, 1, 0.5, 0.2, rand(1.2, 2.2), 1.4, 0.8);
  }

  /** A critical hit: a radial flash, a ring of sparks, a small shock ring. */
  crit(x: number, y: number, big: boolean): void {
    this.light(x, y, big ? 96 : 66, 1, 0.92, 0.62, big ? 2.4 : 1.6, 0.12);
    const n = big ? 18 : 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random() * 0.2;
      const v = big ? 230 : 170;
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(0.16, 0.28), 60, 1, 1, 0.9, 0.55, rand(2.4, 3.4), 3.5, 0.3);
    }
    this.rings.push({ x, y, age: 0, life: 0.25, reach: big ? 44 : 30, strength: big ? 3 : 2 });
  }

  /** Spark Strike: a spark streaks from one tile to another. */
  sparkJump(x: number, y: number, tx: number, ty: number): void {
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      this.particles.spawn(x + (tx - x) * k, y + (ty - y) * k, rand(-12, 12), rand(-12, 12), 0.1 + k * 0.16, 0, 1, 1, 0.86, 0.42, 2.6, 1, 0.2);
    }
    this.light(tx, ty, 42, 1, 0.85, 0.5, 0.9, 0.1);
  }

  /** A tile splinters: shards fly out in all directions. */
  splinter(x: number, y: number, mat: MatId): void {
    const colors = chipColors(mat);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const v = rand(100, 180);
      this.chips.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, rand(0.3, 0.6), 1, colors[i % colors.length]);
    }
    this.sparks(x, y, 5, 130, 20);
  }

  /** A lucky find: a golden burst over the ore. */
  lucky(x: number, y: number): void {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * 6.283;
      const v = rand(30, 120);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 60, rand(0.4, 0.9), 120, 1, 1, 0.86, 0.35, rand(2.2, 3.4), 2, 0.7);
    }
    this.light(x, y, 64, 1, 0.85, 0.35, 1.5, 0.28);
  }

  /** The drill bit grinding: grit and a little dust, sparks when it runs hot. */
  grind(x: number, y: number, mat: MatId, hot: boolean): void {
    const colors = chipColors(mat);
    this.chips.spawn(x + rand(-7, 7), y, rand(-80, 80), rand(-130, -40), rand(0.3, 0.6), 1, colors[Math.floor(Math.random() * colors.length)]);
    if (hot) this.sparks(x + rand(-6, 6), y, 3, 170, 50);
    if (Math.random() < 0.25) this.puff(x, y, mat, 0.22);
  }

  /** A mole's claws at work. */
  scrape(x: number, y: number, mat: MatId): void {
    const colors = chipColors(mat);
    for (let i = 0; i < 2; i++) {
      this.chips.spawn(x + rand(-3, 3), y + rand(-3, 3), rand(-50, 50), rand(-80, -20), rand(0.3, 0.5), 1, colors[i % colors.length]);
    }
  }

  /** A mole's charge pops: a small, bright crack. */
  pop(x: number, y: number): void {
    this.light(x, y, 56, 1, 0.8, 0.45, 1.5, 0.12);
    this.sparks(x, y, 10, 160, 30);
    this.puff(x, y, Mat.Rock, 0.5);
  }

  /** A burning fuse spits sparks. */
  fuse(x: number, y: number): void {
    this.particles.spawn(x + rand(-1, 1), y, rand(-30, 30), rand(-80, -20), rand(0.12, 0.28), 220, 1, 1, rand(0.6, 0.9), 0.3, rand(1.6, 2.6), 2, 0.8);
  }

  /**
   * Dynamite: everything of a big blast, scaled to its radius, plus a smoke
   * column and a light that rises with it, so the shadows move.
   */
  dynamite(x: number, y: number, radiusTiles: number, second: boolean): void {
    const scale = Math.min(1.6, radiusTiles / 2.6) * (second ? 0.7 : 1);
    this.blast(x, y, scale);
    this.light(x, y - 4, 120 * scale + 40, 1, 0.72, 0.4, 1.6, 0.9, 46);
    for (let i = 0; i < 14 * scale; i++) {
      const g = rand(0.16, 0.26);
      this.particles.spawn(x + rand(-8, 8), y + rand(-6, 4), rand(-14, 14), rand(-50, -20), rand(1.2, 2.4), -24, 2, g, g * 0.95, g * 0.9, 0.55, 0.8, 0, 3.2);
    }
  }

  /** Ground that keeps burning after a blast. */
  embers(x: number, y: number): void {
    this.particles.spawn(x + rand(-6, 6), y + rand(-4, 4), rand(-8, 8), rand(-50, -20), rand(0.4, 0.9), -40, 1, 1, rand(0.4, 0.6), 0.15, rand(1.6, 2.6), 1, 0.8);
  }

  /** Deep Magnet: a crackle of magnetism from the cage to the rubble it pulls apart. */
  magnetBeam(x0: number, y0: number, x1: number, y1: number): void {
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      this.particles.spawn(x0 + (x1 - x0) * k + rand(-3, 3), y0 + (y1 - y0) * k + rand(-3, 3), 0, 0, 0.12 + k * 0.2, 0, 1, 0.45, 0.9, 1, 2, 1, 0.5);
    }
    this.light(x1, y1, 40, 0.45, 0.9, 1, 1, 0.2);
  }

  /** The rig thumps down a row. */
  drillStep(x: number, y: number): void {
    this.puff(x, y, Mat.Rock, 0.35);
  }

  /** Rock came down somewhere (the session's call): the view jolts a little. */
  shake(amount: number): void {
    this.rockShake(amount);
  }

  /** A slow drift of motes in the air, so light has something to catch. */
  /**
   * The air of a biome: pollen near the surface, cold specks in Stone, amber
   * dust in the Fossil Beds, slow colored sparkles in the Crystal Caves.
   */
  motes(x: number, y: number, biome = 0): void {
    switch (biome) {
      case 1:
        this.particles.spawn(x, y, rand(-2, 2), rand(-2, 3), rand(4, 8), 0, 1, 0.75, 0.85, 1, 0.2, 0.2, 0.5);
        return;
      case 2:
        this.particles.spawn(x, y, rand(-6, 6), rand(-3, 2), rand(5, 9), -2, 1, 1, 0.72, 0.36, 0.3, 0.2, 0.7);
        return;
      case 3: {
        const [r, g, b] = Math.random() < 0.5 ? rgb01(RAMPS.crystalCyan[4]) : rgb01(RAMPS.crystalMagenta[4]);
        this.particles.spawn(x, y, rand(-2, 2), rand(-5, -1), rand(3, 6), 0, 1, r, g, b, 0.55, 0.2, 0.9);
        return;
      }
      case 4:
        // the Magma: embers drifting up through hot air
        this.particles.spawn(x, y, rand(-4, 4), rand(-16, -6), rand(2, 4), -3, 1, 1, rand(0.42, 0.62), 0.14, rand(1.2, 2), 0.3, 0.9);
        return;
      case 5:
        // the Ruins: pale green spores, very slow
        this.particles.spawn(x, y, rand(-3, 3), rand(-2, 2), rand(5, 9), 0, 1, 0.62, 0.95, 0.66, 0.4, 0.15, 0.5);
        return;
      case 6: {
        // the Core: pink motes that swell and fade
        const [r, g, b] = rgb01(RAMPS.corePink[4]);
        this.particles.spawn(x, y, rand(-2, 2), rand(-6, -2), rand(3, 6), 0, 1, r, g, b, 0.7, 0.2, 0.8, 2);
        return;
      }
      default:
        this.particles.spawn(x, y, rand(-3, 3), rand(-4, 2), rand(4, 8), 0, 1, 1, 0.92, 0.75, 0.22, 0.2, 0.6);
    }
  }

  /** A glint on the Mirror Plate where light falls on it (where it can be hurt). */
  glint(x: number, y: number): void {
    const [r, g, b] = rgb01(RAMPS.crystalCyan[5]);
    this.particles.spawn(x, y, 0, 0, rand(0.3, 0.6), 0, 1, r, g, b, 1.6, 1, 0.6, 0.4);
  }

  /** A drop of water falling from a ceiling in the Stone biome. */
  drip(x: number, y: number): void {
    this.particles.spawn(x, y, 0, 20, 1.1, 520, 1, 0.6, 0.78, 1, 0.5, 0.6, 0.1);
  }

  /** A light that lasts a while (a Crystal Pick's flash, the shafts through a broken slab). */
  lamp(x: number, y: number, radius: number, r: number, g: number, b: number, intensity: number, life: number): void {
    this.light(x, y, radius, r, g, b, intensity, life);
  }

  /** A hit on a slab: heavy chips in the plate's own colors; a fall or a blast throws dust as well. */
  slabHit(x: number, y: number, mat: MatId, heavy: boolean): void {
    const colors = chipColors(mat);
    for (let i = 0; i < (heavy ? 7 : 3); i++) {
      this.chips.spawn(x + rand(-5, 5), y + rand(-4, 2), rand(-90, 90), rand(-170, -50), rand(0.5, 1.1), heavy && i < 3 ? 2 : 1, colors[i % colors.length]);
    }
    this.sparks(x, y, heavy ? 10 : 4, heavy ? 200 : 130, 30);
    this.light(x, y, heavy ? 70 : 46, 1, 0.85, 0.6, heavy ? 1.2 : 0.7, 0.12);
    if (heavy) this.puff(x, y, mat, 0.8);
  }

  /**
   * A hit the slab's rule turned away: armor throws off dull sparks; an
   * unlit Mirror Plate gives back a cold glint and nothing else.
   */
  deflect(x: number, y: number, unlit: boolean): void {
    if (unlit) {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + rand(-1.2, 1.2);
        const v = rand(30, 90);
        this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(0.25, 0.5), 0, 1, 0.6, 0.85, 1, 1.6, 2, 0.6);
      }
      return;
    }
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + rand(-1.4, 1.4);
      const v = rand(80, 200);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(0.15, 0.3), 400, 1, 0.8, 0.8, 0.82, 1.2, 2.4, 0.2);
    }
  }

  /** Granite Shelf growing back: green motes rising off the plate. */
  regrow(x: number, y: number): void {
    this.particles.spawn(x + rand(-6, 6), y, rand(-4, 4), rand(-30, -14), rand(0.7, 1.2), -10, 1, 0.55, 0.95, 0.45, 1.4, 0.5, 0.5);
  }

  /**
   * A slab breaks: everything at once. A white-out, cracks racing to both
   * walls, the plate bursting into chips along its whole width, dust, a
   * shock ring and, for a moment, shafts of light through the breach.
   */
  slabBreak(x0: number, x1: number, y: number, mat: MatId): void {
    this.groundShake(1);
    const cx = (x0 + x1) / 2;
    this.flash = Math.max(this.flash, 0.9 * this.flashScale);
    this.chroma = 1;
    this.rings.push({ x: cx, y, age: 0, life: 0.5, reach: 160, strength: 6 });
    this.rings.push({ x: cx, y, age: -0.12, life: 0.6, reach: 240, strength: 3 });
    const colors = chipColors(mat);
    for (let x = x0 - 160; x <= x1 + 160; x += 10) {
      for (let i = 0; i < 3; i++) {
        this.chips.spawn(x + rand(-5, 5), y + rand(-16, 16), rand(-110, 110), rand(-220, -60), rand(0.7, 1.6), Math.random() < 0.4 ? 2 : 1, colors[i % colors.length]);
      }
      if ((x / 10) % 3 === 0) this.puff(x, y, mat, 1.1);
    }
    // the cracks racing along the plate to the walls
    for (let i = 0; i < 60; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const c = RAMPS.spark[2 + (i % 2)];
      this.particles.spawn(cx, y + rand(-14, 14), dir * rand(220, 520), rand(-20, 20), rand(0.25, 0.55), 0, 1, ...rgb01(c), 2.6, 1.2, 0.3);
    }
    this.sparks(cx, y, 120, 360, 80);
    this.light(cx, y, 260, 1, 0.9, 0.75, 3.2, 0.7, 30);
    // shafts of light through the breach, fading over two seconds
    const n = 3;
    for (let k = 0; k < n; k++) this.light(x0 + ((x1 - x0) * (k + 0.5)) / n, y + 20, 110, 1, 0.92, 0.75, 1.5, 2.2);
  }

  /** A chest bursts open: a column of light in its rarity's color, sparkles, a warm light. */
  chest(x: number, y: number, rarity: number): void {
    const [r, g, b] = rgb01(RARITY_COLORS[rarity] ?? RARITY_COLORS[0]);
    this.beams.push({ x, y, r, g, b, age: 0, life: 0.9 + rarity * 0.4, height: 60 + rarity * 30 });
    for (let i = 0; i < 14 + rarity * 10; i++) {
      const a = Math.random() * 6.283;
      const v = rand(40, 140 + rarity * 40);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 80, rand(0.5, 1.1), 160, 1, r, g, b, rand(2, 3.4), 1.6, 0.6);
    }
    this.light(x, y, 70 + rarity * 30, r, g, b, 1.3 + rarity * 0.5, 0.8 + rarity * 0.3);
  }

  /** A geode cracks: crystal shards fly, and a good one stands in a beam of its rarity. */
  geode(x: number, y: number, rarity: number): void {
    const shard = Math.random() < 0.5 ? RAMPS.crystalMagenta : RAMPS.crystalCyan;
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * 6.283;
      const v = rand(60, 190);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 50, rand(0.3, 0.7), 300, 1, ...rgb01(shard[3 + (i % 3)]), rand(2, 3), 2, 0.5);
    }
    this.breakTile(x, y, Mat.Rock);
    if (rarity > 0) this.chest(x, y, rarity);
  }

  /** A fossil comes free: dry golden dust rising, a soft light that lingers. */
  fossil(x: number, y: number): void {
    for (let i = 0; i < 22; i++) {
      this.particles.spawn(x + rand(-7, 7), y + rand(-5, 5), rand(-12, 12), rand(-40, -10), rand(0.8, 1.6), -16, 1, 1, 0.86, 0.55, rand(1, 1.8), 0.6, 0.4);
    }
    this.light(x, y, 64, 1, 0.85, 0.55, 1.2, 1.4);
  }

  /** A crystal cluster shatters into shards of its color. */
  crystalBreak(x: number, y: number, magenta: boolean): void {
    const ramp = magenta ? RAMPS.crystalMagenta : RAMPS.crystalCyan;
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.283;
      const v = rand(50, 170);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, rand(0.3, 0.8), 260, 1, ...rgb01(ramp[3 + (i % 3)]), rand(2, 3.2), 2, 0.6);
    }
    const [r, g, b] = rgb01(ramp[4]);
    this.light(x, y, 90, r, g, b, 1.6, 0.35);
  }

  /** Plate Cores leave a find: pink sparks spiralling up. */
  cores(x: number, y: number, count: number): void {
    const [r, g, b] = rgb01(RAMPS.plateCore[4]);
    for (let i = 0; i < 10 * count; i++) {
      const a = (i / (10 * count)) * 6.283 * 2;
      this.particles.spawn(x, y, Math.cos(a) * 50, -60 - i * 2, rand(0.6, 1.1), -20, 1, r, g, b, rand(2.4, 3.4), 1.2, 0.5);
    }
  }

  // ---------------------------------------------------- milestone 6

  /** Lava bursts out of a pocket (or seeps up through the Basalt Cap): molten drops, a hot light, steam. */
  lavaSpill(x: number, y: number, seep: boolean): void {
    const [r, g, b] = rgb01(RAMPS.lava[4]);
    for (let i = 0; i < (seep ? 10 : 22); i++) {
      const a = -Math.PI / 2 + rand(-1.3, 1.3);
      const v = rand(60, seep ? 120 : 210);
      this.particles.spawn(x + rand(-4, 4), y, Math.cos(a) * v, Math.sin(a) * v, rand(0.4, 0.9), 420, Math.random() < 0.4 ? 2 : 1, r, g * rand(0.8, 1.1), b, rand(2.4, 3.6), 1, 0.4);
    }
    this.steam(x, y - 4, seep ? 0.6 : 1);
    this.light(x, y, seep ? 80 : 120, 1, 0.5, 0.16, seep ? 1.4 : 2.2, 0.6);
  }

  /** A puff of smoke from the factory's stack: grey, slow, spreading as it climbs. */
  smoke(x: number, y: number): void {
    const g = rand(0.55, 0.72);
    this.particles.spawn(x + rand(-2, 2), y, rand(4, 14), rand(-26, -14), rand(1.6, 2.6), -6, 3, g, g * 0.98, g * 0.96, 0.22, 0.9, 0, 3.4);
  }

  /** The Forge's hammer lands: a spray of sparks off the hot bar. */
  forgeHit(x: number, y: number): void {
    this.sparks(x, y, 6, 120, 40);
    this.light(x, y, 30, 1, 0.6, 0.25, 1, 0.12);
  }

  /** The Smelter pours an ingot: a bright splash on the casting table. */
  pour(x: number, y: number): void {
    this.sparks(x, y, 8, 90, 50);
    this.light(x, y, 40, 1, 0.65, 0.3, 1.4, 0.3);
  }

  /** A floor of the factory goes up: dust along its deck, sparks from the welds, a warm flash. */
  floorBuilt(x0: number, x1: number, y0: number, y1: number): void {
    for (let x = x0 + 8; x < x1; x += 16) this.puff(x, y1 - 2, Mat.Rock, 0.8);
    for (let i = 0; i < 4; i++) this.sparks(rand(x0, x1), rand(y0, y1), 6, 140, 40);
    this.light((x0 + x1) / 2, (y0 + y1) / 2, 110, 1, 0.85, 0.55, 1.6, 0.5);
  }

  /** A drone's bit on rock: grit and a few cold sparks. */
  droneHit(x: number, y: number, mat: MatId): void {
    const colors = chipColors(mat);
    for (let i = 0; i < 2; i++) this.chips.spawn(x + rand(-3, 3), y + rand(-3, 3), rand(-60, 60), rand(-90, -20), rand(0.25, 0.45), 1, colors[i % colors.length]);
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * 6.283;
      const v = rand(40, 110);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 20, rand(0.12, 0.3), 260, 1, 0.75, 0.92, 1, rand(1.6, 2.4), 2.2, 0.4);
    }
  }

  /** A Sapper's chisel in a keystone: the drone's chips, and a spit of red sparks where the rock will give way. */
  sapperHit(x: number, y: number, mat: MatId): void {
    this.droneHit(x, y, mat);
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + rand(-1.2, 1.2);
      const v = rand(60, 140);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(0.15, 0.3), 300, 1, 1, 0.45, 0.25, rand(1.8, 2.6), 2.2, 0.5);
    }
    this.light(x, y, 26, 1, 0.5, 0.3, 0.5, 0.08);
  }

  /** A Breaker's ram on a slab or a rune lock: a dull flash where it lands (the slab's own hit says the rest). */
  droneBreak(x: number, y: number): void {
    const steel = RAMPS.steel;
    for (let i = 0; i < 2; i++) this.chips.spawn(x + rand(-3, 3), y + rand(-2, 2), rand(-50, 50), rand(-110, -40), rand(0.3, 0.5), 1, i === 0 ? steel[4] : steel[3]);
    this.light(x, y, 30, 0.6, 0.7, 1, 0.6, 0.08);
  }

  /** A Hauler gathers the gems around it: green and gold motes rise as they are sent off. */
  haul(x: number, y: number, count: number): void {
    const n = Math.min(14, 4 + count * 2);
    for (let i = 0; i < n; i++) {
      const gold = i % 3 === 0;
      this.particles.spawn(x + rand(-10, 10), y + rand(-4, 4), rand(-12, 12), rand(-70, -30), rand(0.35, 0.7), -20, 1, gold ? 1 : 0.55, gold ? 0.85 : 1, gold ? 0.4 : 0.6, rand(1.6, 2.4), 1.6, 0.6);
    }
    this.light(x, y, 34, 0.6, 1, 0.65, 0.7, 0.18);
  }

  /** Steam rising: lava setting, something dropped into it, an overheated pick. */
  steam(x: number, y: number, amount = 1): void {
    for (let i = 0; i < Math.round(8 * amount); i++) {
      const g = rand(0.62, 0.8);
      this.particles.spawn(x + rand(-6, 6), y + rand(-3, 3), rand(-10, 10), rand(-46, -20), rand(0.6, 1.3), -20, 2, g, g, g * 1.04, 0.3, 1.2, 0, 2.6);
    }
  }

  /** The pick overheats: red sparks and a burst of steam at its head. */
  overheat(x: number, y: number): void {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.283;
      const v = rand(40, 140);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, rand(0.2, 0.5), 260, 1, 1, rand(0.2, 0.35), 0.1, rand(2, 3), 2, 0.6);
    }
    this.steam(x, y, 1.4);
    this.light(x, y, 60, 1, 0.3, 0.12, 1.6, 0.4);
  }

  /** An arch comes down: dust and stone chips along its whole span. */
  archFall(x: number, y: number, stones: number): void {
    for (let i = 0; i < Math.min(5, 1 + Math.floor(stones / 4)); i++) this.puff(x + rand(-40, 40), y + rand(0, 50), Mat.Masonry, 1.4);
    this.rockShake(0.3);
  }

  /** A rune stone opens: its glyph's light rises in green sparks, and the cave lights up green for a moment. */
  rune(x: number, y: number): void {
    const [r, g, b] = rgb01(RAMPS.rune[4]);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283;
      this.particles.spawn(x + Math.cos(a) * 4, y + Math.sin(a) * 4, Math.cos(a) * 40, Math.sin(a) * 40 - 40, rand(0.7, 1.3), -30, 1, r, g, b, rand(2.4, 3.4), 1.4, 0.5);
    }
    this.light(x, y, 110, r, g, b, 2, 1.2);
    this.rings.push({ x, y, age: 0, life: 0.45, reach: 70, strength: 3 });
  }

  /** A rune lock breaks: a green ring and stone chips; the last one breaks the whole seal. */
  lockBreak(x: number, y: number, last: boolean): void {
    this.rune(x, y);
    this.breakTile(x, y, Mat.Masonry);
    if (!last) return;
    this.flash = Math.max(this.flash, 0.5 * this.flashScale);
    this.rings.push({ x, y, age: 0, life: 0.6, reach: 200, strength: 5 });
  }

  /** Core rock grows back: pink motes drawn into the cell, a soft glow. */
  coreGrow(x: number, y: number): void {
    const [r, g, b] = rgb01(RAMPS.corePink[4]);
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * 6.283;
      const d = rand(8, 14);
      this.particles.spawn(x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 2.4, -Math.sin(a) * d * 2.4, 0.4, 0, 1, r, g, b, rand(1.6, 2.4), 0.6, 0.4);
    }
    this.light(x, y, 40, r, g, b, 0.9, 0.5);
  }

  /** The Bedrock takes on its next rule: a ring through the plate and a flash in its color. */
  phase(x: number, y: number): void {
    const [r, g, b] = rgb01(RAMPS.corePink[3]);
    this.rings.push({ x, y, age: 0, life: 0.7, reach: 260, strength: 5 });
    this.light(x, y, 200, r, g, b, 2.4, 0.8);
    this.chroma = Math.max(this.chroma, 2 * this.flashScale);
  }

  /** A soft ripple through the picture (the Core's heartbeat). */
  ripple(x: number, y: number, reach: number, strength: number): void {
    this.rings.push({ x, y, age: 0, life: 0.9, reach, strength });
  }

  /** A flare catches: a shower of sparks. */
  flareLit(x: number, y: number): void {
    this.sparks(x, y, 24, 160, 40);
    this.light(x, y, 70, 1, 0.5, 0.4, 1.6, 0.3);
  }

  /** A pillar charge goes off on its prop. */
  pillar(x: number, y: number): void {
    this.blast(x, y, 0.45);
  }

  /** The Seismic Hammer: the whole view jumps, rings spread, dust everywhere. */
  hammer(x: number, y: number): void {
    this.groundShake(1);
    this.flash = Math.max(this.flash, 0.35 * this.flashScale);
    this.chroma = Math.max(this.chroma, 4 * this.flashScale);
    this.rings.push({ x, y, age: 0, life: 0.7, reach: 320, strength: 8 });
    this.rings.push({ x, y, age: -0.15, life: 0.8, reach: 420, strength: 4 });
    for (let i = 0; i < 6; i++) this.puff(x + rand(-160, 160), y + rand(-90, 90), Mat.Rock, 1.2);
  }

  /** The Rubble Chute takes a tile: a puff of grit at the bottom of the shaft. */
  chute(x: number, y: number, mat: MatId): void {
    this.puff(x, y, mat, 0.5);
  }

  // ---------------------------------------------------- milestone 7

  /** A level-up: a ring of gold sparks bursting out, a column of light, embers rising, a warm flash and a ring. */
  levelUp(x: number, y: number): void {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * 6.283;
      const v = rand(120, 190);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, rand(0.5, 0.9), 80, 1, 1, 0.86, 0.4, rand(2.4, 3.4), 2, 0.6);
    }
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * 6.283;
      const v = rand(30, 70);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 20, rand(0.6, 1), 40, 2, 1, 0.97, 0.85, rand(1.8, 2.6), 1.4, 0.3);
    }
    for (let i = 0; i < 16; i++) {
      this.particles.spawn(x + rand(-10, 10), y + rand(-4, 4), rand(-10, 10), rand(-120, -60), rand(0.8, 1.4), -30, 1, 1, 0.95, 0.7, rand(1.4, 2.4), 1, 0.4);
    }
    this.beams.push({ x, y, r: 1, g: 0.85, b: 0.4, age: 0, life: 1.1, height: 100 });
    this.light(x, y, 130, 1, 0.85, 0.45, 2.4, 0.6);
    this.rings.push({ x, y, age: 0, life: 0.5, reach: 90, strength: 3.5 });
  }

  /** A museum piece comes out: a warm column of light and sparkles rising slowly. */
  piece(x: number, y: number): void {
    for (let i = 0; i < 20; i++) {
      this.particles.spawn(x + rand(-6, 6), y + rand(-6, 6), rand(-14, 14), rand(-60, -20), rand(0.8, 1.5), -20, 1, 1, 0.9, 0.55, rand(1.4, 2.4), 0.8, 0.5);
    }
    this.light(x, y, 72, 1, 0.88, 0.55, 1.4, 1.2);
    this.beams.push({ x, y, r: 1, g: 0.86, b: 0.5, age: 0, life: 1.2, height: 70 });
  }

  /** A museum set is whole: a fountain of gold and white, a tall beam, a flash and a ring. */
  setComplete(x: number, y: number): void {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.283;
      const v = rand(60, 260);
      const white = i % 3 === 0;
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 120, rand(0.8, 1.6), 200, 1, 1, white ? 1 : 0.84, white ? 1 : 0.4, rand(2.2, 3.6), 1.6, 0.7);
    }
    this.beams.push({ x, y, r: 1, g: 0.86, b: 0.45, age: 0, life: 2, height: 140 });
    this.light(x, y, 160, 1, 0.86, 0.5, 2.2, 1.2);
    this.rings.push({ x, y, age: 0, life: 0.6, reach: 140, strength: 3 });
    this.flash = Math.max(this.flash, 0.15 * this.flashScale);
  }

  /** A golden tile glints (now and then, for each one in view). */
  goldGlint(x: number, y: number): void {
    this.particles.spawn(x, y, rand(-4, 4), rand(-14, -4), rand(0.3, 0.6), 0, 1, 1, 0.9, 0.5, rand(1.6, 2.6), 1, 0.5);
  }

  /** A golden tile breaks in time: gold bursts out with coins and a flash. */
  goldenHit(x: number, y: number, value: number): void {
    this.lucky(x, y);
    this.coins(x, y - 4, value);
    this.light(x, y, 90, 1, 0.82, 0.35, 2, 0.4);
  }

  /** The lost cart is caught: splinters of wood and iron, sparks, dust. */
  cartHit(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.283;
      const v = rand(80, 200);
      this.chips.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 80, rand(0.4, 0.8), 1, i % 2 === 0 ? RAMPS.wood[3] : RAMPS.steel[3]);
    }
    this.sparks(x, y, 10, 160, 30);
    this.puff(x, y, Mat.Rock, 0.8);
  }

  // ---------------------------------------------------- milestone 8

  /** A blow on the Heart: chips of its rock, pink sparks, a flush of its light. */
  heartHit(x: number, y: number, heavy: boolean): void {
    const colors = chipColors(Mat.Heart);
    for (let i = 0; i < (heavy ? 8 : 3); i++) {
      this.chips.spawn(x + rand(-5, 5), y + rand(-4, 2), rand(-90, 90), rand(-170, -50), rand(0.5, 1.1), heavy && i < 3 ? 2 : 1, colors[i % colors.length]);
    }
    const [r, g, b] = rgb01(RAMPS.corePink[4]);
    for (let i = 0; i < (heavy ? 10 : 4); i++) {
      const a = Math.random() * 6.283;
      const v = rand(60, heavy ? 200 : 130);
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, rand(0.25, 0.5), 300, 1, r, g, b, rand(1.4, 2.2), 1.6, 0.4);
    }
    this.light(x, y, heavy ? 80 : 50, r, g, b, heavy ? 1.5 : 0.8, 0.14);
  }

  /**
   * The Heart breaks: the brightest moment of the game. A white-out, the
   * picture splitting into its colors, rings through everything, a fountain
   * of the Heart's rock and of pink and white light, beams, and a light that
   * fills the chamber and fades slowly.
   */
  heartBreak(x: number, y: number): void {
    this.groundShake(1);
    this.flash = Math.max(this.flash, 1 * this.flashScale);
    this.chroma = Math.max(this.chroma, 6 * this.flashScale);
    this.rings.push({ x, y, age: 0, life: 0.6, reach: 260, strength: 9 });
    this.rings.push({ x, y, age: -0.15, life: 0.9, reach: 420, strength: 5 });
    this.rings.push({ x, y, age: -0.4, life: 1.2, reach: 560, strength: 3 });
    const colors = chipColors(Mat.Heart);
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * 6.283;
      const v = rand(80, 320);
      this.chips.spawn(x + rand(-30, 30), y + rand(-24, 24), Math.cos(a) * v, Math.sin(a) * v - 120, rand(0.8, 1.8), Math.random() < 0.4 ? 2 : 1, colors[i % colors.length]);
    }
    const [r, g, b] = rgb01(RAMPS.corePink[4]);
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * 6.283;
      const v = rand(60, 420);
      const white = i % 4 === 0;
      this.particles.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 60, rand(0.6, 1.8), 120, 1, white ? 1 : r, white ? 1 : g, white ? 1 : b, rand(2, 3.6), 2, 0.6);
    }
    for (let k = -1; k <= 1; k++) this.beams.push({ x: x + k * 26, y, r, g, b, age: 0, life: 2.6, height: 220 });
    this.light(x, y, 300, r, g, b, 4, 2.5, 40);
    this.light(x, y, 180, 1, 1, 1, 3, 0.4);
    for (let i = 0; i < 8; i++) this.puff(x + rand(-120, 120), y + rand(-50, 50), Mat.Heart, 1.3);
  }

  /** The ground heaves before a Tectonic Shift: the view shakes ever harder and dust falls everywhere. */
  shiftHeave(x0: number, x1: number, y0: number, y1: number, k: number): void {
    this.seismic = Math.max(this.seismic, 0.3 + k * 0.7);
    this.chroma = Math.max(this.chroma, k * 2 * this.flashScale);
    if (Math.random() < 0.3 + k * 0.5) this.puff(rand(x0, x1), rand(y0, y1), Mat.Rock, 0.6 + k * 0.6);
  }

  /** The Shift happens: a white-out, and a ring through everything. */
  shiftFlash(x: number, y: number): void {
    this.flash = Math.max(this.flash, 1 * this.flashScale);
    this.chroma = Math.max(this.chroma, 4 * this.flashScale);
    this.rings.push({ x, y, age: 0, life: 0.8, reach: 500, strength: 7 });
  }

  /** A slab fragment comes up out of a cave-in (Plate Tectonics). */
  fragment(x: number, y: number): void {
    this.cores(x, y, 1);
    const [r, g, b] = rgb01(RAMPS.plateCore[4]);
    this.light(x, y, 70, r, g, b, 1.6, 0.6);
    this.beams.push({ x, y, r, g, b, age: 0, life: 1.1, height: 80 });
  }

  /** A tremor: dust comes down all over the view (the needle swings; the view does not shake). */
  tremorShake(x0: number, x1: number, y0: number, y1: number): void {
    this.groundShake(0.7);
    for (let i = 0; i < 8; i++) this.puff(rand(x0, x1), rand(y0, y1), Mat.Rock, 0.9);
  }

  /** One simulation tick. */
  update(world: Solidity): void {
    this.seconds += TICK_DT;
    this.particles.time = this.seconds;
    this.chips.update(world);
    this.trauma = Math.max(0, this.trauma - 2.4 * TICK_DT);
    this.seismic = Math.max(0, this.seismic - 1.7 * TICK_DT);
    // a slow jolt, not a buzz: a few art pixels at most, mostly vertical
    const power = this.trauma * this.trauma * SHAKE_MAX * this.shakeScale;
    this.shakeX = Math.round(Math.cos(this.seconds * 23) * power * 0.4);
    this.shakeY = Math.round(Math.sin(this.seconds * 31) * power);
    this.flash = Math.max(0, this.flash - 3.2 * TICK_DT);
    this.chroma = Math.max(0, this.chroma - 9 * TICK_DT);
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].age += TICK_DT;
      this.flashes[i].y -= this.flashes[i].rise * TICK_DT;
      if (this.flashes[i].age >= this.flashes[i].life) this.flashes.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].age += TICK_DT;
      if (this.rings[i].age >= this.rings[i].life) this.rings.splice(i, 1);
    }
    // a beam is a column of rising sparks, densest at its foot
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += TICK_DT;
      if (b.age >= b.life) {
        this.beams.splice(i, 1);
        continue;
      }
      const k = 1 - b.age / b.life;
      for (let n = 0; n < 3; n++) {
        const h = Math.random() * Math.random() * b.height;
        this.particles.spawn(b.x + rand(-3, 3) * (1 - h / b.height), b.y - h, 0, rand(-70, -30), rand(0.25, 0.5), -40, 1, b.r, b.g, b.b, 2.6 * k, 1, 0.3);
      }
    }
  }

  /** Adds this frame's transient lights to `out` and queues glows and shock rings. */
  emit(out: Light[]): void {
    for (const b of this.beams) {
      const k = 1 - b.age / b.life;
      this.frame.glow(b.x, b.y - b.height * 0.35, 12 + b.height * 0.25, b.r, b.g, b.b, 0.5 * k);
    }
    for (const f of this.flashes) {
      const k = 1 - f.age / f.life;
      out.push({ x: f.x, y: f.y, radius: f.radius, r: f.r, g: f.g, b: f.b, intensity: f.intensity * k * k, height: 22, shadow: f.radius > 100 });
      this.frame.glow(f.x, f.y, f.radius * 0.35, f.r, f.g * 0.8, f.b * 0.5, 0.5 * k * f.intensity);
    }
    for (const r of this.rings) {
      const t = r.age / r.life;
      const ease = 1 - (1 - t) * (1 - t);
      this.frame.shockwave(r.x, r.y, r.reach * ease, 14 + 18 * t, r.strength * (1 - t));
    }
  }
}

/** Dust tint (linear color) for a material. */
export function dustColor(mat: MatId): readonly [number, number, number] {
  if (mat === Mat.Sand) return [0.74, 0.64, 0.46];
  return isStone(mat) ? [0.5, 0.54, 0.64] : [0.6, 0.47, 0.36];
}
