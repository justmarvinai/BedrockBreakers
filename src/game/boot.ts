import { readWorldCols } from '../config';
import { preloadSprites } from '../engine/atlas';
import { Display } from '../engine/display';
import { Input } from '../engine/input';
import { runLoop } from '../engine/loop';
import { Game } from './game';

declare global {
  interface Window {
    /** Debug handle for the console and the screenshot script. */
    __bb?: { game: Game; input: Input; display: Display };
  }
}

/** Starts the game inside `root`. */
export function boot(root: HTMLElement): void {
  preloadSprites();
  const display = new Display(root);
  const input = new Input(display);
  const game = new Game(input, readWorldCols(window.location.search));

  runLoop(
    () => {
      game.update();
      input.endTick();
    },
    () => {
      game.render(display.buffer);
      display.present();
    },
  );

  window.__bb = { game, input, display };
}
