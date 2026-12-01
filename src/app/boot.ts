import { Display } from '../engine/display';
import { Device, WebGL2Missing } from '../engine/gl/device';
import { Input } from '../engine/input';
import { runLoop, type LoopHandle } from '../engine/loop';
import { randomSeed } from '../engine/rng';
import { applyOffline, offlineGain, type OfflineGain } from '../game/offline';
import { lastSlot, readSave, restore } from '../game/save';
import { isUpgradeId } from '../game/shop';
import { Sim } from '../game/sim';
import { webHost } from '../platform/host';
import { browserStore } from '../platform/storage';
import { QUALITY_ORDER, type QualityName } from '../render/quality';
import { t } from '../ui/strings';
import { Bench } from '../debug/bench';
import { Session } from './session';
import { defaultSettings, loadSettings } from './settings';

declare global {
  interface Window {
    /** Debug handle for the console and the screenshot / smoke scripts. */
    __bb?: { game: Session; input: Input; display: Display; device: Device; loop: LoopHandle };
  }
}

/** Shown instead of the game when the browser has no WebGL2. */
function explainMissingWebGL(root: HTMLElement): void {
  const notice = document.createElement('div');
  notice.className = 'notice';
  for (const [tag, id] of [['h1', 'game.title'], ['p', 'boot.noWebGL'], ['p', 'boot.noWebGL.help']] as const) {
    const el = document.createElement(tag);
    el.textContent = t(id);
    notice.appendChild(el);
  }
  root.replaceChildren(notice);
}

/**
 * Options from the query string, for testing and screenshots:
 *   ?q=low|medium|high|ultra   force a quality level (default: automatic)
 *   ?light=banded  ?glow=soft  ?scale=3
 *   ?seed=123   a fixed world; such a run neither loads nor writes the save
 *   ?fresh      ignore the save for this visit (and leave it alone)
 *   ?play       skip the title screen
 *   ?title      show the title screen even over a seeded or fresh run (screenshots)
 *   ?debug      developer keys: ] and [ change pick damage, = doubles the cash
 * They hold for this visit only: none of them is written into the settings.
 */
function applyParams(game: Session, params: URLSearchParams): void {
  const q = params.get('q');
  if (q && (QUALITY_ORDER as readonly string[]).includes(q)) game.setQuality(q as QualityName);
  if (params.get('light') === 'banded') game.setBanded(true);
  if (params.get('glow') === 'soft') game.setSoftGlow(true);
  const scale = Number(params.get('scale'));
  if (scale >= 1) game.setScale(Math.floor(scale));
  game.debug = params.has('debug');
}

export interface BootOptions {
  /** Load and write the saved game. Off for the effects lab. */
  persist?: boolean;
}

/** Starts the game inside `root`. Returns the session, or null without WebGL2. */
export function boot(root: HTMLElement, options: BootOptions = {}): Session | null {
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
  // `?bench` is a seeded, unsaved stress scene (seed 7 unless one is given)
  const bench = params.has('bench');
  const seeded = params.has('seed') || bench;
  const persist = (options.persist ?? true) && !seeded && !params.has('fresh');
  const store = persist ? browserStore() : null;
  // the slot played last opens (under the title)
  const slot = store ? lastSlot(store) : 1;
  const saved = store ? readSave(store, slot) : null;
  const restored = saved ? restore(saved) : null;
  // the mine went on selling while the game was closed
  let welcome: OfflineGain | null = null;
  if (saved && restored) {
    welcome = offlineGain(restored, (Date.now() - saved.savedAt) / 1000);
    if (welcome) applyOffline(restored, welcome);
  }
  const sim = restored ?? new Sim(seeded ? Number(params.get('seed') ?? 7) : randomSeed());

  let game = new Session(display, device, input, sim);
  game.store = store;
  game.slot = slot;
  game.host = webHost();
  // with nothing saved, the world on screen is only a backdrop until a game is started
  game.unsaved = !restored;
  if (saved && restored) {
    game.seen.clear();
    for (const id of saved.seen) if (isUpgradeId(id)) game.seen.add(id);
  }
  // the player's settings are kept apart from the slots (saves before 0.11 carried them inside)
  game.applySettings(store ? loadSettings(store, saved?.settings) : defaultSettings());
  game.forThisVisit(() => applyParams(game, params));
  if (bench) game.bench = new Bench(game);
  if (welcome) {
    // the counter rolls up once the panel is closed
    game.welcome = welcome;
    game.cashShown = sim.cash - welcome.cash;
  }
  // the title stands over the mine, except in test, seeded and bench runs
  if (params.has('title') || (persist && !params.has('play'))) {
    game.menus.open('title');
    game.cameraToSurface(true);
  }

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

  // The page may be closed without warning: save whenever it is hidden.
  const saveNow = (): void => {
    game.save();
  };
  document.addEventListener('visibilitychange', () => {
    const hidden = document.visibilityState === 'hidden';
    if (hidden) saveNow();
    game.audio.pause(hidden);
  });
  window.addEventListener('pagehide', saveNow);

  // A lost GPU context takes every texture and shader with it. All art is
  // generated from code, so recovery is simply building the views again
  // around the same simulation.
  device.onRestore = () => {
    const old = game;
    game = new Session(display, device, input, old.sim);
    game.seen.clear();
    for (const id of old.seen) game.seen.add(id);
    game.loop = loop;
    game.store = old.store;
    game.slot = old.slot;
    game.unsaved = old.unsaved;
    game.host = old.host;
    game.debug = old.debug;
    game.savedAtTick = 0;
    game.welcome = old.welcome;
    game.menus = old.menus;
    game.applySettings(old.settings);
    window.__bb = { game, input, display, device, loop };
  };
  return game;
}
