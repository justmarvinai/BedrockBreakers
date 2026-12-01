/**
 * /art - the art gallery. Everything the game draws with, straight from the
 * generators: color ramps, materials with their channels, a baked piece of
 * terrain, every sprite, the fonts and the UI kit. The "lit" previews use a
 * test light that follows the pointer.
 *
 * This is the review tool: after any art change run `npm run art:png`, open
 * artifacts/art.png, and fix what reads poorly (docs/ART_GUIDE.md).
 */
import { AtlasBuilder, type Atlas } from '../art/atlas';
import { LAVA_FRAMES, buildDeepSprites } from '../art/deep';
import { TerrainBaker, type BakeSource } from '../art/bake';
import { Find } from '../art/finds';
import { FONTS, buildFonts, glyphName, resolveChar, type FontName } from '../art/font';
import { Mat, material, rubble, sample, type MatId } from '../art/materials';
import { RAMPS, blue, green, red, type Color } from '../art/ramps';
import { BIT_FRAMES, CAGE_TIERS, GEM_VARIANTS, PICK_ANGLES, buildSprites } from '../art/sprites';
import { ICON_NAMES, buildUiKit } from '../art/uikit';
import { CART_FRAMES, GOLDEN_VARIANTS, buildMetaSprites } from '../art/meta';
import { FIRE_FRAMES, buildFactorySprites } from '../art/factory';
import { buildLogo } from '../art/logo';
import { HEART_TOP } from '../config';
import { ORES } from '../game/ores';
import { Tile } from '../game/tiles';
import { World } from '../game/world';
import { HEART_CHAMBER_TOP } from '../game/worldgen';
import { bakeSource } from '../view/terrain';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function canvasOf(w: number, h: number, zoom: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w * zoom}px`;
  canvas.style.height = `${h * zoom}px`;
  return { canvas, ctx: canvas.getContext('2d')! };
}

function cell(node: HTMLElement, label: string): HTMLElement {
  const c = el('div', 'cell');
  c.append(node, el('span', undefined, label));
  return c;
}

/** Color + aux buffers of some piece of art, and how to show them. */
interface Layers {
  w: number;
  h: number;
  color: Uint8Array | Uint8ClampedArray;
  aux: Uint8Array | Uint8ClampedArray;
}

type Channel = 'color' | 'normal' | 'emissive' | 'occluder' | 'lit';

/** The test light of the lit previews, as a position inside the image (0..1). */
const light = { x: 0.3, y: 0.25 };
const relight: (() => void)[] = [];

function paint(ctx: CanvasRenderingContext2D, l: Layers, channel: Channel): void {
  const img = ctx.createImageData(l.w, l.h);
  const d = img.data;
  const lx = light.x * l.w;
  const ly = light.y * l.h;
  for (let i = 0; i < l.w * l.h; i++) {
    const o = i * 4;
    const a = l.color[o + 3];
    if (channel === 'color') {
      d[o] = l.color[o];
      d[o + 1] = l.color[o + 1];
      d[o + 2] = l.color[o + 2];
      d[o + 3] = a;
    } else if (channel === 'normal') {
      d[o] = l.aux[o];
      d[o + 1] = l.aux[o + 1];
      d[o + 2] = 255;
      d[o + 3] = a;
    } else if (channel === 'emissive') {
      const e = l.aux[o + 2] / 255;
      d[o] = l.color[o] * e;
      d[o + 1] = l.color[o + 1] * e;
      d[o + 2] = l.color[o + 2] * e;
      d[o + 3] = 255;
    } else if (channel === 'occluder') {
      const v = l.aux[o + 3];
      d[o] = d[o + 1] = d[o + 2] = v;
      d[o + 3] = 255;
    } else {
      // a small version of the renderer's point light, on the CPU
      const x = i % l.w;
      const y = (i - x) / l.w;
      const dx = lx - x;
      const dy = ly - y;
      const dist = Math.hypot(dx, dy);
      const radius = Math.max(l.w, l.h) * 0.9;
      const att = Math.max(0, 1 - dist / radius) ** 2;
      const nx = (l.aux[o] / 255) * 2 - 1;
      const ny = (l.aux[o + 1] / 255) * 2 - 1;
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
      const len = Math.hypot(dx, dy, 22) || 1;
      const ndl = Math.max(0, (nx * dx + ny * dy + nz * 22) / len);
      const lit = 0.22 + att * 1.25 * Math.min(2.2, ndl / Math.max(0.25, 22 / len));
      const e = (l.aux[o + 2] / 255) * 1.6;
      d[o] = Math.min(255, l.color[o] * (lit + e));
      d[o + 1] = Math.min(255, l.color[o + 1] * (lit * 0.86 + e));
      d[o + 2] = Math.min(255, l.color[o + 2] * (lit * 0.62 + e));
      d[o + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** A labelled canvas showing one channel; lit previews follow the pointer. */
function view(l: Layers, channel: Channel, zoom: number, label: string, checker = false): HTMLElement {
  const { canvas, ctx } = canvasOf(l.w, l.h, zoom);
  if (checker) canvas.classList.add('checker');
  paint(ctx, l, channel);
  if (channel === 'lit') {
    relight.push(() => paint(ctx, l, 'lit'));
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      light.x = (e.clientX - r.left) / r.width;
      light.y = (e.clientY - r.top) / r.height;
      for (const f of relight) f();
    });
  }
  return cell(canvas, label);
}

function materialLayers(draw: (wx: number, wy: number) => void, w = 112, h = 64): Layers {
  const color = new Uint8Array(w * h * 4);
  const aux = new Uint8Array(w * h * 4);
  const height = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      draw(x + 300, y + 900);
      const o = (y * w + x) * 4;
      color[o] = red(sample.color);
      color[o + 1] = green(sample.color);
      color[o + 2] = blue(sample.color);
      color[o + 3] = 255;
      aux[o + 2] = sample.emissive * 255;
      aux[o + 3] = 255;
      height[y * w + x] = sample.height;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = (px: number, py: number): number => height[Math.min(h - 1, Math.max(0, py)) * w + Math.min(w - 1, Math.max(0, px))];
      const o = (y * w + x) * 4;
      aux[o] = Math.round((Math.max(-0.95, Math.min(0.95, (at(x - 1, y) - at(x + 1, y)) * 2.6)) * 0.5 + 0.5) * 255);
      aux[o + 1] = Math.round((Math.max(-0.95, Math.min(0.95, (at(x, y - 1) - at(x, y + 1)) * 2.6)) * 0.5 + 0.5) * 255);
    }
  }
  return { w, h, color, aux };
}

/** What a test scene of each biome is made of. */
const SCENES: Record<number, { rubble: MatId; seam: MatId; ores: [number, number]; find: number; mixed: boolean }> = {
  [Mat.Soil]: { rubble: Mat.SoilRubble, seam: Mat.Sand, ores: [1, 2], find: Find.Cache, mixed: true },
  [Mat.Rock]: { rubble: Mat.Rubble, seam: Mat.Shale, ores: [3, 4], find: Find.Geode, mixed: false },
  [Mat.Sandstone]: { rubble: Mat.SandstoneRubble, seam: Mat.Shale, ores: [5, 6], find: Find.Fossil, mixed: false },
  [Mat.Indigo]: { rubble: Mat.IndigoRubble, seam: Mat.Shale, ores: [7, 8], find: Find.Crystal, mixed: false },
  [Mat.Magma]: { rubble: Mat.MagmaRubble, seam: Mat.Shale, ores: [9, 10], find: Find.Lava, mixed: false },
  [Mat.Ruin]: { rubble: Mat.RuinRubble, seam: Mat.Shale, ores: [11, 12], find: Find.Rune, mixed: false },
  [Mat.Core]: { rubble: Mat.CoreRubble, seam: Mat.Shale, ores: [13, 14], find: Find.None, mixed: false },
};

/**
 * The Ruins' built things: a room of masonry, half dug out, with a relic
 * chest on its rubble floor and a rune stone in its wall; beside it an arch
 * over an open span, its keystone at the top, holding the stone above it.
 */
function ruinsSource(): BakeSource {
  const top = 520;
  const room = (c: number, y: number): boolean => c >= 1 && c <= 8 && y >= 1 && y <= 6;
  const roomWall = (c: number, y: number): boolean => room(c, y) && (c === 1 || c === 8 || y === 1 || y === 6);
  const arch = (c: number, y: number): boolean => c >= 11 && c <= 17 && y >= 1 && y <= 7;
  const archStone = (c: number, y: number): boolean =>
    arch(c, y) && (y === 1 || (y === 2 && (c <= 12 || c >= 16)) || c === 11 || c === 17);
  const open = (c: number, r: number): boolean => {
    const y = r - top;
    if (y < 0) return true;
    // the shaft down the middle, the room's upper half dug out, the span under the arch
    if (c === 9 || c === 10) return y < 8;
    if (room(c, y) && !roomWall(c, y) && y <= 3) return true;
    return arch(c, y) && !archStone(c, y);
  };
  return {
    seed: 4242,
    casing: [-1, 24],
    solid: (c, r) => r >= 0 && !open(c, r),
    ground: (c, r) => {
      const y = r - top;
      if (roomWall(c, y) || archStone(c, y)) return Mat.Masonry;
      if (room(c, y)) return Mat.RuinRubble;
      return Mat.Ruin;
    },
    wall: () => Mat.Ruin,
    ore: (c, r) => ((c * 5 + r * 11) % 13 === 0 && !open(c, r) ? ORES[11 + ((c + r) % 2)] : null),
    find: (c, r) => {
      const y = r - top;
      if (c === 14 && y === 1) return Find.Keystone;
      if (c === 1 && y === 3) return Find.Rune;
      if (c === 5 && y === 5) return Find.Relic;
      if (c === 20 && y === 3) return Find.Lock;
      return 0;
    },
    slabCrack: () => 0,
  };
}

/** A shaft dug down onto a slab: the plate runs wall to wall under the biome's rock. `crack`: its damage level from the left to the right edge. */
function slabSource(slab: MatId, ground: MatId, crack = false): BakeSource {
  const open = (c: number, r: number): boolean => r < 4 && c >= 7 && c <= 12 && !(r === 3 && (c === 7 || c === 12));
  return {
    seed: 4242,
    casing: [-1, 24],
    solid: (c, r) => r >= 0 && !open(c, r),
    ground: (_c, r) => (r >= 4 && r <= 6 ? slab : ground),
    wall: () => ground,
    ore: () => null,
    find: () => 0,
    // four columns per level: whole on the left, about to break on the right
    slabCrack: (c, r) => (crack && r >= 4 && r <= 6 ? Math.max(0, Math.min(4, Math.floor(c / 4))) : 0),
  };
}

function slabLayers(slab: MatId, ground: MatId, crack = false): Layers {
  const w = 20 * 16;
  const h = 8 * 16;
  const out = new TerrainBaker(slabSource(slab, ground, crack)).bake(0, 0, w, h);
  return { w, h, color: out.color.slice(), aux: out.aux.slice() };
}

/** A hand-made cave, so the baker's edges, outlines and contact shadows can be judged. */
function sceneSource(top: number, ground: MatId, caveIn = false): BakeSource {
  const open = (c: number, r: number): boolean => {
    const y = r - top;
    if (y < 0) return true;
    const a = ((c - 6) / 4.2) ** 2 + ((y - 3.2) / 2.2) ** 2 <= 1;
    const b = ((c - 14) / 3.2) ** 2 + ((y - 4.5) / 2.9) ** 2 <= 1;
    const tunnel = y >= 4 && y <= 5 && c >= 8 && c <= 12;
    return a || b || tunnel;
  };
  // "after a cave-in": the cavities are half full of rubble, heaped toward the middle
  const pile = (c: number, r: number): boolean => caveIn && open(c, r) && r - top >= 5 - Math.round(1.6 * Math.cos((c - 10) * 0.45));
  const kind = SCENES[ground];
  // a find in the rock, right next to the cave, and one deeper in
  const isFind = (c: number, r: number): boolean => !pile(c, r) && ((c === 2 && r - top === 2) || (c === 17 && r - top === 1) || (c === 10 && r - top === 8));
  return {
    seed: 4242,
    casing: [-1, 24],
    solid: (c, r) => r >= 0 && (!open(c, r) || pile(c, r)),
    ground: (c, r) => {
      if (pile(c, r)) return kind.rubble;
      // a lava pocket is a material of its own
      if (kind.find === Find.Lava && isFind(c, r)) return Mat.LavaCrust;
      // a soft seam runs through the scene
      if (r - top === 7) return kind.seam;
      return kind.mixed && (c * 7 + r * 3) % 23 < 3 ? Mat.Rock : ground;
    },
    wall: () => ground,
    // one of the biome's two ores on a scattering of tiles (rubble keeps its ore)
    ore: (c, r) => (r - top !== 7 && !isFind(c, r) && (c * 5 + r * 11) % 9 === 0 ? ORES[kind.ores[(c + r) % 2]] : null),
    find: (c, r) => (isFind(c, r) ? kind.find : 0),
    slabCrack: () => 0,
  };
}

function sceneLayers(top: number, ground: MatId, caveIn = false): Layers {
  const w = 20 * 16;
  const h = 9 * 16;
  const out = new TerrainBaker(sceneSource(top, ground, caveIn)).bake(0, (top - 1) * 16, w, h);
  return { w, h, color: out.color.slice(), aux: out.aux.slice() };
}

function sub(atlas: Atlas, name: string): Layers {
  const r = atlas.rects.get(name)!;
  const color = new Uint8Array(r.w * r.h * 4);
  const aux = new Uint8Array(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) {
    const from = ((r.y + y) * atlas.w + r.x) * 4;
    color.set(atlas.color.subarray(from, from + r.w * 4), y * r.w * 4);
    aux.set(atlas.aux.subarray(from, from + r.w * 4), y * r.w * 4);
  }
  return { w: r.w, h: r.h, color, aux };
}

/** Renders lines of text from the atlas glyphs onto a 2D canvas. */
function textCanvas(atlas: Atlas, lines: { text: string; font: FontName; color: Color; outline?: boolean }[], zoom: number): HTMLCanvasElement {
  const width = 300;
  const height = lines.reduce((sum, l) => sum + FONTS[l.font].line + 2, 6);
  const { canvas, ctx } = canvasOf(width, height, zoom);
  const img = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i++) {
    img.data[i * 4] = 0x1c;
    img.data[i * 4 + 1] = 0x1e;
    img.data[i * 4 + 2] = 0x2c;
    img.data[i * 4 + 3] = 255;
  }
  let y = 5;
  for (const line of lines) {
    const m = FONTS[line.font];
    let x = 5;
    for (const raw of line.text) {
      const ch = resolveChar(raw);
      if (ch !== ' ') {
        const r = atlas.rects.get(glyphName(line.font, line.outline ?? false, ch))!;
        const pad = line.outline ? 1 : 0;
        for (let gy = 0; gy < r.h; gy++) {
          for (let gx = 0; gx < r.w; gx++) {
            const s = ((r.y + gy) * atlas.w + r.x + gx) * 4;
            if (atlas.color[s + 3] === 0) continue;
            const px = x - pad + gx;
            const py = y - pad + gy;
            if (px < 0 || py < 0 || px >= width || py >= height) continue;
            const o = (py * width + px) * 4;
            img.data[o] = (atlas.color[s] / 255) * red(line.color);
            img.data[o + 1] = (atlas.color[s + 1] / 255) * green(line.color);
            img.data[o + 2] = (atlas.color[s + 2] / 255) * blue(line.color);
          }
        }
      }
      x += (m.widths.get(ch) ?? 0) + m.spacing;
    }
    y += m.line + 2;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function mountGallery(root: HTMLElement): void {
  document.body.classList.add('debug');
  document.title = 'BEDROCK Breakers - art';
  root.textContent = '';

  const builder = new AtlasBuilder();
  buildSprites(builder, ORES);
  buildDeepSprites(builder);
  buildMetaSprites(builder);
  buildFactorySprites(builder);
  buildLogo(builder);
  buildFonts(builder);
  buildUiKit(builder);
  const atlas = builder.build(1024);

  root.append(el('h1', undefined, 'BEDROCK Breakers - art gallery'));
  const intro = el('p');
  intro.append(`Generated from src/art at page load. ${atlas.rects.size} atlas entries. Move the pointer over a "lit" preview to move its test light. `);
  for (const [label, href] of [
    ['The game', './'],
    ['Effects lab', './#/fx'],
  ]) {
    const a = el('a', undefined, label);
    a.href = href;
    intro.append(a, ' ');
  }
  root.append(intro);

  // ---- ramps
  root.append(el('h2', undefined, 'Color ramps (dark to light)'));
  const ramps = el('div', 'ramps');
  for (const [name, ramp] of Object.entries(RAMPS)) {
    const row = el('div', 'ramp');
    row.append(el('span', undefined, name));
    for (const c of ramp) {
      const sw = el('i');
      sw.style.background = `#${c.toString(16).padStart(6, '0')}`;
      sw.title = `#${c.toString(16).padStart(6, '0')}`;
      row.append(sw);
    }
    ramps.append(row);
  }
  root.append(ramps);

  // ---- terrain scenes
  root.append(el('h2', undefined, 'Baked terrain (the real baker): color, lit, normal, occluder'));
  for (const [name, top, ground] of [
    ['topsoil', 0, Mat.Soil],
    ['stone', 120, Mat.Rock],
    ['fossil beds', 220, Mat.Sandstone],
    ['crystal caves', 320, Mat.Indigo],
    ['magma', 420, Mat.Magma],
    ['ruins', 520, Mat.Ruin],
    ['core', 620, Mat.Core],
    ['the abyss', 760, Mat.Core],
  ] as const) {
    const scene = sceneLayers(top, ground);
    const row = el('div', 'row');
    row.append(view(scene, 'color', 2, `${name}: color`, true), view(scene, 'lit', 2, `${name}: lit (move the pointer)`, true));
    root.append(row);
    const row2 = el('div', 'row');
    row2.append(view(scene, 'normal', 2, `${name}: normal map`), view(scene, 'occluder', 2, `${name}: occluder`));
    root.append(row2);
    // the same place after a cave-in: rubble with its ore, lying against the soft seam
    const after = sceneLayers(top, ground, true);
    const row3 = el('div', 'row');
    row3.append(view(after, 'color', 2, `${name} after a cave-in: color`, true), view(after, 'lit', 2, 'lit', true));
    root.append(row3);
  }

  // ---- the Heart in its chamber (a real world, the shaft dug down through the chamber's ceiling)
  {
    const world = new World(4242);
    for (let r = 0; r < HEART_CHAMBER_TOP; r++) for (let c = 10; c <= 13; c++) world.setTile(c, r, Tile.Air);
    world.deepestDug = HEART_CHAMBER_TOP - 1;
    const w = 24 * 16;
    const h = 14 * 16;
    const out = new TerrainBaker(bakeSource(world)).bake(0, (HEART_TOP - 1) * 16, w, h);
    const l: Layers = { w, h, color: out.color.slice(), aux: out.aux.slice() };
    const row = el('div', 'row');
    row.append(view(l, 'color', 2, 'the Heart in its chamber, under The Bedrock', true), view(l, 'lit', 2, 'lit', true));
    root.append(row);
  }

  // ---- the Ruins' built things
  {
    const w = 22 * 16;
    const h = 10 * 16;
    const out = new TerrainBaker(ruinsSource()).bake(0, 519 * 16, w, h);
    const l: Layers = { w, h, color: out.color.slice(), aux: out.aux.slice() };
    const row = el('div', 'row');
    row.append(view(l, 'color', 2, 'ruins: a room (relic chest, rune stone), an arch with its keystone, a rune lock', true), view(l, 'lit', 2, 'lit', true));
    root.append(row);
  }

  // ---- slabs
  root.append(el('h2', undefined, 'Slabs: a shaft dug down onto each plate (color, lit, emissive)'));
  for (const [name, slab, ground] of [
    ['Hardpan (Topsoil)', Mat.Hardpan, Mat.Soil],
    ['Granite Shelf (Stone)', Mat.Granite, Mat.Rock],
    ['Bone Plate (Fossil Beds)', Mat.Bone, Mat.Sandstone],
    ['Mirror Plate (Crystal Caves)', Mat.Mirror, Mat.Indigo],
    ['Basalt Cap (Magma)', Mat.Basalt, Mat.Magma],
    ['Sealed Floor (Ruins)', Mat.Sealed, Mat.Ruin],
    ['The Bedrock (Core)', Mat.Bedrock, Mat.Core],
  ] as const) {
    const l = slabLayers(slab, ground);
    const cracked = slabLayers(slab, ground, true);
    const row = el('div', 'row');
    row.append(view(l, 'color', 2, name, true), view(l, 'lit', 2, 'lit', true));
    root.append(row);
    const row2 = el('div', 'row');
    row2.append(
      view(cracked, 'color', 2, `${name} under attack: crack levels 0 to 4, left to right`, true),
      slab === Mat.Mirror ? view(l, 'emissive', 2, 'emissive') : view(cracked, 'lit', 2, 'lit', true),
    );
    root.append(row2);
  }

  // ---- materials
  root.append(el('h2', undefined, 'Materials: color, lit, normal'));
  const mats: [string, (x: number, y: number) => void][] = [
    ['soil', (x, y) => material(Mat.Soil, x, y, 7, false)],
    ['soil back wall', (x, y) => material(Mat.Soil, x, y, 7, true)],
    ['rock', (x, y) => material(Mat.Rock, x, y, 7, false)],
    ['rock back wall', (x, y) => material(Mat.Rock, x, y, 7, true)],
    ['rubble (rock)', (x, y) => rubble(x, y, 7, Mat.Rock)],
    ['rubble (soil)', (x, y) => rubble(x, y, 7, Mat.Soil)],
    ['sand seam', (x, y) => material(Mat.Sand, x, y, 7, false)],
    ['shale seam', (x, y) => material(Mat.Shale, x, y, 7, false)],
    ['sandstone', (x, y) => material(Mat.Sandstone, x, y, 7, false)],
    ['sandstone back wall', (x, y) => material(Mat.Sandstone, x, y, 7, true)],
    ['rubble (sandstone)', (x, y) => rubble(x, y, 7, Mat.Sandstone)],
    ['indigo rock', (x, y) => material(Mat.Indigo, x, y, 7, false)],
    ['indigo back wall', (x, y) => material(Mat.Indigo, x, y, 7, true)],
    ['rubble (indigo)', (x, y) => rubble(x, y, 7, Mat.Indigo)],
    ['magma basalt', (x, y) => material(Mat.Magma, x, y, 7, false)],
    ['magma back wall', (x, y) => material(Mat.Magma, x, y, 7, true)],
    ['slag', (x, y) => material(Mat.Slag, x, y, 7, false)],
    ['ruin stone', (x, y) => material(Mat.Ruin, x, y, 7, false)],
    ['ruin back wall', (x, y) => material(Mat.Ruin, x, y, 7, true)],
    ['masonry', (x, y) => material(Mat.Masonry, x, y, 7, false)],
    ['core rock', (x, y) => material(Mat.Core, x, y, 7, false)],
    ['core back wall', (x, y) => material(Mat.Core, x, y, 7, true)],
  ];
  for (const [name, draw] of mats) {
    const l = materialLayers(draw);
    const row = el('div', 'row');
    row.append(view(l, 'color', 3, name), view(l, 'lit', 3, 'lit'), view(l, 'normal', 3, 'normal map'));
    root.append(row);
  }

  // ---- sprites
  root.append(el('h2', undefined, 'World sprites: color, lit, emissive'));
  const sprites = el('div', 'row');
  for (const name of ['headframe', 'cage', 'cage_back', 'cage_front', 'cage_front_squash', 'flag', 'sun', 'cloud_0', 'cloud_1', 'cursor_arrow', 'select', 'arrow_up', 'arrow_down']) {
    const l = sub(atlas, name);
    sprites.append(view(l, 'color', 3, name, true));
    if (name === 'headframe') sprites.append(view(l, 'lit', 3, 'lit', true), view(l, 'normal', 3, 'normal', true), view(l, 'emissive', 3, 'emissive'));
  }
  root.append(sprites);
  const layers = el('div', 'row');
  for (const name of ['hills_far', 'hills_mid', 'hills_near']) layers.append(view(sub(atlas, name), 'color', 2, name, true));
  root.append(layers);
  // the pick at every swing angle, the streak it leaves, and the loose gems of each ore
  const picks = el('div', 'row');
  for (let i = 0; i < PICK_ANGLES.length; i++) picks.append(view(sub(atlas, `pick_${i}`), 'color', 3, `pick ${PICK_ANGLES[i]} deg`, true));
  picks.append(view(sub(atlas, 'pick_swoosh'), 'color', 3, 'swoosh', true));
  root.append(picks);
  const gems = el('div', 'row');
  for (const ore of ORES) {
    if (ore.id === 0) continue;
    for (let v = 0; v < GEM_VARIANTS; v++) gems.append(view(sub(atlas, `gem_${ore.id}_${v}`), 'color', 6, `${ore.key} ${v}`, true));
  }
  root.append(gems);
  // machines: the drill rig and its bits, the moles, dynamite, the bigger cages, scorch
  const machines = el('div', 'row');
  machines.append(view(sub(atlas, 'rig'), 'color', 4, 'rig', true), view(sub(atlas, 'rig'), 'lit', 4, 'lit', true));
  for (let f = 0; f < BIT_FRAMES; f++) machines.append(view(sub(atlas, `bit_${f}`), 'color', 4, `bit ${f}`, true));
  machines.append(view(sub(atlas, 'bit_twin_0'), 'color', 4, 'twin bit', true), view(sub(atlas, 'bit_side_0'), 'color', 4, 'side bit', true));
  root.append(machines);
  const moles = el('div', 'row');
  for (const name of [...atlas.rects.keys()].filter((n) => n.startsWith('mole_'))) moles.append(view(sub(atlas, name), 'color', 5, name.slice(5), true));
  moles.append(view(sub(atlas, 'mole_walk_0'), 'lit', 5, 'walk, lit', true));
  root.append(moles);
  const kit = el('div', 'row');
  for (const name of ['dynamite', 'mole_charge', 'scorch_0', 'scorch_1']) kit.append(view(sub(atlas, name), 'color', 4, name, true));
  for (let tier = 1; tier < CAGE_TIERS; tier++) kit.append(view(sub(atlas, `cage_front_t${tier}`), 'color', 3, `cage tier ${tier}`, true));
  root.append(kit);
  // milestone 6: molten lava (its frames, and as it looks lit) and the flare
  const deep = el('div', 'row');
  for (let f = 0; f < LAVA_FRAMES; f++) deep.append(view(sub(atlas, `lava_top_${f}`), 'color', 5, `lava top ${f}`, true));
  for (let f = 0; f < LAVA_FRAMES; f++) deep.append(view(sub(atlas, `lava_${f}`), 'color', 5, `lava ${f}`, true));
  deep.append(view(sub(atlas, 'lava_top_0'), 'emissive', 5, 'lava glow', true), view(sub(atlas, 'flare'), 'color', 6, 'flare', true));
  root.append(deep);
  // milestone 7: the lost cart, the golden vein's overlays, the museum on the surface
  const meta = el('div', 'row');
  for (let f = 0; f < CART_FRAMES; f++) meta.append(view(sub(atlas, `cart_${f}`), 'color', 5, `cart ${f}`, true));
  meta.append(view(sub(atlas, 'cart_0'), 'lit', 5, 'cart, lit', true), view(sub(atlas, 'cart_0'), 'emissive', 5, 'cart glow', true));
  for (let v = 0; v < GOLDEN_VARIANTS; v++) meta.append(view(sub(atlas, `golden_${v}`), 'color', 5, `golden vein ${v}`, true));
  meta.append(view(sub(atlas, 'museum'), 'color', 4, 'museum', true));
  root.append(meta);
  // milestone 9: the factory's floors (color and lit), its moving parts, the drones
  for (const id of ['smelter', 'forge', 'droneBay', 'assembly', 'refinery']) {
    const row = el('div', 'row');
    const l = sub(atlas, `floor_${id}`);
    row.append(view(l, 'color', 3, `floor: ${id}`, true), view(l, 'lit', 3, 'lit', true), view(l, 'emissive', 3, 'emissive'));
    root.append(row);
  }
  const works = el('div', 'row');
  for (const name of ['factory_roof', 'scaffold', 'stack', 'stack_top', 'conveyor']) works.append(view(sub(atlas, name), 'color', 3, name, true));
  root.append(works);
  const parts = el('div', 'row');
  for (let f = 0; f < FIRE_FRAMES; f++) parts.append(view(sub(atlas, `smelter_fire_${f}`), 'color', 5, `fire ${f}`, true));
  for (const name of ['hopper_ore', 'forge_ram', 'arm_0', 'arm_1', 'part_0', 'part_1', 'press_head', 'gauge_glow', 'beacon', 'ingot']) {
    parts.append(view(sub(atlas, name), 'color', 5, name, true));
  }
  // the swarm: one look per job, and the rotor's two frames
  for (const job of ['miner', 'sapper', 'hauler', 'breaker']) {
    parts.append(view(sub(atlas, `drone_${job}_0`), 'color', 5, job, true));
    parts.append(view(sub(atlas, `drone_${job}_0`), 'lit', 5, `${job}, lit`, true));
  }
  parts.append(view(sub(atlas, 'drone_miner_1'), 'color', 5, 'rotor 2', true));
  root.append(parts);

  // cave-in pieces: wall covers, stand-in blocks, speed streaks, markers
  const pieces = el('div', 'row');
  for (const name of ['hole_soil', 'hole_rock', 'block_soil', 'block_rock', 'streak', 'keystone', 'point_left', 'point_right', 'point_down']) {
    pieces.append(view(sub(atlas, name), 'color', 4, name, true));
  }
  root.append(pieces);
  const cracks = el('div', 'row');
  for (let stage = 0; stage < 4; stage++) for (let v = 0; v < 2; v++) cracks.append(view(sub(atlas, `crack_${stage}_${v}`), 'color', 4, `crack ${stage + 1}.${v}`, true));
  root.append(cracks);

  // ---- interface
  root.append(el('h2', undefined, 'The title logo'));
  const logoRow = el('div', 'row');
  logoRow.append(view(sub(atlas, 'logo'), 'color', 3, 'logo', true));
  root.append(logoRow);
  root.append(el('h2', undefined, 'Icons and UI frames'));
  const icons = el('div', 'row');
  for (const name of ICON_NAMES) icons.append(view(sub(atlas, `icon_${name}`), 'color', 4, name, true));
  root.append(icons);
  const frames = el('div', 'row');
  for (const name of [...atlas.rects.keys()].filter((n) => n.startsWith('ui_'))) frames.append(view(sub(atlas, name), 'color', 4, name, true));
  root.append(frames);

  root.append(el('h2', undefined, 'Fonts: body, bold, display, and outlined'));
  const pangram = 'The quick brown fox jumps over the lazy dog.';
  root.append(
    textCanvas(
      atlas,
      [
        { text: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', font: 'body', color: 0xf2eee2 },
        { text: 'abcdefghijklmnopqrstuvwxyz', font: 'body', color: 0xf2eee2 },
        { text: '0123456789 .,:;!?+-=/%$()[]<>#*&@', font: 'body', color: 0xf2eee2 },
        { text: pangram, font: 'body', color: 0xa9b0c8 },
        { text: pangram, font: 'bold', color: 0xf2eee2 },
        { text: 'Pick Power  Lv 12  $4.5B  x2.5  1.0e15', font: 'bold', color: 0xffd66b },
        { text: 'Depth 123 m  +$12  MAGNITUDE 4.2', font: 'body', color: 0xf2eee2, outline: true },
        { text: 'Topsoil 0123456789', font: 'display', color: 0xc79a55, outline: true },
        { text: 'Crystal Caves $1.2K', font: 'display', color: 0x6fe3ff },
        { text: 'abcdefghijklmnopqrstuvwxyz', font: 'display', color: 0xf2eee2 },
      ],
      3,
    ),
  );

  root.append(el('h2', undefined, 'The whole atlas (color page)'));
  root.append(view({ w: atlas.w, h: atlas.h, color: atlas.color, aux: atlas.aux }, 'color', 1, `${atlas.w}x${atlas.h}`, true));
}
