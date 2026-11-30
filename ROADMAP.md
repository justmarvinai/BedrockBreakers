# Roadmap (v2.1)

The goal changed after the first play-test: from a small retro web game to a
release-quality desktop game for Steam with a unique mechanic, a modern look
and many hours of content. That is a larger project, so it is now eleven
milestones. **Work still stops after each one for a play-test.**

**Current state: milestone 1 is built and waiting for the owner's play-test
and verdict on the look (the art gate). Milestone 2 does not start until the
owner says so.**

| # | Milestone | You get to judge | Status |
| - | --- | --- | --- |
| 0 | Prototype (old plan) | Basic digging, tooling | done, superseded |
| 1 | **Look:** renderer + art-direction slice | Does it look like a real game? Are the effects outstanding? | **built, awaiting your verdict (art gate)** |
| 2 | Core loop | Ore, gems, lift, selling, first upgrades, saving | next, after the gate |
| 3 | **Cave-ins** | Is the twist fun? | |
| 4 | Shop and machines | Drills, moles, dynamite, abilities, 45 shop lines | |
| 5 | Biomes I + slabs | Fossil Beds, Crystal Caves, slab bosses, Workshop | |
| 6 | Biomes II | Magma, Ancient Ruins, Core | |
| 7 | Meta | Levels and perks, museum, contracts, achievements, events | |
| 8 | Tectonic Shift | Prestige, tree, Shift cards, offline, the Heart, Abyss | |
| 9 | Juice and audio | Final effects pass, sound, ambience | |
| 10 | Game shell | Title, save slots, settings, tutorial, accessibility | |
| 11 | Balance and content tuning | The 2-hour first run, the 45-minute rerun | |

Two gates decide whether the plan holds:

- **After milestone 1:** the look. Nothing else is built until you approve it.
- **After milestone 3:** the twist. If cave-ins are not fun in the hand, we
  change the mechanic before building 45 upgrades around it.

Juice is not left to milestone 9. Every milestone ships its features with
their effects and sounds; milestone 9 is the consistency and excess pass.

How a milestone is closed: every box ticked, `npm run verify` passes, the art
gallery was rendered and reviewed after the last art change, docs match the
code (`CHANGELOG.md`, this file, `docs/PLAYTEST.md`), committed and pushed.
Then stop.

---

## Milestone 0 - Prototype (done)

320x180, Endesga 32, 8 px tiles: palette, sprite system, `/sprites`, tile
world, camera, click-to-break, depth meter. Play-tested and judged too simple
and too dated. Its engine foundations, logic, tests and tooling carry over;
its presentation is replaced. See `docs/DECISIONS.md`.

## Milestone 1 - Look (renderer and art-direction slice)

Goal: one screen you would believe is a paid game, in a window of any size,
with lighting and effects that stand out. **Built 2026-11-30; awaiting the
owner's verdict.** Boxes left open are listed honestly with where they go.

Renderer (`docs/RENDERING.md`)

- [x] WebGL2 device layer: capabilities, half-float fallback, context-loss
      recovery (tested), explanation page when WebGL2 is missing
- [x] Adaptive display: whole-number pixel scale from the window, fills the
      window; tested at 720p, 768p, 1080p, 1440p, 4K, 21:9 and 16:10
- [x] 60 Hz simulation with interpolated rendering, smooth camera
- [x] Frame graph: albedo / normal / emissive+occluder targets, instanced
      sprite batch, terrain chunk pass
- [x] Lighting: daylight grid, work light in dug-out space, point lights with
      soft shadows, normal response, emissive bounce; smooth and banded styles
- [x] HDR resolve, bloom, distortion (shock rings), color grade, vignette,
      flash, chromatic split, shake
- [x] Particles: simulated lit chips, stateless GPU sparks, embers and motes
- [x] Dust and smoke field, with the particle fallback for Low / Medium
- [x] Quality tiers Low to Ultra with automatic selection
- [x] `/fx` effects lab; debug overlay (F3) and render-target viewer (F4)
- [ ] GPU timings in the overlay (it shows frame time and draw counts; true
      GPU timer queries move to the performance pass, milestone 9)
- [ ] Light shafts down the open shaft (moved to milestone 5, with biome ambience)

Art (`docs/ART_GUIDE.md`)

- [x] World at 16 px tiles, 24 wide; chunked terrain baking and upload,
      partial re-bake around a broken tile
- [x] Color ramps and color scripts for Topsoil and Stone
- [x] Procedural materials with color and height: soil, rock, their back
      walls, rubble (emissive channel is wired; first used by ore in milestone 2)
- [x] Autotile edges: eroded outline, bevelled rims, contact shadows, corners
- [x] Damage: 4 crack stages, chips in the tile's colors, sparks, light flash
- [ ] Hit squash on the struck tile (replaced for now by the light flash and
      sparks; revisit with ore in milestone 2)
- [x] Surface: dithered sky, sun, clouds, three parallax hill layers, grass
      and flowers, the headframe with its lamp, shaft casing
- [x] Fonts with lower case: one hand-drawn face plus derived bold and
      display faces, each with an outlined variant
- [x] UI kit: panel, inset, tooltip, slot, buttons (idle, hover, pressed,
      disabled, selected), tabs, bar; 13 icons
- [x] `/art` gallery with every channel and a movable test light; `npm run art:png`

Game

- [x] Layout system: left rail, shaft, right dock at every tested size
- [x] Digging carried over with its effects; lantern at the pointer; depth
      gauge on the rail
- [x] First sound effects (dig, crumble, click, blast) with a mute key (M)
- [x] Old Canvas 2D presentation, palette test and 8 px assets removed;
      unit tests and smoke test rewritten (including "no WebGL errors")

Still temporary: the test keys `[` `]` `-` `=` (pick power and reach) stay
until the shop exists; the Shop tab is a non-functional preview.

Not measured: frame rates on real hardware. The development environment
renders through a software GPU, so performance can only be judged on the
owner's machine (F3 shows frame time).

Deliverable: the game running in the new look, screenshots at several
resolutions, and both open style choices switchable in the Display tab
(smooth vs. banded light; pixel-grid vs. soft glow).
**Gate: you approve the direction or redirect it.**

## Milestone 2 - Core loop

- [ ] Ores for Topsoil and Stone (authored clusters, sparkle, glow), veins
- [ ] Event bus; `sim.step()` separated from rendering
- [ ] Gem entities: bounce, settle, glowing trails, a light pulse in the ore's
      color, pickup sound that rises in pitch
- [ ] Lift: headframe, cage in the center shaft, lamp, squash, off-screen arrow
- [ ] Magnet and pointer sweep; trips; selling with popups and a coin fountain
- [ ] Money HUD with roll-up; number formatting with tests
- [ ] First shop tab with 8 lines (pick, reach, lift); tooltips
- [ ] Save / load (one slot for now), autosave, versioning
- [ ] Depth flags every 25 m

## Milestone 3 - Cave-ins (the twist)

- [ ] `support.ts`: supported / unsupported, "what falls if" queries, tests
- [ ] `collapse.ts`: tremble, fall, shatter-or-rubble, impact, chains, tests
- [ ] Rubble material with pouring; lift column stays clear
- [ ] Hover preview of what will fall; stress view (Shift)
- [ ] Cave-in presentation: trembling warning, motion streaks, impact shock
      ring, dust curtain through the tunnels, shake by magnitude, rumble
- [ ] Magnitude readout, seismograph on the rail, Quake state
- [ ] Gravity shop lines (6); cave-in records in the journal
- [ ] World generation that invites it: soft seams, overhang-friendly veins
- [ ] Four-step tutorial prompt for the first pillar
- [ ] Smoke test covers a scripted cave-in

**Gate: is this fun? Adjust or replace before going wider.**

## Milestone 4 - Shop and machines

- [ ] Dock with tabs; full shop UI: categories, milestones, bulk buy, "new" marks
- [ ] All 45 shop lines wired, with milestone extras
- [ ] Drills (animated rig under the lift), Overdrive
- [ ] Moles: animated helpers, galleries, later carrying and sniffing
- [ ] Dynamite: charge, throw, fuse, blast (HDR flash, shock ring, moving
      shadows, scorch decal); ability bar with hotkeys and cooldowns
- [ ] Machines cut blocks loose: automatic cave-ins
- [ ] Crits, splinters, luck

## Milestone 5 - Biomes I and slabs

- [ ] Slab system: pooled HP, boss bar, per-slab rule, break sequence, payout
- [ ] Plate Cores and the Workshop tab; pick tiers with new cursors and effects
- [ ] Topsoil caches and Stone geodes; chest and geode rarities
- [ ] Fossil Beds: art, shale behavior, fossils as collectibles
- [ ] Crystal Caves: art, no daylight, colored crystal lights with shadows,
      shimmer, lantern line, Mirror Plate
- [ ] Biome banner, color grade and ambience per biome

## Milestone 6 - Biomes II

- [ ] Magma: art, animated lava, heat haze, embers, heat meter, lava pockets,
      Basalt Cap, coolant
- [ ] Ancient Ruins: art, built structures and arches, rune stones, relics
- [ ] Core: art, regrowing rock, The Bedrock in phases
- [ ] Remaining Workshop blueprints (scanner, mortar, pillar charges, hammer...)

## Milestone 7 - Meta

- [ ] XP, levels, perk choice screen (36 perks, rarities)
- [ ] Museum tab and the surface museum building; 9 sets, 40 pieces
- [ ] Contracts (3 slots), achievements (60) with trophies and toasts
- [ ] Random events: Golden Vein, Tremor, Lost Cart, Gem Rain
- [ ] Journal: statistics and records

## Milestone 8 - Tectonic Shift

- [ ] Shift flow: preview of shards, confirmation, world reset, new seed
- [ ] Tectonic Tree UI (45 nodes, 4 keystones); Shift cards (12)
- [ ] Offline progress with a welcome-back panel
- [ ] The Heart, credits, the Abyss

## Milestone 9 - Juice and audio

- [ ] Effects pass over every entry of the effect catalog (RENDERING.md
      section 6) and the reward table (GDD section 7)
- [ ] Full sound set, mixing, ambience and music layers per biome
- [ ] Hit-stop, zoom punches, screen flash, trails, number styles by size
- [ ] Performance pass on real hardware: integrated graphics and Steam Deck
      at Medium, a mid desktop GPU at High, with caps reached

## Milestone 10 - Game shell

- [ ] Title screen, three save slots, export / import, pause menu
- [ ] Settings: graphics quality, pixel scale, UI scale, soft glow, volumes,
      shake and flash sliders, notation, key bindings
- [ ] Tooltip pass, onboarding pass, color-blind check of ores and rarities
- [ ] String table complete; `platform/host.ts` hooks in place
- [ ] `docs/RELEASE_CHECKLIST.md` walked through

## Milestone 11 - Balance and content tuning

- [ ] `npm run sim` with a scripted player; reports per run type
- [ ] Hit the targets in `docs/BALANCE.md`
- [ ] No dead minutes; no dominant strategy; cave-in guard rails hold
- [ ] Final numbers written back to the docs

## After that (not planned in detail)

Electron wrapper, Steamworks (achievements, cloud saves), store page assets,
trailer capture, localization, controller and Steam Deck verification.
