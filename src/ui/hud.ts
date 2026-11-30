import { VIEW_X } from '../config';
import type { Gfx } from '../engine/gfx';
import type { Game } from '../game/game';
import { C } from '../palette';

/** Text drawn over the world view: current depth and biome. */
export function renderHud(g: Gfx, game: Game): void {
  const x = VIEW_X + 4;
  g.text(`DEPTH ${game.depth}m`, x, 4, C.white, { outline: C.black });
  g.text(game.biome.name, x, 12, game.biome.color, { outline: C.black });
}
