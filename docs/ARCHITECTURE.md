# Architecture (v2)

TypeScript + Vite + Canvas 2D, no engine, no runtime dependencies. The game
is a static site: `npm run build` produces `dist/`, which runs on Vercel's
free tier today and inside an Electron window for Steam later.

v2 keeps the prototype's foundations and replaces its presentation layer.

| Kept from the prototype | Rebuilt in milestone 1 |
| --- | --- |
| Fixed-timestep loop, latched input | Display: adaptive resolution instead of fixed 320x180 |
| Seeded world, tile HP, exposure rule, digging logic | Tile size 16, shaft 24 wide, chunked terrain |
| Pure-logic modules with unit tests | Rendering: layers, lighting, glow, particles |
| Screenshot and smoke-test tooling | Art: materials, autotile, authored sprites with free color |
| Storage / platform separation, Vercel setup | Fonts, UI kit, layout system |

Until milestone 1 lands, the code in `src/` still follows the old rules (and
`tests/palette.test.ts` still enforces the old palette). Do not "fix" one
side to match the other piecemeal; milestone 1 replaces them together.

## Target folder map

```
src/
  main.ts                 route switch: game, /art gallery
  config.ts               tile size, world size, layout metrics
  engine/                 game-agnostic
    display.ts            window -> pixel scale -> internal size; present()
    loop.ts               60 Hz simulation, interpolated render
    input.ts              pointer, wheel, keys, bindings
    gfx.ts                pixel-aligned drawing, nine-slice, text
    layers.ts             offscreen layer stack and compositing
    lighting.ts           light grid -> smooth light map
    glow.ts               emissive buffer -> blur -> additive
    particles.ts          pooled particles
    tween.ts              easing and UI motion
    audio.ts              WebAudio synth voices, mixer, music layers
    rng.ts                seeded hash, noise, PRNG
  art/
    ramps.ts              all color ramps and biome color scripts
    materials/            procedural terrain recipes per biome
    autotile.ts           edge, corner and occlusion rules
    bake.ts               chunk baking and cache
    sprites/              authored sprites (grids + palette maps)
    fonts/                body and display font glyphs
    uikit.ts              frames, buttons, bars, icons
    overrides.ts          optional PNG replacements from public/art/
  game/                   rules and state (no DOM, no canvas)
    balance.ts            every tuning number
    world.ts, worldgen.ts, tiles.ts, biomes.ts
    digging.ts            pick hits
    support.ts            which rock is supported (the cave-in solver)
    collapse.ts           falling, shattering, rubble, impact, chains
    seismo.ts             magnitude, seismograph, quake state
    ores.ts, loot.ts      drops, rarity
    lift.ts, drills.ts, moles.ts, dynamite.ts, abilities.ts
    economy.ts, shop.ts, workshop.ts, perks.ts
    slabs.ts, heat.ts, light.ts (logic side of light sources)
    museum.ts, achievements.ts, contracts.ts, events.ts
    prestige.ts, tree.ts, offline.ts
    state.ts, save.ts     serialisable state, versioned saves
    bus.ts                typed event list (tileBroken, caveIn, sale, ...)
    sim.ts                step(state, input) with no rendering: used by
                          the game, the tests and the balance simulator
  view/                   everything that draws the game
    camera.ts, terrainView.ts, entityView.ts, fx.ts, juice.ts
  ui/
    layout.ts             anchors and docks for any internal size
    hud.ts, dock.ts, tabs/*, tooltip.ts, toasts.ts, menus/*
  platform/
    storage.ts            key-value saves (localStorage; file store later)
    host.ts               fullscreen, quit, achievements hooks (no-ops on web)
  debug/
    gallery.ts            the /art page
scripts/                  shot.cjs, smoke.cjs, sim.ts (balance)
tests/
```

## Rules of the codebase

1. `engine/` imports nothing from `game/`, `view/`, `ui/` or `art/`.
2. `game/` never touches the DOM, canvas, audio or wall clock. It is driven
   by `sim.step()` and talks to the outside through `bus` events. This is what
   makes unit tests, the smoke test and the balance simulator possible.
3. `view/` and `ui/` read state and events; they never change game state
   except by sending commands (buy, dig, use ability).
4. Colors live in `art/ramps.ts` and sprite palette maps; tuning numbers in
   `game/balance.ts`; layout metrics in `config.ts` and `ui/layout.ts`.
5. Every content item (upgrade, perk, blueprint, node, piece) is data with a
   stable string `id`. Saves store ids and levels, never array positions.
6. All user-facing text goes through one string table (`ui/strings.ts`), so
   localization is possible later.

## Display and resolution

```
byHeight = floor((windowHeight_devicePx + 40) / 360)   // 1080p -> 3, 1440p -> 4, 4K -> 6
byWidth  = floor(windowWidth_devicePx / 600)            // never let the view get narrower than 600
scale    = max(1, min(byHeight, byWidth))
internal = ceil(window_devicePx / scale)                // e.g. 640x360, 853x360, 640x400
```

- The internal buffer always covers the whole window: no letterboxing.
- The scale is a whole number of device pixels, so pixels are square and
  sharp at any OS scaling. A settings option overrides the automatic scale.
- The UI is laid out by `ui/layout.ts` from the internal size: left rail and
  right dock dock to the edges, the 24-tile shaft is centered between them,
  and extra width goes to the dock and rail.
- Tested sizes: 1280x720, 1366x768, 1920x1080, 1920x1200, 2560x1440,
  3440x1440, 3840x2160, 1280x800 (Steam Deck).

## Loop

Simulation runs at a fixed 60 Hz. Rendering runs every display frame and
interpolates the camera, particles and moving entities between the last two
simulation states, so 120 / 144 Hz monitors get smooth motion. The camera may
sit between art pixels; it is rounded to *device* pixels when the layers are
composited, so nothing is ever resampled.

## Frame composition

All layers are offscreen canvases at internal resolution.

| # | Layer | Content |
| - | --- | --- |
| 1 | Backdrop | Sky and parallax (surface), biome back wall with parallax |
| 2 | Terrain | Cached chunk canvases: baked material + autotile edges |
| 3 | World | Cracks, ores' sparkle, lift, machines, moles, gems, rubble motion |
| 4 | Particles | Dust, chips, sparks (normal blending) |
| 5 | Light map | Per-tile light grid, bilinear-smoothed, multiplied over 1-4 |
| 6 | Glow | Emissive sprites and bright particles, blurred, added |
| 7 | Post | Biome color grade, vignette, flash, shake offset |
| 8 | UI | HUD, dock, tooltips, toasts, menus, cursor |

Shake, zoom punches and hit-stop apply to layers 1-7 only.

### Terrain chunks

The world is baked in chunks of 16x8 tiles into cached canvases. A tile
breaking marks its chunk and the neighbors it borders as dirty; dirty chunks
re-bake at most a few per frame. Cracks and hit flashes are drawn on the
World layer, so hitting a tile never re-bakes anything. An LRU cache keeps
only chunks near the camera.

### Lighting

A light value per tile: daylight flood-filled down through open cells
(fading with depth and distance from open space) plus emitters (lantern,
lift lamp, ore, crystals, lava) with falloff. The grid for the visible area
(about 42x25 cells) is written to a tiny canvas, scaled up with bilinear
filtering and multiplied over the scene. Recomputed when tiles or lights
change, a few times per second at most.

## The cave-in solver

- `support.ts`: after any tile breaks, flood-fill rock connectivity upward
  from the solid ground below the deepest dug row. Anything not reached is
  unsupported. Casing and slabs are handled as special cases (never fall;
  casing never supports). Cost is linear in the dug region; it runs at most
  once per tick and only when something broke.
- `support.ts` also answers "what falls if this tile goes?" for the hover
  preview and the stress view, with the same flood fill.
- `collapse.ts`: unsupported components tremble, then fall column by column
  with simple granular rules (straight down, then slide diagonally). Landing
  resolves shatter-or-rubble per tile and applies impact damage, which can
  break more supports: chains.
- Everything here is pure grid logic with thorough unit tests (it is the
  system most likely to have edge cases).

## State and saving

One plain serialisable `GameState`. Saves are versioned JSON with forward
migrations, written through `platform/storage.ts` every 10 s and on hide /
quit, with a rolling backup. Three slots plus export / import as text.

Persisted per run: seed, dug bitset, rubble cells, slab pools, cash, shop
levels, blueprints, perks, XP, contracts. Persisted forever: museum,
trophies, shards, tree, Shift cards, statistics, settings.

## Platform layer (Electron / Steam readiness)

Out of scope to build, in scope not to block:

- Relative asset URLs (`base: './'`); hash routes for debug pages.
- No network requests, no CDN assets; fully offline.
- `platform/storage.ts`: localStorage on web, files or Steam Cloud later.
- `platform/host.ts`: `setFullscreen`, `quit`, `unlockAchievement`,
  `setRichPresence` as no-ops on web. Game code calls these; the Electron
  build implements them.
- The game owns its own pause, settings and quit menu, and reacts to window
  resize and focus loss.

## Performance budget

60 fps on integrated graphics at 1080p; no frame over 8 ms of script at
1440p on a mid desktop. Caps: 1 500 particles, 400 gem entities, 6 chunk
re-bakes per frame. The smoke test records frame cost so regressions show up.

## Testing and tools

| Command | What it proves |
| --- | --- |
| `npm test` | Pure logic: world, digging, support, collapse, economy, saves |
| `npm run build` | Typecheck + production bundle |
| `npm run smoke` | Real mouse and keyboard in headless Chromium, several window sizes |
| `npm run verify` | tests + build + smoke test on the production bundle |
| `npm run art:png` | Renders the `/art` gallery for review |
| `npm run shot -- ...` | Screenshot of any game state at any resolution |
| `npm run sim` | Headless balance run with a scripted player (from the balance milestone) |

The page exposes `window.__bb` for these scripts and the console.
