/**
 * Art of milestone 6: molten lava, the flare, and the icons of the
 * Workshop's new blueprints and of the Ruins' two collections. Lava is a
 * sprite drawn over open cells (it moves, so it is never baked into the
 * terrain); it is self-lit and glows. See ART_GUIDE.md.
 */
import type { AtlasBuilder } from './atlas';
import { ihash, rnd } from './noise';
import { Pix } from './pix';
import { RAMPS, type Color } from './ramps';

const OUTLINE = 0x14111f;
const L = RAMPS.lava;

/** Frames of the lava animation. */
export const LAVA_FRAMES = 4;

/**
 * One frame of lava, 16 x 16. Wavy ribbons of brighter melt run across a
 * deep orange body and roll sideways a quarter tile per frame (the loop
 * comes back to frame 0); dark crust plates drift with them, in blocks,
 * never single pixels. `top`: the cell has open air above it: a white-hot
 * rim where the melt meets the air and a thin skin under it.
 */
function lava(frame: number, top: boolean): Pix {
  const n = 16;
  const p = new Pix(n, n);
  const tau = Math.PI * 2;
  const shift = (frame / LAVA_FRAMES) * n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x + shift) / n;
      // periodic in u, so every frame tiles with its neighbors and the loop closes
      const bend = 0.32 * Math.sin(tau * u) + 0.14 * Math.sin(tau * 2 * u + y * 0.4);
      const ribbon = 0.5 + 0.5 * Math.sin(tau * (y / 7 + bend));
      let i = ribbon > 0.93 ? 5 : ribbon > 0.74 ? 4 : ribbon > 0.36 ? 3 : 2;
      let emissive = i >= 5 ? 1 : i === 4 ? 0.75 : i === 3 ? 0.5 : 0.3;
      // crust plates: 4 x 3 blocks on a grid that rolls with the melt
      const bx = Math.floor(((x + shift) % n) / 4);
      const by = Math.floor(y / 3);
      if (rnd(bx, by, 21) < 0.16 && i < 5) {
        const edge = (x + shift) % 4 === 3 || y % 3 === 2;
        i = edge ? 0 : 1;
        emissive = edge ? 0.1 : 0.25;
      }
      if (top && y === 0) {
        i = (x + frame * 3) % 9 === 0 ? 6 : 5;
        emissive = 1;
      } else if (top && y === 1 && i < 4) {
        i = 4;
        emissive = 1;
      }
      p.set(x, y, L[i], 0.3 + (i / L.length) * 0.4, emissive);
    }
  }
  if (top) {
    // a bubble that swells and pops over the loop
    const bx = 3 + (ihash(frame, 1, 15) % 10);
    if (frame % 2 === 0) p.set(bx, 1, L[6], 0.7, 1);
    else {
      p.set(bx, 0, L[6], 0.7, 1);
      p.set(bx + 1, 0, L[6], 0.7, 1);
    }
  }
  return p;
}

/** A flare: a red stick with a white-hot head (its sparks and light come from the effects). */
function flare(): Pix {
  const p = new Pix(3, 8);
  p.rect(0, 3, 3, 5, 0xb5342f, 0.6);
  p.rect(0, 3, 1, 5, 0xe0483c, 0.7);
  p.rect(0, 2, 3, 1, 0x6e1a16, 0.5);
  p.rect(0, 0, 3, 2, 0xffe9b0, 0.8, 1);
  p.set(1, 0, 0xffffff, 0.9, 1);
  return p.outline(OUTLINE);
}

/** Frames of a wall torch's flame. */
export const TORCH_FRAMES = 3;

/** A torch on an iron bracket, as found on the walls of the ruins (7 x 12); frames differ in the flame. */
function torch(frame: number): Pix {
  const p = new Pix(7, 12);
  p.rect(3, 6, 1, 6, 0x5a3a24, 0.6);
  p.rect(2, 9, 3, 1, 0x3d4558, 0.6);
  p.rect(2, 5, 3, 2, 0x3d4558, 0.6);
  const tips = [[3, 0], [2, 1], [4, 0]][frame % 3];
  p.rect(2, 2, 3, 3, 0xff9a28, 0.6, 1);
  p.rect(3, 1, 1, 2, 0xffd060, 0.7, 1);
  p.set(tips[0], tips[1], 0xffd060, 0.7, 1);
  p.set(3, 3, 0xfff4c0, 0.8, 1);
  if (frame === 1) p.set(1, 3, 0xf06a10, 0.6, 1);
  if (frame === 2) p.set(5, 3, 0xf06a10, 0.6, 1);
  return p.outline(OUTLINE);
}

/** Registers the world sprites of milestone 6. */
export function buildDeepSprites(atlas: AtlasBuilder): void {
  for (let f = 0; f < TORCH_FRAMES; f++) atlas.add(`torch_${f}`, torch(f));
  for (let f = 0; f < LAVA_FRAMES; f++) {
    atlas.add(`lava_${f}`, lava(f, false));
    atlas.add(`lava_top_${f}`, lava(f, true));
  }
  atlas.add('flare', flare());
}

// ------------------------------------------------------------------ icons

const steel = RAMPS.steel;
const wood = RAMPS.wood;
const ice: readonly Color[] = [0x1d4f7a, 0x2f7fb4, 0x58b6e6, 0xa8e4ff, 0xeafaff];
const green: readonly Color[] = [0x1f5a30, 0x2f8a46, 0x58c46a, 0xa6f0a0];
const rune = RAMPS.rune;
const stone = RAMPS.masonry;
const gold: readonly Color[] = [0x7a4e16, 0xb87a24, 0xe8b040, 0xffd66b, 0xfff0b0];

/** Icons of the Workshop's blueprints (and its groups). 16 x 16, outlined by the kit. */
export const DEEP_ICONS: Record<string, (p: Pix) => void> = {
  coolant(p) {
    // a pump body with a blue coolant drop
    p.rect(2, 7, 8, 6, steel[3]);
    p.rect(2, 7, 8, 1, steel[5]);
    p.rect(4, 4, 4, 3, steel[4]);
    p.rect(10, 9, 3, 2, steel[4]);
    for (let y = 2; y < 14; y++) {
      const half = y < 8 ? (y - 2) * 0.5 : Math.sqrt(Math.max(0, 9 - (y - 10.5) * (y - 10.5)));
      for (let x = Math.round(12.5 - half); x <= Math.round(12.5 + half); x++) if (y >= 2 && x < 16) p.set(x, y - 0, y < 9 ? ice[3] : ice[2]);
    }
    p.set(12, 9, ice[4]);
  },
  scanner(p) {
    // a hand-held scanner: a green screen with ore blips, an antenna
    p.rect(2, 4, 11, 10, steel[3]);
    p.rect(2, 4, 11, 1, steel[5]);
    p.rect(3, 5, 9, 6, 0x123a22);
    p.rect(3, 8, 9, 1, 0x1f5a30);
    p.rect(5, 6, 2, 2, 0xffa93a, 0.6, 0.8);
    p.rect(9, 9, 1, 1, 0x6fe3ff, 0.6, 0.8);
    p.rect(4, 12, 2, 1, 0xe0483c);
    p.rect(8, 12, 3, 1, steel[5]);
    p.line(11, 4, 14, 1, steel[4], 1);
    p.set(14, 1, 0xe0483c);
  },
  conveyor(p) {
    // a belt over two rollers, an ore nugget riding on it
    p.rect(1, 9, 14, 4, steel[2]);
    p.rect(1, 8, 14, 1, steel[4]);
    p.rect(1, 13, 14, 1, steel[1]);
    for (const x of [3, 12]) p.disc(x, 11, 1.6, steel[5]);
    for (const x of [5, 8, 11]) p.set(x, 8, steel[1]);
    p.rect(6, 5, 4, 3, 0xffa93a);
    p.rect(6, 5, 2, 1, 0xffd66b);
  },
  chute(p) {
    // a funnel pouring rubble into a cage
    p.line(1, 2, 6, 8, steel[4], 2);
    p.line(14, 2, 9, 8, steel[4], 2);
    p.rect(7, 8, 2, 2, steel[3]);
    for (const [x, y] of [[5, 4], [8, 3], [10, 5], [7, 6]] as const) p.rect(x, y, 2, 2, 0x8a7a6a);
    p.rect(4, 11, 8, 4, steel[2]);
    for (const x of [5, 8, 10]) p.rect(x, 11, 1, 4, steel[5]);
  },
  cage2(p) {
    // two cages on one rope, one high, one low
    p.line(7, 0, 7, 3, 0xc9b78a, 1);
    p.line(7, 0, 7, 15, 0xc9b78a, 1);
    for (const [x, y] of [[1, 2], [9, 9]] as const) {
      p.rect(x, y, 6, 6, steel[2]);
      p.rect(x, y, 6, 1, steel[5]);
      p.rect(x + 2, y + 1, 1, 5, steel[4]);
      p.rect(x + 4, y + 1, 1, 5, steel[4]);
    }
  },
  flare(p) {
    p.line(4, 13, 10, 7, 0xb5342f, 2);
    p.line(4, 12, 9, 7, 0xe0483c, 1);
    p.disc(11, 5, 2.4, 0xffd66b, 0.8, 1);
    p.disc(11, 5, 1.2, 0xffffff, 0.9, 1);
    for (const [x, y] of [[14, 2], [13, 9], [8, 2]] as const) p.set(x, y, 0xffa93a, 0.6, 1);
  },
  pillar(p) {
    // a stone pillar with a charge strapped to it, sparks at the fuse
    p.rect(5, 1, 6, 14, stone[3]);
    p.rect(5, 1, 2, 14, stone[5]);
    p.rect(4, 1, 8, 2, stone[4]);
    p.rect(4, 13, 8, 2, stone[2]);
    p.rect(6, 7, 6, 3, 0xb5342f);
    p.rect(6, 7, 6, 1, 0xe0483c);
    p.set(12, 6, 0xffd66b, 0.6, 1);
    p.set(13, 5, 0xffa93a, 0.6, 1);
  },
  mortar(p) {
    // a stubby tube on a base plate, tipped up; a shell on its way
    p.rect(1, 13, 11, 2, steel[2]);
    p.rect(1, 13, 11, 1, steel[4]);
    for (let k = 0; k < 6; k++) p.rect(3 + k, 11 - k, 4, 3, k === 5 ? steel[5] : steel[3]);
    p.rect(4, 11, 1, 2, steel[5]);
    p.line(6, 12, 3, 14, steel[1], 1);
    p.disc(12.5, 3.5, 1.6, 0xb5342f);
    p.set(12, 3, 0xe0483c);
    p.set(14, 1, 0xffd66b, 0.6, 1);
  },
  seismic(p) {
    // a sledgehammer striking, rings of the blow spreading
    p.line(2, 13, 8, 7, wood[4], 2);
    p.rect(7, 2, 5, 6, steel[3]);
    p.rect(7, 2, 5, 1, steel[5]);
    for (const [x, y] of [[13, 10], [14, 12], [11, 13], [1, 9]] as const) p.set(x, y, 0xffd66b);
    p.ring(11, 12, 2.6, 3.6, 0xffa93a);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 9; x++) if (y > 6 && p.get(x, y) === 0xffa93a) p.clear(x, y);
  },
  seam(p) {
    // a block of rock with a soft seam glowing through it
    p.rect(1, 3, 14, 10, 0x5b5f6e);
    p.rect(1, 3, 14, 1, 0x8a8fa0);
    p.rect(1, 12, 14, 1, 0x343744);
    for (let x = 1; x < 15; x++) p.set(x, 8 + (x % 4 === 0 ? 1 : 0), 0xffd66b, 0.5, 0.7);
    p.set(4, 5, 0x343744);
    p.set(11, 10, 0x343744);
  },
  lens(p) {
    // a magnifier over a keystone with a number
    p.ring(7, 7, 4.2, 6, steel[5]);
    p.disc(7, 7, 4.1, 0x2a2030);
    p.rect(5, 5, 4, 4, 0xe0483c);
    p.rect(5, 5, 4, 1, 0xff8a7a);
    p.line(11, 11, 14, 14, wood[4], 2);
  },
  sweeper(p) {
    // a broom sweeping rubble
    p.line(3, 2, 9, 9, wood[4], 2);
    for (let k = 0; k < 5; k++) p.line(8 + k, 9, 6 + k * 2, 14, 0xd8b45a, 1);
    for (const [x, y] of [[1, 13], [3, 12], [13, 13]] as const) p.rect(x, y, 2, 2, 0x8a7a6a);
  },
  autobuy(p) {
    // a coin and a circular arrow: it buys by itself
    p.disc(8, 8, 3.4, 0xe8b040);
    p.disc(7.5, 7.5, 2, 0xffd66b);
    p.ring(8, 8, 5.2, 6.6, green[2]);
    for (let y = 0; y < 8; y++) for (let x = 9; x < 16; x++) if (p.get(x, y) === green[2] && x < 13 && y < 3) p.clear(x, y);
    p.rect(12, 1, 3, 1, green[3]);
    p.rect(13, 1, 1, 3, green[3]);
  },
};

const tablet = (draw: (p: Pix) => void) => (p: Pix): void => {
  // a broken stone tablet with a carved sign that still glows
  for (let y = 2; y < 15; y++) for (let x = 3; x < 13; x++) p.set(x, y, y < 4 ? stone[6] : stone[5]);
  p.rect(3, 2, 1, 13, stone[6]);
  p.rect(12, 2, 1, 13, stone[3]);
  p.rect(3, 14, 10, 1, stone[3]);
  p.clear(12, 2);
  p.clear(11, 2);
  p.clear(12, 3);
  draw(p);
};
const sign = (p: Pix, x: number, y: number): void => p.set(x, y, rune[3], 0.4, 0.9);

/** Icons of the Lost Tablets and the Royal Regalia (`icon_piece_<id>`). */
export const DEEP_PIECES: Record<string, (p: Pix) => void> = {
  sunTablet: tablet((p) => {
    p.ring(8, 8.5, 1.6, 2.6, rune[3]);
    for (const [x, y] of [[8, 4], [8, 13], [4, 8], [11, 8]] as const) sign(p, x, y);
  }),
  moonTablet: tablet((p) => {
    p.ring(8, 8.5, 2.2, 3.4, rune[3]);
    for (let y = 4; y < 13; y++) for (let x = 8; x < 12; x++) if (p.get(x, y) === rune[3]) p.set(x, y, stone[5]);
    sign(p, 6, 13);
  }),
  starTablet: tablet((p) => {
    p.line(8, 4, 8, 12, rune[3], 1);
    p.line(4, 8, 11, 8, rune[3], 1);
    p.line(5, 5, 11, 11, rune[3], 1);
    p.line(11, 5, 5, 11, rune[3], 1);
  }),
  riverTablet: tablet((p) => {
    for (let x = 4; x < 12; x++) {
      sign(p, x, 6 + (x % 3 === 0 ? 1 : 0));
      sign(p, x, 10 + (x % 3 === 1 ? 1 : 0));
    }
  }),
  kingTablet: tablet((p) => {
    p.rect(5, 6, 6, 1, rune[3], 0.4, 0.9);
    for (const x of [5, 8, 10]) p.rect(x, 4, 1, 2, rune[3], 0.4, 0.9);
    p.rect(6, 9, 4, 4, rune[3], 0.4, 0.7);
  }),
  crown(p) {
    p.rect(2, 9, 12, 4, gold[2]);
    p.rect(2, 9, 12, 1, gold[4]);
    p.rect(2, 12, 12, 1, gold[1]);
    for (const x of [2, 7, 12]) p.rect(x, 5, 2, 4, gold[3]);
    for (const x of [4, 9]) p.rect(x, 7, 3, 2, gold[3]);
    p.rect(7, 10, 2, 2, 0xe0483c, 0.6, 0.5);
    p.set(3, 10, 0x58d2d6, 0.6, 0.5);
    p.set(12, 10, 0x58d2d6, 0.6, 0.5);
  },
  scepter(p) {
    p.line(4, 14, 10, 6, gold[2], 2);
    p.line(4, 13, 9, 6, gold[4], 1);
    p.disc(11.5, 4, 2.4, 0x3cb85a, 0.6, 0.6);
    p.disc(11, 3.5, 1, 0xc8ffd4, 0.7, 0.8);
    p.rect(8, 7, 3, 1, gold[3]);
  },
  signet(p) {
    p.ring(7.5, 9, 3, 4.6, gold[3]);
    p.rect(5, 2, 6, 4, gold[2]);
    p.rect(5, 2, 6, 1, gold[4]);
    p.rect(7, 3, 2, 2, 0x22803e, 0.5, 0.6);
  },
  chalice(p) {
    for (let y = 2; y < 8; y++) {
      const half = 5 - (y - 2) * 0.6;
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, y === 2 ? gold[4] : gold[2]);
    }
    p.rect(7, 8, 2, 4, gold[3]);
    p.rect(4, 12, 8, 2, gold[2]);
    p.rect(4, 12, 8, 1, gold[4]);
    p.set(6, 4, 0x3cb85a, 0.6, 0.6);
    p.set(9, 4, 0xe0483c, 0.6, 0.6);
  },
  mask(p) {
    for (let y = 2; y < 15; y++) {
      const t = (y - 2) / 12;
      const half = 5.5 - t * t * 3;
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, y < 5 ? gold[4] : gold[3]);
    }
    for (const x of [5, 9]) p.rect(x, 6, 2, 2, 0x1c1210);
    p.rect(6, 11, 4, 1, 0x7a4e16);
    p.rect(7, 2, 2, 2, 0x3cb85a, 0.6, 0.7);
  },
};
