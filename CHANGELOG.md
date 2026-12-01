# Changelog

All notable changes to BEDROCK Breakers. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
One entry per milestone; work in progress goes under "Unreleased".

## [Unreleased]

Nothing yet: the owner's play-test of update 1 comes first.

## [0.13.0] - 2026-12-01 - Update 1: The hidden dock and the swarm

The owner's requests after milestone 11: the panel can be put away for a
fullscreen mine, and an army of automation makes the game playable nearly
hands-free.

### Added

- **Hide the panel:** Tab (rebindable) or the drawer handle on the dock's
  edge slides the dock out to the right; the mine fills the screen with
  the shaft in the middle. The handle waits at the edge (a blinking dot
  when the dock has news) and brings it back; the choice is kept.
- **The swarm:** the Drone Bay makes a drone every two levels, up to
  thirteen, and every drone has a job, set in the Factory tab with a - and
  a +: Miners dig, Sappers strike the keystone that holds the most rock so
  the mine comes down, Haulers send loose gems to the cage, Breakers ram
  the slab the dig has reached (its rune locks first; never the Heart).
  Each job has its own stripe and tool, hit effect and sound; a drone with
  nothing of its job to do digs.
- **Automation** in the Workshop: a fifth group with the Auto-Buyer (moved
  from Comfort), the **Perk Picker** (takes a level-up's rarest card after
  8 s), the **Pick Smith** (builds the next pick when the cores are there)
  and the **Factory Foreman** (spends the ingots on the floors).
- `npm run sim` measures nearly hands-free play (the `afk` player: a look
  every 10-15 minutes, the automation set up) next to the idle share.

### Fixed

- The trophy texts said "+1 %"; trophies give +3 % since milestone 11.
- The pick blueprints said "x3 pick power"; every tier is x2 since
  milestone 11. Both texts now read their number from the data.
- The trophy toast no longer covers the guided start's plate.

### Measured

The pacing of milestone 11 holds (the Core after 101 minutes, credits
after 7.5 hours); nearly hands-free, the mine goes on at about half the
active speed. Details in docs/BALANCE.md, "Measured (update 1)".

## [0.12.0] - 2026-12-01 - Milestone 11: Balance and content tuning

A headless simulator plays the game with scripted players, and the
numbers were set with it: a first run of 1.5-2 hours, a second run of
about 50 minutes, the Heart after four to eight Shifts (about six) and
the credits after about seven and a half hours.

### Added

- **`npm run sim`**: the game logic, headless, on eight seeds at once, with
  scripted players: `player` (a model of an attentive person: stretches of
  digging and pauses, time to aim, a look at the shop now and then), `bot`
  (the upper bound), `idle` (machines only), and `digger` and `hands`,
  which look for a dominant strategy. It writes `artifacts/sim/report.md`:
  minutes to each depth and in each biome beside the targets, slab fights,
  cash by source, ore by what broke it, the rhythm of purchases, every run
  of a campaign with the Shifts until the Heart and the hours to the
  credits, the idle share, and with `--beyond` the hours until the tree,
  the trophies and the museum are whole.

### Changed

- **The machines work with the pick's technology.** The rig, the moles,
  dynamite and falling rock do a share of the pick's damage a second (its
  power, tier, swing speed and crits): the rig 30 % at its first level,
  moles 15 %, a stick of dynamite 1.5 seconds of it, falling rock 12 % a
  row; their lines raise the share. The shop says so ("43 % of your
  pick"). The machines alone now get about half as far as your hands, and
  falls and machines break two thirds of the ore.
- **The first run is longer and steadier:** tile HP starts at 6 (was 3);
  the biomes' hardness steps are 1, 3.5, 41.7, 50.6, 12.45, 1.46, 1.34,
  and each comes in over the first 20 m of its biome instead of right
  under the slab; pick tiers are x2 each (were x3); slab pools are 100
  rock tiles (were 150) and rune locks 5 soil tiles (were 12); levels need
  `600 x 1.1^N` XP (were `400 x 1.135^N`).
- **The runs after a Shift:** Core Shards are 8 + 2 a slab (were 10 + 4);
  the Tectonic Tree's plain gains are halved and its x2 nodes are x1.4;
  trophies give +3 % each (were +1 %); the Heart's pool is 12 x The
  Bedrock's (was 200, which held out for about twenty Shifts).
- **Master of Collapse** counts the cave-ins of every run (a run brings
  down about a hundred); the legacy keeps the count.
- Version 0.12.0.

### Measured

See docs/BALANCE.md, "Measured (milestone 11)".

## [0.11.0] - 2026-12-01 - Milestone 10: The game shell

A title screen, save slots, a pause menu and a settings screen; the
release checklist walked through.

### Added

- **The title screen** over your own mine: the slot played last waits
  behind it, its surface across the middle of the screen, the shaft in the
  middle and the logo (BEDROCK in carved stone, BREAKERS in gold) in the
  sky. Continue, New Game, Load Game, Settings, Credits (over the darkened
  mine, without the Heart's lines until you have broken it), and Quit in
  the desktop build. Leaving it, the shaft slides back between the panels.
- **Three save slots** with what each holds (depth, biome, cash, Shifts,
  time played, when it was saved). Export a slot to a file and import one
  back (a file that is not a save is refused); erase a slot. An existing
  save simply is slot 1.
- **A pause menu** on Escape or the gear in the dock: Resume, Settings,
  Save game, Exit to title. The mine waits under it, or keeps working if
  you say so.
- **Settings** in four pages, kept for every slot: graphics (quality,
  pixel size, light, glow, screen shake and flashes as sliders, distortion
  on or off, fullscreen, and the view's size, quality in use and frame
  time), audio (a master volume and the three mixes as sliders), game
  (numbers as letters, scientific or engineering; pause in menus; the
  guided start on or off, and start over) and controls (every key can be
  rebound; Default keys).
- **Red buttons** for what cannot be undone, always behind a question.

### Changed

- Every tip and hint names the key as bound (the abilities, the view, the
  stress view, mute).
- The first-time hints follow the guided start's switch; the stress view's
  hint goes for good once you have used it.
- **Rarity colors:** rare and epic looked the same to deuteranopes; they
  now differ in lightness too (checked for protan, deutan and tritan
  vision; ores already differ by shape).
- The dock's gear opens the pause menu; the old Display page is gone (its
  controls are in Settings).
- URL options such as `?q=high` hold for that visit only and are never
  written into your settings.

### Fixed

- A damaged save file stopped the game from starting (found by a new fuzz
  test); it is now refused and its slot says it cannot be read.

### Technical

- `platform/host.ts`: fullscreen, quit, files (export and import),
  achievements (each stable id as it is earned) and rich presence, in one
  place; the desktop build replaces it.
- Tests: settings, key binding, slots, export and import, notation, the
  whole string table, the version; random play saves and loads to the same
  file, and damaged files never crash. The smoke test drives the title,
  the pause menu, the settings and the slots (with a real download and file
  chooser), and checks a browser without WebGL2 and one without float
  render targets.

## [0.10.0] - 2026-12-01 - Milestone 9: Juice and audio, the factory

The owner's fixes first, then a factory on the surface, a guided start,
music, the mix, and tools for measuring speed on real hardware.

### Changed (the owner's fixes)

- **Screen shake** is far weaker and only comes from rock coming down (a
  cave-in landing, a quake, an arch, a blast, the Seismic Hammer); the
  pick's own hits never shake the view. At most 2.5 art pixels at Full,
  Half by default. The seismograph's needle shows the ground moving
  without moving the view.
- **The camera is the player's:** wheel, arrow keys or W/S, Page Up/Down,
  and Home back to the dig front. It no longer follows every dug row; it
  only comes down when the pick digs at the bottom edge of the view. A
  hint names Home when the dig front is far away.
- **The hover box** is always shown over the tile under the pointer, dim
  where the pick would not strike.
- **The drill rig bores a lane of its own** beside the lift shaft: the cage
  no longer rides through the rig. A reamer on the rig cuts the cage's way
  down beside it as it goes, so the cage still follows the rig down. Bit
  Width widens the lane away from the lift; falling rock never slides into
  either way down.

### Added

- **The factory:** a tower on the surface beside the headframe, built
  floor by floor into the sky (the view can rise to see it), run from a
  new Factory tab. From 30 m a **Smelter** ($250) melts the ore the cage
  sells into **ingots** (the sale pays as before; better ore is worth more
  ingots); ingots build and upgrade the **Forge** (pick power), the
  **Drone Bay** (from 60 m), the **Assembly Line** (from 120 m: every
  machine) and the **Refinery** (from 200 m: sale price), 25 levels each.
  Each floor is a room in cross-section with its own machine at work: a
  furnace, a power hammer, charging pads, a belt with robot arms, a coin
  press; a conveyor carries ore from the headframe, the stack smokes, the
  beacon blinks, ingots pile up. Scaffolding marks the next floor.
- **Mining drones** from the Drone Bay (one, then one more every five
  levels, five at most) fly down to the dig front, pick an exposed tile
  (ore first), hover beside it and drill it; what they free flies to the
  cage, and what they undermine comes down. Each lights its work with a
  small lamp.
- **A guided start:** seven numbered prompts that watch what the player
  does (dig, sweep up gems, the cage sells, spend it in the shop, then
  the first cave-in's three), with arrows into the world and at interface
  controls; at 30 m a prompt points at the Factory and the Smelter.
  Saves from before begin after the first steps.
- **Music** made in code: a mood per biome (key, scale, tempo, chords,
  timbres) in three layers, a pad always, a melody with an echo once the
  mine is busy, a pulse when it is loud (a quake, a boss, cave-ins).
- **The mix:** effects, music and ambience on their own volumes (Off to
  100 % in the settings), a limiter and a soft clipper on the master (a
  pile-up of effects measured -2.4 dBFS at its peak), at most 40 sounds
  at once.
- **Numbers by size:** cash numbers are drawn by how they compare with a
  usual sale, from a small quick trickle to a huge one that drops in white
  on a dark plate and punches the cash counter (the first sale of a run is
  one).
- **Interface juice:** a shine sweeps now and then over every price that
  can be paid; a dock page slides up into place when its tab opens.
- **Performance tools:** the F3 overlay shows the last five seconds' frame
  times (mean, p95, worst), the GPU's time per frame where the browser
  offers a timer, and the lights drawn. `?bench` runs a 30-second stress
  scene and reports frame-time percentiles (and the GPU's) on screen and as
  JSON: the way to measure the targets on real hardware. A cap on point
  lights per frame by quality. `npm run audio:check` renders the music and
  a pile-up of effects offline through the game's mix and fails at full
  scale.
- **Sounds:** an ingot's pour (a hiss and a clink), a floor going up
  (rivets and a rising chord), the drones' buzz, the Forge's distant clank.

## [0.9.0] - 2026-12-01 - Milestone 8: Tectonic Shift

Prestige, the Heart, the Abyss and offline progress.

### Added

- **The Tectonic Shift:** once a run reaches the Core (600 m), a
  **Tectonics** tab shows the Core Shards a Shift would give, part by part
  (a base, four per slab broken, the square root of the run's cash in
  trillions, the Heart). Confirmed, the ground heaves and three **Shift
  cards** are dealt; taking one ends the run and starts a new one in a new
  world. Back returns to the run as it was. Shards, the tree, the cards,
  the museum, trophies and lifetime records stay; everything else goes.
- **The Tectonic Tree:** 45 nodes in a constellation over the play area,
  a spine (Gravity) and three branches (Force, Fortune, Machines), 340
  shards in all. Each line ends in a keystone: **Plate Tectonics** (big
  cave-ins bring up Plate Cores), **Breaker** (every 100th pick hit is a
  free Seismic Hammer), **Mother Lode** (one giant vein of rare ore per
  biome), **Clockwork** (machines keep a quarter of their levels through a
  Shift). "Start with" nodes hand a pick, dynamite, the rig, a mole, Stress
  Sense or seed money to every run, and at once when bought. The tree opens
  by itself after a Shift.
- **Twelve Shift cards**, each a gain and a cost, for every world after:
  Brittle World, Heavy World, Rich Seams, Narrow Shaft (a 22-tile shaft),
  Restless Ground (a Tremor every two minutes), Deep Roots, Glass Core,
  Lantern Dark, Long Slabs, Fossil Flood, Twin Veins, Quiet Earth. They
  stack.
- **The Heart** under The Bedrock: a heart of rock in a chamber of its own,
  one pool two hundred times The Bedrock's, falling rock x3 and dynamite x2. It
  heals on every beat, much more when left alone; its light swells with
  each beat. It never falls. A boss bar with the beat on it.
- **Breaking the Heart:** the brightest moment of the game, a payout,
  Plate Cores, a legendary chest, 25 more shards at the next Shift, the
  **credits** (skippable), and **the Abyss** below: cold blue rock with
  veins of light, harder by half again every 100 m on top of the usual,
  richer by x12, with its own color script and a band on the depth gauge.
  Worlds made afterwards have no Heart.
- **Offline progress:** a welcome-back panel says how long you were away
  and what the mine earned: half the recent income rate (Night Shift and
  Night Owl raise it to all of it), for at most 8 hours.
- **Night Shift** is offered from 100 m: all 45 shop lines are in now.
- The Tectonics tab also lists the cards taken and records of all runs
  (deepest, cash of all runs, fastest run to the Core).
- Effects and sounds for the Heart (hits, its chamber opening, the break,
  the beat), the Shift (the heave, the white-out, the card), tree nodes,
  slab fragments, Breaker and the welcome back; an effects lab section.
- Debug: `J` stops at the Heart's chamber, then goes 100 m at a time.

### Changed

- The world is 1300 rows: the Heart's chamber from 700 m, the Abyss from
  712 m. Saves of 700 rows load into it.
- The support solver knows anchors (the Heart's tiles hold by themselves);
  a pooled tile (slab or Heart) never takes damage of its own.

## [0.8.0] - 2026-12-01 - Milestone 7: Meta

Levels and perks, the museum, contracts, achievements and random events.

### Added

- **Miner levels and perks:** every broken tile gives XP (harder and deeper
  rock more). A level-up bursts at the pointer, then three perk cards deal
  in over the play area: 36 perks in four families (Striker, Engineer,
  Gravity, Fortune), each card in a rarity that adds 1, 2, 3 or 5 points;
  a perk taken again grows. "Later" keeps the choice behind a PERK button.
  At most one level-up a minute. The level and its bar sit under the depth.
- **The museum:** nine sets, forty pieces, each with its own icon and a
  line of text, and a bonus for every whole set. New sets: Topsoil
  Oddities (caches), Miner's Kit (geodes), Crystal Garden (crystal
  clusters), Fire Glass (lava pockets), Heart of the World (star diamond).
  A Museum tab shows every case; on the surface a museum stands beside the
  headframe, its door lit once there is a piece and a niche lit per set.
- **Contracts** from 25 m: three slots (four with the new **Fourth
  Contract** blueprint) of goals made for where the mine is: deliver ore,
  reach a depth, bring down a big cave-in, break tiles without the pick,
  open finds. They pay a share of recent income, now and then a Plate Core
  or a minute's buff (Frenzy, Gold Rush, Quick Lift, Heavy Fall). Listed
  under the cage; the Journal swaps them.
- **Sixty achievements** in seven groups, each with a trophy that adds 1 %
  to a stat, a toast when earned, and a Trophies page with progress and
  hidden secrets.
- **Random events** every few minutes: the **Golden Vein** (gold seams
  that pay ten times over if broken within 20 s), **Gem Rain**, the **Lost
  Cart** (click it for a chest) and the **Tremor** (damaged rock gives
  way).
- **The Journal** has four pages: contracts, trophies, records (now with
  the level, time played, best sale and best cave-in payout) and finds.
- **Field Notes** and **Contract Board** are offered (44 of 45 lines).
- Effects and sounds for all of it; the effects lab has a section for each.

### Changed

- The interface draws the perk cards, toasts and tooltips over the
  floating numbers and banners. Over the ability bar and the cards the
  pointer is an arrow.

### Fixed

- Finisher no longer passes an endless blow into the tile behind or
  beside it: a slab next to a finished tile used to lose its whole pool.
- A blast never treats slab plate as a keystone.

## [0.7.0] - 2026-12-01 - Milestone 6: Biomes II

The last three biomes, their bosses, and the rest of the Workshop.

### Added

- **Magma (400-500 m):** charcoal basalt, obsidian and ruby. Every swing
  heats the pick; a gauge beside the pointer fills, and at full heat the
  pick stops until it has cooled (falling rock and machines never
  overheat). **Lava pockets** pour molten lava that runs down, spreads a
  few cells along the floor and sets into slag; it glows, lights the cave,
  makes the air above it waver and sheds embers. Magma rock is heavy: it
  lands harder. **The Basalt Cap** vents heat into the pick that strikes it
  and lets lava seep up as it cracks.
- **Ancient Ruins (500-600 m):** moss-teal stone, jade and sun gold. Rooms
  of cut masonry beside the shaft hold **relic chests** (a piece of the
  Royal Regalia, cash and a Plate Core) and **rune stones** (a tablet of
  the Lost Tablets); torches burn on their walls once they are opened.
  **Arches** hold up the rock: break the keystone and the whole arch comes
  down, and with it whatever it held. **The Sealed Floor** takes nothing
  until its four rune locks are broken.
- **Core (600-700 m):** plum rock with glowing veins, core ore and star
  diamond; open cells **grow shut again** after a while (rock that grows
  back over nothing caves in); a heartbeat you feel in the light. **The
  Bedrock** takes the rule of each slab above in turn, one per fifth of its
  HP, and at the last one seals itself with rune locks. What lies under it
  comes with milestone 8.
- **Sixteen Workshop blueprints:** Coolant Pump, Lantern Rig, Ore Scanner,
  Conveyor, Rubble Chute, Slab Bit and Second Cage (a twin cage on the same
  rope); Flare (key 3), Pillar Charges (key 4), Auto-Overdrive, Auto-Mortar
  and the Seismic Hammer (key 5); Seam Finder, Stress Lens, Sweeper Moles
  and the Auto-Buyer (an AUTO switch per shop group). The Workshop shows
  four groups like the shop.
- **More Plate Cores:** the first cave-in of 30, 60 and 120 tiles in each
  biome from the Fossil Beds down drops one, and every relic does.
- **Heat Shield** (and Cool Head at 25) is offered: 42 of 45 shop lines.
- Sounds: lava, steam, overheating, arches, runes, relics, rune locks,
  regrowth, The Bedrock's phases, the heartbeat, flares, pillar charges,
  the hammer, the mortar, the chute; ambience for the Magma and the Ruins.
  The effects lab has a section for all of it. Developer key `J` (with
  `?debug`): dig down to the next slab, or break the one below.

### Changed

- **A first balance pass** on the growth curves: cave-in bounties, slab
  payouts and depth flags follow ore value rather than tile HP; the lines
  that fed themselves have caps; Double Crit doubles instead of squaring;
  each biome has its own hardness step. Bots now take about an hour to
  reach the Core instead of eight minutes to 400 m.
- Pick tiers cost 3, 3, 5, 6, 7, 8 and 9 Plate Cores (the deep biomes pay
  more cores).
- The deep biomes keep some work light, and the Crystal Caves stay the
  darkest place in the mine.
- The Journal's collection shows four sets, and counts runes, relics and
  arches. Saves also keep the deep cave-in records and the Auto-Buyer's
  groups. Saves of 0.3 to 0.6 still load.

## [0.6.0] - 2026-11-30 - Milestone 5: Biomes I and slabs

Every 100 m ends in a boss.

### Added

- **Slabs.** The last three rows of every biome are one plate with a shared
  HP pool and a boss bar. Rock dropped on it hits three times as hard,
  dynamite twice. Nothing below it can be dug until it breaks. Cracks spread
  across the whole plate as it loses HP. Breaking it is the loudest moment
  of a biome: white-out, shock rings, chips along its whole width, light
  through the breach, a payout, Plate Cores and a chest.
- **Four slab rules:** the Hardpan (none), the Granite Shelf (grows back
  when left alone for 3 s), the Bone Plate (armored: half damage from all
  but falling rock) and the Mirror Plate (only cracks where a light falls on
  it, and the lantern does not count: the lift lamp, crystals, machines,
  blasts and crit flashes do; it glints where it can be hurt).
- **Plate Cores and the Workshop.** Slabs and the best chests drop Plate
  Cores; the Workshop tab builds seven pick tiers from Copper to Core, each
  x3 pick power with its own cursor, spark colors and passive.
- **Finds** in four rarities: caches in Topsoil (cash, Plate Cores from
  epic on), geodes in Stone (rare-ore gems), fossils in the Fossil Beds
  (two sets to collect, a Collection page in the Journal) and crystal
  clusters in the Crystal Caves (light sources that shatter into gems).
  A beam in the rarity's color, sparkles and a jingle for each.
- **The Fossil Beds and the Crystal Caves** with their own rock, ores
  (amber, gold, amethyst, sapphire), back walls and light: brittle layered
  sandstone; dark faceted indigo lit by cyan and magenta crystals.
- **Biome banners and stings,** the color grade and light blending across
  biome borders, an ambience per biome.
- **Two more shop lines:** Geode Cracker (Lucky Crack at 25) and Fossil
  Brush (Clean Cut at 25); 41 of 45 lines are offered.
- Sounds: slab hits, armor and unlit deflections, the slab's horn, the
  break, chests and geodes by rarity, crystals, fossils, Plate Cores, the
  anvil, biome stings, ambience. Effects lab: a slabs, finds and biomes
  section. Developer key `C` (with `?debug`): one Plate Core.

### Changed

- Banners queue instead of replacing each other, and they, the shout and
  the arrow to the cage make room for the boss bar.
- The Crystal Caves keep a little more work light and ambient: with almost
  none, a warm lantern on their blue-black rock showed nothing.
- The Hardpan is cemented, layered ground with pebbles instead of cracked
  clay: the cracks of the fight have to read on it.
- Saves also keep slabs, Plate Cores, blueprints, the collection and the
  biomes seen. Saves of 0.3 to 0.5 still load.

## [0.5.0] - 2026-11-30 - Milestone 4: Shop and machines

The mine starts working for you.

### Added

- **The full shop.** 45 lines in nine groups (Pick, Lift, Drills, Crew,
  Explosives, Gravity, Geology, Biome kit, Ledger); 39 are offered now, six
  wait for systems of later milestones. A bar of group icons, bulk buying
  (x1, x10, x100, Max), NEW marks, a track to each line's milestone, and a
  note under the cash counter when something opens.
- **33 milestone extras**, one per offered line, each with a banner and a
  fanfare: Spark Strike, Full Swing, Momentum, Crackle, Double Crit, Chain
  Splinter, Triple Find, Express Sale, three bigger cages, Deep Magnet,
  Bonus Trip, Instant Unload, Spark Bit, Second Bit, Hot Cables, Sharp
  Claws, Leap, Collector, Vein Follow, Burning Ground, Aftermath, Free
  Throw, Pillar Breaker, Splash, Self-Sweep, Jackpot, Crack Supports, Echo
  Charge, Fall Numbers, Rich Veins, Bright Lantern.
- **Crits, splinters and luck**, with numbers, flashes and a short freeze
  on a crit.
- **The drill rig.** Installed by the first level of Drill Power (25 m), it
  bores the lift shaft by itself with a spinning bit; the cage parks on it.
  Bit Width makes it four columns wide. **Overdrive** (key 2) runs it five
  times as fast for a few seconds.
- **Moles** (from 50 m): little helpers with helmet lamps that climb walls,
  cut galleries along the seams, find the keystone, plant a charge, get
  clear and bring the block down: cave-ins without you. With Sacks they
  carry gems to the cage, with Nose they go after ore. Never hurt, only
  dazed.
- **Dynamite** (from 75 m): charges over time; key 1 throws at the pointer,
  the button aims first. It blasts through buried rock, with a white flash,
  a shock ring, a rising light that moves the shadows, smoke and scorch.
- **Ability bar** at the bottom of the play area with hotkeys, charges and
  cooldowns. **Crew tab** with the rig, every mole's job and the charges.
  The Journal counts crits, lucky finds, blasts and galleries.
- Sounds: crit, lucky find, splinter, milestone fanfare, shop chime, the
  drill's running grind, Overdrive, mole scratches, ticks, pops and boing,
  throw, fuse hiss, charge ready, Deep Magnet. Effects lab: a machines
  section.

### Changed

- The shop's two pages became nine groups; settings moved behind a gear tab.
- The chain bonus counts at most six links (x3.0), and a fall counts at
  most 16 rows for its impact: with machines feeding cave-ins, both ran
  away.
- Saves also keep dynamite charges, trips, the moles' gallery rows and the
  shop lines already seen. Saves of 0.3 and 0.4 still load.
- The lift sells where the cage is (Express Sale), and the arrow to a cage
  below the view sits above the ability bar.

## [0.4.0] - 2026-11-30 - Milestone 3: Cave-ins

Rock has weight now. This is the game's own idea, and the second gate.

### Added

- **Support.** A rock tile stays up only while a chain of rock connects it
  to solid ground (or it stands on rubble). The shaft walls hold nothing.
- **Cave-ins.** Rock that loses its support trembles for half a second and
  comes down. Each piece hits what it lands on, then shatters (ore is freed
  at once, worth 25 % more) or stays as rubble. A longer drop shatters more.
- **Rubble:** 30 % of the rock's HP, with its ore still inside. It drops
  when undermined, spills off ledges, and never enters the lift's shaft.
- **Payout and magnitude.** A cave-in pays on the spot for the rock it
  brings down and is rated on a Richter-style scale ("MAGNITUDE 3.4").
- **Chains.** A cave-in within 2 s of the last one counts as a chain and
  pays 20 % more per link. An indicator shows how long the window is open.
- **Seismograph and Quake.** Every cave-in charges the seismograph on the
  rail. When it is full, the mine quakes for 10 s: ore is worth double and
  exposed rock cracks by itself.
- **Seeing it coming.** Hovering a tile outlines everything its removal
  would bring down. Hold Shift for the stress view of the whole screen.
- **Soft seams** in the ground (sand, shale): thin weak layers that are the
  natural place to cut, with richer ore right above them.
- **Six Gravity upgrades** on a second shop page: Collapse Power, Loose
  Ground, Dividend, Aftershock, Long Echo, Stress Sense.
- **Journal tab** with cave-in records and mine statistics.
- **Tutorial** in four prompts for the first cave-in.
- Sounds: rumble, crash, chain, quake. Effects lab: cave-in, chain and quake
  buttons. `--hold <key>` for the screenshot tool.

### Changed

- Save format 2 stores the ground itself (rubble cannot be rebuilt from
  "which cells were dug"). Older saves load and are upgraded.
- The terrain view can defer re-baking rows and draw baked tiles in another
  place: falling rock is the real terrain, moved, not a new drawing.
- Tiles that end up hanging in the air no longer float: they fall.
- Dock has three tabs (Shop, Journal, Display); the shop has two pages.

### Verified

- 85 unit tests (support, collapse, chains, quake, saving, world
  generation); production build; the smoke test brings a block down by
  digging a seam with the real mouse.
- Not verified: sound by ear, feel in real time, frame rate on real hardware.

## [0.3.0] - 2026-11-30 - Milestone 2: Core loop

The game is now an incremental game: ore, gems, a lift that sells them,
money, a shop, and a save.

### Added

- **Ore** in veins: coal and copper in Topsoil, iron and silver in Stone.
  Each has its own shape set into the rock (lumps, nuggets, lenses,
  crystals), glints that sparkle, and a loose-gem sprite.
- **Gems** that burst out of a broken ore tile, bounce and settle, then fly
  to the lift cage with a glowing trail; a light pulse in the ore's color;
  a pickup tone that climbs a scale.
- **The lift:** a cage on a rope in the two center columns, as deep as those
  columns are dug. A magnet collects what is near it, the pointer sweeps up
  the rest. It leaves when full (or after 4 s), sells at the surface with a
  coin fountain and a "+$" popup, and comes back. Its lamp lights the shaft.
- **Money and shop:** cash counter that rolls up; eight working shop lines
  (Pick Power, Reach, Swing Speed, Winch, Cage Size, Magnet Coil, Topsoil
  Ore, Stone Ore) with unlock conditions, "now and next" tooltips, a gauge
  toward the price and hold-to-buy.
- **Depth flags** every 25 m with a banner and a reward; the next flag is
  shown as a goal.
- **Saving:** one slot in the browser, autosave every 10 s and when the page
  is hidden, backup copy, version number, settings included. "New game" in
  the Display tab.
- **Animated pickaxe cursor,** redrawn from scratch in ten swing angles.
- **Sounds:** pickup scale, sale, buy, denied, depth flag, lift (not yet
  heard by anyone: no audio in the development environment).
- **String table** for all player-facing text.
- `?debug` (developer keys) and `?fresh` (ignore the save for one visit).
- Effects lab buttons for the new effects.

### Changed

- The rules moved out of `app/session.ts` into `game/sim.ts`: one
  `step(input)` per tick, events out. The session draws and reacts.
- The cursor pick no longer covers its target: it hovers raised and its tip
  lands on the pointer when it strikes.
- A seeded run (`?seed=N`) neither loads nor writes the save.
- Bold `+` was a blob; the glyph is larger now.

### Removed

- The test keys `[` `]` `-` `=` (now `?debug` only: `]` `[` pick damage,
  `=` doubles the cash) and the non-functional Shop preview.

### Verified

- 64 unit tests; production build; the smoke test plays the loop with real
  mouse input (dig, ore, sale, buy, hold-to-buy, save, reload, reset, seven
  window sizes, lost GPU context).
- Not verified: sound by ear, frame rates on real hardware, pacing with a
  human hand.

## [0.2.0] - 2026-11-30 - Milestone 1: Look (renderer and art-direction slice)

The presentation layer of the prototype is replaced completely.

### Added

- **Custom WebGL2 renderer** (no engine, no dependencies): G-buffer pass,
  daylight grid, point lights with soft shadows and normal-mapped response,
  emissive bounce, HDR resolve, bloom, distortion, color grade, vignette,
  flash, chromatic split, whole-number upscale with a smooth camera.
- **Resolution-adaptive display**: fills any window at a whole-number pixel
  scale (1080p = 3x, 1440p = 4x, 4K = 6x); the layout adapts to 16:9, 16:10
  and ultrawide.
- **Procedural terrain**: soil, rock, back walls and rubble generated in world
  space with color and height; eroded, outlined, bevelled edges and contact
  shadows; baked in chunks with partial re-bakes.
- **Lighting model**: daylight floods down open space, dug-out space carries a
  work light, unexplored rock stays dim, a lantern follows the pointer.
- **Effects**: lit rock chips that bounce, GPU sparks, embers and motes, a
  fluid dust field, shock rings, shake, hit-stop; smooth or banded light and
  pixel-grid or soft glow, switchable live.
- **Surface scene**: dithered sky, sun, drifting clouds, three parallax hill
  layers, grass and flowers, a headframe with a glowing lamp, shaft casing.
- **Fonts and interface**: a hand-drawn pixel face with lower case plus bold
  and display faces, outlined variants; a UI kit with 13 icons; rail with
  depth gauge, HUD, dock with tabs, tooltips, software cursors.
- **Display settings** (working): quality Low to Ultra or Auto, light style,
  glow style, pixel size, screen shake, sound.
- **Sound**: synthesised dig, crumble, click and blast; M mutes.
- **Debug pages**: `/art` gallery (ramps, materials and sprites with their
  channels, a movable test light) and `/fx` effects lab; F3 overlay, F4
  render-target viewer.
- Robustness: explanation page without WebGL2, half-float fallback,
  recovery from a lost GPU context.
- Tests: 37 unit tests (layout, display scale, light grid, fonts, atlas,
  materials, baker determinism and partial re-bake equality) and a rewritten
  real-input smoke test covering six window sizes and context loss.

### Changed

- The shaft is 24 tiles of 16 px and always fully visible.
- Tile damage shows in four stages instead of three.
- `npm run sprites:png` became `npm run art:png`; `/sprites` became `/art`.

### Removed

- Canvas 2D rendering, the Endesga 32 palette and its enforcement test, the
  8 px sprite sheet, the 3x5 font, dithered darkness.

### Not done in this milestone

- GPU timer queries in the overlay, light shafts, hit squash on tiles,
  reproducible fixed-clock screenshots. See ROADMAP.md.
- Frame rates on real hardware are unmeasured: development renders through a
  software GPU.

## [Planning] - 2026-11-30

### Changed - plan v2 (2026-11-30), documentation only

After the first play-test the direction changed from a small fixed-resolution
retro game to a release-quality desktop game. No game code changed yet; the
plan, rules and questions did.

- New identity: cave-ins. Rock needs support; undermining it drops it.
- Presentation: resolution-adaptive (about 640x360 art pixels at 16:9, whole-
  number scaling, fills the window), 16 px tiles, 24-tile shaft, real lighting
  and glow, animated machinery, two fonts with lower case, a designed UI kit.
- Art: the fixed Endesga 32 palette is dropped in favor of curated color
  ramps per biome; terrain becomes procedural materials with autotiling.
- Scope: 45 shop lines, 24 blueprints, 36 perks, a 45-node prestige tree,
  9 museum sets, 60 achievements, 7 bosses, an ending and a post-game.
- Roadmap: 11 milestones with two approval gates (the look, the twist).
- New docs: `docs/CONTENT.md`, `docs/DECISIONS.md`, `docs/RELEASE_CHECKLIST.md`.
- Rewritten: `docs/GDD.md`, `docs/ART_GUIDE.md`, `docs/ARCHITECTURE.md`,
  `docs/BALANCE.md`, `ROADMAP.md`, `USER_QUESTIONS.md`, `AGENTS.md`.

### Changed - plan v2.1 (2026-11-30), documentation only

The owner answered the open questions: one explicit answer (the renderer),
everything else on the recommended defaults.

- Renderer: Canvas 2D is replaced by a custom WebGL2 pipeline (still no
  engine, no runtime dependencies): shadow-casting, normal-mapped lighting,
  HDR bloom, a GPU dust field, distortion, tens of thousands of particles,
  quality tiers Low to Ultra. Everything is computed on the art-pixel grid,
  so it remains pixel art. New spec: `docs/RENDERING.md`.
- Art now provides color, height, emissive and occluder channels and no
  longer paints directional light.
- Confirmed as designed: cave-ins as the twist, art produced in code with an
  approval gate, a 24-tile shaft, animated machinery and helpers without a
  player character, synthesised audio, the length targets, eleven milestones.
- Milestone 1 now includes the renderer and an effects lab.
- New working rule: no coding without the owner's explicit go-ahead.
- Updated: every document in the repository; `USER_QUESTIONS.md` now records
  the answers.

## [0.1.0] - 2026-11-30 - Milestone 0: Prototype (called "milestone 1" in the old plan)

### Added

- Project: TypeScript + Vite + Canvas 2D, no runtime dependencies, Vercel config.
- Endesga 32 palette (`src/palette.ts`) with named indices and darkness ramps.
- Sprite system: every sprite is a string grid in `src/sprites.ts`.
- Bitmap font in code (`src/font.ts`): capitals, digits, symbols, unit glyphs,
  outline / shadow / scale options.
- 320x180 rendering with integer scaling in device pixels and nearest-neighbor.
- Fixed 60 Hz simulation loop with latched pointer, wheel and key input.
- `/sprites` debug page (also `#/sprites`): all sprites at 4x, tiled patches,
  overlays on backgrounds, real-renderer scenes, palette ramps, font, UI.
- `npm run sprites:png` / `npm run shot`: render any route or game state to PNG.
- Tile world: 32 x 700 tiles, seeded generation, Topsoil and Stone tiles with
  3-4 hashed variants each, back walls, shared 3-stage crack overlay, black
  edges toward open space, sky, clouds, sun, grass tufts.
- Digging: click or hold, only exposed tiles, radius with falloff, hit flash.
- Camera: follows the dig front, pans sideways with the pointer, wheel free look.
- Depth meter with a segment per biome and a marker at the dig front.
- Darkness: palette-ramp dithered gradient below the dig front.
- Right panel with title, live stats and a button with hover / pressed states.
- Tests: 34 unit tests, a real-input smoke test (`npm run smoke`).
- Docs: game design, architecture, art guide, balance, roadmap, play-test
  notes, agent instructions, open questions.

### Notes

- Temporary until milestone 3: dev keys `[` `]` (pick power) and `-` `=`
  (pick radius), and the NEW WORLD button.
- Biomes 3-7 exist in data and on the depth meter but use Stone art until
  milestone 4.
- `?cols=28` in the URL switches to a 28-tile shaft without sideways pan, to
  compare layouts (an early layout question, since settled: 24 tiles, no pan).
