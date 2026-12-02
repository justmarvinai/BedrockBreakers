# Roadmap (v2.1)

The goal changed after the first play-test: from a small retro web game to a
release-quality desktop game for Steam with a unique mechanic, a modern look
and many hours of content. That is a larger project, so it is now eleven
milestones. **Work still stops after each one for a play-test.**

**Current state: every milestone of this plan is built, and update 1
(the owner's requests after milestone 11: a hidden dock, the swarm and
the Automation blueprints) is built and waiting for the owner's
play-test. Milestones 6-10 were played or moved on from; their open
questions kept their defaults. The twist gate after milestone 3 was treated
as passed when the owner started milestone 4 without redirecting
cave-ins.**

| # | Milestone | You get to judge | Status |
| - | --- | --- | --- |
| 0 | Prototype (old plan) | Basic digging, tooling | done, superseded |
| 1 | **Look:** renderer + art-direction slice | Does it look like a real game? Are the effects outstanding? | built; gate passed with the go-ahead for milestone 2 |
| 2 | Core loop | Ore, gems, lift, selling, first upgrades, saving | built |
| 3 | **Cave-ins** | Is the twist fun? | built; gate treated as passed |
| 4 | Shop and machines | Drills, moles, dynamite, abilities, 45 shop lines | built |
| 5 | Biomes I + slabs | Fossil Beds, Crystal Caves, slab bosses, Workshop | built |
| 6 | Biomes II | Magma, Ancient Ruins, Core | built |
| 7 | Meta | Levels and perks, museum, contracts, achievements, events | built |
| 8 | Tectonic Shift | Prestige, tree, Shift cards, offline, the Heart, Abyss | built |
| 9 | Juice and audio | Final effects pass, sound, music, ambience; the factory, the guided start | built |
| 10 | Game shell | Title, save slots, settings, tutorial, accessibility | built |
| 11 | Balance and content tuning | The 2-hour first run, the 45-minute rerun | built |
| Update 1 | The hidden dock and the swarm | A fullscreen mine; an army of drones with jobs; nearly hands-free play | **built, awaiting your play-test** |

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
plan in. **Built 2026-11-30.** The owner went on to milestone 5 without
comments; the open questions kept their defaults (DECISIONS.md).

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

Goal: every 100 m ends in a boss, and the first four biomes each have their
own ground, finds and light. **Built 2026-11-30; awaiting the owner's
play-test.**

- [x] Slab system: the last three rows of each biome are one wall-to-wall
      plate with a shared HP pool (150 rock tiles' worth), a boss bar with
      a white chip of what it just lost, and its rule in the bar. Falling
      rock hits it x3, dynamite x2; nothing below it can be dug until it
      breaks. Its cracks grow across the plate in five steps. The break:
      white-out, shock rings, chips along the whole width, light shafts
      through the breach, "HARDPAN BROKEN", cash, Plate Cores and a rare or
      better chest. Under the shaft the plate opens; the rest turns to
      rubble
- [x] Four slab rules: Hardpan (none: learn the bar and the roof drop),
      Granite Shelf (grows back after 3 s without a hit), Bone Plate (half
      damage from everything but falling rock), Mirror Plate (only cracks
      where a light falls on it; the lantern does not count). The three
      deep slabs are plain basalt plates until milestone 6
- [x] Plate Cores and the Workshop tab (it appears with the first core);
      seven pick tiers, Copper to Core, x3 pick power each, their own
      cursor, spark colors and passive (ore twice as fast, hits carrying
      into the next tile, double damage to slabs, crit flashes that light
      the rock, harder crits, a blast every 20th hit, falls twice as hard)
- [x] Topsoil caches and Stone geodes with four rarities (common, rare,
      epic, legendary): a beam of the rarity's color, sparkles, a jingle;
      caches pay cash (and from epic on Plate Cores), geodes burst into
      rare-ore gems. Geode Cracker (and its Lucky Crack at 25) is offered
- [x] Fossil Beds: layered sandstone of uneven strata, amber and gold;
      brittle rock (falls shatter it twice as often); fossils, a quarter of
      which come out whole by pick (more with Fossil Brush, half as many by
      fall, blast or machine), two sets
      (Sea Floor, Thunder Lizard), a Collection page in the Journal,
      duplicates sell. Fossil Brush (and Clean Cut at 25) is offered
- [x] Crystal Caves: faceted indigo rock, amethyst and sapphire, crystal
      clusters in cyan and magenta that light the cave (the nearest cast
      shadows) and shatter into gems; dark: almost no work light; the
      Mirror Plate glints where it is lit
- [x] A banner and a sting for each new biome, the color grade and light
      blending over the 20 rows around a border, ambience per biome
      (birds, drips, dry wind, crystal chimes)
- [x] Saves keep slabs, cores, blueprints, the collection and the biomes
      seen; older saves load (a plate that was never generated counts as
      broken)
- [x] Smoke test: the shaft is cut down onto the Hardpan, real clicks go
      into its pool and break it, the Workshop opens and the Copper Pick
      is built; the effects lab has a slabs and finds section

Changed from the plan: the Mirror Plate ignores the lantern (otherwise the
pick always hit where it shone and the rule did nothing); the slab payout is
0.4 of the pool, about ten minutes of income at the first slab. See
DECISIONS.md.

Measured: the first slab takes a bot 1.5-2.5 minutes; from the Granite
Shelf on, bots break slabs in seconds, because the economy still runs away
(now from about 150 m instead of 250 m). Left for the balance milestone,
with a question to the owner (USER_QUESTIONS, P1).

Not judged here: every new sound (slab hits, the break, chests, the biome
stings, the ambience) and motion in real time.

## Milestone 6 - Biomes II

Started with a first pass on the growth curves (USER_QUESTIONS P1): ore
value, slab payouts, cave-in bounties and flags now follow the ore's value
instead of tile HP, the open-ended lines have caps, Double Crit doubles
instead of squaring, and each biome has its own hardness step.

- [x] Magma: charcoal basalt with obsidian and ruby; animated lava that runs
      down, spreads along floors and sets into slag (steam in the lift's
      shaft), its light, heat haze over it and embers; the pick's heat with
      a gauge at the pointer (overheated, it stops until cooled); lava
      pockets; heavy rock that lands harder; the Basalt Cap, which vents heat
      into the pick and lets lava seep up as it cracks; Heat Shield (and
      Cool Head at 25) is offered, the Coolant Pump is a blueprint
- [x] Ancient Ruins: moss-teal stone with jade and sun gold; rooms of cut
      masonry with relic chests and rune stones, and arches whose keystone
      brings the whole arch down; wall torches and pulsing runes; two new
      collection sets (Lost Tablets, Royal Regalia); the Sealed Floor and
      its four rune locks
- [x] Core: plum rock with glowing veins, core ore and star diamond; rock
      that grows back into open cells; The Bedrock, which takes the rules
      of the five slabs above in turn and seals itself with rune locks at
      four fifths; the heartbeat; a banner about what lies under it
- [x] Sixteen Workshop blueprints in three groups (machines, abilities,
      comfort): Coolant Pump, Lantern Rig, Ore Scanner, Conveyor, Rubble
      Chute, Slab Bit, Second Cage; Flare, Pillar Charges, Auto-Overdrive,
      Auto-Mortar, Seismic Hammer; Seam Finder, Stress Lens, Sweeper Moles,
      Auto-Buyer. The Workshop is grouped like the shop; abilities on keys
      3, 4 and 5; the shop gets the Auto-Buyer's AUTO switch per group
- [x] More Plate Cores: the first cave-in of 30, 60 and 120 tiles in each
      biome from the Fossil Beds down, and relics; later picks cost more
- [x] Saves keep the deep cave-in records and the Auto-Buyer's groups
- [x] Smoke test: a lava pocket broken by a click, the pick held on basalt
      until it overheats, the Flare built in the Workshop's Abilities group
      and thrown with key 3; effects lab buttons for the new effects

Changed from the plan: arch stones break apart rather than falling as
pieces; the deep biomes get some work light back (they were near-black);
Fire Glass and Heart of the World wait for the museum; Fourth Contract waits
for contracts. See DECISIONS.md.

Measured (bots with machines, two seeds): 600 m in 29-62 minutes, 700 m in
39-71; slab fights 9-256 s, the Sealed Floor 2.5-3 minutes, The Bedrock
about 4. The deep biomes now take longer than the shallow ones. Still
faster than the 2-hour target for a human; final tuning in milestone 11.

Not judged here: every new sound and motion in real time (lava flow, the
haze, the heartbeat).

## Milestone 7 - Meta

- [x] XP, levels, perk choice screen (36 perks, rarities). As built: XP
      from every broken tile, at most one level-up a minute, three cards
      that deal in over the play area; "Later" keeps the choice behind a
      PERK button.
- [x] Museum tab and the surface museum building; 9 sets, 40 pieces. As
      built: the building stands in the surface backdrop and lights a niche
      per whole set (USER_QUESTIONS S4).
- [x] Contracts (3 slots), achievements (60) with trophies and toasts. As
      built: contracts pay a share of recent income; the Fourth Contract
      blueprint adds a slot.
- [x] Random events: Golden Vein, Tremor, Lost Cart, Gem Rain
- [x] Journal: statistics and records (pages: contracts, trophies,
      records, finds)
- [x] A balance pass for the meta layer with the bots (BALANCE.md; final
      pacing stays with milestone 11, S1)

## Milestone 8 - Tectonic Shift

- [x] Shift flow: preview of shards, confirmation, world reset, new seed.
      As built: a Tectonics tab from the Core (600 m) shows what a Shift
      gives, part by part; confirmed, the ground heaves, three Shift cards
      are dealt, and taking one makes the Shift (Back returns to the run).
- [x] Tectonic Tree UI (45 nodes, 4 keystones); Shift cards (12). As
      built: the tree is a constellation over the play area (a spine and
      three branches, a click takes a lit node); it opens by itself after a
      Shift. Cards stack; each is a gain and a cost.
- [x] Offline progress with a welcome-back panel (Night Shift opens at
      100 m; all 45 shop lines are offered now)
- [x] The Heart, credits, the Abyss. As built: the world is 1300 rows; the
      Heart lies in a chamber under The Bedrock, heals on every beat, and
      breaking it rolls the credits and opens the Abyss (588 m of rock that
      gets harder faster than richer)
- [x] Saves keep the legacy (shards, tree, cards, records), the run's world
      rules and the Heart; saves of 700 rows load into the deeper world
- [x] Smoke test: the Tectonics tab, a tree node and a whole Shift by real
      clicks; the welcome-back panel after two hours away; effects lab
      buttons for the new effects

Changed from the plan: "endless" Abyss means 588 m that nobody is meant to
reach the bottom of; "start with" nodes also hand their item over at once
when bought; the Shift is made when the card is taken, not on confirming.
See DECISIONS.md and USER_QUESTIONS.md (T1-T5).

Measured (bots, two seeds): the second run reaches the Core 2.4-3.1x faster
than the first; later runs snowball to a minute or two. The Heart is a
wall on the first runs and falls after 3-4 Shifts in a 10-13 minute fight
(the plan: 4-6 Shifts). Final tuning in milestone 11.

Not judged here: every new sound and motion in real time (the heave, the
Heart's beat and break, the credits' scroll).

## Milestone 9 - Juice and audio

First, the owner's four fixes (built): a far weaker screen shake that only
falling rock sets off; a camera the player moves (it comes down only to
keep the pick in view at the bottom edge; Home goes back); the hover box
always shown; the drill rig in a lane of its own beside the lift shaft.

- [x] Effects pass over every entry of the effect catalog (RENDERING.md
      section 6) and the reward table (GDD section 7). As built: every
      entry is built or says why not (the pick no longer shakes the view;
      a tile's dissolve and the sun shafts are not built); prices that can
      be paid shine now and then; a dock page slides into place.
- [x] Full sound set, mixing, ambience and music layers per biome. As
      built: music made in code, a mood per biome in three layers (pad,
      melody, pulse) that follow how busy the mine is; effects, music and
      ambience buses with their own volumes; a limiter and a soft clipper;
      a voice cap; `npm run audio:check` measures levels offline.
- [x] Hit-stop, zoom punches, screen flash, trails, number styles by size.
      As built: hit-stop, flash and trails were there; cash numbers now
      come in four sizes by how they compare with a usual sale, the huge
      one with a punch of the counter. The world never zooms (pixel art):
      the punches are in the interface.
- [ ] Performance pass on real hardware: integrated graphics and Steam Deck
      at Medium, a mid desktop GPU at High, with caps reached. Built here:
      the tools (F3 frame-time percentiles and GPU time, `?bench`) and a
      light cap per quality. **The measuring is the owner's:** the
      software renderer here says nothing about speed.

Added at the owner's request (built):

- [x] The factory: a tower of five floors on the surface (Smelter, Forge,
      Drone Bay, Assembly Line, Refinery), ingots from the ore the cage
      sells, a Factory tab; mining drones that dig at the front
- [x] A guided start: seven numbered prompts (four first steps and the
      first cave-in's three) with arrows into the world and at the
      interface, and a prompt for the Smelter at 30 m
- [x] Smoke test: builds the Smelter and the Forge through the Factory tab;
      unit tests for the factory, drones, the guided start and the camera

## Milestone 10 - Game shell

Built 2026-12-01; the owner moved on to milestone 11.

- [x] Title screen, three save slots, export / import, pause menu
- [x] Settings: graphics quality, pixel scale, UI scale, soft glow, volumes,
      shake and flash sliders, notation, key bindings (UI scale is the pixel
      size, see U1; distortion and the guided start can be turned off too)
- [x] Tooltip pass, onboarding pass, color-blind check of ores and rarities
      (keys named as bound; hints follow the guided start; rarity colors
      changed, ores differ by shape)
- [x] String table complete; `platform/host.ts` hooks in place
- [x] `docs/RELEASE_CHECKLIST.md` walked through (open items: pacing,
      real hardware, a 2-hour browser soak, keys for the dock)

## Milestone 11 - Balance and content tuning

Built 2026-12-01; the owner answered its questions (as recommended) and asked for update 1.

- [x] `npm run sim` with a scripted player; reports per run type
      (first run, runs after a Shift, idle share, strategies; players
      `player`, `bot`, `idle`, `digger`, `hands`)
- [x] Hit the targets in `docs/BALANCE.md` (measured in "Measured
      (milestone 11)"; the first run sits at the quick end of its range,
      as a person still learning will be slower than the model)
- [x] No dead minutes; no dominant strategy; cave-in guard rails hold
      (waits of 1-3 minutes remain, about 2 % of a first run)
- [x] Final numbers written back to the docs

## Update 1 - The hidden dock and the swarm (owner's requests after milestone 11)

Built 2026-12-01, waiting for the owner's play-test (`docs/PLAYTEST.md`).
Its questions (W1-W5) keep their defaults (the owner's answer, 2026-12-02).

- [x] Hide the dock (Tab or the drawer handle); the mine fills the screen
- [x] The swarm: up to 13 drones from the Drone Bay, each with a job
      (Miner, Sapper, Hauler, Breaker) set in the Factory tab
- [x] Hands-free helpers in the Workshop's new Automation group: Perk
      Picker, Pick Smith, Factory Foreman (with the Auto-Buyer)
- [x] Measured with the simulator: active play stays the fastest; nearly
      hands-free play goes on at about half its speed

## After that (not planned in detail)

Electron wrapper, Steamworks (achievements, cloud saves), store page assets,
trailer capture, localization, controller and Steam Deck verification.
