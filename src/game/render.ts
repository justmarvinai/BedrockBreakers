import { TILE } from '../config';
import type { Gfx } from '../engine/gfx';
import { hash2 } from '../engine/rng';
import type { SpriteName } from '../sprites';
import { biomeForRow } from './biomes';
import { Tile, tileDef } from './tiles';
import type { World } from './world';

const CRACKS: SpriteName[] = ['crack_1', 'crack_2', 'crack_3'];
const TUFTS: SpriteName[] = ['tuft_0', 'tuft_1', 'tuft_2'];

/** A rectangle of the screen showing the world, and where the camera is. */
export interface WorldView {
  /** Screen position and size of the view, in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** World pixel shown at the view's top-left corner. */
  camX: number;
  camY: number;
}

function skySprite(row: number): SpriteName {
  if (row <= -7) return 'sky_0';
  if (row === -6) return 'sky_1';
  if (row === -5) return 'sky_2';
  if (row === -4) return 'sky_3';
  return 'sky_4';
}

const CLOUDS: { sprite: SpriteName; x: number; y: number; speed: number }[] = [
  { sprite: 'cloud_0', x: 30, y: -74, speed: 3 },
  { sprite: 'cloud_1', x: 130, y: -60, speed: 2 },
  { sprite: 'cloud_1', x: 210, y: -77, speed: 4 },
  { sprite: 'cloud_0', x: 250, y: -52, speed: 1.5 },
];

/**
 * Draws sky, tiles, back walls, edges, cracks and surface decor for a view.
 * Shared by the game and the /sprites preview scenes, so what you review on
 * the debug page is exactly what the game draws.
 *
 * The caller is responsible for covering anything drawn outside the view
 * (the game draws its UI panels on top afterwards).
 */
export function renderTiles(
  g: Gfx,
  world: World,
  view: WorldView,
  seconds = 0,
  flashes?: ReadonlyMap<number, number>,
): void {
  const { camX, camY } = view;
  const c0 = Math.floor(camX / TILE);
  const c1 = Math.floor((camX + view.w - 1) / TILE);
  const r0 = Math.floor(camY / TILE);
  const r1 = Math.floor((camY + view.h - 1) / TILE);
  const worldW = world.cols * TILE;

  // sky
  if (r0 < 0) {
    for (let r = r0; r <= Math.min(-1, r1); r++) {
      const sy = view.y + r * TILE - camY;
      const sky = skySprite(r);
      for (let c = c0; c <= c1; c++) g.spr(sky, view.x + c * TILE - camX, sy);
    }
    g.spr('sun', view.x + worldW - 44 - camX, view.y - 70 - camY);
    for (const cloud of CLOUDS) {
      const span = worldW + 48;
      const wx = ((cloud.x + Math.floor(seconds * cloud.speed)) % span) - 24;
      g.spr(cloud.sprite, view.x + wx - camX, view.y + cloud.y - camY);
    }
  }

  // ground
  for (let r = Math.max(0, r0); r <= r1; r++) {
    const sy = view.y + r * TILE - camY;
    for (let c = c0; c <= c1; c++) {
      const sx = view.x + c * TILE - camX;
      const t = world.tileAt(c, r);
      if (t === Tile.Air) {
        const bg = biomeForRow(r).bg;
        g.spr(bg[world.variantAt(c, r, bg.length)], sx, sy);
        continue;
      }
      const def = tileDef(t);
      g.spr(def.variants[world.variantAt(c, r, def.variants.length)], sx, sy);
      if (t === Tile.Wall) continue;

      // outline every side that faces open space (the grass top is its own edge)
      if (r > 0 && world.isOpen(c, r - 1)) g.spr('edge_t', sx, sy);
      if (world.isOpen(c, r + 1)) g.spr('edge_b', sx, sy);
      if (world.isOpen(c - 1, r)) g.spr('edge_l', sx, sy);
      if (world.isOpen(c + 1, r)) g.spr('edge_r', sx, sy);

      const stage = world.crackStage(c, r);
      if (stage > 0) g.spr(CRACKS[stage - 1], sx, sy);
      if (flashes && flashes.has(r * world.cols + c)) g.spr('hit_flash', sx, sy);
    }
  }

  // grass tufts and flowers on undisturbed surface tiles
  if (r0 < 0 && r1 >= -1) {
    const sy = view.y - TILE - camY;
    for (let c = Math.max(0, c0); c <= Math.min(world.cols - 1, c1); c++) {
      if (world.tileAt(c, 0) !== Tile.Grass) continue;
      const h = hash2(world.seed + 7, c, 0);
      if (h % 5 < 2) continue;
      g.spr(TUFTS[(h >>> 8) % TUFTS.length], view.x + c * TILE - camX, sy);
    }
  }
}
