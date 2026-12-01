/**
 * Art of milestone 7: the icons of perks, trophies, contracts and random
 * events, the museum's twenty new pieces, the lost cart, the golden vein
 * and the museum on the surface. Icons are 16 x 16 and outlined by the UI
 * kit; world sprites carry height and emissive like the rest. See
 * ART_GUIDE.md.
 */
import type { AtlasBuilder } from './atlas';
import { rnd } from './noise';
import { Pix } from './pix';
import { RAMPS, type Color } from './ramps';

const OUTLINE = 0x14111f;
const steel = RAMPS.steel;
const wood = RAMPS.wood;
const pink = RAMPS.corePink;
const GOLD: readonly Color[] = [0x7a4e16, 0xb87a24, 0xe8b040, 0xffd66b, 0xfff0b0];
const CREAM = 0xf2eee2;
const HANDS = 0x3a3048;

/** Icons of perks, trophies, levels and events (`icon_<name>`). */
export const META_ICONS: Record<string, (p: Pix) => void> = {
  crit(p) {
    // the burst of a crit: four long rays, four short ones, a white heart
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0;
      const a = (i / 8) * Math.PI * 2;
      const r = long ? 7 : 4.4;
      p.line(8, 8, Math.round(7.5 + Math.cos(a) * r), Math.round(7.5 + Math.sin(a) * r), long ? GOLD[3] : GOLD[2], long ? 2 : 1);
    }
    p.disc(7.5, 7.5, 2.4, GOLD[4]);
    p.rect(7, 7, 2, 2, 0xffffff);
  },
  spark(p) {
    // Ricochet: a hit comes down, bounces off the floor and goes on
    p.rect(1, 12, 14, 3, steel[3]);
    p.rect(1, 12, 14, 1, steel[5]);
    p.line(2, 2, 7, 10, GOLD[3], 1);
    p.line(8, 10, 13, 3, GOLD[3], 1);
    for (const [x, y] of [[11, 3], [12, 3], [13, 3], [13, 4], [13, 5]] as const) p.set(x, y, GOLD[3]);
    p.rect(7, 10, 2, 2, 0xffffff);
    p.set(6, 11, GOLD[4]);
    p.set(9, 11, GOLD[4]);
  },
  buildup(p) {
    // bars that grow while the pick is held
    const c = [0xc8722e, 0xffa93a, GOLD[3], GOLD[4]];
    for (let i = 0; i < 4; i++) {
      const h = 3 + i * 3;
      p.rect(1 + i * 4, 15 - h, 3, h, c[i]);
      p.rect(1 + i * 4, 15 - h, 3, 1, 0xfff7d6);
    }
  },
  finisher(p) {
    // a cracked block and the blow that finishes it
    p.rect(2, 3, 11, 11, steel[3]);
    p.rect(2, 3, 11, 1, steel[5]);
    p.rect(2, 13, 11, 1, steel[1]);
    p.line(3, 6, 6, 8, steel[1], 1);
    p.line(9, 12, 11, 9, steel[1], 1);
    p.line(14, 1, 2, 13, 0xe0483c, 2);
    p.line(13, 2, 3, 12, 0xffb0a0, 1);
  },
  twinpick(p) {
    // two picks, crossed
    p.line(13, 14, 3, 4, wood[2], 2);
    p.line(2, 14, 12, 4, wood[3], 2);
    p.line(2, 13, 11, 4, wood[5], 1);
    p.line(0, 7, 6, 1, steel[4], 2);
    p.line(9, 1, 15, 7, steel[5], 2);
  },
  clock(p) {
    // a stopwatch
    p.rect(6, 0, 4, 2, steel[4]);
    p.disc(7.5, 8.5, 6.4, steel[5]);
    p.disc(7.5, 8.5, 5.2, CREAM);
    for (const [x, y] of [[7, 4], [12, 8], [7, 13], [3, 8]] as const) p.set(x, y, steel[2]);
    p.line(8, 9, 8, 5, HANDS, 1);
    p.line(8, 9, 11, 9, 0xe0483c, 1);
    p.set(7, 8, HANDS);
  },
  undercut(p) {
    // a block slams onto the floor from a short way up: a flash, sparks, a crack
    for (const x of [5, 10]) p.rect(x, 0, 1, 2, 0x9aa3c0);
    p.rect(4, 2, 8, 6, steel[4]);
    p.rect(4, 2, 8, 1, steel[5]);
    p.rect(4, 7, 8, 1, steel[2]);
    p.rect(0, 11, 16, 4, steel[2]);
    p.rect(0, 11, 16, 1, steel[3]);
    p.line(7, 12, 6, 14, steel[0], 1);
    p.line(9, 12, 10, 14, steel[0], 1);
    p.rect(3, 9, 10, 2, GOLD[3]);
    p.rect(5, 9, 6, 1, 0xffffff);
    for (const [x, y] of [[1, 8], [0, 7], [14, 8], [15, 7]] as const) p.set(x, y, GOLD[3]);
  },
  dustdevil(p) {
    // a whirl of dust carrying a gem away
    const c = [0x8a7a60, 0xb8a47a, 0xe0d2b0];
    const rows: readonly [number, number, number][] = [
      [2, 2, 12],
      [5, 4, 13],
      [8, 4, 10],
      [11, 6, 10],
      [13, 7, 9],
    ];
    rows.forEach(([y, x0, x1], i) => {
      p.line(x0, y, x1, y + 1, c[(i + 2) % 3], 1);
      p.line(x0 + 1, y + 1, x1 - 1, y + 2, c[i % 3], 1);
    });
    p.disc(13.5, 2.5, 1.8, 0x6fe3ff);
    p.set(13, 2, 0xffffff);
  },
  rooffall(p) {
    // a cracked ceiling lets go; a coin waits below
    p.rect(0, 1, 16, 3, steel[3]);
    p.rect(0, 3, 16, 1, steel[2]);
    p.line(5, 1, 6, 3, steel[1], 1);
    p.line(11, 1, 10, 3, steel[1], 1);
    p.rect(3, 6, 4, 3, steel[4]);
    p.rect(3, 6, 4, 1, steel[5]);
    p.rect(10, 7, 3, 3, steel[4]);
    p.rect(10, 7, 3, 1, steel[5]);
    p.disc(7.5, 12.5, 2.6, GOLD[1]);
    p.disc(7.5, 12.5, 1.6, GOLD[3]);
  },
  museum(p) {
    // a hall with columns under a pediment
    const m = [0x8a8aa0, 0xc8c8d6, 0xeeeef4];
    for (let y = 1; y < 5; y++) {
      const half = y * 2;
      p.rect(8 - half, y, half * 2, 1, m[2]);
    }
    p.rect(7, 2, 2, 1, GOLD[3]);
    p.rect(1, 5, 14, 2, m[1]);
    for (const x of [2, 5, 9, 12]) {
      p.rect(x, 7, 2, 6, m[2]);
      p.rect(x + 1, 7, 1, 6, m[1]);
    }
    p.rect(1, 13, 14, 1, m[1]);
    p.rect(0, 14, 16, 1, m[0]);
  },
  flagicon(p) {
    // a depth flag, and the coin it pays
    p.rect(3, 1, 1, 13, wood[2]);
    p.rect(4, 2, 8, 5, 0xe0483c);
    p.rect(4, 2, 8, 1, 0xff8a7a);
    p.rect(4, 4, 8, 1, 0xc9a66b);
    p.disc(11.5, 11.5, 3.2, GOLD[1]);
    p.disc(11.5, 11.5, 2.2, GOLD[3]);
    p.set(10, 10, GOLD[4]);
  },
  trophy(p) {
    // a cup on a stem
    for (let y = 2; y < 9; y++) {
      const half = y < 6 ? 5 : 5 - (y - 5) * 1.3;
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, x < 7 ? GOLD[3] : GOLD[2]);
    }
    p.rect(3, 2, 10, 1, GOLD[4]);
    p.ring(2.5, 5, 1, 2.2, GOLD[2]);
    p.ring(13.5, 5, 1, 2.2, GOLD[1]);
    p.rect(7, 9, 2, 3, GOLD[1]);
    p.rect(4, 12, 8, 2, GOLD[1]);
    p.rect(4, 12, 8, 1, GOLD[3]);
    p.rect(5, 3, 1, 3, 0xffffff);
  },
  levelup(p) {
    // a gold badge with a chevron pointing up
    for (let y = 1; y < 15; y++) {
      const half = y < 11 ? 6 : 6 - (y - 10) * 1.5;
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, y < 4 ? GOLD[3] : GOLD[2]);
    }
    p.rect(2, 1, 12, 1, GOLD[4]);
    for (let i = 0; i < 4; i++) {
      p.rect(7 - i, 5 + i, 2, 2, 0xffffff);
      p.rect(7 + i, 5 + i, 2, 2, 0xffffff);
    }
  },
  cart(p) {
    // a mine cart heaped with ore
    p.disc(5, 4.5, 2.4, GOLD[2]);
    p.disc(9, 3.8, 2.8, GOLD[3]);
    p.disc(12, 5, 1.8, 0x6fe3ff);
    p.set(8, 2, GOLD[4]);
    for (let y = 5; y < 12; y++) {
      const inset = Math.floor((y - 5) / 3);
      for (let x = 1 + inset; x < 15 - inset; x++) p.set(x, y, y === 5 ? steel[5] : steel[3]);
    }
    p.rect(2, 8, 12, 1, steel[2]);
    for (const cx of [4.5, 11.5]) {
      p.disc(cx, 12.5, 2, steel[1]);
      p.disc(cx, 12.5, 0.9, steel[4]);
    }
  },
  goldvein(p) {
    // rock with a seam of gold running through it
    p.rect(1, 1, 14, 14, 0x5a4a40);
    p.rect(1, 1, 14, 1, 0x7a6a5a);
    p.line(1, 12, 14, 3, GOLD[2], 2);
    p.line(2, 11, 13, 3, GOLD[3], 1);
    p.line(6, 8, 9, 13, GOLD[2], 1);
    p.set(10, 5, 0xffffff);
    p.set(4, 10, GOLD[4]);
  },
  gemrain(p) {
    // gems falling with their streaks
    const gems: readonly [number, number, Color][] = [
      [3, 6, 0x6fe3ff],
      [8, 11, 0xb490ff],
      [12, 5, 0x8be36b],
    ];
    for (const [x, y, c] of gems) {
      p.line(x, y - 5, x, y - 2, 0x9aa3c0, 1);
      p.set(x, y - 1, c);
      p.rect(x - 1, y, 3, 1, c);
      p.set(x, y + 1, c);
      p.set(x, y, 0xffffff);
    }
  },
};

// ------------------------------------------------------------------ museum pieces

const BRONZE: readonly Color[] = [0x5a3a22, 0x8a5a32, 0xb87a48, 0xe0a870];
const QUARTZ: readonly Color[] = [0x8a7aa8, 0xb8a8d8, 0xd8d0f0, 0xf4f0ff];
const ASH: readonly Color[] = [0x4a4a54, 0x6a6a76, 0x8a8a96, 0xb0b0bc];
const STAR_SKY: readonly Color[] = [0x141a38, 0x1f2a5a, 0x2e3c7a];

/** Icons of the museum's new sets (`icon_piece_<id>`). */
export const META_PIECES: Record<string, (p: Pix) => void> = {
  // ---- Topsoil Oddities
  oldCoin(p) {
    // a worn bronze coin with a square hole
    p.disc(7.5, 7.5, 6.2, BRONZE[1]);
    p.disc(7.5, 7.5, 5, BRONZE[2]);
    p.rect(5, 5, 6, 6, BRONZE[1]);
    for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) p.clear(x, y);
    p.set(4, 4, BRONZE[3]);
    p.set(5, 3, BRONZE[3]);
    p.set(11, 12, BRONZE[0]);
  },
  pocketWatch(p) {
    // stopped at a quarter to eight
    p.ring(8, 1.5, 0.6, 1.8, GOLD[2]);
    p.rect(7, 3, 2, 2, GOLD[1]);
    p.disc(7.5, 9.5, 5.6, GOLD[2]);
    p.disc(7.5, 9.5, 4.4, CREAM);
    p.set(7, 6, steel[3]);
    p.set(11, 9, steel[3]);
    p.line(7, 9, 4, 9, HANDS, 1);
    p.line(7, 9, 6, 11, HANDS, 1);
    p.set(4, 6, GOLD[4]);
  },
  tinSoldier(p) {
    // at attention, rifle at his side
    p.rect(6, 1, 4, 3, 0x2a2a3a);
    p.rect(6, 3, 4, 1, GOLD[2]);
    p.set(8, 0, 0xe0483c);
    p.rect(6, 4, 4, 2, 0xe8b48a);
    p.rect(5, 6, 6, 4, 0xc0392b);
    p.line(5, 6, 10, 9, CREAM, 1);
    p.rect(4, 6, 1, 4, 0x8a2a22);
    p.rect(5, 10, 6, 3, 0x2f4f8a);
    p.rect(7, 11, 2, 2, 0x1e3460);
    p.rect(5, 13, 2, 1, 0x1a1a24);
    p.rect(9, 13, 2, 1, 0x1a1a24);
    p.line(12, 2, 12, 11, steel[4], 1);
    p.rect(11, 6, 1, 2, 0x8a2a22);
  },
  lostKey(p) {
    // an old key: a ring for a bow, a long shaft, a toothed bit
    p.ring(4, 7.5, 1.4, 3.2, BRONZE[2]);
    p.set(3, 5, BRONZE[3]);
    p.rect(7, 7, 8, 2, BRONZE[2]);
    p.rect(7, 7, 8, 1, BRONZE[3]);
    p.rect(11, 9, 4, 3, BRONZE[1]);
    p.clear(12, 11);
    p.set(14, 12, BRONZE[1]);
  },
  // ---- Miner's Kit
  carbideLamp(p) {
    // a brass body and a polished reflector with the flame in it
    p.rect(2, 8, 6, 6, RAMPS.brass[3]);
    p.rect(2, 8, 6, 1, RAMPS.brass[4]);
    p.rect(2, 11, 6, 1, RAMPS.brass[2]);
    p.rect(3, 5, 4, 3, RAMPS.brass[2]);
    p.line(5, 5, 5, 1, steel[3], 1);
    p.rect(4, 1, 3, 1, steel[3]);
    p.disc(11, 7, 3.8, 0xd8d8e0);
    p.disc(11, 7, 2.4, 0xa0a0b0);
    p.rect(7, 6, 2, 2, RAMPS.brass[2]);
    p.set(11, 7, GOLD[3]);
    p.set(11, 6, GOLD[4]);
    p.set(11, 5, 0xffffff);
  },
  hardHat(p) {
    // a miner's helmet with its lamp, dented on the left
    for (let y = 3; y < 11; y++) {
      const t = (y - 10.5) / 7.5;
      const half = Math.sqrt(Math.max(0, 1 - t * t)) * 6;
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, y < 6 ? GOLD[3] : GOLD[2]);
    }
    p.rect(1, 11, 14, 2, GOLD[1]);
    p.rect(1, 11, 14, 1, GOLD[2]);
    p.rect(7, 5, 3, 3, steel[4]);
    p.set(8, 6, 0xfff7d6);
    p.set(3, 6, GOLD[1]);
    p.set(4, 5, GOLD[1]);
    p.rect(5, 4, 1, 2, GOLD[4]);
  },
  canaryCage(p) {
    // a domed cage of brass wire, empty
    p.ring(8, 1.5, 0.5, 1.6, GOLD[2]);
    p.ring(8, 8.5, 4.6, 5.6, GOLD[2]);
    for (let y = 8; y < 16; y++) for (let x = 0; x < 16; x++) if (p.has(x, y)) p.clear(x, y);
    for (const x of [3, 5, 8, 10, 12]) p.rect(x, 5, 1, 8, x === 8 ? GOLD[3] : GOLD[2]);
    p.line(4, 10, 12, 10, wood[4], 1);
    p.rect(2, 13, 12, 2, wood[3]);
    p.rect(2, 13, 12, 1, wood[5]);
  },
  oldPick(p) {
    // a rusted pick that somebody left behind
    const rust = [0x4a2414, 0x7a3e22, 0xa05a32, 0xc87a48];
    p.line(3, 13, 9, 7, wood[1], 2);
    p.line(3, 12, 8, 7, wood[3], 1);
    p.line(5, 3, 10, 3, rust[2], 2);
    p.line(10, 3, 12, 5, rust[2], 2);
    p.line(12, 5, 12, 10, rust[1], 2);
    p.set(4, 3, rust[1]);
    p.set(7, 3, rust[3]);
    p.set(12, 8, rust[0]);
    p.clear(13, 11);
    p.set(12, 11, rust[0]);
  },
  // ---- Crystal Garden
  twinQuartz(p) {
    // two prisms that grew into each other
    p.line(5, 14, 6, 4, QUARTZ[1], 3);
    p.line(4, 13, 5, 4, QUARTZ[3], 1);
    p.set(6, 2, QUARTZ[2]);
    p.set(5, 3, QUARTZ[3]);
    p.line(9, 14, 12, 5, QUARTZ[0], 3);
    p.line(8, 13, 11, 5, QUARTZ[2], 1);
    p.set(12, 3, QUARTZ[2]);
    p.set(5, 6, 0xffffff);
  },
  moonstone(p) {
    // a pale cabochon with a blue sheen that floats inside it
    for (let y = 3; y < 13; y++) {
      const t = (y - 7.5) / 5;
      const half = Math.sqrt(Math.max(0, 1 - t * t)) * 5.6;
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, y > 10 ? 0xa8b8d0 : 0xd8e4f0);
    }
    p.disc(6.5, 6.5, 2.4, 0x9ed0ff, 0.5, 0.6);
    p.disc(6, 6, 1, 0xe8f6ff, 0.5, 0.8);
    p.set(10, 9, 0x9ed0ff);
  },
  prism(p) {
    // white light in, every color out
    for (let y = 3; y < 13; y++) {
      const half = (y - 3) * 0.5 + 0.5;
      for (let x = Math.round(6 - half); x < Math.round(6 + half); x++) p.set(x, y, x < 6 ? 0xe8f6ff : 0xb8dcf0);
    }
    p.line(0, 9, 3, 8, 0xffffff, 1);
    const colors = [0xff5a5a, 0xffa93a, GOLD[3], 0x8be36b, 0x6fa8ff, 0xb490ff];
    colors.forEach((c, i) => p.line(9, 8, 15, 5 + i * 1.4, c, 1));
  },
  starCluster(p) {
    // a dark stone holding a sky of tiny stars
    p.disc(7.5, 8, 6, STAR_SKY[0]);
    p.disc(7, 7.5, 4.6, STAR_SKY[1]);
    p.disc(6.5, 7, 2.6, STAR_SKY[2]);
    for (const [x, y] of [[5, 5], [10, 10], [4, 10], [11, 6], [7, 12]] as const) p.set(x, y, 0xdff4ff, 0.5, 1);
    p.rect(8, 6, 1, 3, 0xffffff);
    p.rect(7, 7, 3, 1, 0xffffff);
  },
  // ---- Fire Glass
  obsidianMirror(p) {
    // black glass in a gold rim, on a short handle
    p.rect(7, 12, 2, 3, GOLD[1]);
    p.disc(7.5, 7, 6, GOLD[2]);
    p.disc(7.5, 7, 4.8, 0x15121f);
    p.line(4, 6, 6, 3, 0x5a4a8a, 1);
    p.set(5, 4, 0xb0a0e0);
    p.set(10, 10, 0x2a2440);
  },
  emberGlass(p) {
    // a shard of glass that is still warm inside
    for (let y = 1; y < 15; y++) {
      const half = y < 8 ? (y - 1) * 0.62 : (15 - y) * 0.72;
      for (let x = Math.round(8 - half); x <= Math.round(7 + half); x++) {
        const edge = Math.abs(x - 7.5) > half - 1.2;
        p.set(x, y, edge ? 0xb8380f : y < 6 ? 0xffa93a : 0xff7a1a, 0.5, edge ? 0.3 : 0.8);
      }
    }
    p.line(7, 4, 7, 10, GOLD[4], 1);
    p.set(8, 6, 0xffffff);
  },
  magmaPearl(p) {
    // rolled round in a river of fire: glossy red and orange
    p.disc(7.5, 8, 5.8, 0x8a1e10);
    p.disc(7, 7.5, 4.6, 0xd0402a);
    p.disc(6.5, 7, 3, 0xff7a4a);
    p.disc(5.5, 6, 1.4, 0xffd0b0);
    p.set(5, 5, 0xffffff);
    p.set(11, 11, 0x5a1208);
  },
  ashRose(p) {
    // petals of stone around a dark heart, on a stony stem
    p.line(8, 11, 6, 15, ASH[0], 1);
    p.disc(5, 13, 1.3, ASH[1]);
    p.disc(8, 7, 5, ASH[1]);
    p.disc(8, 7, 3.8, ASH[2]);
    p.ring(8.5, 6.5, 1.6, 2.6, ASH[3]);
    p.disc(8.5, 6.5, 1, ASH[0]);
    p.line(4, 8, 6, 11, ASH[0], 1);
    p.line(12, 8, 10, 11, ASH[0], 1);
    p.set(6, 3, ASH[3]);
  },
  // ---- Heart of the World
  heartShard(p) {
    // a heart of pink crystal, cut in facets
    p.disc(5, 6, 3.2, pink[3]);
    p.disc(10.5, 6, 3.2, pink[2]);
    for (let y = 6; y < 14; y++) {
      const half = 6 - (y - 6) * 0.8;
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, x < 8 ? pink[3] : pink[2]);
    }
    p.line(4, 5, 7, 9, pink[5], 1);
    p.line(8, 9, 11, 6, pink[1], 1);
    p.set(4, 4, 0xffffff);
  },
  pulseStone(p) {
    // a stone that beats: its rings of light spread around it
    p.ring(7.5, 7.5, 6.2, 7, pink[3]);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (p.has(x, y) && (x + y) % 4 === 0) p.clear(x, y);
    p.disc(7.5, 7.5, 4.6, 0x3a2a4a);
    p.disc(7, 7, 3.4, 0x5a3a6a);
    p.disc(7.5, 7.5, 2, pink[4], 0.5, 1);
    p.set(7, 7, 0xffffff);
  },
  worldRoot(p) {
    // a knot of roots with gold running through it
    const bark = [0x3a2418, 0x5a3a24, 0x7a5232];
    p.line(6, 6, 3, 9, bark[1], 2);
    p.line(3, 9, 2, 14, bark[1], 2);
    p.line(10, 6, 13, 9, bark[1], 2);
    p.line(13, 9, 14, 13, bark[1], 2);
    p.line(8, 7, 9, 11, bark[2], 2);
    p.line(9, 11, 7, 14, bark[2], 2);
    p.line(4, 11, 6, 13, bark[0], 1);
    p.line(12, 11, 11, 14, bark[0], 1);
    p.disc(8, 4, 3.4, bark[2]);
    p.disc(7.5, 3.5, 2, bark[1]);
    p.line(8, 3, 9, 11, GOLD[3], 1);
    p.set(7, 3, GOLD[4]);
    p.line(4, 8, 3, 11, GOLD[2], 1);
  },
  firstLight(p) {
    // the oldest light there is, in a dark stone
    p.disc(7.5, 8, 5.4, 0x2e2e46);
    p.disc(7, 7.5, 4, 0x46466a);
    for (const [x0, y0, x1, y1] of [[7, 0, 7, 2], [7, 13, 7, 15], [0, 8, 2, 8], [13, 8, 15, 8]] as const) p.line(x0, y0, x1, y1, GOLD[4], 1);
    p.disc(7.5, 8, 2.6, GOLD[4], 0.5, 1);
    p.disc(7.5, 8, 1.4, 0xffffff, 0.5, 1);
  },
};

// ------------------------------------------------------------------ world sprites

/** Frames of the cart's wheels. */
export const CART_FRAMES = 2;

/**
 * The lost cart (22 x 16): a riveted steel tub on two wheels, heaped with
 * ore that glints (it is loot, and it has to be found in the dark). Its
 * bottom row is the outline under the wheels; it stands on the floor.
 */
function cart(frame: number): Pix {
  const w = 22;
  const h = 16;
  const p = new Pix(w, h);
  // the load, above the rim
  p.disc(7, 4, 2.6, GOLD[1], 0.7, 0.4);
  p.disc(11.5, 3.4, 3, GOLD[2], 0.75, 0.55);
  p.disc(16, 4.4, 2, 0x3aa8c8, 0.7, 0.5);
  p.set(11, 2, GOLD[4], 0.8, 0.9);
  p.set(7, 3, GOLD[3], 0.8, 0.7);
  p.set(16, 3, 0xbff3ff, 0.8, 0.8);
  // the tub
  for (let y = 5; y < 12; y++) {
    const inset = Math.floor((y - 5) / 3);
    for (let x = 2 + inset; x < w - 2 - inset; x++) {
      const c = y === 5 ? steel[3] : y === 11 ? steel[0] : x === 2 + inset ? steel[1] : steel[2];
      p.set(x, y, c, y === 5 ? 0.75 : 0.55);
    }
  }
  p.rect(3, 8, w - 6, 1, steel[1], 0.5);
  for (const x of [5, 11, 16]) p.set(x, 6, steel[4], 0.7);
  // axles and wheels; the spokes turn between frames
  p.rect(4, 12, w - 8, 1, steel[0], 0.4);
  for (const cx of [6, 15]) {
    p.disc(cx + 0.5, 12.5, 2.4, steel[1], 0.6);
    if (frame % 2 === 0) {
      p.set(cx, 11, steel[3], 0.7);
      p.set(cx + 1, 14, steel[3], 0.7);
    } else {
      p.set(cx - 1, 12, steel[3], 0.7);
      p.set(cx + 2, 13, steel[3], 0.7);
    }
    p.set(cx, 12, steel[4], 0.8);
  }
  return p.outline(OUTLINE);
}

/** Variants of the golden vein's overlay. */
export const GOLDEN_VARIANTS = 3;

/**
 * A golden vein over a tile (16 x 16, mostly empty): a seam of gold
 * through the rock, two pixels wide, with a branch. Drawn flat and
 * glowing over the tile it marks; the variants keep a vein from looking
 * like a row of stamps.
 */
function golden(v: number): Pix {
  const p = new Pix(16, 16);
  const y0 = 3 + Math.floor(rnd(v, 1, 31) * 9);
  const y1 = 3 + Math.floor(rnd(v, 2, 31) * 9);
  for (let x = 0; x < 16; x++) {
    const y = Math.round(y0 + ((y1 - y0) * x) / 15 + Math.sin(x * 0.9 + v * 2) * 1.2);
    p.set(x, y, GOLD[3]);
    p.set(x, y + 1, x % 5 === v ? GOLD[4] : GOLD[2]);
  }
  // a branch off the seam
  const bx = 4 + v * 3;
  const by = Math.round(y0 + ((y1 - y0) * bx) / 15);
  const down = v % 2 === 0 ? 1 : -1;
  for (let k = 1; k < 5; k++) p.set(bx + k, by + down * (k + 1), k < 3 ? GOLD[2] : GOLD[1]);
  // nuggets
  p.rect(2 + v * 4, (y0 + 9) % 14, 2, 2, GOLD[2]);
  p.set(2 + v * 4, (y0 + 9) % 14, GOLD[4]);
  return p;
}

/** Number of niches along the museum's frieze: one per collection set. */
export const MUSEUM_NICHES = 9;
export const MUSEUM_W = 60;
export const MUSEUM_H = 40;

/** Where niche `i` sits on the museum sprite (its top-left pixel; each is 3 x 2). */
export function museumNiche(i: number): { x: number; y: number } {
  return { x: 5 + i * 6, y: 9 };
}

/** The doorway, for the light inside once the museum has something to show. */
export const MUSEUM_DOOR = { x: 27, y: 19, w: 6, h: 13 };

/**
 * The museum on the surface (60 x 40): a hall of pale stone with six
 * columns under a pediment, a dark interior, and nine niches along the
 * frieze where the sets light up when they are whole. It belongs to the
 * backdrop (self-colored, not lit by the scene), so its shading is painted:
 * the sun stands to the upper right.
 */
function museum(): Pix {
  const w = MUSEUM_W;
  const h = MUSEUM_H;
  const p = new Pix(w, h);
  const lit = 0xf4efe6;
  const mid = 0xdcd4c4;
  const shade = 0xb4aa98;
  const dark = 0x8a8072;
  const inside = 0x3c3846;
  // pediment
  for (let y = 0; y < 7; y++) {
    const half = 3 + Math.round((y * 26) / 6);
    for (let x = 30 - half; x < 30 + half; x++) {
      const edge = x === 30 - half || x === 30 + half - 1 || y === 6;
      p.set(x, y, edge ? (x >= 30 ? lit : mid) : y > 1 ? shade : mid);
    }
  }
  p.disc(30, 3.6, 1.8, GOLD[2]);
  p.set(30, 3, GOLD[4]);
  // cornice, frieze and architrave
  p.rect(1, 7, w - 2, 1, lit);
  p.rect(3, 8, w - 6, 3, mid);
  for (let i = 0; i < MUSEUM_NICHES; i++) {
    const n = museumNiche(i);
    p.rect(n.x, n.y, 3, 2, dark);
  }
  p.rect(3, 11, w - 6, 2, shade);
  p.rect(3, 12, w - 6, 1, dark);
  // the hall behind the columns
  p.rect(5, 13, w - 10, 19, inside);
  p.rect(5, 13, w - 10, 2, 0x2a2834);
  const door = MUSEUM_DOOR;
  p.rect(door.x - 1, door.y - 1, door.w + 2, door.h + 1, dark);
  p.rect(door.x, door.y, door.w, door.h, 0x5a3a24);
  p.rect(door.x + door.w / 2, door.y, 1, door.h, 0x3a2418);
  // columns: capital, shaft (lit on the right), base
  for (const x of [6, 14, 22, 34, 42, 50]) {
    p.rect(x - 1, 13, 6, 1, mid);
    p.rect(x, 14, 4, 17, mid);
    p.rect(x, 14, 1, 17, shade);
    p.rect(x + 2, 14, 2, 17, lit);
    p.rect(x - 1, 31, 6, 1, shade);
  }
  // floor and three steps
  p.rect(3, 32, w - 6, 1, mid);
  p.rect(2, 33, w - 4, 2, lit);
  p.rect(2, 34, w - 4, 1, shade);
  p.rect(1, 35, w - 2, 2, mid);
  p.rect(1, 36, w - 2, 1, shade);
  p.rect(0, 37, w, 3, shade);
  p.rect(0, 37, w, 1, mid);
  return p.outline(OUTLINE);
}

/** Registers the world and backdrop sprites of milestone 7. */
export function buildMetaSprites(atlas: AtlasBuilder): void {
  for (let f = 0; f < CART_FRAMES; f++) atlas.add(`cart_${f}`, cart(f));
  for (let v = 0; v < GOLDEN_VARIANTS; v++) atlas.add(`golden_${v}`, golden(v));
  atlas.add('museum', museum());
}
