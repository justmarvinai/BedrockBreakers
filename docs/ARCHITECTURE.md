# Architecture (v2.1)

TypeScript + Vite + a custom **WebGL2** renderer. No engine, no runtime
dependencies. The game is a static site: `npm run build` produces `dist/`,
which runs on Vercel's free tier today and inside an Electron window for
Steam later. The rendering pipeline itself is specified in
[RENDERING.md](RENDERING.md).

v2 keeps the prototype's foundations and replaces its presentation layer.

| Kept from the prototype | Rebuilt in milestone 1 |
| --- | --- |
| Fixed-timestep loop, latched input | Display: adaptive resolution instead of fixed 320x180 |
| Seeded world, tile HP, exposure rule, digging logic | Tile size 16, shaft 24 wide, chunked terrain |
| Pure-logic modules with unit tests | Rendering: WebGL2 frame graph instead of Canvas 2D |
| Screenshot and smoke-test tooling | Art: materials, autotile, authored sprites, free color, normal and emissive channels |
| Storage / platform separation, Vercel setup | Fonts, UI kit, layout system |

Until milestone 1 lands, the code in `src/` still follows the old rules
(Canvas 2D, 320x180, and `tests/palette.test.ts` enforcing the old palette).
Do not "fix" one side to match the other piecemeal; milestone 1 replaces
them together. **No code is written until the owner gives the go-ahead.**

## Target folder map

```
src/
  main.ts                 route switch: game, /art gallery, /fx lab
  config.ts               tile size, world size, layout metrics
  engine/                 game-agnostic
    display.ts            window -> pixel scale -> internal size
    loop.ts               60 Hz simulation, interpolated render
    input.ts              pointer, wheel, keys, bindings
    gl/                   the only code that talks to WebGL2
      device.ts           context, capabilities, extension fallbacks, context loss
      shader.ts           compile, link, uniform cache, dev hot reload
      target.ts           render targets (MRT, half-float with fallback)
      texture.ts, atlas.ts  uploads, atlas pages with matching channel layouts
      batch.ts            instanced sprite batch
      quad.ts             fullscreen passes
    tween.ts              easing and UI motion
    audio.ts              WebAudio synth voices, mixer, ambience layers
    rng.ts                seeded hash, noise, PRNG
  render/                 the frame graph (see RENDERING.md)
    frame.ts              pass order, targets, quality tiers
    passes/               backdrop, terrain, sprites, lights, resolve,
                          atmosphere, effects, bloom, final, ui
    lights.ts             light list, shadow budget
    particles.ts          CPU-simulated and stateless GPU particles
    dust.ts               GPU dust / smoke field
    shaders/*.glsl
  art/                    everything visual, generated on the CPU, then uploaded
    ramps.ts              all color ramps and biome color scripts
    materials/            procedural terrain recipes (color + height + emissive)
    autotile.ts           edge, corner and occlusion rules
    bake.ts               chunk baking into albedo / normal / emissive / occluder
    sprites/              authored sprites (grids + palette maps + height)
    fonts/                body and display font glyphs
    uikit.ts              frames, buttons, bars, icons
    overrides.ts          optional PNG replacements from public/art/
  game/                   rules and state (no DOM, no GPU, no audio)
    balance.ts            every tuning number
    world.ts, worldgen.ts, tiles.ts, biomes.ts
    digging.ts            pick hits
    support.ts            which rock is supported (the cave-in solver)
    collapse.ts           falling, shattering, rubble, impact, chains
    seismo.ts             magnitude, seismograph, quake state
    ores.ts, loot.ts      drops, rarity
    lift.ts, drills.ts, moles.ts, dynamite.ts, abilities.ts
    economy.ts, shop.ts, workshop.ts, perks.ts
    slabs.ts, heat.ts, lightSources.ts
    museum.ts, achievements.ts, contracts.ts, events.ts
    prestige.ts, tree.ts, offline.ts
    state.ts, save.ts     serialisable state, versioned saves
    bus.ts                typed event list (tileBroken, caveIn, sale, ...)
    sim.ts                step(state, input) with no rendering: used by
                          the game, the tests and the balance simulator
  view/                   turns state and events into draw data
    camera.ts, terrainView.ts, entityView.ts, fx.ts, juice.ts
  ui/
    layout.ts             anchors and docks for any internal size
    hud.ts, dock.ts, tabs/*, tooltip.ts, toasts.ts, menus/*
    strings.ts            every player-facing text
  platform/
    storage.ts            key-value saves (localStorage; file store later)
    host.ts               fullscreen, quit, achievements hooks (no-ops on web)
  debug/
    gallery.ts            the /art page
    fxlab.ts              the /fx page
    overlay.ts            render-target viewer, GPU timings
scripts/                  shot.cjs, smoke.cjs, sim.ts (balance)
tests/
```

## Rules of the codebase

1. `engine/` imports nothing from `game/`, `render/`, `view/`, `ui/` or `art/`.
2. **Only `engine/gl/` calls WebGL.** `render/` composes passes out of it.
   This is the seam where another backend (WebGPU) could be added.
3. `game/` never touches the DOM, GPU, audio or wall clock. It is driven by
   `sim.step()` and talks to the outside through `bus` events. This is what
   makes unit tests, the smoke test and the balance simulator possible.
4. `view/` and `ui/` read state and events; they never change game state
   except by sending commands (buy, dig, use ability).
5. `art/` produces plain pixel buffers on the CPU. It knows nothing about the
   GPU; `render/` uploads what it produces.
6. Colors live in `art/ramps.ts` and sprite palette maps; tuning numbers in
   `game/balance.ts`; layout metrics in `config.ts` and `ui/layout.ts`.
7. Every content item (upgrade, perk, blueprint, node, piece) is data with a
   stable string `id`. Saves store ids and levels, never array positions.
8. All player-facing text goes through `ui/strings.ts`.

## Display and resolution

```
byHeight = floor((windowHeight_devicePx + 40) / 360)   // 1080p -> 3, 1440p -> 4, 4K -> 6
byWidth  = floor(windowWidth_devicePx / 600)            // never let the view get narrower than 600
scale    = max(1, min(byHeight, byWidth))
internal = ceil(window_devicePx / scale)                // e.g. 640x360, 853x360, 640x400
```

- The internal resolution always covers the whole window: no letterboxing.
- The scale is a whole number of device pixels, so pixels are square and
  sharp at any OS scaling. A settings option overrides the automatic scale.
- World render targets are internal resolution; the canvas backing store is
  the window in device pixels; the final pass does the integer upscale.
- The UI is laid out by `ui/layout.ts` from the internal size: left rail and
  right dock at the edges, the 24-tile shaft centered between them, extra
  width going to the dock and rail.
- Tested sizes: 1280x720, 1366x768, 1920x1080, 1920x1200, 2560x1440,
  3440x1440, 3840x2160, 1280x800 (Steam Deck).

## Loop

Simulation runs at a fixed 60 Hz. Rendering runs every display frame and
interpolates the camera, particles and moving entities between the last two
simulation states, so 120 / 144 Hz monitors get smooth motion. The camera may
sit between art pixels; the final pass offsets by whole *device* pixels, so
nothing is resampled.

## Rendering in one paragraph

Art is generated on the CPU into albedo, normal, emissive and occluder
channels and uploaded as atlases and terrain chunks. Each frame, the world is
drawn into those channels at art resolution, light is accumulated (daylight
grid, shadow-casting point lights, emissive bounce), the scene is resolved in
HDR, atmosphere and unlit effects are added, then bloom, distortion and color
grade, and the result is scaled to the screen by a whole number. The UI is
drawn last and is never post-processed with the world. Details, formats,
quality tiers and the effect catalog: [RENDERING.md](RENDERING.md).

### Terrain chunks

The world is baked in chunks of 16x8 tiles. A tile breaking marks its chunk
and the neighbors it borders as dirty; dirty chunks are re-baked and
re-uploaded a few per frame at most. Cracks and hit flashes are sprites, so
hitting a tile never re-bakes anything. An LRU keeps only chunks near the
camera on the GPU.

### Light data from the game

`game/lightSources.ts` owns which light sources exist (as plain data);
`view/` turns them into the renderer's light list. The per-tile daylight grid
is recomputed on the CPU when tiles change and uploaded as a tiny texture.

## The cave-in solver

- `support.ts`: after any tile breaks, flood-fill rock connectivity upward
  from the solid ground below the deepest dug row. Anything not reached is
  unsupported. Casing and slabs are special cases (never fall; casing never
  supports). Cost is linear in the dug region; it runs at most once per tick
  and only when something broke.
- `support.ts` also answers "what falls if this tile goes?" for the hover
  preview and the stress view, with the same flood fill.
- `collapse.ts`: unsupported components tremble, then fall column by column
  with simple granular rules (straight down, then slide diagonally). Landing
  resolves shatter-or-rubble per tile and applies impact damage, which can
  break more supports: chains.
- Everything here is pure grid logic with thorough unit tests (it is the
  system most likely to have edge cases). The renderer only visualises it.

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
- WebGL2 is available in every Electron build on Windows, macOS and Linux.
- `platform/storage.ts`: localStorage on web, files or Steam Cloud later.
- `platform/host.ts`: `setFullscreen`, `quit`, `unlockAchievement`,
  `setRichPresence` as no-ops on web. Game code calls these; the Electron
  build implements them.
- The game owns its own pause, settings and quit menu, and reacts to window
  resize, focus loss and GPU context loss.

## Performance budget

60 fps on integrated graphics and Steam Deck at Medium quality; 144 fps on a
mid desktop GPU at High. Script time under 4 ms per frame. Caps by quality
tier are in RENDERING.md. Frame times are measured on real hardware; the
headless test environment renders in software and is only used for
correctness and screenshots.

## Testing and tools

| Command | What it proves |
| --- | --- |
| `npm test` | Pure logic: world, digging, support, collapse, economy, saves |
| `npm run build` | Typecheck + production bundle |
| `npm run smoke` | Real mouse and keyboard in headless Chromium, several window sizes, no GL errors |
| `npm run verify` | tests + build + smoke test on the production bundle |
| `npm run art:png` | Renders the `/art` gallery for review |
| `npm run shot -- ...` | Screenshot of any game state at any resolution, with a fixed clock |
| `npm run sim` | Headless balance run with a scripted player (from the balance milestone) |

(`art:png`, `sim` and the `/fx` lab arrive with their milestones; today the
prototype has `sprites:png`.) The page exposes `window.__bb` for these
scripts and the console.
