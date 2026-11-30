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

const BANNER_SECONDS = 2.6;

/**
 * Short-lived text: numbers that float up from where something paid out, and
 * the banner for a milestone. Drawn on the interface layer so it stays sharp
 * and readable whatever the light is doing.
 */
export class Floaters {
  private readonly list: Floater[] = [];
  private banner: Banner | null = null;

  add(text: string, x: number, y: number, color: Color = COLORS.gold, world = true, big = false): void {
    if (this.list.length > 40) this.list.shift();
    this.list.push({ text, x, y, color, world, big, age: 0, life: big ? 1.5 : 1.15 });
  }

  showBanner(title: string, sub: string): void {
    this.banner = { title, sub, age: 0 };
  }

  /** One simulation tick. */
  update(): void {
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
