# Roadmap (v2.1)

The goal changed after the first play-test: from a small retro web game to a
release-quality desktop game for Steam with a unique mechanic, a modern look
and many hours of content. That is a larger project, so it is now eleven
milestones. **Work still stops after each one for a play-test.**

**Current state: milestone 4 (shop and machines) is built and waiting for
the owner's play-test. The twist gate after milestone 3 was treated as
passed when the owner started milestone 4 without redirecting cave-ins.**

| # | Milestone | You get to judge | Status |
| - | --- | --- | --- |
| 0 | Prototype (old plan) | Basic digging, tooling | done, superseded |
| 1 | **Look:** renderer + art-direction slice | Does it look like a real game? Are the effects outstanding? | built; gate passed with the go-ahead for milestone 2 |
| 2 | Core loop | Ore, gems, lift, selling, first upgrades, saving | built |
| 3 | **Cave-ins** | Is the twist fun? | built; gate treated as passed |
| 4 | Shop and machines | Drills, moles, dynamite, abilities, 45 shop lines | **built, awaiting your play-test** |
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
with lighting and effects that stand out. **Built 2026-11-30.** The owner
started milestone 2 without redirecting the look, which is taken as passing
the art gate (see `docs/DECISIONS.md`). Boxes left open are listed honestly
with where they go.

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

Not measured: frame rates on real hardware. The development environment
renders through a software GPU, so performance can only be judged on the
owner's machine (F3 shows frame time).

Deliverable: the game running in the new look, screenshots at several
resolutions, and both open style choices switchable in the Display tab
(smooth vs. banded light; pixel-grid vs. soft glow).
**Gate: you approve the direction or redirect it.**

## Milestone 2 - Core loop

Goal: the whole incremental loop in the hand: dig, find ore, collect, haul,
sell, buy, go deeper, and find it all still there tomorrow.
**Built 2026-11-30.**

- [x] Ores for Topsoil and Stone (coal, copper, iron, silver): clusters set
      into the rock, each with its own shape, glints that sparkle, glow on
      the rare ones; placed in veins, richer toward the bottom of a biome
- [x] The rules moved behind `Sim.step(input)`, which reports what happened
      as a list of events; `app/session.ts` only feeds input and reacts
- [x] Gem entities: burst out, bounce, settle, wait, fly to the cage with a
      glowing trail and halo; a light pulse in the ore's color; a pickup tone
      that climbs a scale while gems keep arriving
- [x] Lift: rope from the headframe's sheave, a two-layer cage that shows
      what it carries, a lamp that lights the shaft and casts shadows,
      squash on landing and loading, an arrow when it is out of view
- [x] Magnet around the parked cage, pointer sweep for the rest (and nothing
      is ever lost: stray gems tag themselves after a minute); trips when
      full or after 4 s; selling with a "+$" popup and a coin fountain
- [x] Money HUD with roll-up and a pulse; lift load gauge; number formatting
      (K, M, B, T, then scientific) with tests
- [x] Shop tab with 8 working lines (Pick Power, Reach, Swing Speed, Winch,
      Cage Size, Magnet Coil, Topsoil Ore, Stone Ore): unlock conditions,
      "now and next" tooltips, a gauge toward the price, hold to keep buying
- [x] Save / load: one slot in the browser, autosave every 10 s and whenever
      the page is hidden, a backup copy, a version number, settings included;
      "New game" in the Display tab
- [x] Depth flags every 25 m: banner, reward, the next one shown as a goal
- [x] **Pickaxe redesigned and animated** (owner's request): drawn from its
      geometry in ten swing angles; strike, pull out, swing back, settle,
      with a smear arc on the way down
- [x] String table (`ui/strings.ts`): all player-facing text in one file,
      with a test that every character exists in the font
- [x] Developer keys moved behind `?debug`; the Shop preview is gone
- [x] Effects lab: buttons for every new effect and sound
- [x] Unit tests for the simulation (64 in total); the smoke test now plays
      the loop with real input: ore, sale, purchases, save, reload, reset

Not judged here: **how it sounds.** The new sounds (pickup scale, sale, buy,
denied, flag, lift) are synthesised and were never heard: the development
environment has no audio output. They need the owner's ear.

Not measured: frame rates (software GPU), and pacing with a human hand. A
headless bot that digs without pause reaches the first upgrade in 10-15 s
and 100 m in 4-5 minutes; see `docs/BALANCE.md`.

Known simplifications, on purpose: one save slot (three slots, export and
import come with the game shell in milestone 10); no offline progress yet
(milestone 8); deeper biomes borrow Stone's ore until they are built.

## Milestone 3 - Cave-ins (the twist)

Goal: rock has weight. Cut a block loose and it comes down, and doing that
well is clearly better than digging everything by hand.
**Built 2026-11-30; awaiting the owner's verdict.**

- [x] `game/support.ts`: which rock is held up (connected to solid ground,
      or standing on rubble; walls hold nothing), "what falls if this tile
      goes", and every keystone at once for the stress view; tests, including
      one that checks the fast keystone search against the slow exact answer
- [x] `game/collapse.ts`: unsupported rock trembles for half a second, lets
      go, falls as bodies, hits what it lands on, then shatters (its ore is
      freed on the spot) or stays as rubble; cave-ins in quick succession
      form a chain; tests
- [x] Rubble: soft (30 % HP), keeps its ore, drops when undermined, slides
      off ledges a couple of times and then stays put; it never enters the
      two lift columns, so the cage's shaft stays clear
- [x] Hover preview: the tile under the pointer shows an outline around
      everything its removal would bring down, with the tile count and a
      keystone marker. Stress view (hold Shift): rock that hangs on one tile
      is yellow, the tiles it hangs on are red
- [x] Presentation: the mass shivers and sheds grit, falls as one piece of
      the real terrain with speed streaks, lands with chips, a dust curtain,
      a shock ring, shake and hit-stop by size, then crumbles to rubble row
      by row; rumble and crash sounds
- [x] Magnitude call-out with the payout; seismograph on the rail (needle
      trace and charge); a full seismograph starts a 10 s Quake (ore worth
      double, the mine cracks by itself)
- [x] A cave-in pays on the spot for the rock it brings down (added during
      the build: see DECISIONS.md)
- [x] Six Gravity shop lines on their own shop page, unlocked by the first
      cave-in: Collapse Power, Loose Ground, Dividend, Aftershock, Long
      Echo, Stress Sense
- [x] Journal tab with cave-in records (count, strongest, largest, longest
      chain, rock brought down, shattered, quakes) and mine statistics
- [x] World generation: soft seams (sand in Topsoil, shale below) every
      9-16 m, the first always wall to wall at 8 m; more ore in the five rows
      above a seam, so the block a seam cut brings down is the rich one
- [x] Four-prompt tutorial for the first cave-in, with arrows on the seam;
      it follows what the player does and never takes control
- [x] Save format 2 (the ground itself, run-length encoded); saves from
      before cave-ins still load
- [x] Smoke test digs a seam with real mouse input and brings a block down;
      effects lab has buttons for cave-ins, chains and a quake

Not judged here: **sound** (rumble, crash, chain and quake sounds were never
heard) and **feel**: the half second of trembling, the fall speed, the shake
and the hit-stop were tuned on still frames and a slow software renderer.

Not measured: frame rate during a large cave-in on real hardware. The
design avoids re-baking terrain while rock falls (see RENDERING.md), but
that is a design argument, not a measurement.

Left for later milestones, on purpose: machines that cause cave-ins (4),
slabs that take triple damage from falling rock (5), natural caves and
arches (5-6), milestone extras of the Gravity lines (4), achievements (7).

**Gate: is this fun? Adjust or replace before going wider.** Treated as
passed (DECISIONS.md, 2026-11-30).

## Milestone 4 - Shop and machines

Goal: the mine starts working for you, and the shop becomes deep enough to
plan in. **Built 2026-11-30; awaiting the owner's play-test.**

- [x] Dock with tabs (Shop, Crew, Journal, gear); full shop UI: nine group
      icons (dark until something opens, a mark for new lines, a dot when
      something is affordable), bulk buy (x1, x10, x100, Max), NEW marks,
      a track to each line's milestone, tooltips with the next extra, a
      note under the cash counter when lines open
- [x] All 45 shop lines in the data; 39 offered, six wait for the systems
      they act on (geodes, fossils, heat, levels, offline, contracts). One
      milestone extra per offered line: 33 extras, with a banner and a
      fanfare when reached
- [x] Drill rig: the first level of Drill Power installs an animated rig
      at the bottom of the lift shaft (spinning bit, cables, lamp, grit);
      the cage parks on it; Bit Width widens it to four columns; Overdrive
      (x5) on key 2 with a cooldown
- [x] Moles: up to eight animated helpers with helmet lamps that climb
      walls, cut galleries along seams, carry gems to the cage (Sacks) and
      go after ore (Nose); a Crew tab shows what each one is doing
- [x] Dynamite: charges over time, key 1 or the button aims and throws;
      sticks fall or get planted, sputter, blink and blast through buried
      rock: HDR flash, shock ring, a light that rises with the smoke so
      shadows move, scorch that fades; ability bar with hotkeys, charges,
      cooldowns and a FREE mark
- [x] Machines cut blocks loose: a mole finds the keystone of the block its
      gallery undermines, plants a charge on it, gets clear and pops it
- [x] Crits (number, flash, shock ring, short freeze), splinters, Spark
      Strike, luck; lift, gravity and geology extras (Express Sale, Deep
      Magnet, Bonus Trip, bigger cages, Splash, Jackpot, Crack Supports,
      Rich Veins, Fall Numbers ...)
- [x] Saves keep charges, trips, gallery rows and seen lines; older saves
      load
- [x] Smoke test buys in bulk, opens groups and tabs, lets the rig bore and
      a mole come out, throws dynamite with key 1, aims with the button and
      cancels with a right-click; effects lab has a machines section

Changed from the plan: machines arrive through shop lines instead of
Workshop blueprints, and two runaway terms (the chain bonus, the energy of
very long falls) got caps. See DECISIONS.md.

Measured: an optimal bot reaches 250 m in 13-15 minutes with or without
machines, and then the economy runs away (the Core in 14-17 minutes); it
did that already with milestone 3's lines. Left for milestone 11, with
slabs as gates in milestone 5 (BALANCE.md, USER_QUESTIONS M1).

Not judged here: every new **sound** (above all the drill's running grind),
and **motion**: moles walking and climbing, the bit spinning, a blast in
real time. Not measured: frame time with eight moles and a blast on real
hardware.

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
