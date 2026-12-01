# BEDROCK Breakers - Game Design (v2.1)

The single source of truth for *what the game is*. Lists of concrete content
are in [CONTENT.md](CONTENT.md), numbers in [BALANCE.md](BALANCE.md), the look
in [ART_GUIDE.md](ART_GUIDE.md), how it is drawn in
[RENDERING.md](RENDERING.md), code in [ARCHITECTURE.md](ARCHITECTURE.md), and
why things changed in [DECISIONS.md](DECISIONS.md).

v2 replaced the 320x180 / fixed-palette prototype plan after the first
play-test; the target is a release-quality desktop game for Steam. v2.1
applies the owner's answers of 2026-11-30: every design default in this
document is now confirmed, and the renderer moves to WebGL2.

## 1. Pitch

**An incremental digging game where the rock has weight.**

You dig a mine shaft in cross-section, haul ore up, and buy your way deeper
through seven biomes, like the genre expects. The difference: rock needs
something to stand on. Tunnel under it, knock out the last pillar, and the
whole mass comes down in a cave-in that shatters into loot, smashes whatever
is below it, and feeds a seismograph that tips into a full quake.

*Don't break every block. Break the right one.*

### Why this is the twist (confirmed)

"Dig to the core, hire helpers, fill a skill tree" is the baseline of the
genre now. A short market look (see DECISIONS.md) found cave-ins only in
action and survival games, not as the core loop of an incremental. Here they
are the core loop:

- **Skill expression in a clicker.** Clicking works. Reading the rock and
  robbing a pillar works several times better.
- **Automation becomes visible strategy.** Drills cut down, moles cut
  sideways; together they carve blocks loose. Your machines cause cave-ins
  while you are away from the mouse.
- **Bosses are weak to it.** A bedrock slab takes triple damage from rock
  dropped on it. Hollow out a room above the slab, leave pillars, then bring
  the roof down.
- **It is the spectacle.** The biggest numbers, the hardest shake and the
  loudest sound in the game all come from one well-placed hit.

### Pillars

1. **Weight.** Rock, rubble, gems, the lift: everything falls, piles and lands.
2. **One more hit.** Something rewarding is always seconds away: a crit, a
   vein, a level-up, a pillar about to go.
3. **A real game.** Title screen, settings, saves, tooltips, sound, fills any
   desktop resolution. Nothing that reads as a browser toy.
4. **Lit pixel art with outstanding effects.** Detailed 16 px tiles under
   shadow-casting light, glow, dust and distortion, all on one pixel grid.

## 2. Presentation

- Resolution-adaptive. The game always fills the window. Pixels are scaled by
  a whole number chosen from the window height (1080p = 3x, 1440p = 4x,
  4K = 6x, 720p = 2x), so the visible area is about 640x360 art pixels on a
  16:9 screen and wider on ultrawide. Minimum supported window: 1280x720.
- 16x16 px tiles; the shaft is **24 tiles wide and always fully visible**.
- A custom GPU renderer (WebGL2): light that casts shadows and rakes across
  the rock surface, HDR glow, dust that flows through the tunnels, shockwave
  and heat distortion, tens of thousands of particles. Every effect is
  computed on the art-pixel grid, so it stays pixel art. Graphics quality is
  selectable (Low to Ultra).
- Smooth camera, 60 Hz logic with interpolated rendering for high-refresh
  monitors. As built (milestone 9): the player moves the view (wheel, arrow
  keys or W/S, Page Up/Down, Home back to the dig front); it does not follow
  every dug row, except to keep the pick in view when it digs at the
  bottom edge. A hint names Home when the dig front is far away.
- Screen shake (as built in milestone 9) comes only from rock coming down:
  a cave-in landing, a quake, an arch, a blast. The pick's own hits never
  shake the view. It is at most 2.5 art pixels at Full and Half by default;
  the seismograph's needle shows the ground moving without moving the view.
- Animated machinery, helpers, critters and liquids. No player character:
  the pointer is the pick.
- Synthesized sound effects and generated ambience layers per biome; audio
  files can replace them later. As built (milestone 9): music made in code
  too, a mood per biome (key, scale, tempo, four chords, its own timbres)
  in three layers: a soft pad always, a wandering melody with an echo once
  the mine gets busy, a low pulse when it is loud (a quake, a boss, a run
  of cave-ins). Effects, music and ambience have their own volume (Off to
  100 % in quarters, in the settings; M mutes all), and everything meets in
  a limiter and a soft clipper, so a pile of sounds is squeezed, not
  clipped.

### Screen layout (16:9 reference, 640x360 art pixels)

```
 0    48                              432                    640
 +----+---------------------------------+---------------------+
 |left|  shaft: 24 tiles = 384 px        |  dock: 208 px       |
 |rail|  money / depth / boss bar on top |  tabbed panels      |
 |    |  ability bar at the bottom       |                     |
 +----+---------------------------------+---------------------+
```

- **Left rail:** depth gauge with biome bands and slab markers, seismograph.
- **Shaft:** the world. HUD floats over it.
- **Dock:** Shop, Workshop, Crew, Museum, Tectonics, Journal (stats,
  achievements, contracts). Settings behind a gear icon. Built so far
  (milestone 8): Shop, Workshop, Crew, Journal (contracts, trophies,
  records, finds), Museum, Tectonics (from the Core) and the gear. The HUD
  shows the miner's level under the depth and the contracts, buffs and the
  golden vein's clock under the cage.
- Wider windows give the rail and dock more room; the shaft stays 24 tiles.

## 3. World

- 24 columns x 700 rows, 1 row = 1 m, generated from a seed. After the Core,
  an endless "Abyss" continues below for post-game play.
  As built (milestone 8): 1300 rows. Under The Bedrock (697-699 m) lie a
  three-row ceiling, the Heart's chamber (703-708 m, an oval cave with the
  Heart in its middle) and a three-row floor; the Abyss begins at 712 m.
  Its rock is the Core's in cold blue with veins of light, harder by x1.5
  every 100 m on top of the usual x10, its ore richer by x12: every 100 m
  is harder than the last. 588 m of it: nobody is meant to reach the
  bottom.
- Seven biomes of 100 m. The last 3 rows of each are the slab.

| # | Biome | Depth | Signature mechanic | Ores (common / rare) |
| - | --- | --- | --- | --- |
| 1 | Topsoil | 0-100 m | Buried caches, soft ground | Coal / Copper |
| 2 | Stone | 100-200 m | Geodes | Iron / Silver |
| 3 | Fossil Beds | 200-300 m | Fossils (museum), brittle shale | Amber / Gold |
| 4 | Crystal Caves | 300-400 m | No daylight: lantern and glowing crystals | Amethyst / Sapphire |
| 5 | Magma | 400-500 m | Heat meter, lava pockets | Obsidian / Ruby |
| 6 | Ancient Ruins | 500-600 m | Rune stones, relics, built structures | Jade / Sun Gold |
| 7 | Core | 600-700 m | Regrowing rock, the Heart | Core Ore / Star Diamond |

Each biome also changes how cave-ins behave: soft soil crumbles easily, shale
shatters far, magma rock is heavy, ruins have arches that are natural pillars.

As built (milestone 5): Topsoil, Stone, the Fossil Beds (layered sandstone
that shatters twice as often when it lands) and the Crystal Caves (faceted
indigo rock) have their own rock, back wall, ores, finds and slab. Entering
a biome shows its banner with a line about it and plays its sting.

As built (milestone 6):

- **Magma:** charcoal basalt that lands 1.5x as hard. Every swing heats the
  pick (a gauge at the pointer); at full heat it stops until it has cooled
  to about a third. Heat comes at the same rate per second of swinging,
  twice as fast next to lava; machines and falling rock never heat, so the
  Magma pushes toward cave-ins. Lava pockets pour lava that runs down,
  spreads a few cells along a floor and sets into slag after 5 s; in the
  lift's shaft it steams away.
- **Ancient Ruins:** beside the shaft, buried rooms of cut stone (a floor of
  rubble, a relic chest, rune stones in the walls, torches once opened)
  and arches (arch stones around a keystone). Arch stones are hard and
  hold up what stands on them; breaking the keystone brings the whole arch
  down. Rune stones and relics fill two collection sets.
- **Core:** cells left open grow shut after a while (never the lift's
  shaft); regrown rock that hangs falls. The light beats like a heart.
- From the Fossil Beds down, the first cave-in of 30, 60 and 120 tiles in
  each biome drops a Plate Core.

### Materials

- **Rock** (every solid tile): rigid, has HP, must be supported.
- **Rubble:** what a cave-in leaves behind. Loose, low HP, pours downhill,
  never needs support, still contains the ore of the rock it came from.
- **Slab:** the boss layer. One shared HP pool, never falls.
- **Casing:** the shaft's steel side walls and the lift column. Indestructible,
  and deliberately *not* a support: rock cannot hang from the walls.

### Light

Daylight pours into open space from the surface and fades with depth. What
you have dug stays lit by a soft work light, so your mine is always readable;
solid rock is lit on its faces and dim inside, so the mass you have not
reached sits in shadow. A lantern follows the pointer and casts shadows. From
the Crystal Caves on there is no daylight and almost no work light: the
lantern, the lift lamp, ore, crystals and lava are the light sources.

As built (milestone 5): the work light fades from 270 m to 330 m to about
half of Stone's, and the floor ambient with it, so the Caves are dark but
the mine you dug stays readable. Exposed crystal clusters are lights in
cyan or magenta; the nearest few cast shadows. Daylight, work light and the
color grade blend over the 20 rows around each biome border.

## 4. The core loop

1. **Dig.** Click = one hit, hold = repeated hits. A hit damages the exposed
   tiles within the pick's reach.
2. **Undermine.** Rock that loses its last connection to the ground below
   breaks loose. Hovering a tile whose removal would do that outlines
   everything that will fall.
3. **Cave-in.** The loose mass drops. Part of it shatters straight into gems
   (more of it the farther it falls and the higher your Collapse Power), the
   rest lands as rubble. Whatever it lands on takes impact damage.
4. **Collect.** Gems bounce and settle. The lift's magnet pulls in what is
   near; the pointer sweeps up the rest.
5. **Haul and sell.** The lift cage rides the center shaft to the surface,
   sells, returns.
6. **Spend.** Shop levels, Workshop blueprints, perks on level-up; from
   30 m the factory turns sold ore into ingots for its floors (machines
   that add to the loop: a stronger pick, drones, more for every sale).
7. **Break the slab,** ideally by dropping a roof on it. Next biome.
8. **Tectonic Shift** at the Core: restart with permanent power and a new world.

## 5. Cave-ins in detail (built in milestone 3)

- **Support rule:** a rock tile is supported if an unbroken chain of rock
  tiles connects it to the solid ground below the deepest dug row, or if it
  stands directly on rubble. Walls and the lift casing do not count.
- **Rubble** needs no support. It carries what stands on top of it, nothing
  beside it and nothing below it.
- **Warning:** an unsupported mass trembles and sheds grit for half a second
  before it goes. That beat is the anticipation.
- **Fall:** the mass leaves the ground and falls. Every piece counts as
  having fallen the height of the gap under its column.
- **Landing:** each piece first hits what is below it, then either shatters
  or settles as rubble. Chance to shatter = impact energy against the tile's
  HP; energy = Collapse Power x rows fallen. A shattered ore tile frees its
  ore at once, with the Gravity Dividend on top; rubble keeps the ore.
- **Impact:** a landing piece damages the rock it comes down on. The blow
  passes through rubble at half strength per tile. (Slabs will take x3.)
- **Payout:** a cave-in of six tiles or more pays on the spot for the rock it
  brings down, by its total HP. Smaller ones are just crumbles.
- **Rubble spills:** a fresh piece slides off a ledge up to twice, then lies
  still for good; it drops straight down whenever it is undermined. It never
  enters the lift's two columns.
- **Chains:** another cave-in within the chain window (2 s) is the next
  link: +20 % payout per link. An indicator shows the window.
- **Magnitude:** each cave-in is rated on a Richter-style scale from the mass
  that fell ("MAGNITUDE 4.2"). The seismograph fills by the number of tiles
  brought down; when it is full a **Quake** starts by itself: 10 s in which
  ore and payouts are worth double and exposed rock near the dig front
  cracks without being hit.
- **Seeing it:** hovering a tile outlines everything that would fall if it
  were removed, with the tile count. Holding Shift tints the whole screen:
  yellow for rock that hangs on a single tile, red for those keystones.
  Stress Sense marks keystones near the pointer without Shift.
- **Soft seams:** thin weak layers (sand, shale) every 9-16 m, the first one
  always at 8 m and wall to wall. They are the cheap place to cut, and the
  rock just above them is richer in ore.
- **Machines cut for you** (milestone 4): drill shafts and mole galleries
  are cuts like any other. Later blueprints (pillar charges, seismic hammer)
  target supports.

## 6. Progression systems

| System | Earned by | Resets on Shift | What it gives |
| --- | --- | --- | --- |
| Cash | selling ore | yes | Shop levels (45 repeatable lines), including the first machines |
| Plate Cores | slabs, contracts, deep cave-ins | yes | Workshop blueprints: pick tiers, more machines, abilities |
| Miner level | XP from every tile | yes | A perk choice (1 of 3) per level |
| Museum | fossils, relics, oddities | no | Set bonuses, a visibly growing museum |
| Trophies | achievements | no | Small permanent bonuses |
| Core Shards | Tectonic Shift | no | The Tectonic Tree (about 45 nodes) and Shift cards |

Full lists are in CONTENT.md.

As built (milestone 5): Plate Cores come from slabs (3 to 6 each) and from
epic and legendary caches. The Workshop tab appears with the first one and
builds pick tiers so far; each is x2 pick power (x3 until milestone 11), a
new cursor and spark colors, and a passive that stays with the tiers above
it.

As built (milestone 6): Plate Cores also come from relic chests and from
the first big cave-ins of each deep biome. The Workshop has 23 blueprints
in four groups (picks, machines, abilities, comfort); a run earns enough
for the picks and a handful of the rest. Abilities: the Flare (key 3),
Pillar Charges (key 4) and the Seismic Hammer (key 5).

As built (milestone 7): every broken tile gives XP, deeper and harder rock
more; a level-up comes at most once a minute and dims the play area for a
choice of three perk cards (or "Later": a PERK button waits in the HUD,
and choices queue). The museum fills from finds (caches, geodes, crystals,
lava pockets, star diamond, fossils, rune stones, relics); a whole set
turns its bonus on, and the museum on the surface lights a niche for it.
Contracts (three slots from 25 m) pay a share of recent income, sometimes
a Plate Core or a minute's buff. Sixty achievements each add a trophy of
+3 % to a stat (+1 % until milestone 11). Master of Collapse counts the
cave-ins of every run. Random events come every few minutes: Golden Vein, Gem
Rain, Lost Cart, Tremor. Levels, perks and contracts belong to the run;
the museum and the trophies will outlast a Tectonic Shift (milestone 8).

### Machines and helpers

- **Lift:** cage in the center shaft, headframe on the surface. Speed,
  capacity, magnet, market bonus. Later a second cage.
  As built (milestone 2): the cage hangs in the two middle columns and
  parks at the deepest row where both are open, so the player decides how
  deep it reaches. Its magnet tags gems within range of that parking spot;
  the pointer tags gems it passes over; any gem tags itself after a minute.
  Tagged gems fly in while the cage is parked and has room. It leaves when
  full, or 4 s after the last gem, sells at the surface and returns.
- **Depth flags** (milestone 2): every 25 m, a banner and a cash reward that
  keeps pace with tile HP. The next flag is always shown as a goal.
- **Saving** (milestone 2): automatic, one slot for now. The world is stored
  as its seed plus which cells are dug. Loading pays out loose ore and the
  cage's load and heals cracked tiles.
- **Drills:** mounted under the lift, bore the center shaft down. They make
  the game idle and cut the vertical half of every block.
  As built (milestone 4): the first level of Drill Power installs a rig. It
  grinds the row under its two columns (three, then four with Bit Width) and
  lowers itself when the row is open; a player who digs deeper by hand just
  moves it down. Overdrive (key 2 or its button) runs it five times as fast
  for 3 s and more with the Overdrive line, then waits 45 s.
  Changed in milestone 11: the machines work with the pick's technology.
  The rig, the moles, a stick of dynamite and falling rock do a share of
  the pick's damage a second (its power, tier, swing speed and crits);
  their own lines set the share. Before, each had a curve of its own, and
  from 200 m on the machines alone dug almost nothing.
  Changed in milestone 9: the rig bores a lane of its own, the two columns
  right of the lift shaft, so the cage no longer rides through it. A
  reamer on its side cuts the lift's two columns down to the rig's row as
  it goes (with the force of its bit), so the cage follows it down side by
  side. Bit Width widens the lane away from the lift; falling rock never
  slides into either way down.
- **Moles:** animated helpers that tunnel sideways, later carry gems and sniff
  out ore. They cut the horizontal half.
  As built (milestone 4): moles come out at the bottom of the shaft (one per
  Headcount level, up to eight) and climb any wall. One mole per side cuts a
  gallery from the shaft toward the wall along the next soft seam, tests
  each tile it reaches for being a keystone, plants a small charge there,
  walks to a column the fall cannot reach and lets it pop: an automatic
  cave-in. Each side works its way down the mine, a gallery 5-18 rows below
  the last. The others gather loose gems (with Sacks), carry them to the
  cage, and with Nose dig out ore they smell. Falling rock and blasts never
  hurt them: they are knocked aside and see stars for two seconds.
- **Dynamite:** charges over time, thrown at the pointer, damages buried tiles
  too. The tool for a pillar you cannot reach.
  As built (milestone 4): the first level of Powder comes with a full store
  of charges (one, up to five with Stockpile); a new charge takes 40 s, less
  with Fuse Factory. Key 1 throws at the pointer; the button (or key 1 away
  from the shaft) aims first. A stick in the open falls until it rests; one
  thrown at rock is planted. After 1.2 s it blasts every tile in its radius,
  buried or not, more at the middle, pushes gems away and dazes moles.
- **Lift extras** (milestone 4): Market Contact raises the sale price, Quick
  Hands shortens waiting and unloading; Cage Size milestones swap in three
  bigger cages; Express Sale sells 50 m below the surface; Deep Magnet pulls
  ore-bearing rubble apart near the cage.
- **Crits, splinters, luck** (milestone 4): a crit multiplies a hit (with a
  number, a flash and a short freeze); a splinter hits the four neighbors of
  a broken tile for 40 % of the damage; a lucky ore tile drops double (or
  triple) ore.
- **The factory** (milestone 9): a tower on the surface, right of the
  headframe, built floor by floor into the sky. It is meant to be simple
  to run: one new currency (ingots), five floors, each a number or a
  machine, nothing to route or wire. The **Smelter** (from 30 m, built for
  $250) takes the ore the cage sells (the sale pays as before) into its
  hopper: every gem brings its biome's number in ore units (Topsoil 1,
  Stone 2, ... Core 7), ten units melt into an ingot, one unit a second at
  first. A conveyor carries the ore from the headframe; the furnace glows,
  the stack smokes while it works, ingots pile up on a pallet. Ingots build
  and upgrade the floors above it (x1.15 a level, 25 levels each): the
  **Forge** (+10 % pick power a level), the **Drone Bay** (from 60 m:
  mining drones), the **Assembly Line** (from 120 m: +10 % for every
  machine: rig, moles, dynamite, drones) and the **Refinery** (from
  200 m: +4 % sale price a level). Each floor is a room seen in
  cross-section, like the mine: a hammer, robot arms, a coin press. The
  view can rise above the surface to see the tower. Like the shop, the
  factory belongs to the run and starts over after a Shift.
- **Mining drones** (milestone 9): the Drone Bay's first level sends one
  drone, every five levels another, five at most. A drone flies from the
  bay to the dig front, picks an exposed tile near it (ore first, never a
  slab or the Heart, one drone per tile), hovers on its open side and
  strikes it twice a second with 30 % of the pick's power (+15 % a level,
  times the Assembly Line). What it breaks goes through the same rules as
  everything else: its ore flies straight to the cage, and the rock it
  undermines comes down. Each carries a small cold lamp, so drones light
  the dark biomes where they work.
- **The swarm** (update 1, the owner's "army" of automation): the Drone
  Bay adds a drone every two levels, thirteen at most, and every drone has
  a job, set in the Factory tab with a - and a + per job (the drones
  without one mine). **Miners** dig as above. **Sappers** strike the
  exposed keystone near the dig front that holds the most rock, so the
  mine comes down by itself (a new search once a second). **Haulers** fly
  to the loose gems nothing brings in and send them, and those around
  them, to the cage. **Breakers** strike the slab the dig has reached, its
  rune locks first, by the slab's rules (their lamps count for the Mirror
  Plate); never the Heart, which stays the player's own fight. A drone
  with nothing of its job to do digs like a Miner. Each job has its own
  stripe, tool, hit effect and sound.
- **Automation** (update 1): the Workshop's fifth group holds the
  Auto-Buyer and three more blueprints that make the routine decisions:
  the **Perk Picker** takes a level-up's rarest card after 8 seconds, the
  **Pick Smith** builds the next pick as soon as the cores are there, the
  **Factory Foreman** raises the cheapest floor the ingots pay for every
  second. With them and the swarm the game plays nearly hands-free; the
  pick stays the fastest way down.
- **Workshop machines** (milestone 6): ore scanner, auto-mortar, pillar
  charges, seismic hammer, conveyor, coolant pump, lantern rig, a second
  cage, the rubble chute, the slab bit, flares, auto-overdrive, sweeper
  moles, the seam finder, the stress lens and the auto-buyer (CONTENT.md);
  in update 1 the Perk Picker, the Pick Smith and the Factory Foreman.
- **Finds** (milestone 5): caches in Topsoil, geodes in Stone, fossils in
  the Fossil Beds and crystal clusters in the Crystal Caves are tiles in the
  rock with their own look. Breaking one opens it with a show in its
  rarity's color (common, rare, epic, legendary). Fossils come out whole a
  quarter of the time by pick (more with Fossil Brush; half as often by
  fall, blast or machine unless Clean Cut), else they crumble to a little
  cash; a piece already owned sells. The Journal's Collection page shows
  the sets.

### Bosses

Each slab is a wall-to-wall plate with one shared HP pool and a boss bar.
Each has one rule of its own (Fossil slab: armored except from impact;
Crystal slab: only damaged while lit; Magma slab: vents heat; and so on).
Breaking one is the loudest moment of a biome: hit-stop, flash, the plate
splitting across its width, a payout fountain, Plate Cores, and the next
biome's banner.

As built (milestone 5): a slab is the last three rows of its biome. When
the shaft reaches it, a banner and a horn announce it and the boss bar
shows its name, HP and rule. Every hit on any of its tiles goes into the
one pool: falling rock x3, dynamite x2, the pick, machines and splinters x1,
then the rule (Granite Shelf: regrows after 3 s without a hit; Bone Plate:
half from everything but falling rock; Mirror Plate: only where a light the
game knows falls on it, which the lantern is not). Nothing below a whole
slab can be dug, and it never falls; rock above it rests on it. Its cracks
spread across the whole plate in five steps. At 0 HP it breaks: open under
the shaft, rubble elsewhere (which still carries what stands on it), a
payout, Plate Cores and a chest of at least rare rarity.

As built (milestone 6): the **Basalt Cap** vents heat into the pick (x2)
and lets lava seep up every tenth of its pool; the **Sealed Floor** takes
nothing until its four rune locks are broken (a broken lock is plate
again); **The Bedrock** takes the rules of the five slabs above, one per
fifth of its pool, and at four fifths seals itself with four rune locks.
Under it lies the Heart (milestone 8, below). The payout is 400 tiles'
worth of the biome's common ore at the market's price (see BALANCE.md).

### Tectonic Shift (prestige)

Available on reaching the Core. Resets the run, keeps museum, trophies,
shards and the tree. Each Shift also offers a **Shift card** (1 of 3): a
permanent world rule such as "Brittle World: cave-ins +50 %, tile HP +15 %".
Runs after the first take about 45 minutes and play differently.

As built (milestone 8): a **Tectonics** tab appears when a run reaches
600 m. It shows the Core Shards a Shift would give now, part by part: 10,
4 per slab broken, the square root of the run's cash in trillions, 25 for
the Heart, times the museum's Heart of the World and the tree's Shard
Seeker. "Shift" asks to be confirmed (what stays, what goes); then the
ground heaves for a moment and three Shift cards are dealt. Taking one
makes the Shift: a white-out, a new world from a new seed, and the
Tectonic Tree opens so the shards can be spent. "Back" returns to the run
as it was; the run waits (and is not saved) while the cards are up, and
the three cards come from the run's seed, so closing the game does not
deal others. What stays: Core Shards, the tree, the cards, the museum,
trophies, the Heart (once broken) and records of all runs. What goes:
cash, shop levels, Plate Cores, blueprints, perks, contracts, the world.
The first cave-in's tutorial is not taught again.

The **Tectonic Tree** is a constellation over the play area: a spine
(Gravity) and three branches (Force, Fortune, Machines), 45 nodes. A node
can be taken once the one it grows from is owned; it counts at once, and
nodes that start every run with something (a pick, dynamite, the rig, a
mole, Stress Sense, seed money) also hand it over at once. Each line ends
in a keystone (see CONTENT.md).

**Shift cards** stack: twelve, each a gain and a cost (CONTENT.md). Narrow
Shaft makes the outer columns casing, which moles stop at and slabs keep;
Lantern Dark shrinks every light the game knows, so the Mirror Plate is
harder too.

### Ending

Under the seventh slab sits the Heart. Breaking it (expected after several
Shifts) rolls the credits and opens the Abyss: endless depth with rising
difficulty, for players who want to keep going.

As built (milestone 8): the Heart is 22 tiles of glowing rock in the
shape of a heart, in the middle of its chamber, with one pool twelve
times The Bedrock's (two hundred until milestone 11). Like a slab it takes falling rock x3 and dynamite x2,
and it takes no damage of its own tiles. It **beats** every 1.6 s, and
every beat heals 0.4 % of its pool, 3 % once nothing has hit it for 5 s:
a miner who cannot outpace the beat cannot break it, whatever the time.
Its light swells with each beat. Its tiles hold by themselves (they never
fall, and rock resting on them stays), and while it is whole nothing below
its chamber can be dug. Broken, it pays 2000 tiles' worth of Core ore,
twelve Plate Cores and a legendary chest, adds 25 Core Shards to the next
Shift, rolls the credits (a click goes on) and opens the Abyss. Worlds
made afterwards have no Heart; its chamber stays, empty.

## 7. Reward design ("dopamine systems")

| Cadence | Hooks |
| --- | --- |
| Every second | Hit sparks, cracks, debris, pitch-rising pickup sounds, crits |
| Every 10-30 s | Ore vein bursts, a cave-in, a full lift selling, XP bar ticks |
| Every 1-3 min | Level-up with perk choice, an affordable upgrade, a chest or geode with rarity beams, a contract completing |
| Every 5-15 min | Golden Vein event, a Quake, a new blueprint, a museum piece |
| Every 20-40 min | Slab boss, new biome, a completed museum set |
| Every run | Tectonic Shift, Shift card, new tree nodes |

Supporting rules: numbers roll up instead of jumping; every reward has its own
sound and color; rarity tiers (common / rare / epic / legendary) are used for
chests, perks and collectibles; records ("biggest cave-in") are tracked and
celebrated.

## 8. Game shell

Title screen, three save slots with export / import, pause menu, settings
(graphics quality, pixel scale, UI scale, volumes, shake and flash intensity,
number notation, key bindings), rich tooltips, a first-run tutorial (as
built in milestone 9: seven numbered prompts and a factory prompt, below), a
journal with statistics and achievements, offline progress on return
(capped at 8 h). See [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

As built (milestone 8), offline progress: on loading, the time since the
save pays the recent income rate times 50 % (Night Shift raises it by 2
points a level, the tree's Night Owl by 25; at most all of it), for at
most 8 hours and only after a minute away. A welcome-back panel says how
long it was and what the mine earned; the run waits under it until
"Collect". Depth does not advance offline.

As built (milestone 9), the guided start teaches by watching: it never
takes control, says the next thing when it fits, and skips what the
player has already done. First steps: 1 dig (an arrow at the shaft's
floor), 2 ore bursts into gems, sweep them to the cage (an arrow at the
nearest ore), 3 the cage rides up and sells, 4 spend it in the shop (an
arrow at Pick Power's price). Then the first cave-in's prompts, numbered
5-7 (dig along the seam, the keystone, what a cave-in leaves). At 30 m a
prompt with the factory's icon points at the Factory tab and then at the
Smelter; it ends when the Smelter stands, or after 40 s. Progress is saved;
a save from before the guided start begins after its first steps.

As built (milestone 10), the shell:

- **The title** stands over the mine of the slot played last, paused, its
  surface across the middle of the screen with the logo in the sky:
  Continue (its tooltip says where the run is), New Game, Load Game,
  Settings, Credits, and Quit where the program can quit (the desktop
  build). With nothing saved, New Game starts at once in slot 1; otherwise
  it asks for a slot, and starting over in a slot that holds a game asks
  first. Credits rolled from the title play over the darkened mine and
  return to it; they leave out the Heart's and the Abyss's lines until the
  Heart has been broken.
- **Three save slots**, each with what it holds (depth and biome, cash,
  Shifts, time this run, when it was saved), Play, and Export (to a file),
  Import (from one; a file that is not a save is refused) and Erase.
  Erasing the slot being played puts a fresh, unsaved run on screen.
- **The pause menu** (Escape, or the gear in the dock): Resume, Settings,
  Save game, Exit to title (saves first), Quit on the desktop. The run
  waits under every menu unless "In menus: Keep working" is chosen; even
  then nothing of the mine takes input while a menu is open.
- **Settings**, in four pages, kept for every slot: Graphics (as in
  RENDERING.md section 7), Audio (volume, effects, music, ambience, sound
  on or off), Game (number notation, pause in menus, the guided start on or
  off and start over), Controls (every action's key; a key taken from
  another action says so; Default keys). The guided start's switch also
  silences the first-time hints (dig, sweep, the cage's shaft, the stress
  view); the stress view's hint goes for good once it has been used.
- **Tips name the keys as bound** (abilities, the view, mute, the menu).

As built (update 1), the dock can be slid away for a "fullscreen" game:
Tab (rebindable: "Hide the panel") or the drawer handle on its left edge
slides it out to the right; the play area takes its place, the shaft
stays in the middle of it and the ground beside it shows. The handle then
waits at the screen's edge (a blinking dot when the dock has news) and
brings it back. The choice is the player's and is kept. With the dock
away, the guided start points at the handle instead of a control in it.

## 9. Number formatting

`999`, `1.2K`, `3.4M`, `5.6B`, `7.8T`, then scientific from 1e15: `1.0e15`.
Notation is selectable in settings (suffix / scientific / engineering).
As built (milestone 10): letters `1.2M` (scientific past `T`), scientific
`1.2e6`, engineering `12.3e6` (powers of a thousand); one decimal, rounded
down.

## 10. Out of scope

The Electron wrapper and Steamworks integration themselves (the game is built
so they can be added without touching game code), multiplayer, accounts,
microtransactions, a phone layout.
