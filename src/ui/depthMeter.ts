import { BIOME_COUNT, METER_W, SCREEN_H, WORLD_ROWS } from '../config';
import type { Gfx } from '../engine/gfx';
import { BIOMES, biomeIndexForRow } from '../game/biomes';
import type { World } from '../game/world';
import { C } from '../palette';

const TRACK_TOP = 11;
const SEGMENT_H = 23; // 7 biomes x 23 px = 161 px track
const TRACK_X = 2;
const TRACK_W = 4;

/**
 * The strip on the left edge: the whole 700 m run at a glance. One colored
 * segment per biome (grey until reached), a 1 px gap where each boss slab
 * sits, and a bright marker at the deepest dug row.
 */
export function renderDepthMeter(g: Gfx, world: World): void {
  g.rect(0, 0, METER_W, SCREEN_H, C.black);
  g.rect(METER_W - 1, 0, 1, SCREEN_H, C.night);
  g.spr('meter_cap', 0, 1);

  const deepest = Math.max(0, world.deepestDug);
  const reached = biomeIndexForRow(deepest);
  for (let i = 0; i < BIOME_COUNT; i++) {
    const y = TRACK_TOP + i * SEGMENT_H;
    g.rect(TRACK_X, y, TRACK_W, SEGMENT_H - 1, i <= reached ? BIOMES[i].color : C.shadow);
  }

  const trackH = BIOME_COUNT * SEGMENT_H - 1;
  const depthRows = Math.min(WORLD_ROWS, world.deepestDug + 1);
  const y = TRACK_TOP + Math.round((depthRows / WORLD_ROWS) * (trackH - 1));
  g.spr('meter_marker', 0, y - 1);
}
