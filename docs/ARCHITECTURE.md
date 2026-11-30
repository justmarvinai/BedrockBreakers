# Architecture

TypeScript + Vite + Canvas 2D, no engine, no runtime dependencies. The whole
game is a static site: `npm run build` produces `dist/`, which runs on Vercel's
free tier today and inside an Electron window later.

## Folder map

```
index.html              one page for both routes
vercel.json             build settings + the /sprites rewrite
vite.config.ts          base './' (relative asset URLs), vitest config
src/
  main.ts               route switch: game or /sprites
  config.ts             screen layout and world size constants (pure data)
  palette.ts            Endesga 32, named indices, darkness ramps
  sprites.ts            EVERY sprite, as string grids
  font.ts               the bitmap font, as glyph grids
  style.css             page chrome only
  engine/               reusable, knows nothing about digging
    atlas.ts            string grid -> canvas (rasterise + cache + validate)
    gfx.ts              pixel-snapped drawing: sprites, rects, 9-slice, text
    display.ts          integer scaling to the window, client -> internal coords
    input.ts            pointer / wheel / keys, latched per tick
    loop.ts             fixed-timestep loop
    darkness.ts         palette-ramp dithered darkness post-process
    rng.ts              seeded hash, value noise, PRNG
  game/                 rules and state
    balance.ts          every tuning number
    tiles.ts            tile types
    biomes.ts           the 7 biomes
    worldgen.ts         (seed, col, row) -> tile
    world.ts            the grid: HP, damage, exposure (no rendering)
    digging.ts          which tiles a pick hit damages
    camera.ts           follow + sideways pan + free look
    render.ts           draws tiles for any view (game and /sprites share it)
    game.ts             owns everything, update() and render()
    boot.ts             creates display, input, game, loop
  ui/
    widgets.ts          Button
    hud.ts              text over the world view
    depthMeter.ts       left strip
    panel.ts            right panel
  debug/
    spritesPage.ts      the /sprites sheet
scripts/
  shot.cjs              screenshot any route to a PNG (art review)
  smoke.cjs             real-input end-to-end test
tests/                  vitest unit tests (pure logic, no browser)
docs/                   design, architecture, art, balance, play-test notes
```

Planned additions, by milestone (create them when the milestone starts, not
before):

| Milestone | New modules |
| --- | --- |
| 2 | `game/ores.ts`, `game/particles.ts`, `game/elevator.ts`, `game/economy.ts`, `game/events.ts` |
| 3 | `game/upgrades.ts`, `game/drills.ts`, `game/moles.ts`, `game/dynamite.ts`, `game/format.ts`, `game/state.ts`, `game/save.ts`, `platform/storage.ts`, `ui/tabs.ts`, `ui/upgradesTab.ts` |
| 4 | `game/slabs.ts`, `game/heat.ts`, `game/lights.ts`, `game/collectibles.ts` |
| 5 | `game/juice.ts` (shake, hit-stop, popups, banner), `engine/audio.ts` |
| 6 | `game/museum.ts`, `game/prestige.ts`, `game/offline.ts`, `ui/museumTab.ts`, `ui/prestigeTab.ts`, `ui/settings.ts` |
| 7 | `scripts/sim.ts` (headless balance simulator) |

## Rules of the codebase

1. **Dependency direction:** `engine/` never imports from `game/` or `ui/`.
   `game/` logic modules (`world`, `digging`, `balance`, later `economy`,
   `upgrades`, `save`...) never import the DOM or canvas, so they run in
   vitest and in the headless simulator. Only `render.ts`, `game.ts`, `ui/*`
   and `debug/*` draw.
2. **One place per kind of thing:** colors in `palette.ts`, sprites in
   `sprites.ts`, glyphs in `font.ts`, tuning numbers in `balance.ts`, layout
   constants in `config.ts`.
3. **Whole pixels only.** State may be fractional (camera easing, particle
   positions); everything is rounded when drawn. `Gfx` rounds for you.
4. **No color literals** outside `palette.ts` (a test fails the build).
5. **No sprites drawn with primitives.** `Gfx.rect` is for bars and fills.
6. **Determinism:** the world comes from `(seed, col, row)` hashes.
   `Math.random()` is used only to pick a new seed and, later, for cosmetic
   particles.

## Frame

```
requestAnimationFrame
  accumulate real time (clamped to 0.25 s)
  while a tick is due (max 5 per frame):
      game.update()        // exactly 1/60 s of simulation
      input.endTick()      // clear latched edge flags
  game.render(buffer)      // 320x180 offscreen canvas
  display.present()        // nearest-neighbor blit at integer scale
```

No interpolation: positions are snapped to pixels, so there is nothing to
interpolate.

### Scaling

`Display` picks the largest whole-number scale that fits the window, measured
in **device** pixels, sets the canvas backing store to `320*scale x 180*scale`
and its CSS size to that divided by `devicePixelRatio`. The blit uses
`imageSmoothingEnabled = false`. Result: square, unblurred pixels even at 125 %
or 150 % OS scaling.

### Input

Pointer events are converted to internal pixels. Presses, releases, key
presses and wheel notches are *latched* until a tick has consumed them, so a
click that starts and ends between two ticks is never lost.

## Render order (one frame)

1. Sky rows, sun, clouds (only while the surface is on screen)
2. Tiles or back wall, edges toward open space, cracks, hit flash
3. Surface decoration
4. *(M2+)* elevator, gems, moles, drills, particles
5. Darkness post-process over the world view rectangle
6. *(M4+)* light sources are part of step 5
7. Selection brackets, popups
8. HUD, depth meter, panel (these cover anything the world drew outside its view)
9. Software cursor

Screen shake (M5) will offset steps 1-7 by whole pixels; step 8 hides the edges.

## Darkness

`engine/darkness.ts` reads the world view back from the buffer and walks each
pixel's color down its palette ramp (`DARKER` in `palette.ts`). Darkness 0..1
maps to 0..6 ramp steps; the fractional part is resolved by an 8x8 ordered
dither anchored to world coordinates. A collision-free hash maps a pixel's
RGBA to its palette index. Cost: one `getImageData`/`putImageData` of
224x180 per frame; the buffer context is created with `willReadFrequently`.

## State and saving (from milestone 3)

`game/state.ts` will hold one plain serialisable object:

```ts
interface SaveV1 {
  v: 1;
  savedAt: number;            // epoch ms, for offline progress
  seed: number;
  cols: number;
  dug: string;                // base64 bitset, one bit per cell
  slabHp: number[];           // remaining pool per biome
  money: number;
  upgrades: Record<string, number>;
  stats: { tilesBroken: number; maxDepth: number; earned: number; playSeconds: number };
  museum: string[];           // collected piece ids   (kept across prestige)
  shards: number;             //                        (kept across prestige)
  skills: Record<string, number>;
  settings: { mute: boolean; reducedMotion: boolean };
  incomeRate: number;         // smoothed $/s from automation, for offline gains
}
```

- Saves are versioned; `save.ts` migrates old versions forward and falls back
  to a fresh game (keeping a backup key) if a save cannot be read.
- Damage on partly broken tiles is not saved; only dug cells and slab pools are.
- All persistence goes through `platform/storage.ts`:

```ts
interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}
```

  The web build backs it with `localStorage`. An Electron build can swap in a
  file or Steam Cloud store without touching game code.

## Electron readiness (out of scope to build, in scope to not block)

- `base: './'` in `vite.config.ts`: `dist/index.html` loads its assets by
  relative path, so it works from `file://` or a custom `app://` protocol.
- The sprite sheet is reachable as `#/sprites` as well as `/sprites`, because
  path routes do not exist under `file://`.
- No network requests, no CDN fonts, no analytics: the game is fully offline.
- Everything platform-specific goes behind `src/platform/` (storage now; later
  window/fullscreen, quit, achievements).
- The game adapts to any window size by itself (integer scale + letterbox), so
  an Electron window or Steam Deck resolution needs no special case.
- Saves are plain JSON strings, importable from the web version.

## Deploying to Vercel

Import the repo in Vercel. `vercel.json` sets the Vite preset, `npm run build`,
the `dist` output folder and the `/sprites` -> `/index.html` rewrite. No
environment variables, no serverless functions: it fits the Hobby plan.

## Testing

| Command | What it proves |
| --- | --- |
| `npm run typecheck` | Types |
| `npm test` | Pure logic: palette purity, sprite grids, font, rng, world, digging, balance |
| `npm run build` | Typecheck + production bundle |
| `npm run smoke` | Real mouse/keyboard in headless Chromium against the dev server |
| `npm run verify` | tests + build + smoke test against the production bundle |
| `npm run sprites:png` | Renders `/sprites` to `artifacts/sprites.png` for art review |
| `npm run shot -- ...` | Screenshot of any game state (see `scripts/shot.cjs`) |

`smoke` and the screenshot scripts need Playwright with Chromium installed
globally; they are development tools and are not part of the Vercel build.
The game exposes `window.__bb` (`game`, `input`, `display`) for these scripts
and for the browser console.
