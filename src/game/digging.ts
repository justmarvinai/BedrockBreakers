import { RADIUS_EDGE_FALLOFF } from './balance';
import type { World } from './world';

export interface DigTarget {
  col: number;
  row: number;
  /** Damage multiplier, 1 at the center falling to `rim` (RADIUS_EDGE_FALLOFF by default) at the edge. */
  power: number;
}

/**
 * The exposed tiles a pick hit centered on (col, row) would damage.
 * `radius` is in tiles: 0 = one tile, 1 = plus shape, 1.5 = 3x3, 2 = diamond...
 * Only tiles that touch open space can be dug, so a single hit never tunnels.
 */
export function digTargets(world: World, col: number, row: number, radius: number, rim = RADIUS_EDGE_FALLOFF): DigTarget[] {
  const out: DigTarget[] = [];
  const reach = Math.floor(radius);
  const r2 = radius * radius + 1e-6;
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const c = col + dx;
      const r = row + dy;
      if (!world.isExposed(c, r)) continue;
      const t = radius > 0 ? Math.sqrt(d2) / radius : 0;
      out.push({ col: c, row: r, power: 1 - (1 - rim) * t });
    }
  }
  return out;
}
