# Content Bible

Everything the player can find, buy, unlock or earn. This is the planned
content for the release version. **Scope confirmed by the owner on
2026-11-30** (defaults accepted, including the two additions flagged as new:
level-up perks and Shift cards). Names and effects are first drafts, numbers
are in [BALANCE.md](BALANCE.md). When content is built, this file is updated
to match the game, and every entry gets a stable `id` used by saves.

How each of these looks and sounds when it happens is the effect catalog in
[RENDERING.md](RENDERING.md), section 6. Every entry below ships together
with its effect.

Totals planned: 45 shop lines (built), 24 blueprints (built by milestone
7; five ideas became shop content in milestone 4 and were replaced), 36
perks (built), 45 tree nodes, 12 Shift cards, 9 museum sets with 40 pieces
(built), 60 achievements (built), 7 bosses (built), 5 random events (four
built in milestone 7, plus the player's own Quake).

## 1. Shop (cash, repeatable levels, cost = base x 1.15^level)

Every line that is offered has one milestone level that adds a visible
extra, so long lines keep paying out surprises. **All 45 lines are built
(milestone 4) and offered** (Geode Cracker and Fossil Brush since
milestone 5, Heat Shield since milestone 6, Field Notes and Contract Board
since milestone 7, Night Shift with offline progress in milestone 8). The
shop sorts them into nine groups; a group's icon stays dark until one of
its lines opens.

| Group | Line (`id`) | Each level | Base cost | Levels | Opens | Milestone extra |
| --- | --- | --- | --- | --- | --- | --- |
| Pick | Pick Power (`pickPower`) | damage per hit | 10 | - | from the start | 25: **Spark Strike** (`sparkStrike`): every hit throws a spark at an exposed tile nearby |
| | Reach (`reach`) | pick radius | 40 | 41 | from the start | 10: **Full Swing** (`fullSwing`): the rim of a swing hits as hard as its middle |
| | Swing Speed (`swingSpeed`) | hits per second while holding | 50 | 31 | from the start | 25: **Momentum** (`momentum`): holding speeds swings up by half over 3 s |
| | Critical Eye (`critChance`) | crit chance | 75 | 31 | 10 m | 25: **Crackle** (`crackle`): crits crack the four tiles around them |
| | Heavy Head (`critDamage`) | crit damage | 150 | 60 | Critical Eye 3 | 50: **Double Crit** (`doubleCrit`): a crit can crit once more, doubling the hit |
| | Splinter (`splinter`) | chance a broken tile hits its neighbors | 120 | 40 | 30 m | 25: **Chain Splinter** (`chainSplinter`): splinters can splinter (3 generations) |
| | Prospector's Luck (`luck`) | chance of double ore | 150 | 60 | 20 m | 50: **Triple Find** (`triple`): a fifth of lucky finds are triple |
| Lift | Winch (`winch`) | cage speed | 25 | - | first sale | 25: **Express Sale** (`expressSale`): the cage sells 50 m below the surface |
| | Cage Size (`cageSize`) | gems per trip | 40 | - | first sale | 10 / 25 / 50: **Reinforced Cage**, **Double Deck**, **Ore Hauler** (`cageTier1-3`): bigger cage sprites |
| | Magnet Coil (`magnet`) | magnet range | 60 | 27 | first sale | 25: **Deep Magnet** (`deepMagnet`): pulls ore-bearing rubble apart near the cage |
| | Market Contact (`market`) | sale price | 250 | 50 | 40 m | 50: **Bonus Trip** (`bonusTrip`): every 10th trip sells at double |
| | Quick Hands (`quickHands`) | waiting and unloading time | 90 | 26 | 15 m | 25: **Instant Unload** (`instantUnload`) |
| Drills | Drill Power (`drillPower`) | the rig's damage a second on each tile under its bit, as a share of the pick's (milestone 11); level 1 installs the rig | 100 | - | 25 m | 25: **Spark Bit** (`sparkBit`): the bit cracks the row below the next; 50: **Second Bit** (`secondBit`): twice the damage |
| | Bit Width (`bitWidth`) | 3, then 4 columns | 2500 | 2 | Drill Power 10 | |
| | Overdrive (`overdrive`) | length of the Overdrive ability | 200 | 30 | Drill Power 1 | 25: **Hot Cables** (`overdriveLift`): Overdrive also doubles the lift's speed |
| Crew | Headcount (`headcount`) | one more mole | 400 | 8 | 50 m | |
| | Claws (`claws`) | a mole's damage a second, as a share of the pick's | 150 | - | Headcount 1 | 25: **Sharp Claws** (`moleCrit`): moles land critical hits |
| | Legs (`legs`) | mole speed | 120 | 40 | Headcount 1 | 25: **Leap** (`leap`): moles jump gaps and drop faster |
| | Sacks (`sacks`) | gems a mole carries to the cage | 200 | 20 | Headcount 2 | 10: **Collector** (`collector`): moles pick up every gem they pass |
| | Nose (`nose`) | chance a mole goes after ore it smells | 300 | 30 | Headcount 3 | 25: **Vein Follow** (`veinFollow`): a mole that finds ore digs out the vein |
| Explosives | Powder (`powder`) | blast damage, in seconds of the pick's damage; level 1 brings dynamite with a full store | 500 | - | 75 m | 25: **Burning Ground** (`burningGround`): blasted rock keeps burning for 4 s |
| | Blast Radius (`blastRadius`) | blast size | 400 | 30 | Powder 1 | 20: **Aftermath** (`aftermath`): a second blast at 60 % follows |
| | Fuse Factory (`fuseFactory`) | time to make a charge | 350 | 30 | Powder 1 | 25: **Free Throw** (`freeThrow`): after a cave-in the next throw is free |
| | Stockpile (`stockpile`) | one more stored charge (up to 5) | 800 | 4 | Powder 1 | |
| | Shaped Charge (`shapedCharge`) | blast damage to keystones | 600 | - | Powder 3 | 25: **Pillar Breaker** (`pillarBreaker`): blasts always break keystones |
| Gravity | Collapse Power (`collapsePower`) | impact energy of falling rock per row fallen, as a share of the pick's damage a second | 30 | - | first cave-in | 25: **Splash** (`splash`): impacts also hit the tiles beside |
| | Loose Ground (`looseGround`) | rubble HP down | 45 | 30 | first cave-in | 25: **Self-Sweep** (`selfSweep`): rubble near the dig front falls apart |
| | Dividend (`dividend`) | cave-in payout and loot | 60 | 50 | first cave-in | 25: **Jackpot** (`jackpot`): a cave-in has a 10 % chance to pay x5 |
| | Aftershock (`aftershock`) | radius of impact damage | 80 | 31 | first cave-in | 25: **Crack Supports** (`crackSupports`): impacts crack keystones nearby |
| | Long Echo (`longEcho`) | chain window | 70 | 32 | first cave-in | 25: **Echo Charge** (`echoCharge`): chains fill the seismograph twice as fast |
| | Stress Sense (`stressSense`) | radius in which keystones show | 50 | 12 | first cave-in | 10: **Fall Numbers** (`fallNumbers`): keystones show how many tiles they hold |
| Geology | Topsoil, Stone, Fossil, Crystal, Magma, Ruins, Core Ore (`valueTopsoil` ... `valueCore`) | value of that biome's ore | 50, 600, 7.2K, 86K, 1.0M, 12M, 150M | 60 | first sale, then the biome's depth | 25: **Rich Veins** (`richVeins`): veins grow larger in untouched ground of that biome |
| Biome kit | Lantern Oil (`lanternOil`) | lantern radius | 2000 | 30 | 200 m | 25: **Bright Lantern** (`brightLantern`): a second, wide light |
| | Geode Cracker (`geodeCracker`) | gems per geode | 1500 | - | 100 m | 25: **Lucky Crack** (`luckyCrack`): a geode rolls its rarity twice and keeps the better |
| | Fossil Brush (`fossilBrush`) | collectible find chance | 9000 | 30 | 200 m | 25: **Clean Cut** (`cleanCut`): fossils come out whole by fall, blast and machine as often as by pick |
| | Heat Shield (`heatShield`) | heat per swing x0.95 | 1.0M | 30 | 400 m | 25: **Cool Head** (`coolHead`): an overheated pick cools twice as fast |
| Ledger | Field Notes (`fieldNotes`) | XP gained, +10 % a level | 500 | 20 | 50 m | |
| | Night Shift (`nightShift`) | offline share of income, 50 % + 2 points a level | 2000 | 25 | 100 m | |
| | Contract Board (`contractBoard`) | contract rewards, +5 % a level | 1000 | 20 | 25 m | |

How the shop is used: a bar of group icons (a gold mark: something new; a
green dot: something affordable), the open group's lines, and a bulk choice
(x1, x10, x100, Max). x10 and x100 buy all of it or nothing, except at a
line's cap; Max buys as many as the cash allows. A line that just opened
says NEW until it has been on screen for a moment; a thin track under each
line shows the way to its milestone, and its tooltip names the extra.

**Machines and abilities built (milestone 4):** the drill rig, moles and
dynamite (see GDD.md, "Machines and helpers"); the abilities Dynamite (key
1) and Overdrive (key 2) on a bar at the bottom of the play area.

**Ores built so far:** coal (`coal`) and copper (`copper`, rare) in Topsoil,
iron (`iron`) and silver (`silver`, rare) in Stone.

**Ground built so far:** dirt, rock, and the soft seams sand (Topsoil) and
shale (everything below, until each biome gets its own). Rubble exists in a
soil and a rock variety, each with or without the ore of its biome.

## 2. Workshop (Plate Cores, one-time blueprints)

All built (milestones 5 and 6). Shown in four groups, like the shop.

| Group | Blueprint | Effect |
| --- | --- | --- |
| Picks | Copper (`copperPick`, 3 cores) | x2 pick power (x3 before milestone 11); ore takes double damage |
| | Iron (`ironPick`, 3) | x2; half of every hit carries into the tile behind |
| | Bone (`bonePick`, 5) | x2; double damage to slabs |
| | Crystal (`crystalPick`, 6) | x2; a crit flashes and lights the rock for 3 s (it counts for the Mirror Plate) |
| | Obsidian (`obsidianPick`, 7) | x2; crits x1.5 |
| | Rune (`runePick`, 8) | x2; every 20th hit is a small blast |
| | Core (`corePick`, 9) | x2; Collapse Power x2 |
| | | Each tier needs the one before, has its own cursor and spark colors, and keeps the passives of the tiers below |
| Machines | Coolant Pump (`coolantPump`, 2) | Heat drains twice as fast |
| | Lantern Rig (`lanternRig`, 2) | The cage carries a big lamp (168 px; the Mirror Plate counts it) |
| | Ore Scanner (`oreScanner`, 2) | Ore shows through rock not yet reached, in its color |
| | Conveyor (`conveyor`, 2) | Gems on floors roll toward the shaft; now and then a rubble tile near the dig front moves a cell toward it |
| | Rubble Chute (`rubbleChute`, 2) | Rubble under and beside the parked cage crumbles straight into it |
| | Slab Bit (`slabBit`, 2) | The drill rig hits slabs three times as hard |
| | Second Cage (`secondCage`, 3) | A twin on the same rope: while the full cage rides up, the empty one comes down |
| | ~~Drill Rig, Mole Burrow, Powder Shed~~ | Replaced: the first level of Drill Power, Headcount, Powder (milestone 4) |
| Abilities | Flare (`flare`, 2) | Key 3: a flare that drops and burns for 20 s, a light the Mirror Plate counts |
| | Pillar Charges (`pillarCharges`, 3) | Key 4: blows the tile near the pointer that holds up the most rock |
| | Auto-Overdrive (`autoOverdrive`, 2) | Overdrive starts by itself whenever it is ready |
| | Auto-Mortar (`autoMortar`, 3) | While the dynamite store is full, a stick at the keystone near the dig front that holds the most |
| | Seismic Hammer (`seismicHammer`, 4) | Key 5: every exposed tile near the pointer takes four pick hits, then every keystone there breaks |
| | ~~Overdrive~~ | Replaced: comes with the rig (milestone 4) |
| Comfort | Seam Finder (`seamFinder`, 1) | Soft seams show as a faint line through rock not yet reached |
| | Stress Lens (`stressLens`, 1) | The stress view numbers every keystone; the pointer tells the magnitude of what would fall |
| | Sweeper Moles (`sweeperMoles`, 2) | Each mole pulls a rubble tile near it apart every few seconds |
| | ~~Bulk Buy~~ | Replaced: part of the shop (milestone 4) |
| | Fourth Contract (`fourthContract`, 2) | One more contract slot (milestone 7) |
| Automation (update 1) | Auto-Buyer (`autoBuyer`, 3) | Buys the cheapest level it can in the shop groups switched on (AUTO beside a group's name); it was in Comfort |
| | Perk Picker (`perkPicker`, 2) | A level-up's cards wait 8 s for the player, then the rarest is taken (between equals, the first) |
| | Pick Smith (`pickSmith`, 2) | Builds the next pick the moment there are Plate Cores for it |
| | Factory Foreman (`foreman`, 2) | Every second, raises the cheapest floor the ingots pay for (the Smelter's foundation is the player's to pay) |

## 3. Perks (level-up: choose 1 of 3, last for the run)

Rarity decides frame color and strength. Draft pool, 9 per family:

- **Striker:** Second Wind (every 10th hit crits), Follow Through (breaking a
  tile refunds the swing), Deep Bite, Stone Reader (+damage to cracked
  tiles), Ricochet, Heavy Hands, Momentum (damage ramps while holding),
  Finisher (tiles under 15 % HP break), Twin Picks.
- **Engineer:** Greased Cables, Spare Bit, Mole Whistle (click to call moles),
  Tight Schedule, Double Shift, Short Fuse, Chain Reaction (blasts detonate
  stored charges), Scrap Dealer (rubble sells), Night Crew.
- **Gravity:** Keystone Eye, Undercut (+impact from falls of 1-2 tiles),
  Avalanche (each chain link +20 %), Hollow Earth, Dust Devil (cave-ins pull
  gems to the lift), Shatterpoint, Dead Weight (heavier rock), Roof Fall
  (first cave-in each minute is doubled), Plate Hammer (+slab impact).
- **Fortune:** Fat Veins, Appraiser, Geode Sense, Pocket Change (coins from
  plain tiles), Collector (museum finds give cash), Lucky Seven, Hoarder
  (bigger trips sell better), Windfall, Jackpot (rare triple-value sale).

As built (milestone 7): every level deals three different perks the game
can use now (no drill perks before the rig, no gravity perks before the
first cave-in), each in a rarity that adds 1, 2, 3 or 5 points; a perk taken
again adds its points. What a point does is in BALANCE.md. Renamed while
building: **Build-Up** (was Momentum: up to +damage after 5 s of holding),
**Curator** (was Collector: new pieces pay, duplicates sell for more),
**Bonanza** (was Jackpot, which is already a gravity extra). Changed from
the draft: Second Wind is a sure crit every 12 - points swings (at least
every 3rd); Finisher breaks tiles under 5 % + points of their HP (at most
35 %); Mole Whistle makes moles faster at everything; Chain Reaction is a
chance a throw keeps its charge; Dust Devil makes ore a cave-in frees worth
more and fly to the lift; Roof Fall pays more for the first big cave-in of
each minute; Night Crew speeds the drill and moles while the pick rests;
Keystone Eye widens Stress Sense. Ids are stable (`perk.<id>` in the string
table).

## 4. Tectonic Tree (Core Shards, permanent)

A constellation with a spine and three branches. Costs rise outward; each
branch ends in a keystone that changes a rule.

| Branch | Nodes | Examples | Keystone |
| --- | --- | --- | --- |
| Spine: Gravity | 9 | +Collapse Power, +chain window, start with Stress Sense, quakes last longer | **Plate Tectonics:** cave-ins can drop slab fragments as loot |
| Force | 12 | +pick power, +crit, start with a Copper Pick, +dynamite | **Breaker:** every 100th hit is a free Seismic Hammer |
| Fortune | 12 | +ore value, +XP, +Plate Cores, better perk rarity, +offline | **Mother Lode:** each biome hides one giant vein |
| Machines | 12 | +drill, +mole, +lift, start with Drill Rig and Mole Burrow | **Clockwork:** machines keep 25 % of their levels through a Shift |

As built (milestone 8): 45 nodes, 346 shards in all (ids in
`game/tree.ts`, words under `tree.<id>`). Costs in brackets; a node grows
from the one before it in its line unless a parent is named. Milestone 11
halved the plain gains and turned the x2 nodes into x1.4: every Shift
compounds through them (docs/BALANCE.md, "Measured (milestone 11)").

- **Gravity (spine):** Fault Line +20 % Collapse Power (1), Long Memory
  chains stay open 1 s longer (2), Aftershocks cave-ins pay +25 % (3),
  Second Sight every run starts with Stress Sense 3 (3), Long Quake quakes
  last 50 % longer (5), Deep Fault +40 % Collapse Power (6), Seismic Ear
  the seismograph fills 30 % faster (8), Brittle Bones +10 % chance that
  falling rock shatters (10), **Plate Tectonics** a cave-in of 40 tiles or
  more has a 25 % chance to bring up a Plate Core (30).
- **Force** (from Long Memory): Heavier Head +15 % pick power (2), Keen
  Edge +5 % crit chance (3), Sharp Eye +25 % crit damage (4, from Keen
  Edge), Copper Start (6), Powder Monkey +25 % dynamite damage (5), Powder
  Start (5, from Powder Monkey), Iron Grip +25 % pick power (6), Quick
  Wrists +10 % swing speed (8, from Iron Grip), Wide Swing +0.3 tiles of
  reach (6), Iron Start (14), Titan's Grip x1.4 pick power (12),
  **Breaker** every 100th pick hit is a free Seismic Hammer (30).
- **Fortune** (from Second Sight): Prospector +15 % ore value (2), Quick
  Study +25 % XP (2), Lucky Strike +5 % Prospector's Luck (3, from Quick
  Study), Core Sense every slab drops one more Plate Core (4), Seed Money
  every run starts with $500 (3), Night Owl +25 % of the income while
  away (4, from Seed Money), Golden Touch +25 % ore value (6), Collector's
  Eye museum pieces turn up 50 % more often (6, from Golden Touch), Rare
  Finds perk cards roll their rarity twice (5), Shard Seeker +10 % Core
  Shards (8), Midas x1.4 ore value (12), **Mother Lode** every biome hides
  one giant vein of its rare ore, from the next world on (30).
- **Machines** (from Deep Fault): Oiled Gears +25 % drill damage (2),
  Strong Cables +25 % lift speed (3, from Oiled Gears), Rig Start (3),
  Burrow Start (4), Big Cage +50 % cage capacity (5, from Burrow Start),
  Sharp Claws +25 % mole damage (4), Overdrive Tuning Overdrive lasts 50 %
  longer (5), Fast Fuses dynamite charges come 50 % faster (6, from
  Overdrive Tuning), Extra Hands +1 mole (8), Twin Bits x1.4 drill damage
  (10), Express Winch x1.5 lift speed (12), **Clockwork** machines
  (drills, crew, explosives) keep 25 % of their levels through a Shift
  (30).

### Shift cards (choose 1 of 3 at each Tectonic Shift, permanent, stacking)

Brittle World, Heavy World, Rich Seams, Narrow Shaft (22 wide, +value),
Restless Ground (random tremors), Deep Roots (more pillars, bigger falls),
Glass Core, Lantern Dark, Long Slabs, Fossil Flood, Twin Veins, Quiet Earth.
Each trades a benefit for a complication so later runs play differently.

As built (milestone 8), ids in `game/balance.ts` (`SHIFT_CARDS`), words
under `card.<id>`:

| Card | Gives | Costs |
| --- | --- | --- |
| Brittle World (`brittleWorld`) | cave-ins pay +50 % | rock HP +15 % |
| Heavy World (`heavyWorld`) | +50 % Collapse Power | the lift is 20 % slower |
| Rich Seams (`richSeams`) | ore is worth +40 % | rock HP +25 % |
| Narrow Shaft (`narrowShaft`) | ore is worth +30 % | the shaft is 22 tiles wide (casing in the outer columns) |
| Restless Ground (`restlessGround`) | a Tremor every 120 s, quakes 50 % sooner | rock HP +10 % |
| Deep Roots (`deepRoots`) | cave-ins pay +40 % | rubble HP +50 % |
| Glass Core (`glassCore`) | +50 % crit damage | slabs have +25 % HP |
| Lantern Dark (`lanternDark`) | ore +25 %, finds +50 % | every light reaches 40 % less far |
| Long Slabs (`longSlabs`) | slabs pay x2 and +1 Plate Core | slabs have +50 % HP |
| Fossil Flood (`fossilFlood`) | finds come twice as often | leaner ore veins |
| Twin Veins (`twinVeins`) | richer ore veins | ore is worth 20 % less |
| Quiet Earth (`quietEarth`) | +50 % pick power | cave-ins pay 40 % less |

Deep Roots became "bounty for tougher rubble" and Restless Ground
"Tremors on a clock" (DECISIONS.md, 2026-12-01). A card taken twice counts
twice (factors multiply).

## 5. Museum (permanent)

The museum is a building on the surface that gains a wing per completed set.
Each piece has a sprite, a name and one line of flavor text. Duplicates sell.

| Set | Found in | Pieces | Set bonus |
| --- | --- | --- | --- |
| Topsoil Oddities | Topsoil caches | 4 | +10 % pick power |
| Miner's Kit | Stone geodes and caches | 4 | +1 starting lift level per piece |
| Sea Floor | Fossil Beds | 4 | +25 % Fossil Beds ore value |
| Thunder Lizard | Fossil Beds | 6 | +1 mole |
| Crystal Garden | Crystal Caves | 4 | +20 % light radius |
| Fire Glass | Magma | 4 | -20 % heat |
| Royal Regalia | Ruins | 5 | +15 % all ore value |
| Lost Tablets | Ruins rune rooms | 5 | +25 % Collapse Power |
| Heart of the World | Core | 4 | +10 % Core Shards |

As built (milestone 6): four sets can be collected so far, without bonuses
or a museum (milestone 7). **Sea Floor** and **Thunder Lizard** come from
fossils; **Lost Tablets** (`lostTablets`: Sun Tablet, Moon Tablet, Star
Tablet, River Tablet, King's Tablet) from rune stones, and **Royal
Regalia** (`royalRegalia`: Crown, Jade Scepter, Signet Ring, Chalice, Gold
Mask) from relic chests, each the first missing piece first. Fire Glass and
Heart of the World wait for the museum.

As built (milestone 7): all nine sets, 40 pieces, with their bonuses (the
Miner's Kit counts piece by piece: +1 Winch level each). The new pieces:
**Topsoil Oddities** (`topsoilOddities`, from Topsoil caches: Old Coin,
Pocket Watch, Tin Soldier, Lost Key), **Miner's Kit** (`minersKit`, from
geodes: Carbide Lamp, Hard Hat, Canary Cage, Old Pick), **Crystal Garden**
(`crystalGarden`, from crystal clusters: Twin Quartz, Moonstone, Prism,
Star Cluster), **Fire Glass** (`fireGlass`, from lava pockets: Obsidian
Mirror, Ember Glass, Magma Pearl, Ash Rose) and **Heart of the World**
(`heartOfTheWorld`, from star diamond ore: Heart Shard, Pulse Stone, World
Root, First Light). The Museum is a dock tab (it appears with the first
piece): every piece in a case, silhouettes for the missing ones, where they
come from, and each set's bonus. On the surface, left of the headframe,
stands the museum: its door lights up with the first piece, and one niche
of its frieze per whole set. Heart of the World's bonus (+10 % Core
Shards) counts since the Tectonic Shift (milestone 8). The museum outlasts
every Shift.

## 6. Bosses (slabs)

| Biome | Slab | Its rule |
| --- | --- | --- |
| Topsoil | Hardpan (`hardpan`, built) | None. Teaches the boss bar and the roof-drop |
| Stone | Granite Shelf (`granite`, built) | Regains a little HP unless hit every few seconds |
| Fossil Beds | Bone Plate (`bone`, built) | Armored: half damage from everything except impact |
| Crystal Caves | Mirror Plate (`mirror`, built) | Only takes damage where it is lit; the lantern at the pointer does not count |
| Magma | Basalt Cap (`basalt`, built) | Vents heat into the pick that strikes it (x2); every tenth of its pool lost, lava seeps up next to the hit |
| Ruins | Sealed Floor (`sealed`, built) | Four rune locks in its top row must break before it takes damage |
| Core | The Bedrock (`bedrock`, built) | The rule of each slab above in turn, one per fifth of its pool: grows back, armored, only where lit, venting, and at the last sealed with four new rune locks; under it, the Heart |
| Under the Core | **The Heart** (`Tile.Heart`, built in milestone 8) | Not a slab: 22 tiles in a chamber of their own, one pool of 200 Bedrocks. Heals 0.4 % of its pool on every beat (1.6 s), 3 % once left alone for 5 s; falling rock x3, dynamite x2. Never falls. Breaking it: credits, the Abyss, +25 shards |

Every slab is three rows of plate with one pool, a boss bar and the break
described in RENDERING.md, and drops Plate Cores (3, 3, 4, 4, 5, 5, 6) and
a chest. The Heart drops twelve and a legendary chest.

## 7. Finds and events

- **Chests and geodes** in four rarities. Opening one is a small show: lid
  pops, a colored beam of light with glow, loot arcs out.
- **Caches** (Topsoil), **geodes** (Stone), **fossils**, **crystal
  clusters** (light sources), **lava pockets**, **rune stones**.
- As built (milestone 5): caches (`find.cache`) pay cash and, from epic on,
  Plate Cores; geodes burst into gems of the biome's rare ore; crystal
  clusters light the Crystal Caves in cyan or magenta and shatter into six
  gems; fossils fill two sets so far: **Sea Floor** (Ammonite, Trilobite,
  Sea Lily, Shark Tooth) and **Thunder Lizard** (Lizard Skull, Hooked
  Claw, Vertebra, Rib, Thigh Bone, Stone Egg). The Journal's Collection
  page shows them; the museum and set bonuses come in milestone 7.
  Rarities: common, rare, epic, legendary, in white, blue, violet and gold
  (since milestone 10 a lighter blue and a deeper violet, so the two also
  differ for color-blind players; the name is always written beside them).
- As built (milestone 6): **lava pockets** (Magma) pour lava when broken;
  **rune stones** (Ruins, in room walls and scattered) give a Lost Tablets
  piece; **relic chests** (on the floors of ruin rooms) give a Royal Regalia
  piece, cash and a Plate Core; **keystones** at the top of arches bring
  the whole arch down; **rune locks** seal the Sealed Floor (and The
  Bedrock at its last phase). New ores: obsidian and ruby (Magma), jade and
  sun gold (Ruins), core ore and star diamond (Core).
- **Plate Cores from cave-ins** (milestone 6): the first cave-in of 30, 60
  and 120 tiles in each biome from the Fossil Beds down drops one.
- **Depth flags** every 25 m with a small reward and a checkpoint sound.
- Random events, announced by a banner:
  - **Golden Vein:** a glowing vein appears; mined within 20 s it pays x10.
  - **Tremor:** every cracked tile on screen breaks.
  - **Lost Cart:** a mine cart rolls through; hit it for a chest.
  - **Firefly Swarm / Gem Rain:** short pickup frenzy.
  - **Quake** (player-triggered by the seismograph): frenzy state.

## 8. Contracts and achievements

- **Contracts:** three slots of short goals with rewards (cash, Plate Cores,
  a timed buff). Templates: deliver N of an ore, reach a depth, trigger a
  cave-in of a magnitude, break N tiles without clicking, open N geodes.
- **Achievements (60):** depth (10), wealth (8), cave-ins (10), bosses (7),
  machines (8), museum (7), secrets (10). Each grants a trophy with +1 % to a
  related stat; they are mirrored to Steam achievements later.

As built (milestone 7):

- **Contracts** open at 25 m. Five kinds, made for where the mine is:
  deliver 30 of the biome's common ore or 12 of its rare one to the lift;
  reach a depth 10-20 m below the dig front (never below the slab); bring
  down 20 + 5 x biome tiles at once (more by chance); break 80 + 20 x biome
  tiles without the pick; open 2 finds (4 in the Crystal Caves; none in
  Topsoil and the Core). Each pays cash (a share of recent income), and
  sometimes a Plate Core or a buff for a minute: **Frenzy** (pick damage
  x2), **Gold Rush** (ore value x2), **Quick Lift** (lift speed x2),
  **Heavy Fall** (Collapse Power x2). One contract can be swapped every 45
  s. The **Contract Board** line raises rewards; the **Fourth Contract**
  blueprint (2 cores) adds a slot. The HUD lists them under the cage; the
  Journal's first page has the details and the swap.
- **Achievements:** all 60 (ids in `game/achievements.ts`, names in the
  string table), with the trophy of each group: depth pick damage, wealth
  sale price, cave-ins Collapse Power, bosses slab damage, machines machine
  damage, museum ore value, secrets luck. A toast for each (one for a crowd,
  as when an old save catches up); the Journal's Trophies page shows every
  one, its progress, and a "?" for secrets not yet found.
- **Random events** (from 10 m, about one every 3-5.5 minutes): the
  **Golden Vein** (8 tiles near the dig front turn to gold for 20 s; each
  broken in time pays 10 tiles' worth of the biome's rare ore), **Gem
  Rain** (10 s of gems falling across the shaft), the **Lost Cart** (rolls
  along a floor near the dig front; click it for a rare chest) and the
  **Tremor** (every damaged tile within 14 rows of the dig front breaks).
  The Firefly Swarm is not built.

## 9. The factory (ingots, built in milestone 9)

A tower on the surface beside the headframe, one floor above the other,
built and upgraded in the Factory tab (from 30 m). Ingots come only from
the Smelter, which melts the ore the cage sells (the sale pays in full as
before). Like the shop it belongs to the run. Floors stop at level 25;
every level costs x1.15 the last.

| id | Floor | Opens | First level | Each level |
| --- | --- | --- | --- | --- |
| `smelter` | Smelter | 30 m | $250 (then from 2 ingots) | melts 25 % faster (1 ore unit a second at level 1); the hopper holds 2 minutes of work |
| `forge` | Forge | 30 m, on the Smelter | 3 ingots | +10 % pick power |
| `droneBay` | Drone Bay | 60 m, on the Forge | 6 ingots | a drone at level 1, another every 2 levels (13 at most: the swarm; it was every 5, 5 at most); each strikes twice a second with 30 % of the pick's power, +15 % a level, at the job the player gives it (below) |
| `assembly` | Assembly Line | 120 m, on the Drone Bay | 10 ingots | +10 % for every machine (rig, moles, dynamite, drones) |
| `refinery` | Refinery | 200 m, on the Assembly Line | 15 ingots | +4 % sale price |

**The swarm's jobs** (update 1; set in the Factory tab, the drones without
a job mine; a drone with nothing of its job to do digs meanwhile):

| Job | Stripe, tool | What it does |
| --- | --- | --- |
| Miner (`miner`) | amber, a bit | Digs exposed rock near the dig front, ore first, one drone per tile |
| Sapper (`sapper`) | red, a chisel | Strikes the exposed keystone near the dig front that holds the most rock (searched once a second, within 24 rows of the front): the rock comes down |
| Hauler (`hauler`) | green, a hook | Flies to the loose gem nothing brings in, nearest first, and sends it and every loose gem within 28 px to the cage |
| Breaker (`breaker`) | blue, a ram, a wider hull | Strikes the slab the dig has reached (its rune locks first, by the slab's rules); never the Heart |

Ore units per gem: the number of the gem's biome (Topsoil 1 ... Core 7;
the Abyss's ore counts as the Core's). Ten units make an ingot.
