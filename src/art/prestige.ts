/**
 * Art of milestone 8: the Core Shard, the Heart's icon for its boss bar,
 * and the four keystones of the Tectonic Tree. Icons are 16 x 16 and
 * outlined by the UI kit. The Heart in the world is a terrain material
 * (`materials.ts`), lit by the renderer like the rock around it.
 */
import { Pix } from './pix';
import { RAMPS, type Color } from './ramps';

const pink = RAMPS.corePink;
const heart = RAMPS.heart;
const steel = RAMPS.steel;
const brass = RAMPS.brass;
const pc = RAMPS.plateCore;
const GOLD: readonly Color[] = [0x7a4e16, 0xb87a24, 0xe8b040, 0xffd66b, 0xfff0b0];
const STONE: readonly Color[] = [0x2c2a36, 0x423e4e, 0x5c566a, 0x787086, 0x9a92a6];

/** Fills the convex polygon `pts` (pixel centers inside it), coloring each pixel by `shade(x, y)`. */
function fill(p: Pix, pts: readonly (readonly [number, number])[], shade: (x: number, y: number) => Color): void {
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let inside = true;
      for (let i = 0; i < pts.length && inside; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[(i + 1) % pts.length];
        if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) < 0) inside = false;
      }
      if (inside) p.set(x, y, shade(x, y));
    }
  }
}

export const PRESTIGE_ICONS: Record<string, (p: Pix) => void> = {
  shard(p) {
    // a Core Shard: a long crystal of the planet's core, lit from inside; two facets and a bright ridge
    const pts = [[9, 0], [13.5, 5], [8, 16], [3, 9]] as const;
    fill(p, pts, (x, y) => {
      // the ridge runs from the top point to the bottom point; left of it is the shaded facet
      const ridge = 9 + ((8 - 9) * y) / 16;
      return x + 0.5 < ridge ? pink[2] : pink[3];
    });
    p.line(9, 1, 8, 14, pink[5], 1);
    p.set(9, 2, pink[6]);
    p.set(9, 3, pink[6]);
    p.line(11, 4, 12, 5, pink[5], 1);
    p.set(5, 9, pink[1]);
    p.set(6, 11, pink[1]);
    // a spark of light at its heart
    p.set(8, 8, 0xffffff);
    p.set(7, 9, pink[4]);
  },
  heart(p) {
    // the Heart: a heart of rock with glowing seams, two lobes and a point
    p.disc(5, 5.5, 3.9, heart[3]);
    p.disc(11, 5.5, 3.9, heart[3]);
    fill(p, [[1.2, 6.5], [14.8, 6.5], [8, 15]], () => heart[3]);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (!p.has(x, y)) continue;
        // shade toward the lower right, a lit rim on the upper left of each lobe
        if (x + y > 17) p.set(x, y, heart[2]);
        if (x + y > 21) p.set(x, y, heart[1]);
      }
    }
    p.set(3, 3, heart[5]);
    p.set(4, 2, heart[5]);
    p.set(2, 4, heart[4]);
    p.set(9, 3, heart[4]);
    p.set(10, 2, heart[5]);
    // the seams, where the core shows through
    p.line(5, 6, 7, 9, pink[5], 1);
    p.line(7, 9, 6, 12, pink[4], 1);
    p.line(7, 9, 11, 8, pink[5], 1);
    p.line(11, 8, 12, 5, pink[4], 1);
    p.set(7, 9, 0xffffff);
  },
  keyPlate(p) {
    // Plate Tectonics: a slab breaks in two, and a Plate Core comes up out of the crack
    fill(p, [[0, 9], [7, 8], [8, 15], [0, 15]], (_x, y) => (y === 9 ? STONE[4] : y > 13 ? STONE[1] : STONE[2]));
    fill(p, [[9, 7], [16, 6], [16, 15], [10, 15]], (_x, y) => (y <= 7 ? STONE[4] : y > 13 ? STONE[1] : STONE[3]));
    p.line(1, 12, 3, 11, STONE[1], 1);
    p.line(12, 10, 14, 11, STONE[1], 1);
    // the core, rising, with its light on the edges of the crack
    p.disc(8, 4.5, 3.2, pc[2]);
    p.disc(8, 4.5, 2.1, pc[3]);
    p.disc(7.5, 4, 1, pc[5]);
    p.set(7, 8, pc[4]);
    p.set(9, 7, pc[4]);
    p.set(8, 9, pc[3]);
    p.set(4, 1, pc[4]);
    p.set(12, 1, pc[4]);
    p.set(13, 3, pc[3]);
  },
  keyBreaker(p) {
    // Breaker: a great hammer comes down, and the ground answers in rings
    p.line(13, 1, 8, 6, 0x8a5a2e, 2);
    p.line(13, 1, 9, 5, 0xc08850, 1);
    fill(p, [[2, 3], [7, 0], [11, 4], [6, 9]], (x, y) => (x + y < 9 ? steel[5] : steel[3]));
    p.line(3, 4, 7, 1, 0xe4ecee, 1);
    p.line(6, 9, 11, 4, steel[1], 1);
    // shock rings on the floor
    p.rect(0, 14, 16, 2, STONE[2]);
    p.rect(0, 14, 16, 1, STONE[3]);
    p.line(1, 12, 3, 10, GOLD[3], 1);
    p.line(5, 12, 4, 10, GOLD[4], 1);
    p.line(9, 12, 10, 10, GOLD[3], 1);
    p.line(12, 12, 14, 10, GOLD[2], 1);
  },
  keyLode(p) {
    // Mother Lode: a chunk of rock split open on a vein of gems
    fill(p, [[1, 6], [6, 2], [13, 3], [15, 9], [11, 15], [3, 14]], (x, y) => (x + y < 12 ? STONE[3] : x + y > 20 ? STONE[1] : STONE[2]));
    const gems: [number, number, Color, Color][] = [
      [5, 8, GOLD[3], GOLD[4]],
      [8, 6, 0xd84aa0, 0xff9ad6],
      [10, 9, 0x4ab0e8, 0xb8ecff],
      [7, 11, 0x5ad070, 0xc8ffb8],
      [11, 12, GOLD[2], GOLD[4]],
    ];
    for (const [x, y, c, hi] of gems) {
      p.rect(x, y, 2, 2, c);
      p.set(x, y, hi);
    }
    p.line(3, 13, 12, 4, GOLD[1], 1);
    p.set(8, 8, GOLD[4]);
  },
  keyClock(p) {
    // Clockwork: a brass gear with a clock face, still running after the Shift
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      p.disc(7.5 + Math.cos(a) * 6.2, 7.5 + Math.sin(a) * 6.2, 1.5, brass[2]);
    }
    p.disc(7.5, 7.5, 5.6, brass[3]);
    p.disc(7.5, 7.5, 4.3, 0xf2eee2);
    p.ring(7.5, 7.5, 4.3, 5, brass[1]);
    p.line(7, 7, 7, 4, 0x2a2438, 1);
    p.line(8, 8, 10, 9, 0x2a2438, 1);
    p.set(7, 7, brass[1]);
    p.set(8, 8, brass[1]);
    p.set(4, 3, brass[4]);
    p.set(3, 5, brass[4]);
  },
};
