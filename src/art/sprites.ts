/**
 * World sprites: everything with a designed shape that is not terrain.
 * Each builder returns a Pix (color + height + emissive); `buildSprites`
 * registers them all in the atlas. See ART_GUIDE.md section 4.
 */
import type { AtlasBuilder } from './atlas';
import { Mat, material, sample, type MatId } from './materials';
import { bayer, ihash, rnd } from './noise';
import { gemSprite, type OreLook } from './ore';
import { Pix, grid } from './pix';
import { RAMPS, type Color } from './ramps';

const OUTLINE = 0x14111f;

// ------------------------------------------------------------------ sky

/** A vertical strip of sky, dark blue at the top to a warm pale horizon. */
function sky(): Pix {
  const w = 8;
  const h = 224;
  const p = new Pix(w, h);
  const ramp = RAMPS.sky;
  for (let y = 0; y < h; y++) {
    // more of the height goes to the upper, bluer bands
    const t = Math.pow(y / (h - 1), 1.35) * (ramp.length - 1);
    for (let x = 0; x < w; x++) {
      const i = Math.min(ramp.length - 1, Math.floor(t + (bayer(x, y) - 0.5) * 0.9 + 0.5));
      p.set(x, y, ramp[Math.max(0, i)]);
    }
  }
  return p;
}

/** Periodic ridge line: sums of sines with whole-number frequencies tile seamlessly. */
function ridge(x: number, w: number, seed: number, base: number, amps: readonly number[]): number {
  let y = base;
  amps.forEach((a, i) => {
    const k = [2, 3, 5, 8, 13][i];
    const ph = rnd(i, 3, seed) * 6.283;
    // a folded sine gives peaks instead of rolling hills when `a` is negative
    const s = Math.sin((x / w) * 6.283 * k + ph);
    y += a < 0 ? (1 - Math.abs(s)) * a : s * a;
  });
  return y;
}

function farHills(): Pix {
  const w = 256;
  const h = 64;
  const p = new Pix(w, h);
  for (let x = 0; x < w; x++) {
    const top = Math.round(ridge(x, w, 11, 34, [-16, -9, 3, 2]));
    for (let y = Math.max(0, top); y < h; y++) {
      const depth = y - top;
      // lighter crest, a hint of snow on the highest peaks
      let c: Color = RAMPS.farHills[0];
      if (depth < 3) c = RAMPS.farHills[1];
      if (top < 16 && depth < 4 - (top & 1)) c = 0xdfeaf2;
      p.set(x, y, c);
    }
  }
  return p;
}

function tree(p: Pix, x: number, ground: number, size: number, dark: Color, mid: Color): void {
  for (let i = 0; i < size; i++) {
    const half = Math.floor((i * 3) / (size * 2)) + (i % 3 === 2 ? 1 : 0);
    for (let dx = -half; dx <= half; dx++) p.set(x + dx, ground - size + i, dx < 0 ? mid : dark);
  }
  p.set(x, ground, dark);
}

function midHills(): Pix {
  const w = 256;
  const h = 56;
  const p = new Pix(w, h);
  const tops: number[] = [];
  for (let x = 0; x < w; x++) {
    const top = Math.round(ridge(x, w, 23, 30, [8, 5, 2]));
    tops.push(top);
    for (let y = top; y < h; y++) p.set(x, y, y - top < 2 ? RAMPS.midHills[2] : y - top < 9 ? RAMPS.midHills[1] : RAMPS.midHills[0]);
  }
  // a pine forest along the crest
  for (let x = 2; x < w - 2; ) {
    const hh = ihash(x, 5, 29);
    tree(p, x, tops[x] + 1, 6 + (hh % 5), RAMPS.midHills[0], RAMPS.midHills[1]);
    x += 3 + ((hh >>> 4) % 9);
  }
  return p;
}

function nearHills(): Pix {
  const w = 256;
  const h = 48;
  const p = new Pix(w, h);
  const tops: number[] = [];
  for (let x = 0; x < w; x++) {
    const top = Math.round(ridge(x, w, 37, 26, [6, 3, 1.5]));
    tops.push(top);
    for (let y = top; y < h; y++) p.set(x, y, y - top < 2 ? RAMPS.nearHills[2] : y - top < 7 ? RAMPS.nearHills[1] : RAMPS.nearHills[0]);
  }
  // round bushes and the odd tall tree
  for (let x = 4; x < w - 4; ) {
    const hh = ihash(x, 9, 41);
    if (hh % 4 === 0) {
      tree(p, x, tops[x] + 1, 10 + (hh % 6), RAMPS.nearHills[0], RAMPS.nearHills[1]);
    } else {
      const r = 2.5 + ((hh >>> 3) % 3);
      p.disc(x, tops[x] - r + 2, r, RAMPS.nearHills[1]);
      p.disc(x - 1, tops[x] - r + 1, r - 1.5, RAMPS.nearHills[2]);
    }
    x += 6 + ((hh >>> 6) % 14);
  }
  return p;
}

function cloud(seed: number, w: number, h: number): Pix {
  const p = new Pix(w, h);
  const base = h - 3;
  const n = 4 + (ihash(seed, 0, 3) % 3);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const r = 3 + rnd(seed, i, 5) * (h * 0.42);
    const cx = r + t * (w - 2 * r);
    p.disc(cx, base - r * 0.55, r, RAMPS.cloud[1]);
  }
  // flat underside, bright crest, shaded belly
  for (let x = 0; x < w; x++) {
    for (let y = base + 1; y < h; y++) p.clear(x, y);
    let top = -1;
    for (let y = 0; y < h; y++) {
      if (p.has(x, y)) {
        top = y;
        break;
      }
    }
    if (top < 0) continue;
    p.set(x, top, RAMPS.cloud[2]);
    if (p.has(x, top + 1)) p.set(x, top + 1, RAMPS.cloud[2]);
    if (p.has(x, base)) p.set(x, base, RAMPS.cloud[0]);
    if (p.has(x, base - 1) && bayer(x, base) > 0.4) p.set(x, base - 1, RAMPS.cloud[0]);
  }
  return p;
}

function sun(): Pix {
  const p = new Pix(22, 22);
  p.disc(10.5, 10.5, 10.5, 0xffd66b, 0.5, 0.75);
  p.disc(10.5, 10.5, 8.5, 0xffe9a0, 0.5, 0.9);
  p.disc(9.5, 9.5, 5.5, 0xfff7d6, 0.5, 1);
  return p;
}

// ------------------------------------------------------------ set pieces

/** The headframe standing over the shaft. Drawn with primitives, then outlined. */
function headframe(): Pix {
  const w = 66;
  const h = 84;
  const p = new Pix(w, h);
  const wood = RAMPS.wood;
  const steel = RAMPS.steel;
  const ground = h - 1;

  // back legs (darker, behind)
  p.line(20, ground, 29, 18, wood[1], 2, 0.35);
  p.line(44, ground, 35, 18, wood[1], 2, 0.35);
  // main legs, three pixels thick with a light edge
  for (const [x0, x1] of [
    [6, 25],
    [57, 38],
  ] as const) {
    p.line(x0, ground, x1, 16, wood[2], 3, 0.6);
    p.line(x0 < 32 ? x0 : x0 + 2, ground, x0 < 32 ? x1 : x1 + 2, 16, wood[4], 1, 0.7);
  }
  // cross beams
  p.rect(11, 60, 43, 3, wood[3], 0.7);
  p.rect(11, 60, 43, 1, wood[5], 0.75);
  p.rect(17, 40, 31, 3, wood[3], 0.7);
  p.rect(17, 40, 31, 1, wood[5], 0.75);
  // diagonal braces
  p.line(13, 59, 46, 43, wood[1], 1, 0.45);
  p.line(51, 59, 18, 43, wood[1], 1, 0.45);
  // top platform
  p.rect(21, 15, 23, 4, wood[3], 0.75);
  p.rect(21, 15, 23, 1, wood[5], 0.8);
  p.rect(23, 19, 2, 3, wood[1], 0.5);
  p.rect(40, 19, 2, 3, wood[1], 0.5);
  // sheave wheel with spokes
  p.ring(32.5, 8.5, 5.4, 7.4, steel[3], 0.85);
  p.ring(32.5, 8.5, 6.6, 7.4, steel[5], 0.9);
  p.line(26, 8, 39, 8, steel[2], 1, 0.6);
  p.line(32, 2, 32, 15, steel[2], 1, 0.6);
  p.line(28, 4, 37, 13, steel[2], 1, 0.6);
  p.line(37, 4, 28, 13, steel[2], 1, 0.6);
  p.disc(32.5, 8.5, 1.6, steel[5], 0.95);
  // a work lamp on the crossbeam
  p.rect(13, 36, 5, 1, steel[2], 0.6);
  p.rect(13, 37, 5, 5, 0xffd66b, 0.7, 1);
  p.rect(14, 38, 3, 3, 0xfff7d6, 0.7, 1);
  p.rect(13, 42, 5, 1, steel[2], 0.6);
  // crate and barrel beside the left leg
  p.rect(48, ground - 10, 11, 10, wood[2], 0.6);
  p.rect(48, ground - 10, 11, 1, wood[4], 0.7);
  p.rect(48, ground - 5, 11, 1, wood[1], 0.5);
  p.line(48, ground - 9, 58, ground - 1, wood[1], 1, 0.5);
  p.rect(0, ground - 11, 7, 11, wood[3], 0.65);
  p.rect(0, ground - 9, 7, 1, steel[3], 0.8);
  p.rect(0, ground - 3, 7, 1, steel[3], 0.8);
  p.rect(1, ground - 11, 2, 11, wood[4], 0.75);
  return p.padded(1).outline(0x1c1216);
}

// ----------------------------------------------------------- small pieces

/** Raise angles (degrees) of the baked pick frames: -6 = buried in the rock, 64 = fully raised. */
export const PICK_ANGLES = [-6, 0, 8, 16, 24, 32, 40, 48, 56, 64];
/** Where the hand is inside a pick frame: every frame turns around this pixel. */
export const PICK_PIVOT = { x: 26, y: 25 };
/** Offset from the hand to the striking tip when the pick has landed (angle 0). */
export const PICK_TIP = { x: -13, y: 9 };

const HANDLE = 16;
const ARM = 9;
const CURVE = 2.6;

/** The colors of one pick tier: head (shade, base, light), collar (lit, dark), handle (lit, dark, butt) and glow. */
interface PickStyle {
  head: readonly [Color, Color, Color];
  collar: readonly [Color, Color];
  handle: readonly [Color, Color, Color];
  /** Emissive of the head's light side (crystal, runes, core). */
  glow: number;
  /** Rune Pick: glowing marks along the head. */
  runes?: Color;
}

/** Tier 0 is the wooden pick the game starts with; 1-7 are the Workshop's (game/workshop.ts). */
export const PICK_STYLES: readonly PickStyle[] = [
  { head: [RAMPS.steel[3], RAMPS.steel[4], RAMPS.steel[5]], collar: [RAMPS.brass[4], RAMPS.brass[2]], handle: [RAMPS.wood[4], RAMPS.wood[2], RAMPS.wood[1]], glow: 0 },
  { head: [0x9a4a22, 0xd27836, 0xf4a85c], collar: [RAMPS.steel[5], RAMPS.steel[3]], handle: [RAMPS.wood[4], RAMPS.wood[2], RAMPS.wood[1]], glow: 0 },
  { head: [0x2e3240, 0x5a6070, 0x9aa3b8], collar: [RAMPS.brass[4], RAMPS.brass[2]], handle: [0x6e4428, 0x4a2c22, 0x2a1a1c], glow: 0 },
  { head: [0x9c8a72, 0xc9b996, 0xfbf4de], collar: [0x8a5a3a, 0x5a3a2a], handle: [0xd8c8a0, 0xb8a47a, 0x8a7a58], glow: 0 },
  { head: [0x2fa2b4, 0x58d2d6, 0xeafffb], collar: [RAMPS.steel[5], RAMPS.steel[3]], handle: [0x4a3a5a, 0x2a2238, 0x1a1428], glow: 0.7 },
  { head: [0x0b0c14, 0x2a2440, 0x9a7ae0], collar: [0xffd66b, 0xc89a48], handle: [0x4a2c22, 0x2a1a1c, 0x1a1012], glow: 0.15 },
  { head: [0x1e3a38, 0x3a7a70, 0x7fe0b0], collar: [0xc89a48, 0x8a5a2a], handle: [RAMPS.wood[4], RAMPS.wood[2], RAMPS.wood[1]], glow: 0.2, runes: 0x8bffb0 },
  { head: [0x9a2f6a, 0xff9a8a, 0xffe2c4], collar: [0xffffff, 0xd4c3bd], handle: [0x5a2a4a, 0x3a1a3a, 0x2a0f2a], glow: 0.85 },
];

/**
 * The pickaxe at one swing angle. It is not a rotated bitmap: every frame is
 * drawn from the pick's geometry (handle, curved head tapering to two tips,
 * collar, wrapped grip), so each one is clean pixel art. `style` gives the
 * colors of a Workshop tier.
 */
function pickFrame(degrees: number, style: PickStyle = PICK_STYLES[0]): Pix {
  const p = new Pix(30, 38);
  const a = (degrees * Math.PI) / 180;
  // local axes: u runs from the hand along the handle, v across it (down when level)
  const ux = -Math.cos(a);
  const uy = -Math.sin(a);
  const vx = -Math.sin(a);
  const vy = Math.cos(a);
  const gx = PICK_PIVOT.x - 1;
  const gy = PICK_PIVOT.y - 1;
  const [dark, base, light] = style.head;
  const [handleLit, handleDark, butt] = style.handle;
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const dx = x + 0.5 - gx;
      const dy = y + 0.5 - gy;
      const along = dx * ux + dy * uy;
      const across = dx * vx + dy * vy;
      const side = Math.abs(across);

      // head: a curved bar across the end of the handle, thick in the middle, sharp at the tips
      if (side <= ARM + 0.4) {
        const spine = HANDLE - CURVE * (across / ARM) ** 2;
        const half = 2.05 - 1.3 * (side / ARM);
        const off = along - spine;
        if (Math.abs(off) <= half) {
          const tip = side > ARM - 1.6;
          const lit = tip || off > half * 0.35;
          // Rune Pick: marks glowing along the head
          if (style.runes && !tip && Math.abs(off) < half * 0.5 && Math.round(across) % 3 === 0) {
            p.set(x, y, style.runes, 0.9, 1);
            continue;
          }
          p.set(x, y, lit ? light : off < -half * 0.35 ? dark : base, 0.9, lit ? style.glow : style.glow * 0.4);
          continue;
        }
      }
      // collar where the head is wedged onto the handle
      if (Math.abs(along - HANDLE) <= 2.3 && side <= 2.5) {
        p.set(x, y, across < -0.8 ? style.collar[0] : style.collar[1], 0.95);
        continue;
      }
      // handle, with a wrapped grip near the hand
      if (along >= 0.4 && along < HANDLE && side <= 1.2) {
        if (along < 5.5) p.set(x, y, Math.floor(along) % 2 === 0 ? 0x4a3228 : 0x2e1f1c, 0.7);
        else p.set(x, y, across < -0.15 ? handleLit : handleDark, 0.7);
        continue;
      }
      if (along >= -1 && along < 0.9 && side <= 1.8) p.set(x, y, butt, 0.7);
    }
  }
  return p.padded(1).outline(OUTLINE, true);
}

/** The streak the pick's tip leaves behind on the way down: thin at the top, thick at the tip. */
function pickSwoosh(): Pix {
  const p = new Pix(30, 38);
  const gx = PICK_PIVOT.x - 1;
  const gy = PICK_PIVOT.y - 1;
  const tipAt = (deg: number): [number, number] => {
    const a = (deg * Math.PI) / 180;
    const along = HANDLE - CURVE;
    return [-Math.cos(a) * along - Math.sin(a) * ARM, -Math.sin(a) * along + Math.cos(a) * ARM];
  };
  const radius = Math.hypot(...tipAt(0));
  const start = Math.atan2(tipAt(60)[1], tipAt(60)[0]);
  const end = Math.atan2(tipAt(2)[1], tipAt(2)[0]);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const dx = x + 0.5 - gx;
      const dy = y + 0.5 - gy;
      let phi = Math.atan2(dy, dx);
      if (phi > 0 && start < 0) phi -= Math.PI * 2; // the sweep passes through -pi
      const t = (phi - start) / (end - start);
      if (t < 0 || t > 1) continue;
      const r = Math.hypot(dx, dy);
      if (Math.abs(r - radius - 0.4) <= 0.35 + t * 1.5) p.set(x, y, t > 0.6 ? 0xffffff : 0xdfe9f2, 0.5, 1);
    }
  }
  return p.padded(1);
}

// ------------------------------------------------------------------ lift

/** The lift cage. `squash` = 1 draws it a little lower and wider, for landings. */
type CageLayer = 'all' | 'back' | 'front';

/** Cage sizes: the Cage Size milestones make it taller, then a double deck, then brass-trimmed. */
export const CAGE_TIERS = 4;

/**
 * The lift cage. It is drawn in two layers so the ore it carries can sit
 * between them: `back` is the mesh, `front` the frame, bars and lamp.
 */
function cage(squash: number, layer: CageLayer, tier = 0): Pix {
  const w = 26 + squash * 2;
  const h = 24 + tier * 4 - squash * 2;
  const steel = RAMPS.steel;
  const brass = RAMPS.brass;
  const mesh = new Pix(w, h);
  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 3; x++) mesh.set(x, y, (x + y) % 4 === 0 || (x - y + 40) % 4 === 0 ? 0x1c1f2c : 0x10121b, 0.25);
  }
  const p = new Pix(w, h);
  const trim = tier >= 3;
  // roof beam and the eye the rope hooks into
  p.rect(0, 1, w, 3, trim ? brass[1] : steel[1], 0.85);
  p.rect(0, 1, w, 1, trim ? brass[3] : steel[3], 0.95);
  p.rect(Math.floor(w / 2) - 2, 0, 4, 1, steel[2], 0.9);
  // corner posts
  for (const x of [0, w - 3]) {
    p.rect(x, 4, 3, h - 7, steel[1], 0.8);
    p.rect(x, 4, 1, h - 7, trim ? brass[2] : steel[3], 0.9);
  }
  // front bars
  const bars = tier >= 1 ? 4 : 3;
  for (let i = 1; i <= bars; i++) p.rect(Math.round((w * i) / (bars + 1)) - 1, 4, 1, h - 7, steel[2], 0.75);
  // a brace across the middle, and from the second size on a deck
  if (tier >= 1) {
    const my = Math.floor(h / 2);
    p.rect(0, my, w, tier >= 2 ? 2 : 1, steel[1], 0.85);
    if (tier >= 2) p.rect(0, my, w, 1, steel[2], 0.95);
  }
  // floor with rivets
  p.rect(0, h - 3, w, 3, steel[1], 0.85);
  p.rect(0, h - 3, w, 1, steel[2], 0.95);
  for (let x = 3; x < w - 2; x += 5) p.set(x, h - 1, trim ? brass[3] : steel[3], 1);
  // the lamp hanging under the roof
  const lx = Math.floor(w / 2) - 2;
  p.rect(lx, 4, 4, 3, 0xffd66b, 0.8, 1);
  p.rect(lx + 1, 5, 2, 1, 0xfff7d6, 0.8, 1);

  if (layer === 'back') return mesh.padded(1);
  // the outline is found on the complete cage, so the front layer has none inside
  const whole = new Pix(w, h).blit(mesh, 0, 0).blit(p, 0, 0).padded(1).outline(OUTLINE);
  if (layer === 'front') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!p.has(x, y) && mesh.has(x, y)) whole.clear(x + 1, y + 1);
  }
  return whole;
}

function rope(): Pix {
  const p = new Pix(2, 16);
  for (let y = 0; y < 16; y++) {
    p.set(0, y, y % 4 < 2 ? 0x6e5c3e : 0x4f412c, 0.6);
    p.set(1, y, y % 4 < 2 ? 0x4f412c : 0x6e5c3e, 0.5);
  }
  return p;
}

/** A depth flag: pole, pennant, brass finial. */
function flag(): Pix {
  const p = new Pix(11, 15);
  p.rect(1, 1, 1, 14, RAMPS.steel[4], 0.7);
  p.set(1, 0, RAMPS.brass[4], 0.9, 0.4);
  for (let i = 0; i < 6; i++) {
    const len = 8 - Math.abs(i - 2.5) * 2.4;
    p.rect(2, 2 + i, Math.max(1, Math.round(len)), 1, i < 3 ? 0xe0483c : 0xb5342f, 0.6);
  }
  p.rect(3, 4, 2, 1, 0xffd66b, 0.7, 0.3);
  return p.padded(1).outline(OUTLINE);
}

function arrow(up: boolean): Pix {
  const p = new Pix(9, 6);
  for (let i = 0; i < 5; i++) {
    const y = up ? i : 4 - i;
    p.rect(4 - i, y, i * 2 + 1, 1, i < 2 ? 0xfff0a8 : 0xffd66b, 0.5, 0.5);
  }
  return p.padded(1).outline(OUTLINE);
}

const ARROW = grid(`
  o........
  oo.......
  owo......
  owwo.....
  owwwo....
  owwwwo...
  owwwwwo..
  owwwwwwo.
  owwwwooo.
  owoowo...
  oo.owwo..
  ....owo..
  .....o...
`);

function cursorArrow(): Pix {
  return Pix.fromGrid(ARROW, { o: OUTLINE, w: 0xf2eee2 });
}

/**
 * Tile damage overlay (stage 0..3): a fissure that grows across the tile and
 * sprouts side branches, rather than lines radiating from the middle.
 */
function crack(stage: number, variant: number): Pix {
  const p = new Pix(16, 16);
  const seed = 500 + variant * 17;
  const walk = (x: number, y: number, angle: number, length: number, key: number): void => {
    for (let s = 0; s < length; s++) {
      if (x < 0.5 || y < 0.5 || x > 14.5 || y > 14.5) break;
      p.set(Math.round(x), Math.round(y), 0x0e0d16, 0.1);
      // a chipped highlight beside some segments sells the depth
      if (stage > 0 && rnd(key, 40 + s, seed) > 0.72) p.set(Math.round(x), Math.round(y) + 1, 0x2a2733, 0.2);
      angle += (rnd(key, s, seed) - 0.5) * 0.9;
      x += Math.cos(angle);
      y += Math.sin(angle);
    }
  };
  const angle = rnd(1, 1, seed) * 6.283;
  const length = [5, 9, 13, 16][stage];
  const sx = 7.5 - (Math.cos(angle) * length) / 2 + (rnd(1, 2, seed) - 0.5) * 3;
  const sy = 7.5 - (Math.sin(angle) * length) / 2 + (rnd(1, 3, seed) - 0.5) * 3;
  walk(sx, sy, angle, length, 1);
  const branches = [0, 1, 2, 4][stage];
  for (let b = 0; b < branches; b++) {
    const t = 0.2 + rnd(b, 5, seed) * 0.6;
    const side = b % 2 === 0 ? 1 : -1;
    walk(sx + Math.cos(angle) * length * t, sy + Math.sin(angle) * length * t, angle + side * (0.8 + rnd(b, 6, seed) * 0.6), 3 + Math.floor(rnd(b, 7, seed) * 4), 10 + b);
  }
  if (stage === 3) walk(7.5 - Math.sin(angle) * 5, 7.5 + Math.cos(angle) * 5, angle - 1.5708, 9, 30);
  return p;
}

/** Corner brackets around the tile the next hit will land on. */
function select(color: Color): Pix {
  const p = new Pix(18, 18);
  for (const [cx, cy, sx, sy] of [
    [0, 0, 1, 1],
    [17, 0, -1, 1],
    [0, 17, 1, -1],
    [17, 17, -1, -1],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      p.set(cx + i * sx, cy, color, 0.5, 1);
      p.set(cx, cy + i * sy, color, 0.5, 1);
    }
  }
  return p;
}

function dot(color: Color): Pix {
  const p = new Pix(4, 4);
  p.rect(1, 1, 2, 2, color, 0.5, 1);
  return p;
}

// ------------------------------------------------------- cave-in pieces

/** A square of back wall: covers the place a falling tile came from until the terrain is redrawn. */
function hole(mat: MatId): Pix {
  const p = new Pix(16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      material(mat, 400 + x, 300 + y, 7, true);
      p.set(x, y, sample.color, sample.height);
    }
  }
  return p;
}

/** A loose block of a material: stands in for falling rock whose real picture is not available. */
function block(mat: MatId): Pix {
  const p = new Pix(16, 16);
  for (let y = 1; y < 15; y++) {
    for (let x = 1; x < 15; x++) {
      material(mat, 200 + x, 500 + y, 7, false);
      const rim = x === 1 || y === 1 || x === 14 || y === 14;
      p.set(x, y, sample.color, rim ? sample.height * 0.5 : sample.height);
    }
  }
  p.occluder = true;
  return p.outline(mat === Mat.Rock ? RAMPS.rock[0] : RAMPS.soil[0]);
}

/** How many different streak patterns there are, side by side in the `streak` sprite. */
export const STREAK_VARIANTS = 4;

/**
 * The blur above a falling tile: a few strands of dust, dense at the bottom
 * and gone at the top. Several patterns side by side, so neighboring columns
 * do not show the same comb.
 */
function streak(): Pix {
  const p = new Pix(16 * STREAK_VARIANTS, 24);
  for (let v = 0; v < STREAK_VARIANTS; v++) {
    for (let x = 0; x < 16; x++) {
      // each strand has its own length; about half the columns carry one
      const r = rnd(x, v, 91);
      if (r < 0.45) continue;
      const length = Math.round(5 + rnd(x, v, 92) * 19);
      for (let y = 24 - length; y < 24; y++) {
        const t = (y - (24 - length)) / length; // 0 at the tip, 1 at the tile
        if (bayer(x, y) < t * 1.15) p.set(v * 16 + x, y, 0xffffff, 0.5);
      }
    }
  }
  return p;
}

/** Marks a keystone: the one tile that holds a block up. */
function keystone(): Pix {
  const p = new Pix(9, 9);
  for (let i = 0; i < 4; i++) {
    p.set(4 - i, i, 0xffd66b, 0.5, 1);
    p.set(4 + i, i, 0xffd66b, 0.5, 1);
    p.set(4 - i, 8 - i, 0xffa93a, 0.5, 1);
    p.set(4 + i, 8 - i, 0xffa93a, 0.5, 1);
  }
  p.set(4, 4, 0xfff7d6, 0.5, 1);
  return p.padded(1).outline(OUTLINE, true);
}

/** Tutorial pointer: a fat arrow. dir: 0 right, 1 left, 2 down. */
function pointer(dir: number): Pix {
  const base = new Pix(11, 9);
  for (let y = 0; y < 9; y++) {
    const half = 4 - Math.abs(y - 4);
    // shaft, then a head that widens to the tip
    if (y >= 3 && y <= 5) base.rect(0, y, 6, 1, y === 3 ? 0xfff0a8 : 0xffd66b, 0.5, 0.6);
    base.rect(6, y, half + 1, 1, y < 4 ? 0xfff0a8 : y === 4 ? 0xffd66b : 0xffa93a, 0.5, 0.6);
  }
  const p = dir === 2 ? new Pix(9, 11) : new Pix(11, 9);
  for (let y = 0; y < base.h; y++) {
    for (let x = 0; x < base.w; x++) {
      if (!base.has(x, y)) continue;
      const c = base.get(x, y);
      if (dir === 0) p.set(x, y, c, 0.5, 0.6);
      else if (dir === 1) p.set(10 - x, y, c, 0.5, 0.6);
      else p.set(y, x, c, 0.5, 0.6);
    }
  }
  return p.padded(1).outline(OUTLINE);
}

// ---------------------------------------------------------------- machines

/** Frames of the spinning bit. */
export const BIT_FRAMES = 4;

/** Diagonal hazard stripes, the industrial signature of the rig. */
function hazard(p: Pix, x0: number, y0: number, w: number, h: number): void {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.set(x0 + x, y0 + y, ((x + y) >> 1) % 2 === 0 ? 0xe8b130 : 0x241c18, 0.6);
}

/**
 * The drill rig's housing, two tiles wide: cable eyes, a motor block with
 * cooling fins, hazard stripes and a work lamp. The bit is a separate
 * sprite, so it can spin and glow on its own.
 */
function rig(): Pix {
  const w = 32;
  const h = 14;
  const p = new Pix(w, h);
  const steel = RAMPS.steel;
  // the main box
  p.rect(1, 3, w - 2, h - 3, steel[2], 0.7);
  p.rect(1, 3, w - 2, 1, steel[4], 0.85);
  p.rect(1, 3, 1, h - 3, steel[3], 0.8);
  p.rect(w - 2, 3, 1, h - 3, steel[1], 0.6);
  // cable eyes on the roof
  for (const x of [3, w - 6]) {
    p.rect(x, 0, 3, 3, steel[3], 0.9);
    p.set(x + 1, 1, steel[0], 0.4);
  }
  // motor block with cooling fins
  p.rect(9, 1, 14, 7, steel[3], 0.85);
  p.rect(9, 1, 14, 1, steel[5], 0.95);
  for (let x = 10; x < 22; x += 2) p.rect(x, 3, 1, 4, steel[1], 0.6);
  // hazard band along the bottom
  hazard(p, 2, h - 4, w - 4, 3);
  // rivets
  for (const x of [3, 7, w - 8, w - 4]) p.set(x, 5, steel[5], 1);
  // the work lamp, left
  p.rect(3, 6, 4, 3, 0xffd66b, 0.8, 1);
  p.rect(4, 7, 2, 1, 0xfff7d6, 0.8, 1);
  return p.padded(1).outline(OUTLINE);
}

/** A cone-shaped auger bit pointing down; the flutes move one pixel per frame, which reads as spinning. */
function bit(w: number, h: number, frame: number): Pix {
  const p = new Pix(w + 2, h + 4);
  const steel = RAMPS.steel;
  // collar
  p.rect(Math.floor(w / 2) - 3, 0, 8, 3, steel[1], 0.8);
  p.rect(Math.floor(w / 2) - 3, 0, 8, 1, steel[3], 0.9);
  for (let y = 0; y < h; y++) {
    const half = (w / 2) * (1 - y / h);
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - w / 2;
      if (Math.abs(dx) > half + 0.3) continue;
      // flutes: diagonal bands that wrap around the cone
      const band = (((x - y * 2 + frame * 2) % 6) + 6) % 6;
      const lit = dx < -half * 0.3;
      const c = band < 2 ? steel[1] : lit ? steel[5] : band < 4 ? steel[4] : steel[3];
      p.set(x + 1, y + 3, c, 0.5 + (1 - Math.abs(dx) / Math.max(1, half)) * 0.4);
    }
  }
  return p.outline(OUTLINE);
}

/** Second Bit: two smaller cones side by side. */
function twinBit(frame: number): Pix {
  const one = bit(12, 9, frame);
  const p = new Pix(one.w * 2 - 2, one.h);
  p.blit(one, 0, 0);
  p.blit(bit(12, 9, (frame + 2) % BIT_FRAMES), one.w - 2, 0);
  return p;
}

/** A side bit for a wider drill, on a strut. */
function sideBit(frame: number): Pix {
  const b = bit(10, 7, frame);
  const p = new Pix(b.w, b.h + 2);
  p.rect(0, 0, b.w, 2, RAMPS.steel[2], 0.8);
  p.blit(b, 0, 2);
  return p;
}

// ------------------------------------------------------------------ moles

const MOLE = {
  fur: [0x221719, 0x352425, 0x4b3330, 0x63463c],
  pink: [0xa8606a, 0xd98a90, 0xf2b3b2],
  helmet: [0x8a5a12, 0xd19a22, 0xf4c84a, 0xfff0a8],
  sack: [0x4c3a22, 0x7a6038, 0xa88a52],
};

/**
 * A mole facing right in a 16 x 16 box, feet on the bottom row: velvet
 * body, pink snout and digging paws, and a miner's helmet with a lamp.
 * `bob` lifts the body, `paw` moves the front paws (-1 up, 1 down, 2 far forward),
 * `eye` 0 open / 1 shut, `step` alternates the feet.
 */
function moleBody(bob: number, paw: number, eye: number, step: number): Pix {
  const p = new Pix(16, 16);
  const f = MOLE.fur;
  const y0 = 6 - bob;
  // body: a soft oval, lit from the top
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 12; x++) {
      const dx = (x + 0.5 - 6) / 6;
      const dy = (y + 0.5 - 4) / 4;
      if (dx * dx + dy * dy > 1) continue;
      const shade = dy < -0.45 ? 3 : dy < 0.2 ? 2 : dy < 0.7 ? 1 : 0;
      p.set(1 + x, y0 + y, f[shade], 0.5 + (1 - dx * dx - dy * dy) * 0.4);
    }
  }
  // snout and nose
  p.rect(12, y0 + 3, 2, 2, f[2], 0.6);
  p.rect(14, y0 + 3, 1, 2, MOLE.pink[1], 0.7);
  p.set(14, y0 + 3, MOLE.pink[2], 0.75);
  // eye under the brim
  p.set(11, y0 + 2, eye ? f[1] : 0x0b0c14, 0.6);
  if (!eye) p.set(11, y0 + 1, f[3], 0.6);
  // helmet dome, brim and lamp
  const h = MOLE.helmet;
  for (let x = 6; x <= 11; x++) {
    const top = x === 6 || x === 11 ? y0 - 1 : y0 - 2;
    for (let y = top; y <= y0; y++) p.set(x, y, y === top ? h[3] : x < 8 ? h[2] : h[1], 0.8);
  }
  p.rect(5, y0 + 1, 8, 1, h[0], 0.7);
  p.rect(11, y0 - 1, 2, 2, 0xffd66b, 0.8, 1);
  p.set(12, y0 - 1, 0xfff7d6, 0.8, 1);
  // front paws
  const px = paw === 2 ? 13 : 11;
  const py = y0 + 5 + (paw === -1 ? -2 : paw === 1 ? 1 : 0);
  p.rect(px, py, 3, 2, MOLE.pink[0], 0.6);
  p.rect(px + 1, py, 2, 1, MOLE.pink[1], 0.7);
  p.set(px + 3, py + 1, MOLE.pink[2], 0.7);
  // feet and tail
  p.rect(step ? 3 : 4, 14, 2, 1, f[0], 0.4);
  p.rect(step ? 8 : 7, 14, 2, 1, f[0], 0.4);
  p.set(0, y0 + 5, MOLE.pink[0], 0.5);
  return p.outline(OUTLINE);
}

/** The same mole turned to face up, for climbing a wall on its right. */
function climbing(src: Pix): Pix {
  const p = new Pix(16, 16);
  // a quarter turn: right becomes up, the feet go against the wall on the right
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (!src.has(x, y)) continue;
      const i = y * 16 + x;
      p.set(y, 15 - x, src.get(x, y), src.height[i], src.emissive[i] / 255);
    }
  }
  return p;
}

function moleStars(src: Pix, phase: number): Pix {
  const p = new Pix(16, 16).blit(src, 0, 0);
  for (let k = 0; k < 3; k++) {
    const a = phase * 1.2 + (k * Math.PI * 2) / 3;
    const x = Math.round(8 + Math.cos(a) * 5);
    const y = Math.round(2 + Math.sin(a) * 1.5);
    p.set(x, y, 0xfff0a8, 0.9, 1);
  }
  return p;
}

function molePlant(): Pix {
  const p = moleBody(0, 2, 0, 0);
  // a little red charge held out in front
  p.rect(14, 8, 2, 4, 0xc8322e, 0.7);
  p.set(15, 7, 0xffd66b, 0.8, 1);
  return p;
}

/** The animation frames of a mole, by name. */
const MOLE_FRAMES: readonly [string, () => Pix][] = [
  ['idle_0', () => moleBody(0, 0, 0, 0)],
  ['idle_1', () => moleBody(0, 0, 1, 0)],
  ['walk_0', () => moleBody(1, 0, 0, 0)],
  ['walk_1', () => moleBody(0, 1, 0, 1)],
  ['dig_0', () => moleBody(0, -1, 0, 0)],
  ['dig_1', () => moleBody(1, 2, 0, 1)],
  ['climb_0', () => climbing(moleBody(1, 0, 0, 0))],
  ['climb_1', () => climbing(moleBody(0, 1, 0, 1))],
  ['fall', () => moleBody(2, -1, 1, 1)],
  ['plant', molePlant],
  ['daze_0', () => moleStars(moleBody(0, 1, 1, 0), 0)],
  ['daze_1', () => moleStars(moleBody(0, 1, 1, 0), 1)],
];

/** The sack a mole carries on its back. */
function moleSack(): Pix {
  const p = new Pix(16, 16);
  const s = MOLE.sack;
  p.disc(4, 7, 3, s[1], 0.6);
  p.disc(3.5, 6.5, 1.5, s[2], 0.65);
  p.rect(3, 3, 2, 2, s[0], 0.5);
  p.set(5, 8, s[0], 0.5);
  return p.outline(OUTLINE);
}

// --------------------------------------------------------------- dynamite

/** A stick of dynamite: red paper, a tan band, a short fuse. */
function dynamite(w: number, h: number): Pix {
  const p = new Pix(w, h + 2);
  p.rect(0, 2, w, h, 0xa8281f, 0.6);
  p.rect(0, 2, 1, h, 0xe0483c, 0.7);
  p.rect(0, 2 + Math.floor(h / 2) - 1, w, 2, 0xc9a66b, 0.65);
  p.rect(0, 2, w, 1, 0x6e1a16, 0.5);
  p.rect(Math.floor(w / 2), 0, 1, 2, 0x3a3030, 0.5);
  return p.outline(OUTLINE);
}

export const SCORCH_VARIANTS = 2;

/** Soot left by a blast: a ragged dark blot in hard pixels, fading out at its edge. */
function scorch(v: number): Pix {
  const n = 40;
  const p = new Pix(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5 - n / 2) / (n / 2);
      const dy = (y + 0.5 - n / 2) / (n / 2);
      // ragged in blocks, never per pixel: scattered single pixels read as noise
      const ragged = (rnd(Math.floor(x / 3), Math.floor(y / 3), 70 + v) - 0.5) * 0.32;
      const finer = (rnd(Math.floor(x / 2), Math.floor(y / 2), 90 + v) - 0.5) * 0.14;
      const d = Math.sqrt(dx * dx + dy * dy) + ragged + finer;
      if (d > 1) continue;
      // three bands of soot, darkest where the charge went off
      p.set(x, y, d < 0.42 ? 0x0c0a0a : d < 0.72 ? 0x1d1714 : 0x302824, 0.2);
    }
  }
  return p;
}

/**
 * Registers every world sprite. `ores` are the looks of the ores that exist
 * (index = ore id; entry 0 is "no ore" and is skipped).
 */
export function buildSprites(atlas: AtlasBuilder, ores: readonly OreLook[]): void {
  atlas.add('white', new Pix(4, 4).rect(0, 0, 4, 4, 0xffffff));
  atlas.add('sky', sky());
  atlas.add('hills_far', farHills());
  atlas.add('hills_mid', midHills());
  atlas.add('hills_near', nearHills());
  atlas.add('cloud_0', cloud(1, 46, 16));
  atlas.add('cloud_1', cloud(2, 34, 12));
  atlas.add('cloud_2', cloud(3, 58, 18));
  atlas.add('sun', sun());
  atlas.add('headframe', headframe());
  PICK_ANGLES.forEach((deg, i) => atlas.add(`pick_${i}`, pickFrame(deg)));
  for (let tier = 1; tier < PICK_STYLES.length; tier++) {
    PICK_ANGLES.forEach((deg, i) => atlas.add(`pick_t${tier}_${i}`, pickFrame(deg, PICK_STYLES[tier])));
  }
  atlas.add('pick_swoosh', pickSwoosh());
  atlas.add('cage', cage(0, 'all'));
  for (let tier = 0; tier < CAGE_TIERS; tier++) {
    const t = tier > 0 ? `_t${tier}` : '';
    for (const [suffix, squash] of [['', 0], ['_squash', 1]] as const) {
      atlas.add(`cage_back${t}${suffix}`, cage(squash, 'back', tier));
      atlas.add(`cage_front${t}${suffix}`, cage(squash, 'front', tier));
    }
  }
  atlas.add('rig', rig());
  for (let f = 0; f < BIT_FRAMES; f++) {
    atlas.add(`bit_${f}`, bit(20, 10, f));
    atlas.add(`bit_twin_${f}`, twinBit(f));
    atlas.add(`bit_side_${f}`, sideBit(f));
  }
  for (const [name, frame] of MOLE_FRAMES) atlas.add(`mole_${name}`, frame());
  atlas.add('mole_sack', moleSack());
  atlas.add('dynamite', dynamite(4, 10));
  atlas.add('mole_charge', dynamite(3, 6));
  for (let v = 0; v < SCORCH_VARIANTS; v++) atlas.add(`scorch_${v}`, scorch(v));
  atlas.add('rope', rope());
  atlas.add('flag', flag());
  atlas.add('arrow_up', arrow(true));
  atlas.add('arrow_down', arrow(false));
  atlas.add('hole_soil', hole(Mat.Soil));
  atlas.add('hole_rock', hole(Mat.Rock));
  atlas.add('block_soil', block(Mat.Soil));
  atlas.add('block_rock', block(Mat.Rock));
  atlas.add('streak', streak());
  atlas.add('keystone', keystone());
  atlas.add('point_right', pointer(0));
  atlas.add('point_left', pointer(1));
  atlas.add('point_down', pointer(2));
  for (const look of ores) {
    if (look.id === 0) continue;
    for (let v = 0; v < GEM_VARIANTS; v++) atlas.add(`gem_${look.id}_${v}`, gemSprite(look, v));
  }
  atlas.add('cursor_arrow', cursorArrow());
  for (let stage = 0; stage < 4; stage++) {
    for (let v = 0; v < 2; v++) atlas.add(`crack_${stage}_${v}`, crack(stage, v));
  }
  atlas.add('select', select(0xfff3c4));
  atlas.add('select_dot', dot(0xfff3c4));
}

export const GEM_VARIANTS = 2;
export const CRACK_STAGES = 4;
export const CRACK_VARIANTS = 2;
