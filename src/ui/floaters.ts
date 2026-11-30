import { COLORS, type Color } from '../art/ramps';
import { TICK_DT } from '../config';
import type { UICanvas } from './canvas';

interface Floater {
  text: string;
  x: number;
  y: number;
  color: Color;
  /** Anchored in the world (moves with the camera) or on the screen. */
  world: boolean;
  big: boolean;
  age: number;
  life: number;
}

interface Banner {
  title: string;
  sub: string;
  age: number;
}

interface Shout {
  title: string;
  sub: string;
  color: Color;
  age: number;
}

const BANNER_SECONDS = 2.6;
const SHOUT_SECONDS = 1.9;

/**
 * Short-lived text: numbers that float up from where something paid out, and
 * the banner for a milestone. Drawn on the interface layer so it stays sharp
 * and readable whatever the light is doing.
 */
export class Floaters {
  private readonly list: Floater[] = [];
  private banner: Banner | null = null;
  private shoutNow: Shout | null = null;

  add(text: string, x: number, y: number, color: Color = COLORS.gold, world = true, big = false): void {
    if (this.list.length > 40) this.list.shift();
    this.list.push({ text, x, y, color, world, big, age: 0, life: big ? 1.5 : 1.15 });
  }

  showBanner(title: string, sub: string): void {
    this.banner = { title, sub, age: 0 };
  }

  /** A loud line across the play area (the magnitude of a cave-in). A new one replaces the old. */
  shout(title: string, sub: string, color: Color = COLORS.cream): void {
    this.shoutNow = { title, sub, color, age: 0 };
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
    if (this.banner) {
      this.banner.age += TICK_DT;
      if (this.banner.age >= BANNER_SECONDS) this.banner = null;
    }
  }

  /** `camX`, `camY`: world pixel at the top left of the view. `centerX`: middle of the play area. */
  draw(c: UICanvas, camX: number, camY: number, centerX: number): void {
    for (const f of this.list) {
      const t = f.age / f.life;
      const rise = (1 - (1 - t) * (1 - t)) * (f.big ? 30 : 22);
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const x = f.world ? f.x - camX : f.x;
      const y = (f.world ? f.y - camY : f.y) - rise;
      c.text(f.text, x, y, { font: f.big ? 'display' : 'bold', outline: true, align: 'center', color: f.color, alpha });
    }
    const sh = this.shoutNow;
    if (sh) {
      // slams in from slightly above, holds, then lifts away
      const drop = Math.max(0, 1 - sh.age / 0.09);
      const out = Math.max(0, (sh.age - (SHOUT_SECONDS - 0.45)) / 0.45);
      const alpha = 1 - out;
      const y = 104 - Math.round(drop * 10) - Math.round(out * 8);
      const w = Math.max(c.textWidth(sh.title, 'display'), c.textWidth(sh.sub, 'bold')) + 24;
      c.rect(centerX - w / 2, y - 5, w, 39, COLORS.ink, 0.5 * alpha);
      c.text(sh.title, centerX, y, { font: 'display', outline: true, align: 'center', color: drop > 0 ? COLORS.white : COLORS.bad, alpha });
      c.text(sh.sub, centerX, y + 21, { font: 'bold', outline: true, align: 'center', color: sh.color, alpha });
    }
    const b = this.banner;
    if (b) {
      const fadeIn = Math.min(1, b.age / 0.12);
      const fadeOut = Math.min(1, (BANNER_SECONDS - b.age) / 0.5);
      const alpha = Math.min(fadeIn, fadeOut);
      // it drops in from a few pixels above
      const y = 58 - Math.round((1 - fadeIn) * 6);
      const w = Math.max(c.textWidth(b.title, 'display'), c.textWidth(b.sub, 'bold')) + 28;
      c.rect(centerX - w / 2, y - 6, w, 42, COLORS.ink, 0.55 * alpha);
      c.rect(centerX - w / 2, y - 6, w, 1, COLORS.gold, 0.8 * alpha);
      c.rect(centerX - w / 2, y + 35, w, 1, COLORS.gold, 0.8 * alpha);
      c.text(b.title, centerX, y, { font: 'display', outline: true, align: 'center', color: COLORS.gold, alpha });
      c.text(b.sub, centerX, y + 22, { font: 'bold', outline: true, align: 'center', color: COLORS.cream, alpha });
    }
  }
}
