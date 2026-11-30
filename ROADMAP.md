# Roadmap (v2.1)

The goal changed after the first play-test: from a small retro web game to a
release-quality desktop game for Steam with a unique mechanic, a modern look
and many hours of content. That is a larger project, so it is now eleven
milestones. **Work still stops after each one for a play-test.**

**Current state: planning is complete and all questions are answered
(2026-11-30). No milestone starts until the owner says "go".**

| # | Milestone | You get to judge | Status |
| - | --- | --- | --- |
| 0 | Prototype (old plan) | Basic digging, tooling | done, superseded |
| 1 | **Look:** renderer + art-direction slice | Does it look like a real game? Are the effects outstanding? | **next, waiting for go-ahead** |
| 2 | Core loop | Ore, gems, lift, selling, first upgrades, saving | |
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
with lighting and effects that stand out. This is the largest milestone: it
contains the renderer everything else is drawn with.

Renderer (`docs/RENDERING.md`)

- [ ] WebGL2 device layer: capabilities, fallbacks, context-loss recovery,
      explanation page when WebGL2 is missing
- [ ] Adaptive display: whole-number pixel scale from the window, fills the
      window; tested at 720p, 1080p, 1440p, 4K, 21:9 and 16:10
- [ ] 60 Hz simulation with interpolated rendering, smooth camera
- [ ] Frame graph: albedo / normal / emissive / occluder targets, instanced
      sprite batch, terrain chunk pass
- [ ] Lighting: daylight grid, point lights with soft shadows, normal
      response, emissive bounce; smooth and banded styles switchable
- [ ] HDR resolve, bloom, distortion, color grade, vignette, flash, shake
- [ ] Particles: simulated chips and stateless GPU sparks / dust motes
- [ ] Dust and smoke field (with the particle fallback for Low / Medium)
- [ ] Quality tiers Low to Ultra with automatic selection
- [ ] Debug overlay (targets, GPU timings), `/fx` effects lab

Art (`docs/ART_GUIDE.md`)

- [ ] World at 16 px tiles, 24 wide; chunked terrain baking and upload
- [ ] Color ramps and color scripts for Topsoil and Stone
- [ ] Procedural materials with color, height and emissive: soil, rock,
      their back walls, rubble
- [ ] Autotile edges: crust, raised rims, occlusion, corners
- [ ] Damage: 4 crack stages, hit squash, chips in the tile's colors
- [ ] Surface: parallax sky, hills, grass, headframe as a set piece
- [ ] Two bitmap fonts with lower case; outlined variants
- [ ] UI kit: frames, buttons (4 states), tabs, bars, tooltip, first 12 icons
- [ ] `/art` gallery with every channel and a movable test light; `npm run art:png`

Game

- [ ] Layout system: left rail, shaft, right dock at every tested size
- [ ] Digging carried over with its effects (light flash, sparks, chips,
      dust, shake); lantern at the pointer; depth gauge on the rail
- [ ] First sound effects (dig, break) with a mute key
- [ ] Old Canvas 2D presentation, palette test and 8 px assets removed;
      unit tests and smoke test updated (including "no GL errors")

Deliverable: the game running in the new look, a set of screenshots at
1080p, 1440p and ultrawide, and side-by-side shots for the two open style
choices (smooth vs. banded light; pixel-grid vs. soft glow).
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
