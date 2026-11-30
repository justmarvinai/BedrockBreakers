# Roadmap

Seven milestones. **Work stops after each one for a play-test.** Nothing from
a later milestone is started early, apart from data structures that would be
expensive to change later.

Status: `[x]` done, `[~]` in progress, `[ ]` not started.

| # | Milestone | Status |
| - | --- | --- |
| 1 | Foundation: palette, sprites, `/sprites`, tile world, camera, digging, depth meter | **done, awaiting play-test** |
| 2 | Ore drops, particle physics, elevator, money, selling | next |
| 3 | Upgrade panel, drills, moles, dynamite, number formatting, save/load | |
| 4 | All 7 biomes with their mechanics and slab bosses | |
| 5 | Juice pass | |
| 6 | Museum, prestige and skill tree, offline progress | |
| 7 | Balancing pass | |

How a milestone is closed:

1. Every box in its list is ticked.
2. `npm run verify` passes (unit tests, production build, real-input smoke test).
3. `npm run sprites:png` was reviewed after the last art change.
4. `CHANGELOG.md`, this file and `docs/PLAYTEST.md` are updated.
5. Committed and pushed. Then stop and wait for feedback.

---

## Milestone 1 - Foundation

- [x] Vite + TypeScript project, strict mode, no runtime dependencies
- [x] `palette.ts`: Endesga 32 as hex constants, named indices
- [x] Sprite system: string grids in `sprites.ts`, rasterised and cached
- [x] Bitmap font defined in code, with outline / shadow / scale options
- [x] 320x180 buffer, integer scaling in device pixels, nearest-neighbor
- [x] Fixed-timestep loop (60 Hz), latched input
- [x] `/sprites` debug page: every sprite at 4x, tiled patches, overlays on
      backgrounds, scenes drawn by the real renderer, font, UI, palette ramps
- [x] `npm run sprites:png` and `npm run shot` render to PNG for review
- [x] Tile world: 32 x 700, seeded generation, Topsoil and Stone art
- [x] 3-4 hashed variants per tile type, shared 3-stage cracks, edge outlines
- [x] Click / hold to dig, exposure rule, radius with falloff
- [x] Camera: follows the dig front, pans sideways, wheel free look
- [x] Depth meter with biome segments and slab gaps
- [x] Darkness as a palette-ramp dither below the dig front
- [x] Panel frame, stats, a button with hover and pressed states
- [x] Unit tests, smoke test, Vercel config
- [x] Planning docs, `USER_QUESTIONS.md`

Temporary in M1 (removed in M3): the `[` `]` `-` `=` dev keys and the
NEW WORLD button. Biomes 3-7 borrow Stone art until M4.

## Milestone 2 - Ore, particles, elevator, money

- [ ] Ore tiles (2 per biome; Topsoil and Stone art now), vein generation
- [ ] Event list: systems react to "tile hit / tile broken" instead of being called directly
- [ ] Gem particles: gravity, bounce on tiles, settle, sparkle
- [ ] Debris particles in the broken tile's own colors (basic version; polish in M5)
- [ ] Headframe on the surface, center shaft, bucket sprite with squash frames
- [ ] Bucket descends through the dug center columns, lamp at the bottom
- [ ] Magnet: gems inside the radius fly to the bucket; pointer sweep collects the rest
- [ ] Bucket trip: full or idle -> up -> sell -> down; off-screen indicator
- [ ] Money counter in the HUD, "+$12" popup on sale
- [ ] Particle cap and auto-collect for anything left far above the screen
- [ ] Tests: ore generation, particle settle, elevator state machine, selling
- [ ] `/sprites` updated and reviewed

## Milestone 3 - Upgrades, automation, save

- [ ] `format.ts`: 1.2K, 3.4M, ... 1.0e15, with tests
- [ ] Panel tabs: Upgrades / Museum / Prestige (last two locked placeholders)
- [ ] Scrollable upgrade list: icon, name, level, cost, hover and pressed states, hold to buy, x1 / x10 / MAX
- [ ] Upgrades: pick power, click radius, elevator speed, capacity, magnet, ore value per biome, lantern (locked)
- [ ] Drills under the bucket (auto DPS down the shaft)
- [ ] Moles: 6x5 sprites, 2-frame wiggle, tunnel sideways
- [ ] Dynamite: charge bar, throw, fuse, area damage
- [ ] Upgrade unlock conditions and "new" markers
- [ ] `state.ts` + `save.ts`: versioned save, autosave every 10 s and on hide, load on boot
- [ ] `platform/storage.ts` abstraction
- [ ] Remove dev keys; add a `?debug` overlay instead
- [ ] Tests: cost curve, purchase, save round-trip, migration

## Milestone 4 - Biomes and slabs

- [ ] Art for Fossil Beds, Crystal Caves, Magma, Ancient Ruins, Core: tiles, back walls, ores
- [ ] Slab tiles, shared HP pool, boss bar, payout, biome unlock
- [ ] Topsoil caches, Stone geodes
- [ ] Fossils and relics as collectible drops (stored for the M6 museum)
- [ ] Crystal Caves: ambient darkness, lantern light, glowing crystals, lantern upgrade
- [ ] Magma: heat meter, lava pockets, overheat
- [ ] Ruins: rune stone chain reactions
- [ ] Core: regrowth
- [ ] Depth meter: slab state, hover labels
- [ ] Tests per mechanic

## Milestone 5 - Juice

- [ ] Screen shake scaled to impact (world view only, whole pixels)
- [ ] Hit-stop on slab breaks
- [ ] Debris polish: counts, spin, lifetime by tile hardness
- [ ] Floating number popups with stacking and color by size
- [ ] Bucket squash and stretch, rope sway
- [ ] Biome transition banner
- [ ] Slab break sequence: flash, fanfare, payout count-up
- [ ] Depth meter animation, money counter roll-up
- [ ] Synthesized sound effects and mute (if Q18 = yes)
- [ ] Reduced-motion setting
- [ ] Better area-of-effect preview for large click radii

## Milestone 6 - Museum, prestige, offline

- [ ] Museum tab: set pages, piece sprites, completion bonuses
- [ ] Tectonic Shift: confirmation, reset, Core Shards
- [ ] Skill tree UI and effects
- [ ] Offline progress with "welcome back" panel, 8 h cap
- [ ] Settings: mute, reduced motion, export / import save, hard reset
- [ ] Statistics page
- [ ] Tests: prestige reset keeps the right things, offline math, save migration

## Milestone 7 - Balance

- [ ] `scripts/sim.ts` headless simulator with a scripted player
- [ ] Tune to: Core in 2-3 h on the first run, about 45 min after the first prestige
- [ ] No dead zones: something affordable at least every minute
- [ ] Final numbers written back to `docs/BALANCE.md`
- [ ] Performance check: 60 fps with the particle cap reached

## After milestone 7 (not planned in detail)

- Electron wrapper and Steam build (see ARCHITECTURE.md, "Electron readiness")
- Achievements, a title screen, more museum sets, post-Core content
