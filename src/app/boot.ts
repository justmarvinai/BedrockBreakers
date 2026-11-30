import { Display } from '../engine/display';
import { Device, WebGL2Missing } from '../engine/gl/device';
import { Input } from '../engine/input';
import { runLoop, type LoopHandle } from '../engine/loop';
import { QUALITY_ORDER, type QualityName } from '../render/quality';
import { Session } from './session';

declare global {
  interface Window {
    /** Debug handle for the console and the screenshot / smoke scripts. */
    __bb?: { game: Session; input: Input; display: Display; device: Device; loop: LoopHandle };
  }
}

/** Shown instead of the game when the browser has no WebGL2. */
function explainMissingWebGL(root: HTMLElement): void {
  root.innerHTML =
    '<div class="notice"><h1>BEDROCK Breakers</h1>' +
    '<p>This game needs WebGL2, which this browser or graphics driver does not provide.</p>' +
    '<p>Try a current version of Chrome, Edge, Firefox or Safari, and make sure hardware acceleration is turned on.</p></div>';
}

/**
 * Options from the query string, for testing and screenshots:
 *   ?q=low|medium|high|ultra   force a quality level (default: automatic)
 *   ?light=banded  ?glow=soft  ?scale=3  ?seed=123
 */
function applyParams(game: Session): void {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('q');
  if (q && (QUALITY_ORDER as readonly string[]).includes(q)) game.setQuality(q as QualityName);
  if (params.get('light') === 'banded') game.setBanded(true);
  if (params.get('glow') === 'soft') game.setSoftGlow(true);
  const scale = Number(params.get('scale'));
  if (scale >= 1) game.setScale(Math.floor(scale));
}

/** Starts the game inside `root`. Returns the session, or null without WebGL2. */
export function boot(root: HTMLElement): Session | null {
  const display = new Display(root);
  let device: Device;
  try {
    device = new Device(display.canvas);
  } catch (e) {
    if (!(e instanceof WebGL2Missing)) throw e;
    display.canvas.remove();
    explainMissingWebGL(root);
    return null;
  }
  const input = new Input(display);
  const params = new URLSearchParams(window.location.search);
  const seed = params.has('seed') ? Number(params.get('seed')) : undefined;
  let game = new Session(display, device, input, seed);
  applyParams(game);

  const loop = runLoop(
    () => {
      game.update();
      input.endTick();
    },
    (alpha, frameSeconds) => {
      if (device.lost) return;
      game.render(alpha, frameSeconds);
    },
  );
  game.loop = loop;
  window.__bb = { game, input, display, device, loop };

  // A lost GPU context takes every texture and shader with it. All art is
  // generated from code, so recovery is simply building the views again
  // around the same world.
  device.onRestore = () => {
    const settings = game.settings;
    game = new Session(display, device, input, game.world.seed, game.world);
    game.loop = loop;
    game.setQuality(settings.quality);
    game.setBanded(settings.banded);
    game.setSoftGlow(settings.softGlow);
    game.setShake(settings.shake);
    game.setMuted(settings.muted);
    window.__bb = { game, input, display, device, loop };
  };
  return game;
}
