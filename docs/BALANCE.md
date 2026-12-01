# Balance (v2.1)

All tuning numbers live in `src/game/balance.ts`; this file explains them.
The **targets** below were confirmed by the owner on 2026-11-30 (defaults
accepted). Almost everything else is a **draft**: real values are set when
each system is built and finalised in the balance milestone with a headless
simulator.

The renderer change (WebGL2) does not affect balance. One constraint flows
the other way: effects must never carry information the Low quality tier
does not show (a cave-in warning, for example, is always visible).

## Targets (confirmed)

| Goal | Target |
| --- | --- |
| First ore sold | under 1 minute |
| First upgrade | under 2 minutes |
| First cave-in (tutorial prompt) | within 3 minutes |
| First level-up and perk | about 4 minutes |
| First slab (100 m) | 10-12 minutes |
| Reach the Core (600 m), first run | **about 2 hours** (acceptable range 1.5-2.5 h) |
| A run after the first Tectonic Shift | about 45 minutes |
| Break the Heart (credits) | 6-8 hours, 4-6 Shifts |
| Everything (museum, tree, trophies) | 10-14 hours |
| Something to buy or choose | at least every 30-60 seconds while active |
| Idle share | machines alone should progress at about 40 % of active speed by mid-game |

First-run time per biome: 11 / 14 / 17 / 20 / 24 / 28 minutes, about 2 h to
the Core, then the Core biome and the first Shift decision.

## World scale

24 x 700 tiles of 16 px, 1 row = 1 m, 100 rows per biome, 3-row slabs.
About 22 rows are visible, so a biome is about 4.5 screens deep.

As built (milestone 8): 24 x 1300. Rows 700-711 are the Heart's chamber
(a three-row ceiling, six rows of cave, a three-row floor); the Abyss runs
from 712 to 1299. In the Abyss, tile HP grows by x1.5 per 100 m on top of
the usual x10 (`ABYSS_HP_STEP`) and ore value by x12 per 100 m
(`ABYSS_VALUE_STEP`, `depthValue`): every 100 m is about 25 % harder to pay
for than the last. No finds, seams or slabs down there.

## Growth curves (final numbers of milestone 11)

- **Tile HP:** `6 x material x 10^(row / 100) x hardness`: x10 per biome,
  and each biome ends up harder than the floor of the one above by its
  hardness step: 1, 3.5, 41.7, 50.6, 12.45, 1.46, 1.34 (Topsoil to Core;
  together x1, x3.5, x146, x7385, x91.9K, x134K, x180K). A step comes in
  over the first 20 rows of its biome (`HARDNESS_RAMP_ROWS`), so the rock
  under a slab is no harder than above it and the new biome's richer ore
  pays for the climb. The steps pay for the pick tier the slab in between
  gives, and in the middle biomes for the wide, fast, critical swings the
  shop sells there. Materials: soil 1, rock 2.5, ore host x1.5, masonry and
  arch stones 8, rune locks 5, slab pooled (below). Before milestone 11:
  3 at the surface, steps 1, 2, 6, 18, 8, 3, 1.5 at once, rune locks 12.
- **Ore value:** common `3 x 12^biome`, rare x5. Value outgrows HP slightly so
  each biome feels richer.
- **Shop cost:** `base x 1.15^level` for every line, as specified. Lines with
  few meaningful steps (Reach, Bit Width) use many small steps or a cap
  rather than a different curve.
- **Blueprints:** fixed Plate Core prices; picks 3, 3, 5, 6, 7, 8, 9, the
  other sixteen 1-4. A run earns about 45-50 cores.
- **XP:** level N needs `600 x 1.1^N` XP (milestone 11; it was `400 x
  1.135^N`, and later levels came every ten minutes); a tile gives XP equal to its
  material multiplier x (biome index + 1), whatever broke it. At most one
  level-up a minute. Target: a level every 1-4 minutes (see milestone 7).

## Cave-ins (built in milestone 3; first numbers)

The system must be worth learning without making plain clicking pointless.

| Number | Value | Meaning |
| --- | --- | --- |
| Trembling time | 0.5 s | Warning before an unsupported mass falls |
| Impact energy | `CollapsePower x rows` | Rows = height of the gap under the column |
| Collapse Power | `(0.12 + 0.004 L) x pickDps` (milestone 11; was `0.8 x` Pick Power of the same level) | A share of the pick's damage a second: it keeps up with depth by itself |
| Shatter chance | `clamp(energy / tileHp, 0.1, 1)` | Else the tile becomes rubble |
| Rubble HP | 30 % of the source tile | Loose Ground: x0.95 per level, 30 levels |
| Impact damage | `energy` to the tile landed on | Halved for every rubble tile it passes through; Aftershock gives it a radius |
| Rubble that falls again | half the energy; shatters only from 2 rows up | |
| Rubble slides | 2 per fresh tile | Then it only drops straight |
| Bounty | `0.05 x` a tile of the biome's common ore (with its value line) per tile that fell | Paid at once; x Dividend x chain x quake. Was `0.035 x HP`: it grew with damage and fed itself |
| Gravity Dividend | +25 %, +5 % per level | On the bounty and on ore the cave-in frees |
| Chain window | 2 s, +0.25 s per level, cap 10 s | Each link: x1.2 |
| Smallest cave-in | 6 tiles | Fewer is a "crumble": no bounty, magnitude, chain or charge |
| Magnitude | `log10(HP that fell) + 1` | Display only |
| Seismograph | full after 1200 tiles | +25 % charge per chain link |
| Quake | 10 s: ore and bounty x2; 3 exposed tiles lose 34 % HP every 8 ticks | |
| Soft seams | every 9-16 rows, first at 8 m; sand x0.35, shale x0.9 of base HP | Ore threshold -0.03 in the 5 rows above |
| Gravity shop costs | Collapse Power 30, Loose Ground 45, Stress Sense 50, Dividend 60, Long Echo 70, Aftershock 80 | x1.15 per level |

Guard rails for the balance milestone:

- A thin wall-to-wall cut under a tall mass is the cheapest possible cave-in.
  It must stay clearly better than digging, and must not run away.
- Starting Collapse Power leaves a one-row fall mostly as rubble (about a
  quarter shatters at 8 m); the shop line and taller cavities turn falls
  into direct loot.
- Machines alone should cause a cave-in every 1-2 minutes by mid-game
  (milestone 4).

### Measured (milestone 3)

Two headless bots on the same two seeds. The digger plays as in milestone
2. The caver also cuts every seam to both walls as soon as its shaft has
passed it, digs any exposed ore (rubble included) and buys the cheapest of
all fourteen lines.

| Depth | Digger: time, earned | Caver: time, earned, cave-ins |
| --- | --- | --- |
| 25 m | 0.9 min, $60-108 | 0.9 min, $186-237, 2-4 |
| 50 m | 1.7-1.8 min, $190-239 | 1.9-2.0 min, $425-469, 6-8 |
| 100 m | 4.1-5.3 min, $526-596 | 4.2-4.3 min, $1.3K-1.8K, 12-15 |
| 150 m | 10.6-12.5 min, $2.9K-3.3K | 9.5-9.7 min, $10K-12.6K, 19-20 |

So cave-ins pay about 2.5x by 100 m and 3.5x by 150 m at the same or
better pace, and the first Quake comes after about four minutes of
relentless play. That is the intended direction ("several times better")
and probably too generous deeper down; the bounty factor is the knob.
Without the bounty the caver earned only about 30 % more than the digger at
100 m, for more work: not enough to change how anyone plays.
Not measured: a human hand, and whether it is fun.

## Shop and machines (built in milestone 4; first numbers)

Every cost is `base x 1.15^level` (bases and caps in CONTENT.md). Pick
power below means `pickPower(level)` of the same table.

| Number | Value | Meaning |
| --- | --- | --- |
| Crit chance | 5 % at level 1, +1.5 % a level, cap 50 % | Critical Eye, 31 levels |
| Crit damage | `x(3 + 0.25 L)`, 60 levels | Heavy Head; Double Crit rolls a crit once more, and a second crit doubles the hit (it used to square the multiplier) |
| Splinter | 6 % at level 1, +1.25 % a level, cap 55 % | A broken tile hits its four neighbors for 40 % of the damage; 3 generations with Chain Splinter |
| Luck | 4 % at level 1, +1 % a level, cap 60 % | Double ore; a fifth of them triple with Triple Find |
| Spark Strike, Crackle | 25 % of a hit | To one exposed tile within 2.5 tiles / to the four tiles around a crit |
| Momentum | up to +50 % swings over 3 s of holding | |
| Market Contact | `x(1 + 0.1 L)` sale price, 50 levels | Bonus Trip: every 10th trip x2 |
| Quick Hands | waiting and unloading `x0.92^L`, 26 levels | Instant Unload at 25 |
| Express Sale | sells 50 m below the surface | When the shaft is deeper than that |
| Deep Magnet | every 1.5 s | Pulls the nearest ore-bearing rubble apart within the magnet's range |
| Drill | `(0.3 + 0.012 (L - 1)) x pickDps` per tile under the bit (milestone 11; was `4 x pickPower(L - 1)`) | Level 1 installs the rig; Second Bit x2; Spark Bit adds 25 % to the row below |
| Bit Width | 2, 3, 4 columns | |
| Overdrive | x5 for `3 + 0.5 L` s, 45 s cooldown | 30 levels; Hot Cables doubles the lift's speed meanwhile |
| Moles | `(0.15 + 0.008 L) x pickDps` (was `2.5 x pickPower(L)`) | Claws; Sharp Claws: crits at the pick's chance, at least 10 % |
| Mole speed | `2.5 + 0.15 L` tiles per second | Legs, 40 levels |
| Sacks | L gems per mole | 20 levels; Collector picks up whatever they pass |
| Nose | 12 % + 2.7 % a level, cap 90 % | Chance a mole goes after ore it smells |
| Galleries | the next seam 5-18 rows below the last, else a plain row 12 below | One mole per side; the charge pops 0.8 s after the mole is clear |
| Blast damage | `(1.5 + 0.1 (L - 1)) s x pickDps` (was `12 x pickPower(L - 1)`) | Powder; level 1 brings a full store |
| Blast radius | `1.6 + 0.1 L` tiles, cap 4.6 | The rim takes 50 % |
| Charges | one per `40 x 0.94^L` s; store 1 + Stockpile (up to 5) | Fuse Factory, 30 levels |
| Shaped Charge | keystones take `x(1 + 0.5 L)` | Pillar Breaker: keystones always break |
| Burning Ground | 15 % of the blast's damage per second for 4 s | |
| Aftermath | a second blast at 60 % after 0.4 s | |
| Jackpot | 10 % of cave-ins pay x5 | Dividend 25 |
| Splash | 50 % of the impact to the tiles beside | Collapse Power 25 |
| Crack Supports | 25 % of the impact to keystones within 3 tiles | At most 3 landing columns per tick |
| Echo Charge | chains fill the seismograph twice as fast | |
| Chain bonus | x1.2 a link, **at most 6 links (x3.0)** | New cap, see DECISIONS.md |
| Fall energy | Collapse Power x rows, **at most 16 rows** | New cap, see DECISIONS.md |
| Rich Veins | ore thresholds 0.04 lower in untouched ground of the biome | |
| Lantern Oil | radius `132 + 6 L` px, 30 levels | Bright Lantern adds a second light 1.8x as wide |

### Measured (milestone 4)

Headless bots, seeds 7 and 99. "Caver" plays like the milestone 3 caver
(cuts every seam, digs exposed ore, buys the cheapest line); "with
machines" also buys each machine as soon as it can, throws dynamite at the
dig front whenever a charge is ready and keeps Overdrive running.

| Depth | Caver, milestone 3's 14 lines | Caver, all lines, no machines | Caver with machines |
| --- | --- | --- | --- |
| 150 m | 9.4-9.6 min | 9.3 min | 9.6-9.7 min |
| 250 m | 13.8-14.1 min | 12.8-13.6 min | 14.7-14.8 min |
| 400 m | 15.9-16.2 min | 13.4-14.2 min | 15.7-16.6 min |
| 600 m (the Core) | 21.7-23.8 min | 13.6-14.5 min | 15.9-17.0 min |

So up to about 250 m every variant is within 15 % of the others; past it,
income grows about tenfold per 50 m and the bot reaches the Core in a
quarter of an hour. That was already true with milestone 3's lines (22-24
minutes); the new lines make the deep part faster still. Reach is part of
it but not the root: a bot that never buys Reach still reached the Core in
42 minutes. The growth curves themselves (ore value x12 per biome against
HP x10, stacking multipliers) are milestone 11's job; slabs (milestone 5)
add a gate every 100 m. Before the two caps above, a chain of cave-ins fed
by impacts reached link 13 (x8.9) and the bot's economy grew by 10^4 in
half a minute.

Machines alone, from a plain digger's state at 150 m (its machines: rig
level 1, one mole), ten minutes each:

| | Depth gained | Income | Cave-ins |
| --- | --- | --- | --- |
| Active (digging, abilities) | 44-50 m | $295-504 per min | 0.2-0.7 per min (the mole's) |
| Idle, buying machine levels | 13-15 m | $66-110 per min | 0.3-0.6 per min |
| Idle, buying nothing | 8 m | $54-60 per min | 0.2-0.6 per min |

Idle reaches about 30 % of active depth speed and 20-30 % of its income
(target: about 40 % by mid-game), and one mole without upgrades causes a
cave-in every two to three minutes (target: one every 1-2 minutes by
mid-game, which more moles reach). With the first numbers (drill 1.5x and
moles 1.5x pick power) idle gained 0-4 m in ten minutes; that is why both
were raised.

Not measured: a human hand, and whether the machines are fun to watch.

## Slabs (built in milestone 5)

Target: a slab fight lasts 60-120 s for a player at the expected power, and
about a third of that with a well-prepared roof drop.

| Thing | Value |
| --- | --- |
| Pool | 100 x a rock tile's HP at the slab's top row (150 before milestone 11): 14K at 97 m, 490K, 204M, 103G, 12.9T, 188T and 2.5e15 at 697 m (x10 per biome times the hardness step, like the rock) |
| Damage | falling rock x3, dynamite x2, anything else x1; then the slab's rule |
| Granite Shelf | after 3 s without a hit it regrows 1.5 % of its pool per second |
| Bone Plate | everything but falling rock does half |
| Mirror Plate | a hit counts only within 0.55 of the radius of a light the game knows: lift lamp 96 px, rig lamp 54 (80 in Overdrive), mole lamps 30, crystal clusters 84, a blast 2.5x its radius for 1 s, a Crystal Pick crit flash 72 px for 3 s. The lantern does not count |
| Payout | 400 tiles' worth of the biome's common ore, with its value line, at the market's price (about four to ten minutes of income); Plate Cores 3, 3, 4, 4, 5, 5, 6; a chest of at least rare rarity |
| Cracks | one level per fifth of the pool lost |

**Pick tiers** (Workshop): x2 pick power each (x3 until milestone 11: seven tiers of x3 are x2187, and with the shop on top the middle biomes went by in minutes); 3, 3, 5, 6, 7, 8 and 9 Plate
Cores (2, 2, 3, 3, 4, 4, 5 in milestone 5); each needs the one before. Passives, which stay: Copper, ore takes
double damage; Iron, half the damage carries into the tile behind; Bone,
double damage to slabs; Crystal, a crit lights 72 px for 3 s; Obsidian,
crits x1.5; Rune, every 20th hit is a blast (radius 1.6 tiles, 3x pick
power); Core, Collapse Power x2.

### Measured (milestone 5)

The bots of milestone 4, now also building the next pick as soon as the
cores allow. Seeds 7 and 99, a caver without machines and one with them.

| | Without machines | With machines |
| --- | --- | --- |
| First slab met | 3.6-3.8 min | 3.5 min |
| First slab fight | 93-146 s | 96-143 s |
| Its payout | 8-10 minutes of income | 9-11 minutes of income |
| Granite Shelf fight | 3-13 s | 3-4 s |
| Bone and Mirror Plate fights | 0-1 s | 0-1 s |
| 250 m | 5.9-8.3 min | 5.9-6.8 min |
| 400 m | 6.1-8.5 min | 6.0-7.0 min |

Without slabs (milestone 4) the same bots reached 250 m in 12.8-14.8 minutes
and 400 m in 13.4-16.6. So slabs do not gate the runaway economy; they bring
it forward to about 150 m: the payout and the pick tiers fund it. The pick
does most of the damage to a slab (80-100 % in most fights, since a swing
with Reach hits several plate tiles at once); falling rock did 70-95 % in a
few. With pick tiers at x2 instead of x3 the bots still reached 250 m in
6.5-9.2 minutes, and without any pick tier (and with the first payout) in
9.4-11.2: the tiers are not the root. A payout of 0.6 of the pool (the first guess) was 12-16 minutes
of income at the first slab.

The first fight is on target; every later one is far below it. Fixing that
means fixing the growth curves (milestone 11, or earlier: USER_QUESTIONS
P1). Not measured: a human hand.

## Finds (built in milestone 5)

| Thing | Value |
| --- | --- |
| Rarity weights | common 60, rare 28, epic 10, legendary 2 |
| Caches (Topsoil, from 12 m) | 1 in 380 soil cells (about 5); 8, 25, 80 or 250 tiles' worth of the biome's common ore in cash; 0, 0, 1 or 2 Plate Cores |
| Geodes (Stone) | 1 in 330 rock cells (about 7); 6, 10, 18 or 32 gems of the rare ore (each a quarter of a rare tile), plus the Geode Cracker's level |
| Fossils (Fossil Beds) | 1 in 200 cells (about 11); whole with 25 % x Fossil Brush (`1 + 0.1 L`) by pick or with Clean Cut, half that otherwise; crumbled, 3 tiles' worth; a piece already owned, 12 tiles' worth |
| Crystal clusters (Crystal Caves) | a chance of 45 % per block of 4 x 5 cells (about 50); 6 gems of the common ore; a light of 84 px while exposed |
| Slab chest | at least rare |
| Falling | a find that falls always cracks open; Fossil Beds rock shatters on landing twice as often |

## First balance pass (milestone 6)

Asked as P1 after milestone 5 and taken as the default: bots broke every
slab after the first in seconds and reached 400 m in 6-8.5 minutes. The
causes, found by splitting income by source and following it level by
level:

- the cave-in bounty, slab payouts and flags were shares of tile HP, which
  grew with the damage the player bought, so damage paid for itself;
- Double Crit squared the crit multiplier, so crit damage grew with the
  square of Heavy Head;
- several open-ended lines (Heavy Head, Market Contact, Dividend, the value
  lines) fed each other with a loop gain above one;
- pick tiers came faster than the slabs grew harder;
- cheap breadth (Reach, Swing Speed, crits) left a surplus from 100 to
  400 m.

So: bounty, payouts and flags follow the ore's value; those lines have
caps; Double Crit doubles; each biome has its own hardness step; Pick Power
grows `1.06^L` instead of `1.09^L`; picks cost more. Measured afterwards
(milestone 6 not yet built, deep biomes still plain): 600 m in 40-56
minutes, 700 m in 58-76, slab fights 9-252 s.

## Magma, Ruins, Core (built in milestone 6)

| Thing | Value |
| --- | --- |
| Heat | 0.26 per second of swinging in the Magma (the gauge runs 0..1, the same at any swing speed); x2 next to lava; x2 on a venting slab; drains 0.32 per second after 0.4 s at rest |
| Overheat | at full heat the pick stops until heat is back to 0.35 (about 4 s of swinging, then 2 s of rest, with no upgrades) |
| Heat Shield | heat x0.95 per level, 30 levels, base cost that of the Magma's value line; Cool Head (25): an overheated pick cools twice as fast |
| Coolant Pump | heat drains twice as fast |
| Lava pockets | one chance in 7 x 7 cells, 30 %; a pocket pours 3 cells of lava; by pick +0.3 heat |
| Lava | moves a cell every 5 ticks: down, or along a floor at most 3 cells; sets into slag (heavy rubble) after 5 s at rest; steam in the lift's columns |
| Heavy rock | Magma rock lands 1.5x as hard (its shatter chance is unchanged) |
| Basalt Cap | picks heat x2 on it; every 10 % of its pool, 3 cells of lava seep up next to the hit |
| Ruins | each 10 x 10 block beside the shaft: a room (38 %) or an arch (30 %); a room holds a relic chest 60 % of the time and two rune stones in its walls; one rune stone in 300 ruin cells besides |
| Arches | arch stones 8x rock; the keystone 2x; breaking it breaks every arch stone joined to it, one ring every 4 ticks |
| Rune stones | a Lost Tablets piece (the first missing); owned already: 15 tiles' worth |
| Relic chests | a Royal Regalia piece (the first missing), 40 tiles' worth of cash (+30 if the piece is owned), 1 Plate Core |
| Sealed Floor | four rune locks (12x rock) at columns 3, 9, 14, 20 of its top row; no damage while one is left |
| Core regrowth | a cell open 8 s with 2+ core-rock neighbors grows shut at 8 % a second (about 12 s more), never in the lift's columns, under the drill or where something stands |
| The Bedrock | one rule per fifth of its pool: regrows, armored, only where lit, venting, sealed (four rune locks appear at 80 %, and the blow that gets there stops there) |
| Deep cave-ins | from the Fossil Beds down, the first cave-in of 30, 60 and 120 tiles in each biome drops a Plate Core (up to 15 a run) |
| Work light | 0.3 in the Crystal Caves, back up to 0.46 from 415 m |

## Workshop (built in milestone 6)

| Blueprint | Cores | Numbers |
| --- | --- | --- |
| Coolant Pump | 2 | heat drains x2 |
| Lantern Rig | 2 | the cage's lamp reaches 168 px (96 without) |
| Ore Scanner, Seam Finder, Stress Lens | 2, 1, 1 | view only |
| Conveyor | 2 | gems on a floor roll 28 px/s toward the shaft; a rubble tile near the dig front moves a cell every 1.5 s |
| Rubble Chute | 2 | a rubble tile under or beside the parked cage crumbles into it every 0.5 s |
| Slab Bit | 2 | the drill hits slabs x3 |
| Second Cage | 3 | a counterweighted twin: no trip down, only the way up |
| Flare | 2 | burns 20 s, a light of 84 px; ready again after 25 s |
| Pillar Charges | 3 | breaks the tile within 6 tiles of the pointer that holds the most rock; every 20 s |
| Auto-Overdrive | 2 | Overdrive whenever it is ready |
| Auto-Mortar | 3 | while the store is full, every 4 s a stick at the exposed keystone near the dig front that holds the most |
| Seismic Hammer | 4 | every exposed tile within 11 rows of the pointer takes 4 pick hits, then every keystone there breaks; every 120 s |
| Sweeper Moles | 2 | each mole pulls a rubble tile within 3 tiles apart every 3 s |
| Auto-Buyer | 3 | the cheapest level of a switched-on group, twice a second |

### Measured (milestone 6)

The bots of milestone 5, now digging to each rune lock of a sealed plate,
building only picks in the Workshop. With machines, two seeds; minutes per
100 m:

| Seed | Topsoil | Stone | Fossil | Crystal | Magma | Ruins | Core | 600 m | 700 m |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 7 | 7.4 | 10.5 | 7.9 | 6.8 | 21.1 | 8.3 | 8.9 | 62 min | 71 min |
| 99 | 5.8 | 3.8 | 2.9 | 2.0 | 6.5 | 8.0 | 9.7 | 29 min | 39 min |

Slab fights: 158, 120, 83, 82, 256, 155, 243 s (seed 7) and 127, 46, 13,
9, 55, 173, 237 s (seed 99). Payouts 3.4-10.6 minutes of income. With the
old pick prices the new Plate Cores bought every pick a tier early: 700 m
in 29-47 minutes, and the deep biomes went faster than the shallow ones.
The Magma is where the pick-heavy bot (seed 7) slows down most: heat.
Bots never rest; a human is slower. Final tuning: milestone 11 (R1).

## The meta layer (built in milestone 7)

### Levels and perks

| Number | Value | Meaning |
| --- | --- | --- |
| XP per tile | material x (biome + 1) | dirt 1, rock 2.5, ore 3.75, rubble a third; Field Notes x(1 + 0.1 a level), 20 levels at most |
| Level N to N + 1 | `400 x 1.135^N` XP | a run yields about 350,000 XP |
| Level spacing | at most one a minute | XP that floods in (machines in a new biome, a slab) gives its levels one by one |
| A slab | `120 x 2.5 x (biome + 1)` XP | |
| Perk points | 1, 2, 3, 5 | common, rare, epic, legendary (the chest odds) |
| Perk steps | Heavy Hands +4 %, Deep Bite and Stone Reader +6 %, Build-Up +5 %, Twin Picks 5 %, Fat Veins and Appraiser +3 %, ... | per point; all in `PERK_STEP`. Halved after the first measurement: perks doubled the bots' pace |
| Offers waiting | 9 | levels beyond that give no offer |

### Museum

| Number | Value |
| --- | --- |
| Pieces from finds | caches in Topsoil 50 %, geodes 40 %, crystal clusters 10 %, lava pockets 30 %, star diamond 15 % (fossils, rune stones and relics always) |
| A piece already owned | sells for 12 tiles' worth (runes and relics as before) |
| Set bonuses | Topsoil Oddities +10 % pick; Miner's Kit +1 Winch level a piece; Sea Floor +25 % Fossil Beds ore; Thunder Lizard +1 mole; Crystal Garden +20 % lantern; Fire Glass -20 % heat; Royal Regalia +15 % ore; Lost Tablets +25 % Collapse Power; Heart of the World +10 % Core Shards (milestone 8) |

### Contracts, trophies, events

| Number | Value | Meaning |
| --- | --- | --- |
| Contracts | from 25 m, 3 slots (4 with the Fourth Contract) | a slot refills 150 s after its contract is done; one swap every 45 s |
| Reward | 8 s of recent income (x1-1.5 by kind), at least 10 tiles' worth | recent income: an average over about 3 minutes, contract pay left out. A fixed 50 tiles was 70 % of all income in the first minutes |
| Contract Board | +5 % a level, 20 levels | uncapped, a bot had it (and Field Notes) at x8 |
| Extras | a Plate Core 5 %, a buff 15 % | buffs: x2 pick damage, ore value, lift speed or Collapse Power for 60 s |
| Trophies | +3 % a trophy to the stat of its group (+1 % before milestone 11; most are won on the first run, so they are what makes the second run quicker) | depth: pick; wealth: sale; cave-ins: Collapse Power; bosses: slab damage; machines: machine damage; museum: ore; secrets: luck |
| Events | from 10 m; the first after 4 min, then every 3-5.5 min | Golden Vein 35, Gem Rain 30, Lost Cart 20, Tremor 15 (weights) |
| Golden Vein | 8 tiles for 20 s, 10 tiles' worth each | Gem Rain: 10 s, a gem every 5 ticks worth half a tile (rare x3); Lost Cart: 34 px/s over 5+ open cells, a rare chest; Tremor: every damaged tile within 14 rows |

### Measured (milestone 7)

The bots of milestone 6, with machines, taking the first card of every
offer. Minutes to each depth:

| Seed | Perks | 100 m | 200 m | 300 m | 400 m | 500 m | 600 m | 700 m |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 7 | none | 7.4 | 14.9 | 20.4 | 22.2 | 27.6 | 32.6 | 39.4 |
| 7 | taken | 6.8 | 15.0 | 17.7 | 19.3 | 24.5 | 27.6 | 31.3 |
| 99 | none | 2.7 | 5.5 | 7.8 | 9.3 | 12.8 | 17.4 | 23.6 |
| 99 | taken | 2.7 | 5.5 | 7.4 | 8.8 | 11.1 | 13.3 | 16.1 |

Milestone 6 with the same bots: 62 and 29 minutes to 600 m. The meta
layer roughly doubles a bot's pace; switching one system off at a time
(seed 7, no perks) put contracts first (x1.5 when they still paid 50 tiles
and the board was uncapped), then trophies (x1.3) and events (x1.1); the
museum changed little. Seed 7 gets its first level after 1.2 minutes, the
second after 2.7, then one about every minute; 25 levels in the run.
Achievements: 47-48 of 60 in a run. Events: about one every 5 minutes.
Final pacing stays with milestone 11 (R1).

## Prestige (built in milestone 8)

- The Shift opens at 600 m (`SHIFT_FROM_M`).
- Shards per Shift: `floor((8 + 2 x slabs broken this run +
  floor(sqrt(cash earned this run / 1e12)) + 25 if the Heart broke this
  run) x Heart of the World (1.1) x Shard Seeker (1.1))` (`shardsFor`).
  The draft said lifetime cash; it is the run's, so a long stay in one run
  pays in the square root only. About 22 at the first Shifts (milestone 8:
  10 + 4 a slab, 34-41), more once the cash of a run reaches the trillions.
- Tree node costs (`game/tree.ts`): 1-6 near the root, 5-14 along the
  branches, 30 for each keystone; 346 in all. Values are the nodes' own:
  +10 % to +25 % for the plain ones, x1.4 for the big ones near the end of
  a line (milestone 11 halved them: +20 % to +50 % and x2 made every Shift
  about twice as fast as the one before).
- Shift cards (`SHIFT_CARDS`): gains of +25 % to +50 % against costs of
  +10 % to +50 % HP, -20 % lift, -40 % light and the like; they stack.
- A first Shift (about 30 shards) should make the next run about 3x faster.
  Measured in milestone 11: about 22 shards and the first run's trophies
  make the second run about twice as fast (98 to 52 minutes to the Core).

### The Heart (built in milestone 8)

| Number | Value |
| --- | --- |
| Pool | 12 x The Bedrock's (`HEART_POOL_MULT`; 200 in milestone 8, which no one broke before the twentieth Shift once the machines worked with the pick) |
| Beat | every 1.6 s (`HEART_BEAT_SECONDS`) |
| Heal per beat | 0.4 % of the pool (15 % a minute); 3 % (about 110 % a minute) once nothing has hit it for 5 s |
| Falling rock, dynamite | x3, x2, like a slab |
| Payout | 2000 tiles' worth of Core ore at the market's price, 12 Plate Cores, a legendary chest, +25 shards |

The heal is what makes it a gate: the damage per minute has to beat 15 %
of the pool, so time alone does not break it.

### Measured (milestone 8)

Pacing bots (machines on, cheapest takeable tree node first, the first
card offered, two seeds, the pick on the Heart once its chamber is open):

| Run | To the Core (seed 7 / 99) | Shards at the Shift |
| --- | --- | --- |
| 1 | 27.3 / 15.9 min | 41 / 41 |
| 2 | 8.7 / 6.5 min | 42 / 42 |
| 3 | 3.7 / 3.3 min | 42 / 42 |
| 4 | 2.0 / 1.8 min | 44 / 72 (the Heart) |
| 5 | 1.2 / 1.5 min | 81 (the Heart) / 48 |

- The second run is 2.4-3.1x faster than the first (the plan: about 3x).
  A first try with Copper Start at 4 shards and $1,000 of seed money made
  it 5x; they now cost 6 shards and give $500 (Iron Start 14).
- The Heart: on the first runs the bot's damage never got ahead of the
  beat (its pool stayed full). With a pool of 100 Bedrocks it fell after
  3-4 Shifts in 4-5 minutes of fighting; with 200 (built) after 3-4 Shifts
  as well, in 10-13 minutes. The bot uses the pick only; dropping the
  chamber's ceiling on it (x3) is faster. The plan says 4-6 Shifts: final
  tuning in milestone 11 (USER_QUESTIONS T1, T2).
- Later runs snowball (a minute or two to the Core by the fifth run);
  also milestone 11.

## Offline (built in milestone 8)

`cash = incomeRate x min(time away, 8 h) x efficiency`, efficiency 50 %
plus 2 points a Night Shift level plus 25 for Night Owl, at most 100 %;
nothing under a minute away (`OFFLINE_MIN_SECONDS`). `incomeRate` is the
moving average the contracts already use (about three minutes, contract
pay left out). Depth does not advance offline.

## The factory (built in milestone 9)

- **Ingots:** every gem the cage sells brings ore units (its biome's
  number, 1-7) into the Smelter's hopper; `SMELT_UNITS_PER_INGOT` = 10
  units make an ingot. The Smelter melts `1 x (1 + 0.25 x (level - 1))`
  units a second and its hopper holds 120 s of that (more ore is simply
  sold). Early on the cage is the limit (about 8-30 units a trip), later
  the Smelter.
- **Costs:** the Smelter's first level is $250, every other first level
  and every upgrade is ingots, `ceil(base x 1.15^level)` with bases 2
  (Smelter), 3 (Forge), 6 (Drone Bay), 10 (Assembly Line), 15 (Refinery).
  Floors stop at level 25 (`FACTORY_MAX_LEVEL`): an uncapped multiplier
  line runs away once income soars.
- **Effects at level 25:** Forge pick power x3.5, Assembly Line machines
  x3.5, Refinery sale price x2, Drone Bay five drones at 30 % x 4.6 = 138 %
  of the pick each, twice a second (a pick held down swings six times a
  second, so five such drones dig about as much as two players).
- **Drones** fly at 150 px/s (three times that when far), look for rock
  within six rows above the dig front and one below, and never touch a slab
  or the Heart.
- **The swarm** (update 1): a drone every 2 levels of the Drone Bay, 13 at
  most (`DRONE_EVERY`, `DRONE_MAX`; were 5 and 5): at level 25, 13 drones
  at 138 % of the pick's power each, twice a second. Sappers search for
  their keystone once a second (`SAPPER_LOOK_SECONDS`) within 24 rows of
  the front (`SAPPER_ROWS`); a Hauler sends the gems within 28 px
  (`HAUL_RADIUS`); a drone's lamp counts for the Mirror Plate within 0.55
  of 36 px (`DRONE_LAMP_RADIUS`). The Perk Picker waits 8 s
  (`PERK_PICKER_SECONDS`); the Pick Smith and the Factory Foreman look
  once a second (`SMITH_SECONDS`).

### Measured (milestone 9)

The bot of milestones 6-8, which now also builds the cheapest factory
floor it can afford; first run, minutes, average of eight seeds (1-8):

| | 100 m | 200 m | 300 m |
| --- | --- | --- | --- |
| Milestone 8 code | 6.45 | 12.94 | 15.08 |
| Milestone 9, no factory | 6.65 | 12.79 | 15.35 |
| Milestone 9, no factory, no reamer | 6.55 | 13.15 | 15.98 |
| Milestone 9 with the factory | 6.65 | 12.44 | 14.39 |

To the Core (600 m), seeds 7 and 99: 25.9 and 21.0 minutes without the
factory, 22.6 and 16.9 with it (milestone 8: 27.3 and 15.9). By the Core
the bot had the Smelter at 15-17, the Forge at 12-13, the Drone Bay at 7-8
(two drones), the Assembly Line at 3-5 and the Refinery at 0-1, from 300-400
ingots. The drones broke only 11-20 tiles on the way: their worth is the
idle digging they add and the cave-ins they start, not depth. The factory
makes the first run about 5 % faster by 300 m and 13 % by the Core;
milestone 11 tunes it with the rest.

## Tuning method (built in milestone 11)

1. `npm run sim` plays the pure game logic with scripted players on eight
   seeds (ARCHITECTURE.md, "The simulator"). The targets are checked
   against `player`, a model of an attentive person: it digs in stretches
   of 25-75 s with pauses of 6-20 s (none in a boss fight), needs up to
   0.35 s to aim at a tile four or more away, looks at the shop every
   20-45 s and at every pause and then spends everything, cheapest first
   (a new machine first), cuts along the soft seams, throws dynamite and
   starts Overdrive every 8 s when it can, and takes cards and tree nodes
   at random. `bot` never rests, buys a level a tick and takes the first
   card and the cheapest node: an upper bound for the first run. `idle`
   never swings and shops every one or two minutes; `digger` and `hands`
   look for a dominant strategy.
2. Output (`artifacts/sim/report.md`): minutes to each depth, the firsts,
   minutes in each biome, cave-ins a minute, cash by source, ore by what
   broke it, the rhythm of purchases (slab fights are something to do, not
   a wait), cash, power and levels at each slab, slab fights; every run of
   a campaign with Shifts until the Heart and the credits; the idle share
   (forks of the first run at 200, 300 and 400 m, eight minutes with the
   hands and with the machines alone); with `--beyond`, the hours until
   the tree, the trophies and the museum are whole.
3. Tune in order: the first run (hardness steps, tile HP, slab pools), the
   purchase rhythm, the machines and the guard rails, then the runs after
   a Shift (shards, tree, trophies) and the Heart last.
4. Confirm with real play sessions: the simulator only finds the
   neighborhood, and a first run by a person who is still learning will
   be slower than its model.

## Measured (milestone 11)

`npm run sim -- --beyond --hours 14` (eight seeds, `player` and `bot`,
224 hours of play in 25 minutes) and `npm run sim -- --first --profiles
player,digger,hands` for the strategies. The full report lands in
`artifacts/sim/report.md`; these are its means.

**The first run** (`player`; the bot in brackets):

| Target | Plan | Measured |
| --- | --- | --- |
| First sale, purchase, cave-in, level | < 1, < 2, < 3, ~4 min | 0.2, 0.6, 1.3, 4.5 min |
| First slab (100 m) | 10-12 min | 10.4 min (8.5-12.1) |
| Minutes in each biome | 11 / 14 / 17 / 20 / 24 / 28 | 10.4 / 14.2 / 13.8 / 14.3 / 18.7 / 26.4 |
| The Core (600 m) | about 2 h (1.5-2.5 h) | 98 min (89-106; the bot 85) |
| Slab fights | 60-120 s | 160, 83, 24, 56, 142 and 368 s (the Sealed Floor, rune locks first) |
| Something to buy or choose | every 30-60 s | 20 purchases a minute; the longest wait 101 s on average (at most 155 s), 2 % of the run in waits over a minute; slab fights not counted |
| Cave-ins | | 0.8 a minute of 6 tiles or more; about 100 in a run |
| Ore by what broke it | | pick 30 %, falls 18 %, machines 52 % |

The scripted person knows the game; a first run by someone still learning
it will be slower, which is why its Core comes before the two hours. The
middle biomes run a little short of their share and the last two make it
up; a biome's time moves by a minute or two between runs of nearly the
same numbers, so finer tuning waits for real play.

**After the first Shift:**

| Target | Plan | Measured |
| --- | --- | --- |
| The second run (to the Core) | about 45 min | 52 min (39-85; the bot 42) |
| Later runs | | 36, 27, 20, 15, 12 min to the Core; 79, 59, 51, 44, 40 min from Shift to Shift |
| The Heart | after 4-6 Shifts | after 4-8, 5.9 on average (the bot 5.5) |
| Credits | 6-8 h | 7.4 h (5.5-9.8; the bot 6.4) |
| Everything | 10-14 h | the whole tree at 11.6 h on every seed; the museum full at 11.6 h on half of them (the model does not hunt finds); every trophy but the two that need a hand the model lacks (Signal Fire, Stop That Cart) |

Core Shards: about 22-26 a Shift before the Heart, 40-65 after it (the
Heart's 25 and the square root of a richer run).

**The machines and the guard rails:**

| Target | Plan | Measured |
| --- | --- | --- |
| Idle share (depth, eight minutes, machines alone against hands) | about 40 % by mid-game | 54 % at 200 m, 55 % at 300 m, 50 % at 400 m (cash 70 %, 51 %, 44 %) |
| Machines alone cause a cave-in | every 1-2 minutes by mid-game | 0.5-0.6 a minute |
| Cave-ins are better than digging, but do not run away | | without the seam cuts (`digger`) the Core takes 120 min instead of 98 |
| No dominant strategy | | without machines (`hands`) the Core takes 229 min; machines alone get half as far as hands with machines; the whole game (`player`) is the fastest |

## Measured (update 1: the swarm and the Automation blueprints)

Eight seeds, the scripted person handing out the swarm's jobs (a quarter
Sappers, a quarter Haulers, one Breaker in five):

| | Milestone 11 | Update 1 |
| --- | --- | --- |
| The Core, first run | 98 min | 101 min (92-111) |
| Minutes in each biome | 10.4 / 14.2 / 13.8 / 14.3 / 18.7 / 26.4 | 10.4 / 14.2 / 13.9 / 16.7 / 20.3 / 25.4 |
| Ore by what broke it | pick 30 %, falls 18 %, machines 52 % | pick 25 %, falls 17 %, machines 58 % |
| The second run | 52 min | 55 min |
| The Heart | after 4-8 Shifts (5.9) | after 4-8 Shifts (5.8) |
| Credits | 7.4 h | 7.5 h (6.2-10.3) |

Over twenty minutes from the same moment of the first run (the depth
gained, against the active player's):

| From | Machines alone (a look every 1-2 min) | Nearly hands-free (the Automation blueprints built, a look every 10-15 min) |
| --- | --- | --- |
| 200 m | 45 % | 57 % |
| 300 m | 28 % | 32 % |
| 400 m | 48 % | 61 % |

With the automation set up the mine goes on at about half the active
speed with a look every quarter of an hour; the pick stays the fastest
way down.

## In the code today

All of it is in `game/balance.ts`. The table is milestone 2's; what
milestone 11 changed is noted (the rest of this file has the details).

| Thing | Value |
| --- | --- |
| Tile HP | 6 at the surface (3 until milestone 11), x10 per 100 m and the hardness steps; rock x2.5; ore tiles x1.5 of their host |
| Ore density | about 6 % of host tiles common, 1.5 % rare; up to 2.5 points richer at the bottom of a biome; coal guaranteed in rows 1-4 |
| Ore value per tile | `3 x 12^biome`, rare x5: coal 3, copper 15, iron 36, silver 180, amber 432, gold 2160 ...; x12 per biome below its own |
| Gems per tile | 3 common, 4 rare; the tile's value is split between them |
| Pick Power | `1.06^L x (1 + 0.1 L)` damage (was 1.09) |
| Reach | level 1 = plus shape (1.0 tiles), +0.1 per level, cap 5.0 at level 41; rim damage 50 % |
| Swing Speed | `6 x 1.04^L` hits/s while holding, cap 20; click cap 14/s |
| Winch | `6 x 1.06^L` m/s |
| Cage Size | `8 + 4 L` gems |
| Magnet Coil | `4 + 0.75 L` tiles around the parked cage, cap 24 |
| Ore value lines | `1 + 0.25 L` |
| Lift | leaves when full or 4 s after the last gem; 0.6 s to unload |
| Pointer sweep | 15 px; stray gems tag themselves after 60 s; at most 400 loose gems |
| Shop base costs | Pick Power 10, Winch 25, Reach 40, Cage Size 40, Swing Speed 50, Topsoil Ore 50, Magnet Coil 60, Stone Ore 600; x1.15 per level |
| Depth flags | every 25 m, `6 x 3 x 12^(depth / 100)` cash: six tiles of the ore at that depth |
| Value lines | Ore value `1 + 0.25 L`, 60 levels; each biome's line costs `50 x 12^biome` (two significant digits) |

### Measured (milestone 2)

A headless bot that holds the button without pause, digs a four-wide shaft
down the middle, detours to ore within five tiles and always buys the
cheapest line (two seeds):

| Depth | Time | Earned |
| --- | --- | --- |
| first purchase | 9-15 s | |
| 25 m | about 1 min | $105-141 |
| 50 m | about 2 min | $240-256 |
| 100 m | 4.3-5.1 min | $573-617 |
| 150 m | 11-12 min | $3.8K-4.8K |
| 200 m | 18-20 min | $8.3K-11K |

A bot is a lower bound: a person reads, hesitates and digs wider. The
targets above (first upgrade under 2 minutes, 100 m in 10-12 minutes with
cave-ins and a slab in the way) are in reach; Topsoil may turn out too
fast once machines exist. Not measured: a human hand.
