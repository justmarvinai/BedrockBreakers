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
  monitors.
- Animated machinery, helpers, critters and liquids. No player character:
  the pointer is the pick.
- Synthesized sound effects and generated ambience layers per biome; audio
  files can replace them later.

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
  achievements, contracts). Settings behind a gear icon.
- Wider windows give the rail and dock more room; the shaft stays 24 tiles.

## 3. World

- 24 columns x 700 rows, 1 row = 1 m, generated from a seed. After the Core,
  an endless "Abyss" continues below for post-game play.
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
6. **Spend.** Shop levels, Workshop blueprints, perks on level-up.
7. **Break the slab,** ideally by dropping a roof on it. Next biome.
8. **Tectonic Shift** at the Core: restart with permanent power and a new world.

## 5. Cave-ins in detail

- **Support rule:** a rock tile is supported if an unbroken chain of rock
  tiles connects it to the solid ground below the deepest dug row. Walls and
  the lift casing do not count.
- **Warning:** an unsupported mass trembles and sheds dust for a moment before
  it goes. That beat is the anticipation.
- **Fall:** tiles drop column by column. On landing each tile either shatters
  (loot, with the Gravity Dividend bonus) or settles as rubble. Chance to
  shatter = impact energy against the tile's HP; energy grows with fall height
  and Collapse Power.
- **Impact:** every landing tile damages what it hits. Slabs take x3.
- **Chains:** impact can break more supports. Follow-up cave-ins inside the
  chain window multiply the payout.
- **Magnitude:** each cave-in is rated on a Richter-style scale from the mass
  that fell ("MAGNITUDE 4.2"). It fills the seismograph; a full seismograph
  triggers a **Quake**: a short frenzy with bonus value and spreading cracks.
- **Machines cut for you:** drill shafts and mole galleries are cuts like any
  other. Later blueprints (pillar charges, seismic hammer) target supports.
- **Stress view:** hold Shift (or toggle) to tint every tile by how many
  supports hold it, so keystones stand out.

## 6. Progression systems

| System | Earned by | Resets on Shift | What it gives |
| --- | --- | --- | --- |
| Cash | selling ore | yes | Shop levels (45 repeatable lines) |
| Plate Cores | slabs, contracts, deep cave-ins | yes | Workshop blueprints: pick tiers, machines, abilities |
| Miner level | XP from every tile | yes | A perk choice (1 of 3) per level |
| Museum | fossils, relics, oddities | no | Set bonuses, a visibly growing museum |
| Trophies | achievements | no | Small permanent bonuses |
| Core Shards | Tectonic Shift | no | The Tectonic Tree (about 45 nodes) and Shift cards |

Full lists are in CONTENT.md.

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
- **Moles:** animated helpers that tunnel sideways, later carry gems and sniff
  out ore. They cut the horizontal half.
- **Dynamite:** charges over time, thrown at the pointer, damages buried tiles
  too. The tool for a pillar you cannot reach.
- **Workshop machines:** ore scanner, auto-mortar, pillar charges, seismic
  hammer, conveyor, coolant pump, lantern rig.

### Bosses

Each slab is a wall-to-wall plate with one shared HP pool and a boss bar.
Each has one rule of its own (Fossil slab: armored except from impact;
Crystal slab: only damaged while lit; Magma slab: vents heat; and so on).
Breaking one is the loudest moment of a biome: hit-stop, flash, the plate
splitting across its width, a payout fountain, Plate Cores, and the next
biome's banner.

### Tectonic Shift (prestige)

Available on reaching the Core. Resets the run, keeps museum, trophies,
shards and the tree. Each Shift also offers a **Shift card** (1 of 3): a
permanent world rule such as "Brittle World: cave-ins +50 %, tile HP +15 %".
Runs after the first take about 45 minutes and play differently.

### Ending

Under the seventh slab sits the Heart. Breaking it (expected after several
Shifts) rolls the credits and opens the Abyss: endless depth with rising
difficulty, for players who want to keep going.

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
number notation, key bindings), rich tooltips, a first-run tutorial of four prompts, a
journal with statistics and achievements, offline progress on return
(capped at 8 h). See [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

## 9. Number formatting

`999`, `1.2K`, `3.4M`, `5.6B`, `7.8T`, then scientific from 1e15: `1.0e15`.
Notation is selectable in settings (suffix / scientific / engineering).

## 10. Out of scope

The Electron wrapper and Steamworks integration themselves (the game is built
so they can be added without touching game code), multiplayer, accounts,
microtransactions, a phone layout.
