/**
 * /sprites - every sprite at 4x on a grid, plus in-context previews.
 *
 * This page is the art review tool. After any change to sprites.ts or
 * font.ts run `npm run sprites:png`, open artifacts/sprites.png and fix
 * whatever reads poorly before moving on (see docs/ART_GUIDE.md).
 */
import { TILE } from '../config';
import { sprite } from '../engine/atlas';
import { Darkness } from '../engine/darkness';
import { Gfx } from '../engine/gfx';
import { hash2 } from '../engine/rng';
import { FONT_LINE, FONT_SAMPLE_LINES } from '../font';
import { renderTiles } from '../game/render';
import { World } from '../game/world';
import { C, PALETTE, PALETTE_CHARS, SHADE_STEPS, shade } from '../palette';
import { SPRITES, SPRITE_GROUPS, type SpriteName } from '../sprites';

const ZOOM = 4;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Shows a canvas at an integer zoom with crisp pixels. */
function zoomed(canvas: HTMLCanvasElement, zoom = ZOOM, checker = false): HTMLCanvasElement {
  canvas.style.width = `${canvas.width * zoom}px`;
  canvas.style.height = `${canvas.height * zoom}px`;
  if (checker) canvas.classList.add('checker');
  return canvas;
}

function cell(canvas: HTMLCanvasElement, label: string): HTMLElement {
  const c = el('div', 'cell');
  c.append(canvas, el('span', undefined, label));
  return c;
}

function spriteCanvas(name: SpriteName): HTMLCanvasElement {
  const s = sprite(name);
  const c = document.createElement('canvas');
  c.width = s.w;
  c.height = s.h;
  c.getContext('2d')!.drawImage(s.canvas, 0, 0);
  return c;
}

/** A patch of tiles using hashed variants, to check seams and repetition. */
function tiledCanvas(names: SpriteName[], cols = 14, rows = 5): HTMLCanvasElement {
  const g = new Gfx(cols * TILE, rows * TILE);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) g.spr(names[hash2(99, c, r) % names.length], c * TILE, r * TILE);
  }
  return g.canvas;
}

/** A sprite composited over a 3x3 patch of a background sprite. */
function overCanvas(name: SpriteName, over: SpriteName): HTMLCanvasElement {
  const g = new Gfx(TILE * 3, TILE * 3);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g.spr(over, c * TILE, r * TILE);
  g.spr(name, TILE, TILE);
  return g.canvas;
}

function carve(world: World, cells: [number, number][]): void {
  for (const [c, r] of cells) world.damage(c, r, Infinity);
}

function crack(world: World, cells: [number, number, number][]): void {
  for (const [c, r, lost] of cells) world.damage(c, r, world.maxHpAt(c, r) * lost);
}

/** Cells inside an ellipse, for carving preview caves. */
function blob(cx: number, cy: number, rx: number, ry: number): [number, number][] {
  const out: [number, number][] = [];
  for (let r = Math.floor(cy - ry); r <= cy + ry; r++) {
    for (let c = Math.floor(cx - rx); c <= cx + rx; c++) {
      if (((c - cx) / rx) ** 2 + ((r - cy) / ry) ** 2 <= 1) out.push([c, r]);
    }
  }
  return out;
}

/** A piece of real world, dug and cracked, drawn by the game's own renderer. */
function sceneCanvas(topRow: number, rows: number, dark: boolean): HTMLCanvasElement {
  const cols = 22;
  const world = new World(4242, cols);
  const mid = topRow + Math.floor(rows / 2);
  if (topRow < 0) {
    carve(world, [...blob(8, 1, 3.4, 2.6), ...blob(13, 4, 2.6, 2.2), [16, 0], [17, 0], [17, 1]]);
    crack(world, [
      [4, 0, 0.2],
      [5, 2, 0.5],
      [9, 4, 0.8],
      [11, 5, 0.2],
      [16, 4, 0.5],
      [15, 2, 0.8],
      [18, 1, 0.5],
    ]);
  } else {
    carve(world, [...blob(7, mid, 4.2, 2.4), ...blob(15, mid - 1, 3.2, 3.1), ...blob(11, mid + 3, 1.6, 1.2)]);
    crack(world, [
      [2, mid, 0.2],
      [7, mid - 3, 0.5],
      [11, mid, 0.8],
      [19, mid - 1, 0.5],
      [15, mid + 3, 0.2],
      [9, mid + 3, 0.8],
    ]);
  }
  const g = new Gfx(cols * TILE, rows * TILE);
  const view = { x: 0, y: 0, w: g.w, h: g.h, camX: 0, camY: topRow * TILE };
  renderTiles(g, world, view, 0);
  if (dark) new Darkness().apply(g.ctx, 0, 0, g.w, g.h, 0, view.camY, (wy) => (wy - view.camY) / g.h);
  return g.canvas;
}

/** Every palette color walked down its darkness ramp, one row per step. */
function rampCanvas(): HTMLCanvasElement {
  const size = 6;
  const g = new Gfx(PALETTE.length * size, (SHADE_STEPS + 1) * size);
  for (let step = 0; step <= SHADE_STEPS; step++) {
    for (let i = 0; i < PALETTE.length; i++) g.rect(i * size, step * size, size, size, shade(i, step));
  }
  return g.canvas;
}

function fontCanvas(): HTMLCanvasElement {
  const g = new Gfx(190, FONT_SAMPLE_LINES.length * FONT_LINE + 34);
  g.clear(C.night);
  FONT_SAMPLE_LINES.forEach((line, i) => g.text(line, 3, 3 + i * FONT_LINE, C.white));
  const y = 3 + FONT_SAMPLE_LINES.length * FONT_LINE + 2;
  g.text('BEDROCK', 3, y, C.silver, { scale: 2, shadow: C.black });
  g.text('BREAKERS', 64, y, C.gold, { scale: 2, shadow: C.black });
  g.text('OUTLINED +$12', 3, y + 16, C.yellow, { outline: C.black });
  g.text('SHADOW 123m', 70, y + 16, C.white, { shadow: C.black });
  return g.canvas;
}

function uiCanvas(): HTMLCanvasElement {
  const g = new Gfx(96, 78);
  g.clear(C.black);
  g.nine('ui_panel', 0, 0, 96, 78);
  g.nine('ui_inset', 5, 5, 86, 20);
  g.text('INSET', 9, 9, C.steel);
  g.text('$1.2K', 87, 9, C.yellow, { align: 'right' });
  g.text('LV 12', 9, 17, C.white);
  const states: [SpriteName, string, number, number][] = [
    ['ui_btn', 'NORMAL', C.white, 0],
    ['ui_btn_hover', 'HOVER', C.black, 0],
    ['ui_btn_down', 'PRESSED', C.silver, 1],
  ];
  states.forEach(([name, label, color, dy], i) => {
    const y = 29 + i * 15;
    g.nine(name, 8, y, 80, 13);
    g.text(label, 48, y + 4 + dy, color, { align: 'center' });
  });
  return g.canvas;
}

export function mountSpritesPage(root: HTMLElement): void {
  document.body.classList.add('debug');
  document.title = 'BEDROCK Breakers - sprites';
  root.textContent = '';

  root.append(el('h1', undefined, 'BEDROCK Breakers - sprite sheet'));
  const intro = el('p');
  intro.append(`${Object.keys(SPRITES).length} sprites at ${ZOOM}x, straight from src/sprites.ts. `);
  const back = el('a', undefined, 'Back to the game');
  back.href = './';
  intro.append(back);
  root.append(intro);

  // palette
  root.append(el('h2', undefined, 'Palette - Endesga 32 (sprite character / hex)'));
  const swatches = el('div', 'row');
  swatches.style.gap = '0';
  PALETTE.forEach((hex, i) => {
    const s = el('div', 'swatch', `${PALETTE_CHARS[i]} ${hex.slice(1)}`);
    s.style.background = hex;
    const [r, g, b] = [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16));
    s.style.color = r * 0.3 + g * 0.6 + b * 0.1 > 140 ? PALETTE[C.black] : PALETTE[C.white];
    s.style.width = '78px';
    swatches.append(s);
  });
  root.append(swatches);

  // in-context scenes first: this is where readability problems show up
  root.append(el('h2', undefined, 'Scenes - drawn by the game renderer'));
  const scenes = el('div', 'row');
  scenes.append(
    cell(zoomed(sceneCanvas(-4, 12, false), 3), 'topsoil: surface, pit, cracks, edges (3x)'),
    cell(zoomed(sceneCanvas(150, 12, false), 3), 'stone: cave, cracks, edges (3x)'),
    cell(zoomed(sceneCanvas(-4, 12, true), 3), 'topsoil, darkness 0% (top) -> 100% (bottom)'),
    cell(zoomed(sceneCanvas(150, 12, true), 3), 'stone, darkness 0% (top) -> 100% (bottom)'),
    cell(zoomed(rampCanvas(), 3), 'darkness ramps: palette color (column) x ramp step (row)'),
  );
  root.append(scenes);

  // every sprite, grouped
  const used = new Set<SpriteName>();
  for (const group of SPRITE_GROUPS) {
    root.append(el('h2', undefined, group.title));
    if (group.note) root.append(el('p', undefined, group.note));
    const row = el('div', 'row');
    for (const name of group.names) {
      used.add(name);
      const s = sprite(name);
      row.append(cell(zoomed(spriteCanvas(name), ZOOM, true), `${name} ${s.w}x${s.h}`));
    }
    if (group.tiled) row.append(cell(zoomed(tiledCanvas(group.names)), 'tiled'));
    root.append(row);
    if (group.over) {
      const overRow = el('div', 'row');
      overRow.style.marginTop = '10px';
      for (const over of group.over) {
        for (const name of group.names) overRow.append(cell(zoomed(overCanvas(name, over)), `${name} on ${over}`));
      }
      root.append(overRow);
    }
  }

  // anything not assigned to a group still has to be visible
  const rest = (Object.keys(SPRITES) as SpriteName[]).filter((n) => !used.has(n));
  if (rest.length > 0) {
    root.append(el('h2', undefined, 'Ungrouped (add these to SPRITE_GROUPS)'));
    const row = el('div', 'row');
    for (const name of rest) row.append(cell(zoomed(spriteCanvas(name), ZOOM, true), name));
    root.append(row);
  }

  root.append(el('h2', undefined, 'Bitmap font (src/font.ts) and UI'));
  const misc = el('div', 'row');
  misc.append(cell(zoomed(fontCanvas()), 'font: all glyphs, scale 2, outline, shadow'), cell(zoomed(uiCanvas()), 'panel, inset, button states'));
  root.append(misc);
}
