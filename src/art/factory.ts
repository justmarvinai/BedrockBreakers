import { FLOOR_H, FLOOR_W } from '../config';
import type { AtlasBuilder } from './atlas';
import { Pix } from './pix';
import { RAMPS, type Color } from './ramps';

/**
 * The factory on the surface: five floors stacked into a tower (each a room
 * seen in cross-section, like the mine), a roof with a beacon, a smokestack
 * up the right side, scaffolding for the next floor, the conveyor from the
 * headframe, and the mining drones. Moving parts (the furnace's fire, the
 * hammer, the robot arms, the press, the ore in the hopper, the ingot pile)
 * are separate sprites the view animates. Built with the same channels as
 * every world sprite: the renderer lights it.
 */

const OUTLINE = 0x14111f;
const steel = RAMPS.steel;
const wood = RAMPS.wood;
const brick = RAMPS.brick;
const ingot = RAMPS.ingot;
const brass = RAMPS.brass;
const lava = RAMPS.lava;
const FW = FLOOR_W;
const FH = FLOOR_H;

/** Where the view draws the moving parts, in a floor's own pixels. */
export const FACTORY_SPOTS = {
  /** The Smelter's hopper: the ore fill rises inside this box. */
  hopper: { x: 8, y: 20, w: 14, h: 14 },
  /** The furnace's mouth, where the fire frames go. */
  mouth: { x: 44, y: 18 },
  /** The ingot pile: two columns on the pallet, from this bottom-left corner up. */
  pile: { x: 92, y: 32 },
  /** The Forge's ram, at its top and bottom. */
  ram: { x: 15, top: 11, bottom: 19 },
  /** The glowing bar on the anvil. */
  bar: { x: 18, y: 26, w: 11 },
  /** The hearth's coals. */
  coals: { x: 46, y: 23 },
  /** The Drone Bay's three pads (centers), where resting drones sit. */
  pads: [22, 56, 90] as readonly number[],
  padY: 32,
  /** The Assembly Line's belt (top row) and its two arms (mount x). */
  belt: { x0: 6, x1: 105, y: 27 },
  arms: [24, 64] as readonly number[],
  /** The Refinery's press head (top and bottom) and its glass gauge. */
  press: { x: 69, top: 13, bottom: 19 },
  gauge: { x: 15, y: 14, w: 6, h: 15 },
  /** The roof's beacon. */
  beacon: { x: 85, y: 2 },
} as const;

/** Colors the view uses for moving parts that are not sprites. */
export const FACTORY_COLORS = {
  cleat: steel[1],
  oreBit: [0x5a5048, 0x8a6a4a, 0xc07a4a, 0x7c96b4] as readonly Color[],
  padChase: 0xdff6ff,
} as const;

/** Light colors (0..1) of the factory and the drones. */
export const FACTORY_LIGHTS = {
  furnace: [1, 0.62, 0.3] as const,
  hearth: [1, 0.55, 0.25] as const,
  beacon: [1, 0.25, 0.2] as const,
  pad: [0.45, 0.9, 1] as const,
  drone: [0.85, 0.95, 1] as const,
  gauge: [1, 0.85, 0.45] as const,
};

const hash = (x: number, y: number, s = 0): number => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** The room every floor is built in: a ribbed back wall, a girder under the ceiling, two columns and a deck. */
function shell(): Pix {
  const p = new Pix(FW, FH);
  for (let y = 3; y < FH - 4; y++) {
    for (let x = 4; x < FW - 4; x++) {
      const rib = x % 4 === 1;
      p.set(x, y, rib ? steel[2] : steel[1], rib ? 0.36 : 0.24);
    }
  }
  // the ceiling girder
  p.rect(0, 0, FW, 3, steel[3], 0.75);
  p.rect(0, 0, FW, 1, steel[4], 0.8);
  p.rect(0, 2, FW, 1, steel[2], 0.6);
  // the columns: I-beams with a bolt at each joint
  for (const x of [0, FW - 4]) {
    p.rect(x, 0, 4, FH, steel[3], 0.85);
    p.rect(x + 1, 3, 2, FH - 7, steel[2], 0.72);
    p.set(x + 1, 4, steel[5], 0.95);
    p.set(x + 2, FH - 6, steel[5], 0.95);
  }
  // the deck
  p.rect(0, FH - 4, FW, 4, steel[2], 0.8);
  p.rect(0, FH - 4, FW, 1, steel[4], 0.85);
  for (let x = 7; x < FW - 4; x += 10) p.set(x, FH - 2, steel[4], 0.95);
  for (let y = 0; y < FH; y++) {
    p.set(0, y, OUTLINE, 0.2);
    p.set(FW - 1, y, OUTLINE, 0.2);
  }
  return p;
}

/** A window onto the sky behind the tower. */
function pane(p: Pix, x: number, y: number, w: number, h: number): void {
  p.rect(x - 1, y - 1, w + 2, h + 2, steel[3], 0.62);
  const sky = RAMPS.sky;
  for (let j = 0; j < h; j++) p.rect(x, y + j, w, 1, j < h / 2 ? sky[3] : sky[4], 0.2);
  p.rect(x + Math.floor(w / 2), y, 1, h, steel[3], 0.62);
  p.rect(x, y + Math.floor(h / 2), w, 1, steel[3], 0.62);
}

/** A run of bricks, staggered row by row (2 px brick, 1 px mortar). */
function bricks(p: Pix, x0: number, y0: number, w: number, h: number): void {
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / 3);
    const mortarRow = y % 3 === 2;
    for (let x = 0; x < w; x++) {
      const bx = x + (row % 2 ? 4 : 0);
      const mortar = mortarRow || bx % 8 === 7;
      const shade = hash(Math.floor(bx / 8), row, 3);
      const c = mortar ? brick[1] : shade < 0.3 ? brick[2] : shade < 0.8 ? brick[3] : brick[4];
      p.set(x0 + x, y0 + y, c, mortar ? 0.45 : 0.62 + shade * 0.06);
    }
  }
}

/** A cylinder's height across its width (the renderer shades it round). */
function round(x: number, w: number): number {
  return 0.35 + 0.5 * Math.sin((Math.PI * (x + 0.5)) / w);
}

/** A pipe between two points, with a lighter top edge. */
function pipe(p: Pix, x0: number, y0: number, x1: number, y1: number, thick = 3): void {
  p.line(x0, y0, x1, y1, steel[3], thick, 0.7);
  p.line(x0, y0, x1, y1, steel[4], 1, 0.82);
}

// ------------------------------------------------------------- the floors

/** The Smelter: a hopper the conveyor fills, a brick furnace, a casting table and the pallet of ingots. */
function smelter(): Pix {
  const p = shell();
  pane(p, 80, 10, 8, 8);
  pane(p, 92, 10, 8, 8);
  // the flue: from the furnace's hood under the ceiling to the stack outside the right wall
  p.rect(48, 3, FW - 48, 4, steel[3], 0.7);
  p.rect(48, 3, FW - 48, 1, steel[4], 0.82);
  for (let x = 58; x < FW - 4; x += 12) p.rect(x, 3, 1, 4, steel[2], 0.6);
  // the hopper bin, open at the top (the view fills it with ore)
  const hp = FACTORY_SPOTS.hopper;
  p.rect(hp.x - 2, hp.y - 2, hp.w + 4, hp.h + 4 + (FH - 4 - (hp.y + hp.h + 2)), steel[3], 0.72);
  p.rect(hp.x, hp.y, hp.w, hp.h, steel[0], 0.22);
  p.rect(hp.x - 2, hp.y - 2, hp.w + 4, 1, steel[4], 0.85);
  p.rect(hp.x - 2, hp.y + 4, 1, 1, steel[5], 0.95);
  p.rect(hp.x + hp.w + 1, hp.y + 4, 1, 1, steel[5], 0.95);
  // a screw feeder from the bin up into the furnace
  pipe(p, hp.x + hp.w - 2, hp.y - 2, 32, 9);
  // the furnace: a brick body under a steel hood
  bricks(p, 28, 12, 48, FH - 4 - 12);
  for (let y = 4; y < 12; y++) {
    const half = 10 + Math.round(((y - 4) * 14) / 7);
    p.rect(52 - half, y, half * 2, 1, y === 4 ? steel[4] : steel[3], 0.72);
  }
  p.rect(26, 11, 52, 1, steel[2], 0.6);
  // the mouth: an arch with a steel lintel; the fire is drawn into it
  const m = FACTORY_SPOTS.mouth;
  p.rect(m.x - 2, m.y - 2, 20, 1, steel[4], 0.85);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5;
      const inArch = y >= 4 || dx * dx + (y - 4) * (y - 4) * 3.2 <= 64;
      if (inArch) p.set(m.x + x, m.y + y, brick[0], 0.2);
    }
  }
  // the spout and the casting table
  p.rect(76, 25, 6, 2, steel[3], 0.7);
  p.rect(76, 25, 6, 1, steel[4], 0.82);
  p.rect(76, 28, 14, 2, steel[3], 0.75);
  p.rect(76, 28, 14, 1, steel[4], 0.85);
  for (const x of [77, 88]) p.rect(x, 30, 1, 6, steel[3], 0.7);
  for (const x of [78, 84]) {
    p.rect(x, 27, 5, 1, steel[1], 0.4);
    p.rect(x + 1, 27, 3, 1, ingot[2], 0.5);
  }
  // the pallet the ingots are stacked on
  p.rect(91, 33, 16, 3, wood[2], 0.6);
  p.rect(91, 33, 16, 1, wood[4], 0.7);
  for (const x of [92, 98, 104]) p.rect(x, 35, 2, 1, wood[1], 0.5);
  return p;
}

export const FIRE_FRAMES = 3;

/** The fire in the furnace's mouth: a molten pool and flames that change shape frame by frame. */
function smelterFire(frame: number): Pix {
  const p = new Pix(16, 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5;
      if (y < 4 && dx * dx + (y - 4) * (y - 4) * 3.2 > 64) continue;
      // hotter toward the pool at the bottom; tongues of flame climb between
      const tongue = Math.sin(x * 1.3 + frame * 2.1) * 2 + Math.sin(x * 0.7 - frame * 1.4) * 1.5;
      const heat = (y + tongue * (y < 8 ? 1 : 0)) / 11;
      const c = heat > 0.92 ? lava[6] : heat > 0.75 ? lava[5] : heat > 0.55 ? lava[4] : heat > 0.35 ? lava[3] : lava[2];
      p.set(x, y, c, 0.2, Math.min(1, 0.45 + heat * 0.6));
    }
  }
  return p;
}

/** Ore chunks for the hopper's fill (the view shows as many rows as the hopper holds). */
function hopperOre(): Pix {
  const p = new Pix(14, 14);
  const bits = FACTORY_COLORS.oreBit;
  for (let y = 0; y < 14; y += 2) {
    for (let x = (y / 2) % 2; x < 14; x += 3) {
      const c = bits[Math.floor(hash(x, y, 7) * bits.length)];
      p.rect(x, y, 2, 2, c, 0.5 + hash(x, y, 9) * 0.2);
      p.set(x, y, steel[4], 0.75);
    }
  }
  // what is between the chunks: dark grit
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) if (!p.has(x, y)) p.set(x, y, steel[1], 0.4);
  return p;
}

/** The Forge: a power hammer over an anvil, a hearth with live coals, a rack of new pick heads and a quench barrel. */
function forge(): Pix {
  const p = shell();
  // the power hammer: two posts, a beam with its motor, a flywheel
  for (const x of [12, 32]) {
    p.rect(x, 6, 3, FH - 10, steel[3], 0.8);
    p.rect(x, 6, 1, FH - 10, steel[4], 0.88);
  }
  p.rect(10, 5, 27, 4, steel[3], 0.8);
  p.rect(10, 5, 27, 1, steel[4], 0.88);
  p.rect(17, 3, 12, 3, steel[2], 0.75);
  for (let x = 18; x < 28; x += 2) p.set(x, 4, steel[4], 0.85);
  p.ring(7.5, 15.5, 2.5, 4.6, steel[4], 0.85);
  p.disc(7.5, 15.5, 1.2, steel[5], 0.95);
  p.line(7, 15, 13, 9, steel[3], 1, 0.8);
  // the anvil (the bar on it is drawn by the view, so it can flash)
  p.rect(16, 27, 15, 3, steel[3], 0.85);
  p.rect(16, 27, 15, 1, steel[5], 0.92);
  p.rect(29, 28, 4, 1, steel[3], 0.8);
  p.rect(19, 30, 9, 2, steel[2], 0.72);
  p.rect(17, 32, 13, 4, steel[3], 0.78);
  // the hearth: a brick box under a hood, coals glowing on top
  bricks(p, 44, 24, 22, FH - 4 - 24);
  for (let y = 11; y < 17; y++) {
    const half = 6 + (y - 11) * 1.4;
    p.rect(Math.round(55 - half), y, Math.round(half * 2), 1, y === 11 ? steel[4] : steel[3], 0.72);
  }
  p.rect(52, 3, 6, 8, steel[3], 0.7);
  p.rect(52, 3, 1, 8, steel[4], 0.82);
  // the rack of pick heads on the back wall
  p.rect(72, 9, 32, 9, wood[2], 0.55);
  p.rect(72, 9, 32, 1, wood[4], 0.65);
  for (let i = 0; i < 4; i++) {
    const x = 75 + i * 7;
    p.line(x, 13, x + 2, 11, steel[4], 1, 0.8);
    p.line(x + 2, 11, x + 4, 13, steel[4], 1, 0.8);
    p.rect(x + 2, 12, 1, 4, wood[4], 0.7);
    p.set(x + 2, 10, steel[5], 0.9);
  }
  // the quench barrel
  for (let x = 0; x < 12; x++) p.rect(86 + x, 25, 1, 11, wood[2 + (x > 2 && x < 9 ? 1 : 0)], round(x, 12));
  for (const y of [27, 33]) p.rect(86, y, 12, 1, steel[3], 0.8);
  p.rect(87, 24, 10, 1, RAMPS.mirror[3], 0.4);
  return p;
}

/** The Forge's ram: a steel block on guide shoes. */
function forgeRam(): Pix {
  const p = new Pix(17, 9);
  p.rect(1, 0, 15, 7, steel[3], 0.85);
  p.rect(1, 0, 15, 1, steel[5], 0.92);
  p.rect(0, 2, 17, 2, steel[2], 0.75);
  p.rect(4, 7, 9, 2, steel[4], 0.9);
  p.set(3, 4, steel[5], 0.95);
  p.set(13, 4, steel[5], 0.95);
  return p;
}

/** The Drone Bay: three charging pads, charging arms from the ceiling, a status panel. */
function droneBay(): Pix {
  const p = shell();
  pane(p, 70, 9, 6, 8);
  for (const cx of FACTORY_SPOTS.pads) {
    // the charging arm: a cable and a clamp
    p.rect(cx, 3, 1, 9, steel[3], 0.6);
    p.rect(cx - 2, 12, 5, 2, steel[3], 0.75);
    p.set(cx, 13, 0x6fe3ff, 0.8);
    // the pad: a dark plate with a light strip along its edge
    p.rect(cx - 10, 33, 21, 3, steel[1], 0.6);
    p.rect(cx - 10, 33, 21, 1, steel[3], 0.7);
    for (let x = cx - 9; x <= cx + 9; x += 2) p.set(x, 34, 0x3ab8d8, 0.65, 0.7);
    p.rect(cx - 1, 34, 3, 1, steel[4], 0.75);
  }
  // the status panel
  p.rect(37, 8, 9, 14, steel[2], 0.62);
  p.rect(37, 8, 9, 1, steel[4], 0.75);
  for (const [y, c] of [
    [11, 0x8be36b],
    [15, 0xffa93a],
    [19, 0x6fe3ff],
  ] as const) {
    p.rect(39, y, 2, 2, c, 0.7, 0.9);
    p.rect(42, y, 2, 1, steel[4], 0.7);
  }
  // hazard stripes on the deck's edge: the drones take off here
  for (let x = 4; x < FW - 4; x++) p.set(x, FH - 3, ((x >> 1) & 1) === 0 ? 0xe8b130 : 0x241c18, 0.78);
  return p;
}

/** The Assembly Line: a long conveyor on legs, mounts for two robot arms, a window between them. */
function assembly(): Pix {
  const p = shell();
  pane(p, 40, 8, 10, 9);
  const b = FACTORY_SPOTS.belt;
  // the belt and its frame
  p.rect(b.x0, b.y, b.x1 - b.x0 + 1, 2, steel[1], 0.65);
  p.rect(b.x0, b.y + 2, b.x1 - b.x0 + 1, 3, steel[3], 0.75);
  for (let x = b.x0 + 2; x < b.x1; x += 6) p.set(x, b.y + 3, steel[5], 0.92);
  for (const x of [b.x0 + 6, 54, b.x1 - 6]) p.rect(x, b.y + 5, 2, FH - 4 - (b.y + 5), steel[3], 0.7);
  // where the arms hang from the ceiling
  for (const x of FACTORY_SPOTS.arms) {
    p.rect(x - 4, 3, 10, 2, steel[3], 0.8);
    p.rect(x - 4, 3, 10, 1, steel[4], 0.88);
  }
  // a crate at the end of the line
  p.rect(92, 18, 12, 9, wood[2], 0.62);
  p.rect(92, 18, 12, 1, wood[4], 0.7);
  p.line(92, 19, 103, 26, wood[1], 1, 0.5);
  return p;
}

/** A robot arm: down to the belt (frame 0) or raised (frame 1). */
function arm(frame: number): Pix {
  const p = new Pix(18, 22);
  const elbow = { x: 8, y: 9 };
  p.rect(5, 0, 8, 2, steel[3], 0.85);
  p.rect(7, 2, 3, elbow.y - 2, 0xe8b130, 0.8);
  p.rect(7, 2, 1, elbow.y - 2, 0xffd66b, 0.88);
  const hand = frame === 0 ? { x: 8, y: 18 } : { x: 15, y: 11 };
  p.line(elbow.x, elbow.y, hand.x, hand.y, 0xe8b130, 3, 0.8);
  p.line(elbow.x, elbow.y, hand.x, hand.y, 0xffd66b, 1, 0.88);
  p.disc(elbow.x + 0.5, elbow.y + 0.5, 2, steel[4], 0.92);
  // the gripper
  const gx = Math.min(16, hand.x);
  p.rect(gx - 1, hand.y + 1, 1, 3, steel[4], 0.85);
  p.rect(gx + 1, hand.y + 1, 1, 3, steel[4], 0.85);
  p.rect(gx - 1, hand.y, 3, 1, steel[3], 0.85);
  return p;
}

/** A part riding the belt: a gear (0) or a small box (1). */
function part(kind: number): Pix {
  if (kind === 0) {
    const p = new Pix(6, 6);
    p.disc(2.5, 2.5, 2.6, brass[3], 0.75);
    p.set(2, 2, brass[1], 0.5);
    p.set(3, 3, brass[1], 0.5);
    for (const [x, y] of [
      [2, 0],
      [0, 3],
      [5, 2],
      [3, 5],
    ] as const) p.set(x, y, brass[4], 0.8);
    return p;
  }
  const p = new Pix(6, 5);
  p.rect(0, 0, 6, 5, steel[3], 0.7);
  p.rect(0, 0, 6, 1, steel[5], 0.85);
  p.rect(2, 2, 2, 1, 0x6fe3ff, 0.75, 0.4);
  return p;
}

/** The Refinery: two tanks (one with a glowing gauge), pipes, and a press that stamps coins. */
function refinery(): Pix {
  const p = shell();
  // tank A: tall, rounded top
  for (let x = 0; x < 21; x++) {
    const top = 6 + Math.round(3 - 3 * Math.sin((Math.PI * (x + 0.5)) / 21));
    p.rect(8 + x, top, 1, FH - 4 - top, steel[3], round(x, 21));
  }
  for (const y of [12, 30]) p.rect(8, y, 21, 1, steel[2], 0.55);
  const g = FACTORY_SPOTS.gauge;
  p.rect(g.x - 1, g.y - 1, g.w + 2, g.h + 2, steel[1], 0.5);
  // tank B: shorter, with a pressure dial
  for (let x = 0; x < 17; x++) {
    const top = 14 + Math.round(2 - 2 * Math.sin((Math.PI * (x + 0.5)) / 17));
    p.rect(33 + x, top, 1, FH - 4 - top, steel[2], round(x, 17));
  }
  p.disc(41.5, 22.5, 3.2, steel[5], 0.85);
  p.disc(41.5, 22.5, 2.2, 0xf2eee2, 0.7);
  p.line(41, 22, 43, 21, 0xe0483c, 1, 0.75);
  // pipes from the tanks to the press
  pipe(p, 18, 5, 18, 7, 2);
  p.rect(18, 4, 60, 2, steel[3], 0.72);
  p.rect(18, 4, 60, 1, steel[4], 0.82);
  p.rect(41, 6, 2, 9, steel[3], 0.72);
  // the coin press: two posts, a beam, a die
  for (const x of [64, 86]) {
    p.rect(x, 7, 3, FH - 11, steel[3], 0.8);
    p.rect(x, 7, 1, FH - 11, steel[4], 0.88);
  }
  p.rect(62, 7, 27, 4, steel[3], 0.8);
  p.rect(62, 7, 27, 1, steel[4], 0.88);
  p.rect(70, 28, 12, 8, steel[3], 0.8);
  p.rect(70, 28, 12, 1, steel[5], 0.9);
  // the tray of fresh coins
  p.rect(92, 32, 14, 4, wood[2], 0.6);
  p.rect(92, 32, 14, 1, wood[4], 0.7);
  for (const [x, y] of [
    [94, 31],
    [97, 30],
    [100, 31],
    [103, 30],
    [99, 29],
  ] as const) {
    p.rect(x, y, 3, 1, brass[4], 0.75, 0.25);
    p.set(x + 1, y, brass[5], 0.8, 0.35);
  }
  return p;
}

/** The press head that stamps the coins. */
function pressHead(): Pix {
  const p = new Pix(14, 8);
  p.rect(0, 0, 14, 5, steel[3], 0.85);
  p.rect(0, 0, 14, 1, steel[5], 0.92);
  p.rect(3, 5, 8, 3, brass[3], 0.85);
  p.rect(3, 5, 8, 1, brass[4], 0.9);
  return p;
}

/** The glowing liquid in the Refinery's gauge. */
function gaugeGlow(): Pix {
  const g = FACTORY_SPOTS.gauge;
  const p = new Pix(g.w, g.h);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) p.set(x, y, y < 3 ? brass[3] : x === 1 ? brass[5] : brass[4], 0.3, y < 3 ? 0.25 : 0.5);
  return p;
}

// --------------------------------------------------- roof, stack, scaffold

const ROOF_H = 30;

/** The roof: a parapet, a railing, a vent, the works' emblem (a gear) and the beacon mast. */
function roof(): Pix {
  const p = new Pix(FW, ROOF_H);
  // the parapet deck
  p.rect(0, ROOF_H - 4, FW, 4, steel[3], 0.8);
  p.rect(0, ROOF_H - 4, FW, 1, steel[5], 0.9);
  // the railing
  for (let x = 2; x < FW; x += 10) p.rect(x, ROOF_H - 12, 1, 8, steel[3], 0.7);
  p.rect(1, ROOF_H - 12, FW - 2, 1, steel[4], 0.78);
  p.rect(1, ROOF_H - 8, FW - 2, 1, steel[3], 0.7);
  // a vent with a fan grille
  p.rect(12, ROOF_H - 13, 18, 9, steel[2], 0.72);
  p.rect(12, ROOF_H - 13, 18, 1, steel[4], 0.85);
  p.ring(20.5, ROOF_H - 8.5, 1.5, 3.4, steel[4], 0.82);
  // the emblem: a brass gear on a board
  p.rect(38, ROOF_H - 22, 30, 18, steel[2], 0.68);
  p.rect(38, ROOF_H - 22, 30, 1, steel[4], 0.8);
  const cx = 52.5;
  const cy = ROOF_H - 13.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.rect(Math.round(cx + Math.cos(a) * 6.2 - 1), Math.round(cy + Math.sin(a) * 6.2 - 1), 2, 2, brass[3], 0.82);
  }
  p.disc(cx, cy, 5.4, brass[3], 0.8);
  p.disc(cx, cy, 2.2, steel[2], 0.5);
  p.ring(cx, cy, 3.6, 4.6, brass[4], 0.88);
  // the beacon mast (the lamp on top is drawn by the view, blinking)
  const b = FACTORY_SPOTS.beacon;
  p.rect(b.x, b.y + 3, 1, ROOF_H - 4 - (b.y + 3), steel[3], 0.75);
  p.line(b.x - 4, ROOF_H - 4, b.x, b.y + 10, steel[3], 1, 0.7);
  p.line(b.x + 4, ROOF_H - 4, b.x, b.y + 10, steel[3], 1, 0.7);
  p.rect(b.x - 2, b.y + 6, 5, 1, steel[4], 0.8);
  p.rect(b.x - 1, b.y + 2, 3, 2, steel[3], 0.8);
  return p.padded(1).outline(OUTLINE);
}

/** The beacon's lamp, lit (the view draws it on and off). */
function beacon(): Pix {
  const p = new Pix(5, 4);
  p.rect(1, 0, 3, 3, 0xe0483c, 0.85, 0.9);
  p.set(2, 0, 0xffb0a0, 0.9, 1);
  p.rect(0, 3, 5, 1, steel[3], 0.8);
  return p;
}

const STACK_W = 8;

/** One floor's length of the smokestack up the tower's right side: steel, banded, on a bracket. */
function stack(): Pix {
  const p = new Pix(STACK_W + 3, FH);
  for (let x = 0; x < STACK_W; x++) p.rect(3 + x, 0, 1, FH, steel[2], round(x, STACK_W));
  for (const y of [8, 28]) p.rect(3, y, STACK_W, 2, steel[3], 0.78);
  // the bracket to the column
  p.rect(0, 18, 3, 2, steel[3], 0.8);
  for (let y = 0; y < FH; y++) p.set(3 + STACK_W, y, OUTLINE, 0.2);
  return p;
}

/** The stack's top: a wider lip, blackened by smoke. */
function stackTop(): Pix {
  const p = new Pix(STACK_W + 2, 7);
  p.rect(0, 0, STACK_W + 2, 3, steel[3], 0.85);
  p.rect(0, 0, STACK_W + 2, 1, steel[1], 0.6);
  for (let x = 0; x < STACK_W; x++) p.rect(1 + x, 3, 1, 4, steel[2], round(x, STACK_W));
  return p.padded(1).outline(OUTLINE);
}

/** Scaffolding where the next floor can go up: poles, ledgers, braces and planks. */
function scaffold(): Pix {
  const p = new Pix(FW, FH);
  const poles = [1, 37, 73, FW - 3];
  for (const x of poles) p.rect(x, 0, 2, FH, wood[3], 0.7);
  for (const y of [1, 19]) {
    p.rect(0, y, FW, 2, wood[2], 0.65);
    p.rect(0, y, FW, 1, wood[4], 0.72);
  }
  for (let i = 0; i < poles.length - 1; i++) {
    p.line(poles[i] + 2, 21, poles[i + 1] - 1, FH - 2, wood[1], 1, 0.55);
    p.line(poles[i] + 2, 3, poles[i + 1] - 1, 18, wood[1], 1, 0.55);
  }
  // planks on the lower ledger
  p.rect(2, FH - 3, FW - 4, 3, wood[3], 0.7);
  p.rect(2, FH - 3, FW - 4, 1, wood[5], 0.78);
  for (let x = 14; x < FW; x += 18) p.rect(x, FH - 3, 1, 3, wood[1], 0.55);
  // a hoist on the top
  p.ring(55.5, 6.5, 1.4, 3, steel[4], 0.85);
  p.rect(55, 9, 1, 8, wood[5], 0.6);
  p.rect(53, 17, 5, 3, steel[3], 0.8);
  return p.padded(1).outline(OUTLINE);
}

/** The conveyor's belt runs between these points of its sprite (before padding): up from the headframe's foot to the hopper. */
export const CONVEYOR_BELT = { x0: 1, y0: 17, x1: 32, y1: 2 } as const;
export const CONVEYOR_W = 34;
export const CONVEYOR_H = 21;

/** The conveyor from the headframe to the Smelter's hopper: an inclined belt on a truss with two legs. */
function conveyor(): Pix {
  const p = new Pix(CONVEYOR_W, CONVEYOR_H);
  const b = CONVEYOR_BELT;
  const at = (t: number): [number, number] => [Math.round(b.x0 + (b.x1 - b.x0) * t), Math.round(b.y0 + (b.y1 - b.y0) * t)];
  // legs and a brace, under the frame
  for (const [t, thick] of [
    [0.12, 2],
    [0.7, 2],
  ] as const) {
    const [x, y] = at(t);
    p.rect(x, y + 3, thick, CONVEYOR_H - (y + 3), steel[3], 0.7);
  }
  const [ax] = at(0.12);
  const [bx, by] = at(0.7);
  p.line(ax + 2, CONVEYOR_H - 2, bx, by + 4, steel[2], 1, 0.55);
  // the frame under the belt, with its rollers
  p.line(b.x0, b.y0 + 2, b.x1, b.y1 + 2, steel[3], 2, 0.75);
  for (let t = 0.05; t < 1; t += 0.16) {
    const [x, y] = at(t);
    p.set(x, y + 2, steel[5], 0.9);
  }
  // the belt
  p.line(b.x0, b.y0, b.x1, b.y1, steel[1], 2, 0.62);
  // the pulleys at both ends
  p.disc(b.x0 + 0.5, b.y0 + 1.5, 1.6, steel[4], 0.85);
  p.disc(b.x1 + 0.5, b.y1 + 1.5, 1.6, steel[4], 0.85);
  return p.padded(1).outline(OUTLINE);
}

// ---------------------------------------------------------- the drones

/** The drones' jobs, as the swarm's sprites tell them apart: the stripe's color and the tool under the lamp. */
export const DRONE_LOOKS = {
  /** Miner: amber stripe, a little drill bit. */
  miner: { stripe: 0xc88a30 },
  /** Sapper: red stripe, a long chisel (it goes for keystones). */
  sapper: { stripe: 0xc0483a },
  /** Hauler: green stripe, a two-pronged hook (it gathers gems). */
  hauler: { stripe: 0x58a85a },
  /** Breaker: steel-blue stripe, a broad ram (it goes for slabs). */
  breaker: { stripe: 0x5a7ad0 },
} as const;
export type DroneLook = keyof typeof DRONE_LOOKS;

/** A drone: two rotors (blurred, in two frames), a dark body with the stripe of its job, a lamp, and its job's tool. */
function drone(frame: number, look: DroneLook): Pix {
  const p = new Pix(13, 9);
  const blade = frame === 0 ? [0, 4] : [1, 3];
  for (const hub of [2, 10]) {
    p.rect(hub - 2 + blade[0], 0, blade[1] - blade[0] + 1, 1, steel[4], 0.85);
    p.set(hub, 1, steel[3], 0.8);
  }
  p.line(2, 2, 4, 3, steel[3], 1, 0.75);
  p.line(10, 2, 8, 3, steel[3], 1, 0.75);
  // a Breaker is built heavier: a wider hull
  const wide = look === 'breaker';
  p.rect(wide ? 2 : 3, 3, wide ? 9 : 7, 3, steel[2], 0.75);
  p.rect(wide ? 2 : 3, 3, wide ? 9 : 7, 1, steel[3], 0.85);
  p.rect(4, 4, 5, 1, DRONE_LOOKS[look].stripe, 0.8);
  p.set(6, 6, 0xdff6ff, 0.8, 1);
  p.set(5, 6, steel[3], 0.7);
  p.set(7, 6, steel[3], 0.7);
  if (look === 'miner') p.set(6, 7, steel[4], 0.85);
  else if (look === 'sapper') {
    // a chisel: long, its tip bright
    p.set(6, 7, steel[4], 0.85);
    p.set(6, 8, steel[5], 0.9);
  } else if (look === 'hauler') {
    // a hook with two prongs either side of the lamp
    p.set(4, 7, steel[4], 0.8);
    p.set(8, 7, steel[4], 0.8);
    p.set(4, 8, steel[3], 0.75);
    p.set(8, 8, steel[3], 0.75);
  } else {
    // a ram: a block of steel across the belly
    p.rect(4, 7, 5, 1, steel[4], 0.9);
    p.rect(4, 8, 5, 1, steel[3], 0.85);
  }
  return p.padded(1).outline(OUTLINE);
}

/** An ingot, for the pile and for the ones the Smelter pours. */
function ingotSprite(): Pix {
  const p = new Pix(7, 4);
  p.rect(1, 0, 5, 1, ingot[4], 0.85);
  p.rect(0, 1, 7, 2, ingot[3], 0.75);
  p.rect(0, 3, 7, 1, ingot[2], 0.65);
  p.set(2, 0, ingot[5], 0.9);
  return p;
}

// ------------------------------------------------------------------ icons

export const FACTORY_ICONS: Record<string, (p: Pix) => void> = {
  ingot(p) {
    for (const [x, y] of [
      [1, 9],
      [8, 9],
      [4, 4],
    ] as const) {
      p.rect(x + 1, y, 5, 1, ingot[5]);
      p.rect(x, y + 1, 7, 2, ingot[4]);
      p.rect(x, y + 3, 7, 1, ingot[2]);
      p.set(x + 2, y, 0xffffff);
    }
  },
  smelter(p) {
    for (let y = 5; y < 15; y++) for (let x = 2; x < 14; x++) p.set(x, y, (y % 3 === 1 || (x + (Math.floor(y / 3) % 2) * 2) % 4 === 0) ? brick[1] : brick[3]);
    p.rect(1, 3, 14, 2, steel[4]);
    p.rect(10, 0, 3, 3, steel[3]);
    p.rect(5, 9, 6, 6, lava[3]);
    p.rect(6, 11, 4, 4, lava[5]);
    p.rect(7, 13, 2, 2, lava[6]);
  },
  forge(p) {
    p.rect(2, 10, 12, 2, steel[4]);
    p.rect(5, 12, 6, 2, steel[3]);
    p.rect(3, 14, 10, 1, steel[3]);
    p.line(4, 2, 9, 7, wood[4], 2);
    p.rect(8, 3, 5, 4, steel[5]);
    p.rect(8, 6, 5, 1, steel[3]);
    for (const [x, y] of [
      [3, 7],
      [13, 8],
      [11, 9],
    ] as const) p.set(x, y, 0xffd66b);
  },
  drone(p) {
    p.rect(0, 3, 6, 1, steel[5]);
    p.rect(10, 3, 6, 1, steel[5]);
    p.rect(2, 4, 1, 2, steel[3]);
    p.rect(13, 4, 1, 2, steel[3]);
    p.rect(3, 6, 10, 5, steel[3]);
    p.rect(3, 6, 10, 1, steel[4]);
    p.rect(4, 8, 8, 1, 0xe8b130);
    p.rect(7, 11, 2, 2, 0xdff6ff);
    p.rect(7, 13, 2, 2, steel[4]);
  },
  assembly(p) {
    p.rect(1, 11, 14, 2, steel[2]);
    p.rect(1, 13, 14, 2, steel[4]);
    for (const x of [2, 6, 10, 14]) p.set(x, 14, steel[1]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.rect(Math.round(7.5 + Math.cos(a) * 4.6 - 0.5), Math.round(5.5 + Math.sin(a) * 4.6 - 0.5), 2, 2, brass[3]);
    }
    p.disc(8, 6, 3.8, brass[3]);
    p.disc(8, 6, 1.5, steel[1]);
  },
  refinery(p) {
    p.rect(2, 3, 7, 12, steel[3]);
    p.rect(3, 2, 5, 1, steel[3]);
    p.rect(3, 3, 1, 11, steel[4]);
    p.rect(5, 6, 2, 7, brass[4]);
    p.rect(9, 5, 4, 2, steel[3]);
    p.disc(12, 12, 3, brass[3]);
    p.disc(12, 12, 2, brass[4]);
    p.set(11, 11, brass[5]);
  },
  factory(p) {
    p.rect(2, 6, 9, 10, steel[3]);
    p.rect(2, 6, 9, 1, steel[4]);
    for (const y of [9, 12]) p.rect(2, y, 9, 1, steel[2]);
    p.rect(4, 13, 2, 3, lava[4]);
    p.rect(11, 3, 3, 13, steel[2]);
    p.rect(11, 3, 3, 1, steel[4]);
    p.rect(5, 3, 2, 3, steel[3]);
    p.set(6, 2, 0xe0483c);
    p.rect(12, 0, 3, 2, 0xb8b4b0);
    p.set(14, 1, 0xd8d4d0);
  },
};

/** Registers the factory's world sprites. */
export function buildFactorySprites(atlas: AtlasBuilder): void {
  atlas.add('floor_smelter', smelter());
  atlas.add('floor_forge', forge());
  atlas.add('floor_droneBay', droneBay());
  atlas.add('floor_assembly', assembly());
  atlas.add('floor_refinery', refinery());
  for (let f = 0; f < FIRE_FRAMES; f++) atlas.add(`smelter_fire_${f}`, smelterFire(f));
  atlas.add('hopper_ore', hopperOre());
  atlas.add('forge_ram', forgeRam());
  atlas.add('arm_0', arm(0));
  atlas.add('arm_1', arm(1));
  atlas.add('part_0', part(0));
  atlas.add('part_1', part(1));
  atlas.add('press_head', pressHead());
  atlas.add('gauge_glow', gaugeGlow());
  atlas.add('factory_roof', roof());
  atlas.add('beacon', beacon());
  atlas.add('stack', stack());
  atlas.add('stack_top', stackTop());
  atlas.add('scaffold', scaffold());
  atlas.add('conveyor', conveyor());
  for (const look of Object.keys(DRONE_LOOKS) as DroneLook[]) {
    atlas.add(`drone_${look}_0`, drone(0, look));
    atlas.add(`drone_${look}_1`, drone(1, look));
  }
  atlas.add('ingot', ingotSprite());
}

export { ROOF_H, STACK_W };
