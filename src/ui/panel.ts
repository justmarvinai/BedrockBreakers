import { PANEL_W, PANEL_X, SCREEN_H } from '../config';
import type { Gfx } from '../engine/gfx';
import type { Input } from '../engine/input';
import type { Game } from '../game/game';
import { C } from '../palette';
import { Button } from './widgets';

/**
 * The right-side panel. Milestone 1 shows the title, live stats and the
 * temporary dev controls; milestone 3 replaces the body with the
 * Upgrades / Museum / Prestige tabs.
 */
export class Panel {
  private readonly buttons: Button[];

  constructor(private readonly game: Game) {
    this.buttons = [new Button(PANEL_X + 8, SCREEN_H - 34, PANEL_W - 16, 13, 'NEW WORLD', () => game.newWorld())];
  }

  update(input: Input): void {
    for (const b of this.buttons) b.update(input);
  }

  render(g: Gfx): void {
    const game = this.game;
    const x = PANEL_X;
    const cx = x + Math.floor(PANEL_W / 2);
    g.nine('ui_panel', x, 0, PANEL_W, SCREEN_H);

    g.text('BEDROCK', cx, 7, C.silver, { align: 'center', scale: 2, shadow: C.black });
    g.text('BREAKERS', cx, 20, C.gold, { align: 'center', scale: 2, shadow: C.black });

    // live stats
    g.nine('ui_inset', x + 5, 36, PANEL_W - 10, 46);
    const left = x + 9;
    const right = x + PANEL_W - 9;
    g.text(game.biome.name, cx, 41, game.biome.color, { align: 'center' });
    const rows: [string, string, number][] = [
      ['DEPTH', `${game.depth}m`, C.white],
      ['TILES', `${game.world.tilesBroken}`, C.white],
      ['POWER', `${game.pickPower}`, C.yellow],
      ['RADIUS', `${game.pickRadius}`, C.yellow],
    ];
    rows.forEach(([label, value, color], i) => {
      const y = 49 + i * 8;
      g.text(label, left, y, C.steel);
      g.text(value, right, y, color, { align: 'right' });
    });

    // how to play (dev keys go away once the upgrade shop exists)
    const help: [string, number][] = [
      ['HOLD CLICK: DIG', C.silver],
      ['WHEEL: LOOK UP', C.silver],
      ['[ ] PICK POWER', C.steel],
      ['- = PICK RADIUS', C.steel],
    ];
    help.forEach(([line, color], i) => g.text(line, cx, 90 + i * 8, color, { align: 'center' }));

    for (const b of this.buttons) b.render(g);
    g.text('MILESTONE 1', cx, SCREEN_H - 13, C.slate, { align: 'center' });
  }
}
