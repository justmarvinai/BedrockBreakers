/**
 * Interface art: nine-slice frames and icons. Built with a few drawing
 * helpers instead of hand-typed grids, so every frame shares the same
 * construction (outline, lit edge, shaded edge, fill). UI art keeps its own
 * painted highlights: it is not lit by the world. See ART_GUIDE.md section 5.
 */
import type { AtlasBuilder } from './atlas';
import { DEEP_ICONS, DEEP_PIECES } from './deep';
import { META_ICONS, META_PIECES } from './meta';
import { FACTORY_ICONS } from './factory';
import { PRESTIGE_ICONS } from './prestige';
import { Pix } from './pix';
import { RAMPS, type Color } from './ramps';

const INK = 0x0b0c14;
const OUTLINE = 0x14111f;
const U = RAMPS.ui;
const BRASS = RAMPS.brass;

interface FrameSpec {
  size: number;
  /** Fill of the upper and lower half (a two-band gradient). */
  top: Color;
  bottom: Color;
  /** Inner edge colors: lit (top, left) and shaded (bottom, right). */
  lit: Color;
  shade: Color;
  border?: Color;
  /** Pixels cut from each corner: 0 = square, 1 or 2 = rounded. */
  round?: number;
  /** Second, inner frame line (used for the brass trim on panels). */
  trim?: readonly [Color, Color];
}

/** A framed, rounded rectangle meant to be stretched as a nine-slice. */
function frame(s: FrameSpec): Pix {
  const n = s.size;
  const round = s.round ?? 1;
  const p = new Pix(n, n);
  const cut = (x: number, y: number): boolean => {
    const dx = Math.min(x, n - 1 - x);
    const dy = Math.min(y, n - 1 - y);
    return dx + dy < round;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (cut(x, y)) continue;
      const edge = Math.min(x, y, n - 1 - x, n - 1 - y);
      // "outer" corner pixels next to a cut corner belong to the border too
      const onBorder = edge === 0 || cut(x - 1, y) || cut(x + 1, y) || cut(x, y - 1) || cut(x, y + 1);
      let c: Color;
      if (onBorder) c = s.border ?? INK;
      else if (edge === 1) c = y === 1 || x === 1 ? s.lit : s.shade;
      else if (s.trim && edge === 2) c = y === 2 || x === 2 ? s.trim[0] : s.trim[1];
      else c = y < n / 2 ? s.top : s.bottom;
      p.set(x, y, c);
    }
  }
  return p;
}

function icon(draw: (p: Pix) => void): Pix {
  const p = new Pix(16, 16);
  draw(p);
  return p.outline(OUTLINE);
}

const wood = RAMPS.wood;
const steel = RAMPS.steel;

const ICONS: Record<string, (p: Pix) => void> = {
  pick(p) {
    p.line(3, 11, 9, 5, wood[3], 2);
    p.line(3, 11, 8, 6, wood[5], 1);
    p.line(5, 3, 10, 3, steel[5], 2);
    p.line(10, 3, 12, 5, steel[5], 2);
    p.line(12, 5, 12, 10, steel[4], 2);
    p.set(4, 3, steel[4]);
    p.set(13, 11, steel[3]);
  },
  reach(p) {
    p.ring(7.5, 7.5, 4.6, 6.2, 0x6fe3ff);
    p.rect(7, 7, 2, 2, 0xf2eee2);
    for (const [x, y] of [
      [7, 2],
      [7, 12],
      [2, 7],
      [12, 7],
    ] as const) p.rect(x, y, 2, 2, 0xbff3ff);
  },
  speed(p) {
    for (const x of [3, 8]) {
      p.line(x, 3, x + 4, 7, 0xffd66b, 2);
      p.line(x + 4, 8, x, 12, 0xffa93a, 2);
    }
  },
  lift(p) {
    p.line(8, 1, 8, 4, 0xc9b78a, 1);
    p.rect(3, 4, 10, 2, steel[4]);
    p.rect(3, 6, 10, 8, steel[2]);
    for (const x of [4, 7, 10]) p.rect(x, 6, 2, 7, steel[5]);
    p.rect(3, 13, 10, 1, steel[3]);
  },
  magnet(p) {
    p.ring(7.5, 8, 2.6, 5.6, 0xe0483c);
    for (let y = 0; y < 8; y++) for (let x = 5; x <= 10; x++) p.clear(x, y);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 16; x++) p.clear(x, y);
    p.rect(2, 3, 3, 6, 0xe0483c);
    p.rect(11, 3, 3, 6, 0xb5342f);
    p.rect(2, 2, 3, 2, steel[5]);
    p.rect(11, 2, 3, 2, steel[5]);
    p.rect(2, 5, 1, 4, 0xff8a7a);
  },
  drill(p) {
    p.rect(4, 2, 8, 3, 0xffa93a);
    p.rect(4, 2, 8, 1, 0xffd66b);
    for (let y = 5; y <= 13; y++) {
      const half = Math.max(0, Math.round((13 - y) * 0.42));
      for (let x = 8 - half - 1; x <= 8 + half; x++) p.set(x, y, (x + y) % 3 === 0 ? steel[2] : (x + y) % 3 === 1 ? steel[4] : steel[5]);
    }
  },
  mole(p) {
    p.disc(7, 9, 4.6, 0x7a5236);
    p.disc(6, 8, 2.6, 0x96683f);
    p.disc(11.5, 10, 2.1, 0xb98a5a);
    p.rect(13, 10, 1, 1, 0xff9fb8);
    p.rect(9, 7, 1, 1, INK);
    p.rect(4, 13, 2, 1, 0xf2eee2);
    p.rect(8, 13, 2, 1, 0xf2eee2);
  },
  dynamite(p) {
    p.line(3, 11, 8, 6, 0xb5342f, 3);
    p.line(3, 11, 8, 6, 0xe0483c, 2);
    p.rect(5, 9, 2, 1, 0xf2eee2);
    p.line(10, 5, 12, 3, 0xc9b78a, 1);
    p.disc(12.5, 2.5, 1.3, 0xffd66b, 0.5, 1);
    p.set(12, 2, 0xfff7d6, 0.5, 1);
  },
  coin(p) {
    p.disc(7.5, 7.5, 5.6, 0xc89a48);
    p.disc(7.5, 7.5, 4.4, 0xffd66b);
    p.rect(7, 4, 2, 8, 0xc89a48);
    p.rect(5, 5, 5, 1, 0xc89a48);
    p.rect(6, 10, 5, 1, 0xc89a48);
    p.rect(4, 5, 1, 2, 0xfff0a8);
  },
  depth(p) {
    p.rect(8, 2, 2, 8, 0xf2eee2);
    for (let i = 0; i < 4; i++) p.rect(8 - (3 - i), 10 + i, 2 + (3 - i) * 2, 1, 0xf2eee2);
    for (const y of [3, 6, 9, 12]) p.rect(2, y, y % 2 ? 3 : 2, 1, 0x9aa3c0);
  },
  gear(p) {
    p.ring(7.5, 7.5, 2.2, 4.6, steel[4]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      p.rect(Math.round(7.5 + Math.cos(a) * 5.4 - 0.5), Math.round(7.5 + Math.sin(a) * 5.4 - 0.5), 2, 2, steel[5]);
    }
    p.ring(7.5, 7.5, 2.2, 3.1, steel[5]);
  },
  sound(p) {
    p.rect(2, 6, 3, 4, steel[5]);
    for (let i = 0; i < 4; i++) p.rect(5 + i, 5 - i, 1, 6 + i * 2, steel[4]);
    p.ring(8, 8, 4.6, 5.6, 0x6fe3ff);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 11; x++) if (p.has(x, y) && p.get(x, y) === 0x6fe3ff) p.clear(x, y);
  },
  winch(p) {
    p.ring(6.5, 7.5, 3.4, 5.6, steel[4]);
    p.ring(6.5, 7.5, 4.8, 5.6, steel[5]);
    p.line(2, 7, 11, 7, steel[2], 1);
    p.line(6, 3, 6, 12, steel[2], 1);
    p.rect(6, 7, 2, 2, steel[5]);
    p.line(12, 6, 12, 13, 0xc9b78a, 1);
    p.rect(11, 12, 3, 2, steel[3]);
  },
  ore(p) {
    p.disc(5.5, 9.5, 3.4, 0xd27836);
    p.disc(4.6, 8.6, 1.6, 0xf4a85c);
    p.disc(10.5, 6.5, 3, 0x8492ad);
    p.disc(9.8, 5.8, 1.4, 0xf2f7ff);
    p.disc(10.5, 11.5, 2.2, 0x2b2f42);
    p.rect(10, 10, 1, 1, 0x9fb0d2);
  },
  // ---- gravity lines
  collapse(p) {
    // a block coming down, speed lines above it, the ground below
    for (const x of [4, 7, 10]) p.rect(x, 1, 1, x === 7 ? 4 : 3, 0x9aa3c0);
    p.rect(3, 5, 9, 6, steel[4]);
    p.rect(3, 5, 9, 1, steel[5]);
    p.rect(3, 10, 9, 1, steel[2]);
    p.rect(11, 6, 1, 4, steel[3]);
    p.rect(1, 13, 13, 2, wood[3]);
    p.rect(1, 13, 13, 1, wood[5]);
    p.set(2, 12, 0xffd66b);
    p.set(13, 12, 0xffd66b);
  },
  rubble(p) {
    // a heap of loose stones
    p.disc(4.5, 11.5, 2.6, steel[3]);
    p.disc(10.5, 11.5, 3, steel[4]);
    p.disc(7.5, 7.5, 2.8, steel[5]);
    p.disc(6.8, 6.8, 1.2, 0xe6ecee);
    p.disc(12.5, 7.5, 1.6, steel[3]);
    p.rect(2, 13, 12, 1, steel[2]);
  },
  dividend(p) {
    // a coin dropping out of a cracked block
    p.rect(2, 1, 12, 6, steel[4]);
    p.rect(2, 1, 12, 1, steel[5]);
    p.line(7, 1, 6, 4, steel[1], 1);
    p.line(6, 4, 8, 6, steel[1], 1);
    p.disc(7.5, 11.5, 3.4, 0xc89a48);
    p.disc(7.5, 11.5, 2.4, 0xffd66b);
    p.rect(7, 10, 1, 4, 0xc89a48);
    p.set(6, 10, 0xfff0a8);
  },
  aftershock(p) {
    // rings spreading from a point of impact
    p.ring(7.5, 7.5, 5.4, 6.4, 0xffa93a);
    p.ring(7.5, 7.5, 2.8, 3.8, 0xffd66b);
    p.disc(7.5, 7.5, 1.2, 0xfff7d6);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) if ((x + y) % 5 === 0) p.clear(x, y);
  },
  echo(p) {
    // one hit, then its echoes: three falling chevrons, fading
    const tones = [0xffd66b, 0xc89a48, 0x8a6a3a];
    tones.forEach((c, i) => {
      const y = 2 + i * 4;
      p.line(3, y, 7, y + 3, c, 2);
      p.line(8, y + 3, 12, y, c, 2);
    });
  },
  stress(p) {
    // an eye on the keystone
    p.ring(7.5, 7.5, 5.2, 6.2, 0x6fe3ff);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.abs(y - 7.5) > 3.6 - Math.abs(x - 7.5) * 0.1 && p.has(x, y)) p.clear(x, y);
    p.line(1, 7, 4, 4, 0x6fe3ff, 1);
    p.line(4, 4, 11, 4, 0x6fe3ff, 1);
    p.line(11, 4, 14, 7, 0x6fe3ff, 1);
    p.line(1, 8, 4, 11, 0x6fe3ff, 1);
    p.line(4, 11, 11, 11, 0x6fe3ff, 1);
    p.line(11, 11, 14, 8, 0x6fe3ff, 1);
    for (let i = 0; i < 3; i++) {
      p.rect(7 - i, 5 + i, 1 + i * 2 + 1, 1, 0xffd66b);
      p.rect(7 - i, 10 - i, 1 + i * 2 + 1, 1, 0xffa93a);
    }
    p.rect(5, 7, 6, 2, 0xffd66b);
  },
  journal(p) {
    p.rect(3, 2, 10, 12, 0x7a3b2e);
    p.rect(4, 2, 9, 11, 0xb5503c);
    p.rect(3, 2, 2, 12, 0x5a2a24);
    p.rect(6, 5, 5, 1, 0xffd66b);
    p.rect(6, 7, 5, 1, 0xe8b860);
    p.rect(4, 13, 9, 1, 0xf2eee2);
  },
  quake(p) {
    // a seismograph trace
    const ys = [8, 8, 7, 9, 5, 12, 2, 13, 4, 11, 7, 9, 8, 8];
    for (let x = 0; x < ys.length - 1; x++) p.line(x + 1, ys[x], x + 2, ys[x + 1], 0xff6b5e, 1);
  },
  // ---- pick lines
  eye(p) {
    // an eye with a star-shaped glint
    p.disc(7.5, 8, 5.5, 0xf2eee2);
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) if (p.has(x, y) && Math.abs(y - 8) > 4.2 - Math.abs(x - 7.5) * 0.35) p.clear(x, y);
    p.disc(7.5, 8, 2.6, 0x6fe3ff);
    p.disc(7.5, 8, 1.2, 0x0b0c14);
    p.set(6, 7, 0xffffff);
    p.rect(12, 1, 1, 5, 0xffd66b);
    p.rect(10, 3, 5, 1, 0xffd66b);
  },
  hammer(p) {
    // a heavy pick head
    p.line(3, 13, 10, 6, wood[3], 2);
    p.rect(6, 2, 9, 5, steel[3]);
    p.rect(6, 2, 9, 1, steel[5]);
    p.rect(6, 6, 9, 1, steel[1]);
    p.rect(4, 3, 2, 3, steel[4]);
  },
  splinter(p) {
    // a block bursting into shards
    p.rect(5, 6, 6, 5, steel[3]);
    p.rect(5, 6, 6, 1, steel[5]);
    for (const [x0, y0, x1, y1] of [[4, 5, 1, 2], [11, 5, 14, 2], [4, 11, 1, 14], [11, 11, 14, 14]] as const) p.line(x0, y0, x1, y1, 0xffd66b, 1);
    p.set(8, 3, 0xfff0a8);
    p.set(8, 13, 0xfff0a8);
  },
  clover(p) {
    const g = [0x2f7a3a, 0x4fa64a, 0x86c04c];
    for (const [cx, cy] of [[5, 5], [10, 5], [5, 10], [10, 10]] as const) {
      p.disc(cx, cy, 2.8, g[1]);
      p.disc(cx - 0.7, cy - 0.7, 1.2, g[2]);
    }
    p.line(8, 9, 11, 15, g[0], 1);
  },
  market(p) {
    // a stack of coins and a rising arrow
    for (let i = 0; i < 3; i++) {
      p.rect(2, 12 - i * 3, 8, 2, 0xc89a48);
      p.rect(2, 12 - i * 3, 8, 1, 0xffd66b);
    }
    p.line(10, 9, 14, 3, 0x8be36b, 1);
    p.rect(12, 2, 3, 1, 0x8be36b);
    p.rect(14, 2, 1, 3, 0x8be36b);
  },
  hands(p) {
    // a hand with motion lines
    p.rect(6, 5, 6, 7, 0xe8b48a);
    for (let i = 0; i < 4; i++) p.rect(6 + i * 1.5, 2, 1, 4, 0xe8b48a);
    p.rect(11, 7, 3, 2, 0xe8b48a);
    p.rect(6, 5, 6, 1, 0xf6d2b0);
    for (const y of [4, 8, 12]) p.rect(1, y, 3, 1, 0x9aa3c0);
  },
  // ---- drills
  bit(p) {
    // a wide bit between two arrows
    for (let y = 4; y < 12; y++) {
      const half = Math.max(0, Math.round((12 - y) * 0.55));
      for (let x = 8 - half; x <= 7 + half; x++) p.set(x, y, (x + y) % 3 === 0 ? steel[2] : steel[4]);
    }
    p.line(0, 3, 3, 3, 0xffd66b, 1);
    p.line(12, 3, 15, 3, 0xffd66b, 1);
    p.set(1, 2, 0xffd66b);
    p.set(14, 2, 0xffd66b);
  },
  overdrive(p) {
    // a drill bit with a lightning bolt
    for (let y = 5; y <= 14; y++) {
      const half = Math.max(0, Math.round((14 - y) * 0.42));
      for (let x = 5 - half; x <= 5 + half; x++) p.set(x, y, (x + y) % 3 === 0 ? steel[2] : steel[5]);
    }
    p.rect(2, 2, 7, 3, 0xffa93a);
    p.line(12, 1, 9, 7, 0xffd66b, 2);
    p.line(9, 7, 13, 7, 0xffd66b, 1);
    p.line(13, 7, 10, 14, 0xffd66b, 2);
  },
  // ---- crew
  claws(p) {
    for (let i = 0; i < 3; i++) {
      p.line(3 + i * 4, 2, 6 + i * 4, 13, 0xd98a90, 2);
      p.set(3 + i * 4, 2, 0xf2b3b2);
    }
  },
  legs(p) {
    // a running foot and dust puffs
    p.rect(5, 4, 4, 7, 0x63463c);
    p.rect(5, 10, 8, 3, 0x4b3330);
    p.rect(11, 11, 3, 2, 0xd98a90);
    for (const [x, y] of [[1, 12], [2, 9], [1, 6]] as const) p.rect(x, y, 2, 1, 0x9aa3c0);
  },
  sack(p) {
    p.disc(8, 10, 5, 0x7a6038);
    p.disc(7, 9, 2.4, 0xa88a52);
    p.rect(6, 3, 4, 3, 0x4c3a22);
    p.rect(5, 2, 6, 1, 0x7a6038);
    p.set(10, 12, 0xffd66b);
    p.set(11, 11, 0xffd66b);
  },
  nose(p) {
    // a pink snout sniffing three scent lines
    p.disc(5, 9, 3.6, 0x63463c);
    p.disc(8.5, 9, 2.2, 0xd98a90);
    p.set(9, 8, 0xf2b3b2);
    for (let i = 0; i < 3; i++) p.line(11, 5 + i * 3, 14, 4 + i * 3, 0x6fe3ff, 1);
  },
  // ---- explosives
  blast(p) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.line(8, 8, Math.round(7.5 + Math.cos(a) * 7), Math.round(7.5 + Math.sin(a) * 7), i % 2 ? 0xffa93a : 0xffd66b, 1);
    }
    p.disc(7.5, 7.5, 3.2, 0xfff0a8);
    p.disc(7.5, 7.5, 1.6, 0xffffff);
  },
  fuse(p) {
    // a coiled fuse with a spark
    p.ring(7.5, 9, 3, 4.4, 0xc9b78a);
    p.line(11, 8, 13, 4, 0xc9b78a, 1);
    p.disc(13.5, 2.5, 1.5, 0xffd66b);
    p.set(13, 2, 0xffffff);
    p.set(15, 1, 0xffa93a);
  },
  crate(p) {
    p.rect(2, 6, 12, 8, wood[3]);
    p.rect(2, 6, 12, 1, wood[5]);
    p.line(2, 13, 13, 6, wood[1], 1);
    for (const x of [4, 7, 10]) {
      p.rect(x, 2, 2, 5, 0xe0483c);
      p.set(x, 2, 0xffa18f);
    }
  },
  shaped(p) {
    // a cone charge pointing down at a keystone mark
    for (let y = 1; y < 8; y++) {
      const half = 7 - y;
      for (let x = 8 - half - 1; x <= 7 + half; x++) p.set(x, y, x < 7 ? 0xe0483c : 0xb5342f);
    }
    p.rect(3, 1, 10, 1, 0xffa18f);
    for (let i = 0; i < 4; i++) {
      p.set(7 - i, 11 - i + 1, 0xffd66b);
      p.set(8 + i, 11 - i + 1, 0xffd66b);
      p.set(7 - i, 12 + i, 0xffa93a);
      p.set(8 + i, 12 + i, 0xffa93a);
    }
  },
  // ---- biome kit and ledger
  lantern(p) {
    p.rect(6, 1, 4, 2, steel[3]);
    p.rect(4, 3, 8, 10, steel[2]);
    p.rect(5, 4, 6, 8, 0xffd66b);
    p.rect(6, 5, 4, 5, 0xfff7d6);
    p.rect(4, 13, 8, 2, steel[3]);
  },
  geode(p) {
    p.disc(7.5, 8, 6.2, 0x56637e);
    p.disc(7.5, 8.5, 4.2, 0x2a1d48);
    for (const [x, y] of [[5, 7], [8, 6], [10, 9], [6, 10], [8, 11]] as const) p.rect(x, y, 2, 2, 0xb490ff);
    p.set(8, 6, 0xffffff);
  },
  fossil(p) {
    // a spiral shell
    p.ring(8, 8, 4.5, 6.4, 0xd8c8a0);
    p.ring(8.5, 8.5, 2, 3.4, 0xb8a47a);
    p.disc(8.6, 8.6, 1, 0xd8c8a0);
    p.line(8, 2, 8, 6, 0x8a7a58, 1);
  },
  heat(p) {
    // a shield with a flame
    for (let y = 2; y < 14; y++) {
      const half = y < 9 ? 6 : 6 - (y - 8);
      for (let x = 8 - half; x < 8 + half; x++) p.set(x, y, y < 4 ? steel[4] : steel[3]);
    }
    p.disc(8, 9, 2.6, 0xffa93a);
    p.disc(8, 8, 1.4, 0xfff0a8);
  },
  notes(p) {
    p.rect(3, 2, 9, 12, 0xf2eee2);
    for (const y of [5, 8, 11]) p.rect(5, y, 5, 1, 0x9aa3c0);
    p.line(11, 13, 15, 5, 0xffd66b, 1);
    p.set(15, 4, 0xe0483c);
  },
  moon(p) {
    p.disc(8, 8, 6, 0xfff0a8);
    p.disc(11, 6, 5, 0, 0.5);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (p.has(x, y) && p.get(x, y) === 0) p.clear(x, y);
    p.set(13, 12, 0xffffff);
    p.set(12, 2, 0xffffff);
  },
  scroll(p) {
    p.rect(3, 3, 10, 10, 0xe6cf9a);
    p.rect(2, 2, 12, 2, 0xc9a66b);
    p.rect(2, 12, 12, 2, 0xc9a66b);
    for (const y of [6, 9]) p.rect(5, y, 6, 1, 0x8a6a3a);
  },
  star(p) {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
      p.line(8, 8, Math.round(7.5 + Math.cos(a) * 7), Math.round(8 + Math.sin(a) * 7), 0xffd66b, 2);
    }
    p.disc(7.5, 8, 3, 0xffd66b);
    p.disc(7, 7.5, 1.4, 0xfff0a8);
  },
  lock(p) {
    p.ring(8, 6, 2.2, 3.6, steel[4]);
    for (let y = 6; y < 16; y++) for (let x = 0; x < 16; x++) if (y < 8 && p.has(x, y) && y > 5) p.clear(x, y);
    p.rect(3, 7, 10, 7, 0xc89a48);
    p.rect(3, 7, 10, 1, 0xffd66b);
    p.rect(7, 9, 2, 3, 0x3a2a1c);
  },
  mute(p) {
    p.rect(2, 6, 3, 4, steel[3]);
    for (let i = 0; i < 4; i++) p.rect(5 + i, 5 - i, 1, 6 + i * 2, steel[2]);
    p.line(10, 6, 13, 9, 0xff6b5e, 1);
    p.line(13, 6, 10, 9, 0xff6b5e, 1);
  },
};

/** The pick of each Workshop tier: head, its highlight, and the handle. */
const PICK_TIERS: readonly { head: Color; lit: Color; dark: Color; handle: Color; glow?: Color }[] = [
  { head: 0xc8722e, lit: 0xf4a85c, dark: 0x7a3a1e, handle: wood[3] },
  { head: 0x5a6070, lit: 0x9aa3b8, dark: 0x2e3240, handle: 0x5a3a2a },
  { head: 0xd8c8a0, lit: 0xfbf4de, dark: 0x8a7a58, handle: 0xb8a47a },
  { head: 0x58d2d6, lit: 0xeafffb, dark: 0x1d6a82, handle: 0x3a3048, glow: 0xa2f4ee },
  { head: 0x2a2440, lit: 0x9a7ae0, dark: 0x0b0c14, handle: 0x5a3a2a },
  { head: 0x3a7a70, lit: 0x7fe0b0, dark: 0x1e3a38, handle: wood[2], glow: 0x8bffb0 },
  { head: 0xff9a8a, lit: 0xffe2c4, dark: 0x9a2f6a, handle: 0x3a1a3a, glow: 0xffe2c4 },
];

function tierPick(t: number): (p: Pix) => void {
  const k = PICK_TIERS[t];
  return (p) => {
    p.line(3, 11, 9, 5, k.handle, 2);
    p.line(3, 11, 8, 6, wood[5], 1);
    p.line(5, 3, 10, 3, k.head, 2);
    p.line(10, 3, 12, 5, k.head, 2);
    p.line(12, 5, 12, 10, k.dark, 2);
    p.line(6, 3, 10, 3, k.lit, 1);
    p.set(4, 3, k.dark);
    p.set(13, 11, k.dark);
    if (k.glow) {
      p.set(9, 3, k.glow, 0.6, 1);
      p.set(12, 7, k.glow, 0.6, 1);
    }
  };
}

const BONE = 0xd8c8a0;
const BONE_LIT = 0xf4ead0;
const BONE_DARK = 0x8a7a58;

/** Fossil pieces, for the Journal's collection. */
const PIECE_ICONS: Record<string, (p: Pix) => void> = {
  ammonite(p) {
    p.ring(8, 8, 4.4, 6.4, BONE);
    p.ring(8.5, 8.5, 2, 3.4, 0xb8a47a);
    p.disc(8.6, 8.6, 1, BONE_LIT);
    for (const [x, y] of [[3, 7], [5, 3], [10, 3], [13, 7], [11, 12], [5, 12]] as const) p.set(x, y, BONE_DARK);
  },
  trilobite(p) {
    for (let y = 2; y < 14; y++) {
      const half = y < 4 ? 3 : y < 11 ? 5 - Math.floor((y - 4) / 3) : 2;
      for (let x = 8 - half; x < 8 + half; x++) p.set(x, y, (y & 1) === 0 ? BONE : 0xc4b28a);
    }
    p.rect(7, 2, 2, 12, BONE_LIT);
    p.set(5, 3, BONE_DARK);
    p.set(10, 3, BONE_DARK);
  },
  crinoid(p) {
    // a sea lily: a stalk and a fan of arms
    p.line(8, 14, 8, 7, 0xc4b28a, 2);
    for (let y = 8; y < 14; y += 2) p.rect(7, y, 2, 1, BONE_DARK);
    for (const dx of [-5, -3, 0, 3, 5]) p.line(8, 7, 8 + dx, 1 + Math.abs(dx) * 0.4, BONE, 1);
    p.disc(8, 6.5, 1.6, BONE_LIT);
  },
  sharkTooth(p) {
    for (let y = 2; y < 14; y++) {
      const half = Math.min(5, (y - 1) * 0.55);
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, y > 11 ? 0x6b5a4c : x < 8 ? 0xe8dcbc : BONE);
    }
    p.line(8, 3, 8, 11, BONE_LIT, 1);
  },
  skull(p) {
    p.disc(8, 7, 5.5, BONE);
    p.rect(4, 9, 10, 4, BONE);
    p.disc(6, 7, 1.6, 0x3a302c);
    p.disc(10.5, 7, 1.6, 0x3a302c);
    for (const x of [5, 7, 9, 11]) p.rect(x, 12, 1, 2, BONE_LIT);
    p.rect(4, 3, 4, 1, BONE_LIT);
  },
  claw(p) {
    for (let k = 0; k < 9; k++) {
      const a = 0.5 + k * 0.28;
      const r = 6.5 - k * 0.45;
      p.disc(4 + Math.cos(a) * r * 0.9 + k * 0.6, 13 - Math.sin(a) * r * 1.4, 1.8 - k * 0.15, k < 3 ? BONE : BONE_LIT);
    }
    p.set(12, 2, BONE_DARK);
  },
  vertebra(p) {
    p.disc(8, 9, 4, BONE);
    p.disc(8, 9, 1.6, 0x6b5a4c);
    p.line(2, 7, 14, 7, BONE, 2);
    p.line(8, 2, 8, 6, BONE_LIT, 2);
  },
  rib(p) {
    for (let k = 0; k < 11; k++) {
      const a = 0.3 + k * 0.22;
      p.disc(4 + Math.sin(a) * 9, 14 - Math.cos(a) * 9 - (k > 6 ? 0 : 0), 1.4, k < 5 ? BONE : BONE_LIT);
    }
  },
  femur(p) {
    p.line(4, 12, 12, 4, BONE, 2);
    p.disc(3.5, 12, 2, BONE);
    p.disc(5, 13.5, 1.8, BONE);
    p.disc(12.5, 4, 2, BONE_LIT);
    p.disc(11, 2.5, 1.8, BONE_LIT);
    p.line(5, 11, 11, 5, BONE_LIT, 1);
  },
  egg(p) {
    for (let y = 2; y < 15; y++) {
      const t = (y - 8.5) / 6.5;
      const half = Math.sqrt(Math.max(0, 1 - t * t)) * (t < 0 ? 4.2 : 5);
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p.set(x, y, x < 7 && y < 8 ? BONE_LIT : BONE);
    }
    p.line(6, 9, 9, 11, BONE_DARK, 1);
    p.line(9, 11, 11, 9, BONE_DARK, 1);
  },
};

const MORE_ICONS: Record<string, (p: Pix) => void> = {
  core(p) {
    // a Plate Core: a hexagonal seed of the plate, glowing in its middle
    const pc = RAMPS.plateCore;
    for (let y = 1; y < 15; y++) {
      const half = y < 5 ? 2 + (y - 1) : y > 10 ? 2 + (14 - y) : 6;
      for (let x = 8 - half; x < 8 + half; x++) p.set(x, y, y < 8 ? pc[2] : pc[1]);
    }
    p.disc(8, 8, 3.4, pc[3], 0.7, 0.6);
    p.disc(7.5, 7.5, 1.6, pc[5], 0.8, 1);
    p.line(4, 3, 7, 1, pc[4], 1);
  },
  anvil(p) {
    p.rect(2, 4, 12, 3, steel[4]);
    p.rect(2, 4, 12, 1, steel[5]);
    p.rect(12, 5, 3, 1, steel[4]);
    p.rect(5, 7, 6, 3, steel[3]);
    p.rect(3, 10, 10, 3, steel[3]);
    p.rect(3, 10, 10, 1, steel[4]);
    p.set(1, 4, steel[3]);
  },
  chest(p) {
    const cw = RAMPS.chestWood;
    p.rect(2, 4, 12, 4, cw[3]);
    p.rect(2, 4, 12, 1, cw[4]);
    p.rect(2, 8, 12, 6, cw[2]);
    p.rect(2, 8, 12, 1, cw[0]);
    for (const x of [2, 13]) p.rect(x, 4, 1, 10, BRASS[3]);
    p.rect(7, 8, 2, 3, BRASS[5], 0.8, 0.5);
  },
  slab(p) {
    p.rect(1, 6, 14, 6, 0x8f7d83);
    p.rect(1, 6, 14, 1, 0xd4c3bd);
    p.rect(1, 11, 14, 1, 0x332c36);
    p.line(5, 7, 8, 10, 0x1c1820, 1);
    p.line(8, 10, 11, 7, 0x1c1820, 1);
    for (const [x, y] of [[3, 8], [11, 9], [13, 8]] as const) p.set(x, y, 0x1c1820);
  },
};
for (let t = 0; t < PICK_TIERS.length; t++) MORE_ICONS[`pick_t${t + 1}`] = tierPick(t);
for (const [name, draw] of Object.entries(PIECE_ICONS)) MORE_ICONS[`piece_${name}`] = draw;
for (const [name, draw] of Object.entries(DEEP_PIECES)) MORE_ICONS[`piece_${name}`] = draw;
for (const [name, draw] of Object.entries(META_PIECES)) MORE_ICONS[`piece_${name}`] = draw;
Object.assign(MORE_ICONS, DEEP_ICONS, META_ICONS, PRESTIGE_ICONS, FACTORY_ICONS);
Object.assign(ICONS, MORE_ICONS);

export const ICON_NAMES = Object.keys(ICONS);

/** Registers all interface sprites. Frames are named `ui_*`, icons `icon_*`. */
export function buildUiKit(atlas: AtlasBuilder): void {
  const add = (name: string, spec: FrameSpec): void => atlas.add(name, frame(spec));
  add('ui_panel', { size: 18, top: U[2], bottom: U[2], lit: BRASS[3], shade: BRASS[1], trim: [U[1], U[3]], round: 2 });
  add('ui_inset', { size: 12, top: U[1], bottom: U[1], lit: U[0], shade: U[4], round: 1 });
  add('ui_tip', { size: 12, top: U[1], bottom: U[1], lit: U[6], shade: U[5], round: 1 });
  add('ui_slot', { size: 12, top: U[1], bottom: U[2], lit: U[0], shade: U[4], round: 1 });
  add('ui_btn', { size: 12, top: U[5], bottom: U[4], lit: U[6], shade: U[3], round: 1 });
  add('ui_btn_hover', { size: 12, top: U[6], bottom: U[5], lit: U[7], shade: U[4], round: 1 });
  add('ui_btn_down', { size: 12, top: U[3], bottom: U[4], lit: U[2], shade: U[5], round: 1 });
  add('ui_btn_off', { size: 12, top: U[3], bottom: U[3], lit: U[4], shade: U[2], round: 1 });
  add('ui_btn_on', { size: 12, top: 0xd9a94a, bottom: 0xb9872f, lit: 0xfff0a8, shade: 0x7a5522, round: 1 });
  add('ui_btn_on_hover', { size: 12, top: 0xefc86e, bottom: 0xcf9a3c, lit: 0xfffbe0, shade: 0x8a6226, round: 1 });
  add('ui_btn_go', { size: 12, top: 0x58b455, bottom: 0x459646, lit: 0xb6f08a, shade: 0x2c6a39, round: 1 });
  add('ui_btn_go_hover', { size: 12, top: 0x6fcf63, bottom: 0x55ad50, lit: 0xdcffb0, shade: 0x34793f, round: 1 });
  // what cannot be undone (erasing a slot, starting over) is red
  add('ui_btn_bad', { size: 12, top: 0xb8483c, bottom: 0x9a3a32, lit: 0xf4987a, shade: 0x5e2028, round: 1 });
  add('ui_btn_bad_hover', { size: 12, top: 0xcf5a48, bottom: 0xb2483a, lit: 0xffbc9c, shade: 0x6e2a2c, round: 1 });
  add('ui_tab', { size: 12, top: U[2], bottom: U[2], lit: U[4], shade: U[1], round: 1 });
  add('ui_tab_on', { size: 12, top: U[4], bottom: U[3], lit: BRASS[4], shade: U[2], round: 1 });
  add('ui_bar', { size: 8, top: U[0], bottom: U[1], lit: U[0], shade: U[3], round: 1 });
  for (const name of ICON_NAMES) atlas.add(`icon_${name}`, icon(ICONS[name]));
}
