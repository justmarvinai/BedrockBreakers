import { PALETTE_RGB, TRANSPARENT_CHAR, charToIndex } from '../palette';
import { SPRITES, type SpriteName } from '../sprites';

export interface Sprite {
  name: string;
  w: number;
  h: number;
  canvas: HTMLCanvasElement;
}

/** Problems with a sprite grid, or an empty list when it is valid. */
export function validateGrid(name: string, grid: string[]): string[] {
  const problems: string[] = [];
  if (grid.length === 0) return [`${name}: empty grid`];
  const w = grid[0].length;
  if (w === 0) problems.push(`${name}: zero width`);
  grid.forEach((row, y) => {
    if (row.length !== w) problems.push(`${name}: row ${y} is ${row.length} wide, expected ${w}`);
    for (const ch of row) {
      if (ch !== TRANSPARENT_CHAR && charToIndex(ch) < 0) {
        problems.push(`${name}: row ${y} has invalid character '${ch}'`);
      }
    }
  });
  return problems;
}

/** Rasterises a string grid into a canvas, one palette color per character. */
export function rasterize(name: string, grid: string[]): Sprite {
  const problems = validateGrid(name, grid);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  const h = grid.length;
  const w = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const index = charToIndex(grid[y][x]);
      if (index < 0) continue;
      const rgb = PALETTE_RGB[index];
      const o = (y * w + x) * 4;
      img.data[o] = rgb[0];
      img.data[o + 1] = rgb[1];
      img.data[o + 2] = rgb[2];
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { name, w, h, canvas };
}

const cache = new Map<string, Sprite>();

/** The rasterised sprite for a name (built on first use, then cached). */
export function sprite(name: SpriteName): Sprite {
  let s = cache.get(name);
  if (!s) {
    s = rasterize(name, SPRITES[name]);
    cache.set(name, s);
  }
  return s;
}

/** Rasterises every sprite up front so the first frames do not hitch. */
export function preloadSprites(): void {
  for (const name of Object.keys(SPRITES) as SpriteName[]) sprite(name);
}
