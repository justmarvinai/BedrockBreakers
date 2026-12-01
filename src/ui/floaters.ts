import { COLORS, type Color } from '../art/ramps';
import { TICK_DT } from '../config';
import type { UICanvas } from './canvas';

/**
 * How loud a number is: 0 a trickle (small, quick), 1 plain, 2 big (the
 * display face), 3 huge (it drops in white on a dark plate and stays).
 */
export type NumberSize = 0 | 1 | 2 | 3;

interface Floater {
  text: string;
  x: number;
  y: number;
  color: Color;
  /** Anchored in the world (moves with the camera) or on the screen. */
  world: boolean;
  size: NumberSize;
  age: number;
  life: number;
}

const LIFE: Readonly<Record<NumberSize, number>> = { 0: 0.9, 1: 1.15, 2: 1.5, 3: 2.1 };
const RISE: Readonly<Record<NumberSize, number>> = { 0: 14, 1: 22, 2: 30, 3: 34 };

interface Banner {
  title: string;
  sub: string;
  age: number;
  color: Color;
  life: number;
}

interface Shout {
  title: string;
  sub: string;
  color: Color;
  age: number;
}

const BANNER_SECONDS = 2.6;
/** A banner with another one waiting stays up at least this long, then makes room. */
const BANNER_MIN_SECONDS = 1.6;
const BANNER_QUEUE = 4;
const SHOUT_SECONDS = 1.9;

/**
 * Short-lived text: numbers that float up from where something paid out, and
 * the banner for a milestone. Drawn on the interface layer so it stays sharp
 * and readable whatever the light is doing.
 */
export class Floaters {
  private readonly list: Floater[] = [];
  private banner: Banner | null = null;
  /** Banners that came while another was up: two in one tick (a flag and a biome) must not hide each other. */
  private readonly waiting: Banner[] = [];
  private shoutNow: Shout | null = null;

  /** A number or a word that floats up. `big`: true for the display face, or a size (see NumberSize). */
  add(text: string, x: number, y: number, color: Color = COLORS.gold, world = true, big: boolean | NumberSize = false): void {
    if (this.list.length > 40) this.list.shift();
    const size: NumberSize = big === true ? 2 : big === false ? 1 : big;
    this.list.push({ text, x, y, color, world, size, age: 0, life: LIFE[size] });
  }

  /** A banner across the top of the play area. `color`: of its title and rules (a biome's own color, say). */
  showBanner(title: string, sub: string, color: Color = COLORS.gold, seconds = BANNER_SECONDS): void {
    const banner = { title, sub, age: 0, color, life: seconds };
    if (!this.banner) this.banner = banner;
    else if (this.waiting.length < BANNER_QUEUE) this.waiting.push(banner);
  }

  /** A loud line across the play area (the magnitude of a cave-in). A new one replaces the old. */
  shout(title: string, sub: string, color: Color = COLORS.cream): void {
    this.shoutNow = { title, sub, color, age: 0 };
  }

  /** Forgets everything on show and waiting (a new run begins: the old one's news is stale). */
  clear(): void {
    this.list.length = 0;
    this.banner = null;
    this.waiting.length = 0;
    this.shoutNow = null;
  }

  /** One simulation tick. */
  update(): void {
    if (this.shoutNow) {
      this.shoutNow.age += TICK_DT;
      if (this.shoutNow.age >= SHOUT_SECONDS) this.shoutNow = null;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      this.list[i].age += TICK_DT;
      if (this.list[i].age >= this.list[i].life) this.list.splice(i, 1);
    }
    const b = this.banner;
    if (b) {
      b.age += TICK_DT;
      // the next one is waiting: fade out once this one has been read
      if (this.waiting.length > 0 && b.age >= BANNER_MIN_SECONDS) b.life = Math.min(b.life, b.age + 0.4);
      if (b.age >= b.life) this.banner = this.waiting.shift() ?? null;
    }
  }

  /**
   * `camX`, `camY`: world pixel at the top left of the view. `centerX`: middle
   * of the play area. `top`: how far the banner and the shout move down to
   * clear what is at the top of the play area (the boss bar).
   */
  draw(c: UICanvas, camX: number, camY: number, centerX: number, top = 0): void {
    for (const f of this.list) {
      const t = f.age / f.life;
      const rise = (1 - (1 - t) * (1 - t)) * RISE[f.size];
      const alpha = (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3) * (f.size === 0 ? 0.85 : 1);
      const x = f.world ? f.x - camX : f.x;
      let y = (f.world ? f.y - camY : f.y) - rise;
      if (f.size === 3) {
        // a huge one drops in white from a little above, on a dark plate, then takes its color
        const drop = Math.max(0, 1 - f.age / 0.1);
        y -= Math.round(drop * 8);
        const w = c.textWidth(f.text, 'display') + 10;
        c.rect(x - Math.floor(w / 2), y - 4, w, 21, COLORS.ink, 0.4 * alpha);
        c.text(f.text, x, y, { font: 'display', outline: true, align: 'center', color: f.age < 0.08 ? COLORS.white : f.color, alpha });
        continue;
      }
      c.text(f.text, x, y, { font: f.size === 0 ? 'body' : f.size === 1 ? 'bold' : 'display', outline: true, align: 'center', color: f.color, alpha });
    }
    const sh = this.shoutNow;
    if (sh) {
      // slams in from slightly above, holds, then lifts away
      const drop = Math.max(0, 1 - sh.age / 0.09);
      const out = Math.max(0, (sh.age - (SHOUT_SECONDS - 0.45)) / 0.45);
      const alpha = 1 - out;
      const y = 104 + top - Math.round(drop * 10) - Math.round(out * 8);
      const w = Math.max(c.textWidth(sh.title, 'display'), c.textWidth(sh.sub, 'bold')) + 24;
      c.rect(centerX - w / 2, y - 5, w, 39, COLORS.ink, 0.5 * alpha);
      c.text(sh.title, centerX, y, { font: 'display', outline: true, align: 'center', color: drop > 0 ? COLORS.white : COLORS.bad, alpha });
      c.text(sh.sub, centerX, y + 21, { font: 'bold', outline: true, align: 'center', color: sh.color, alpha });
    }
    const b = this.banner;
    if (b) {
      const fadeIn = Math.min(1, b.age / 0.12);
      const fadeOut = Math.min(1, (b.life - b.age) / 0.5);
      const alpha = Math.min(fadeIn, fadeOut);
      // it drops in from a few pixels above
      const y = 58 + top - Math.round((1 - fadeIn) * 6);
      const w = Math.max(c.textWidth(b.title, 'display'), c.textWidth(b.sub, 'bold')) + 28;
      c.rect(centerX - w / 2, y - 6, w, 42, COLORS.ink, 0.55 * alpha);
      c.rect(centerX - w / 2, y - 6, w, 1, b.color, 0.8 * alpha);
      c.rect(centerX - w / 2, y + 35, w, 1, b.color, 0.8 * alpha);
      c.text(b.title, centerX, y, { font: 'display', outline: true, align: 'center', color: b.color, alpha });
      c.text(b.sub, centerX, y + 22, { font: 'bold', outline: true, align: 'center', color: COLORS.cream, alpha });
    }
  }
}
