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

Totals planned: 45 shop lines, 24 blueprints, 36 perks, 45 tree nodes,
12 Shift cards, 9 museum sets (40 pieces), 60 achievements, 7 bosses,
5 random events.

## 1. Shop (cash, repeatable levels, cost = base x 1.15^level)

Every line has milestone levels (10, 25, 50, 100) that add a visible extra,
so long lines keep paying out surprises.

**Built so far (milestone 2), ids in brackets:** Pick Power (`pickPower`),
Reach (`reach`), Swing Speed (`swingSpeed`), Winch (`winch`), Cage Size
(`cageSize`), Magnet Coil (`magnet`), and two Ore Value lines, Topsoil Ore
(`valueTopsoil`) and Stone Ore (`valueStone`). No milestone extras yet.
The lift lines unlock with the first income, Stone Ore at 100 m.

**Built in milestone 3,** all six Gravity lines, without milestone extras,
unlocked by the first cave-in: Collapse Power (`collapsePower`), Loose
Ground (`looseGround`, 30 levels), Gravity Dividend (`dividend`, shown as
"Dividend"), Aftershock (`aftershock`, 31 levels), Long Echo (`longEcho`,
32 levels), Stress Sense (`stressSense`, 12 levels: the radius in which
keystones show without the stress view).

**Ores built so far:** coal (`coal`) and copper (`copper`, rare) in Topsoil,
iron (`iron`) and silver (`silver`, rare) in Stone.

**Ground built so far:** dirt, rock, and the soft seams sand (Topsoil) and
shale (everything below, until each biome gets its own). Rubble exists in a
soil and a rock variety, each with or without the ore of its biome.

| Category | Line | Each level | Milestone extras (examples) |
| --- | --- | --- | --- |
| Pick | Pick Power | damage per hit | 25: hits throw sparks that damage a second tile |
| | Reach | pick radius | 10: damage no longer falls off at the rim |
| | Swing Speed | hits per second while holding | 50: holding slowly ramps up further |
| | Critical Eye | crit chance | 25: crits crack neighbors |
| | Heavy Head | crit damage | 50: crits can chain once |
| | Splinter | chance a broken tile damages neighbors | 25: splinters can splinter |
| | Prospector's Luck | chance of double ore | 50: small chance of triple |
| Lift | Winch | cage speed | 25: cage sells on the way up above 50 m |
| | Cage Size | gems per trip | 10 / 25 / 50: bigger cage sprite |
| | Magnet Coil | magnet range | 25: magnet also pulls gems out of rubble |
| | Market Contact | sell price | 50: every 10th trip sells at double |
| | Quick Hands | unload time | 25: instant unload |
| Drills | Drill Power | damage per second under the lift | 25: sparks, 50: second bit |
| | Bit Width | columns drilled | caps at 4 |
| | Overdrive | length of the Overdrive ability | 25: overdrive also speeds the lift |
| Crew | Headcount | number of moles | caps at 8 |
| | Claws | mole damage | 25: moles crit |
| | Legs | mole speed | 50: moles jump gaps |
| | Sacks | gems a mole carries to the lift | 10: unlocks carrying |
| | Nose | chance a mole heads for ore | 50: moles find caches |
| Explosives | Powder | blast damage | 25: blasts leave burning ground |
| | Blast Radius | blast size | 50: second, smaller follow-up blast |
| | Fuse Factory | charge time | 25: first throw after a cave-in is free |
| | Stockpile | stored charges | caps at 5 |
| | Shaped Charge | damage to slabs and supports | 25: blasts always break pillars |
| Gravity | Collapse Power | impact energy of falling rock | 25: impacts splash sideways |
| | Loose Ground | rubble HP reduction | 50: rubble under 10 % HP sweeps itself |
| | Gravity Dividend | value bonus for loot from cave-ins | 25: chance of a geode per cave-in |
| | Aftershock | radius of impact damage | 50: aftershocks crack supports |
| | Long Echo | chain window length | 25: chains add seismograph charge |
| | Stress Sense | keystones highlight without the stress view | 10: shows the fall size as a number |
| Geology | Ore Value x7 | value of one biome's ores (one line per biome) | 25: that biome's veins are larger |
| Biome kit | Lantern Oil | light radius | Crystal Caves |
| | Heat Shield | heat gained per hit | Magma |
| | Fossil Brush | collectible find chance | Fossil Beds |
| | Geode Cracker | gems per geode | Stone |
| Ledger | Field Notes | XP gained | |
| | Night Shift | offline efficiency | |
| | Contract Board | contract rewards | |

## 2. Workshop (Plate Cores, one-time blueprints)

| Group | Blueprint | Effect |
| --- | --- | --- |
| Picks | Copper, Iron, Bone, Crystal, Obsidian, Rune, Core Pick | Each: x3 pick power, a new cursor sprite, its own hit effect and light color, and one passive (Iron: hits reach one tile behind the exposed one; Crystal: crits throw a flash of light; Rune: every 20th hit is a small blast) |
| Machines | Drill Rig | Unlocks drills |
| | Mole Burrow | Unlocks moles |
| | Powder Shed | Unlocks dynamite |
| | Second Cage | Two lift cages alternate |
| | Conveyor | Loose gems and rubble creep toward the lift |
| | Ore Scanner | Ore is visible through rock and darkness |
| | Lantern Rig | The lift carries a strong lamp |
| | Coolant Pump | Heat drains twice as fast |
| Abilities | Overdrive | Drills at x5 for a few seconds |
| | Pillar Charges | Blows the lowest support of the mass under the pointer |
| | Seismic Hammer | A shockwave that damages everything on screen and drops all unstable rock |
| | Auto-Mortar | Dynamite fires by itself at keystones |
| Comfort | Bulk Buy | x10 / x100 / MAX buttons |
| | Auto-Buyer | Buys the cheapest affordable shop level (toggle per category) |
| | Sweeper Moles | Moles clear rubble first |
| | Fourth Contract | One more contract slot |
| | Stress Lens | Stress view shows exact fall sizes and predicted magnitude |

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

## 4. Tectonic Tree (Core Shards, permanent)

A constellation with a spine and three branches. Costs rise outward; each
branch ends in a keystone that changes a rule.

| Branch | Nodes | Examples | Keystone |
| --- | --- | --- | --- |
| Spine: Gravity | 9 | +Collapse Power, +chain window, start with Stress Sense, quakes last longer | **Plate Tectonics:** cave-ins can drop slab fragments as loot |
| Force | 12 | +pick power, +crit, start with a Copper Pick, +dynamite | **Breaker:** every 100th hit is a free Seismic Hammer |
| Fortune | 12 | +ore value, +XP, +Plate Cores, better perk rarity, +offline | **Mother Lode:** each biome hides one giant vein |
| Machines | 12 | +drill, +mole, +lift, start with Drill Rig and Mole Burrow | **Clockwork:** machines keep 25 % of their levels through a Shift |

### Shift cards (choose 1 of 3 at each Tectonic Shift, permanent, stacking)

Brittle World, Heavy World, Rich Seams, Narrow Shaft (22 wide, +value),
Restless Ground (random tremors), Deep Roots (more pillars, bigger falls),
Glass Core, Lantern Dark, Long Slabs, Fossil Flood, Twin Veins, Quiet Earth.
Each trades a benefit for a complication so later runs play differently.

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

## 6. Bosses (slabs)

| Biome | Slab | Its rule |
| --- | --- | --- |
| Topsoil | Hardpan | None. Teaches the boss bar and the roof-drop |
| Stone | Granite Shelf | Regains a little HP unless hit every few seconds |
| Fossil Beds | Bone Plate | Armored: half damage from everything except impact |
| Crystal Caves | Mirror Plate | Only takes damage where it is lit |
| Magma | Basalt Cap | Vents heat when hit; lava seeps up through cracks |
| Ruins | Sealed Floor | Four rune locks must break before it takes damage |
| Core | The Bedrock | All of the above in phases; under it, the Heart |

## 7. Finds and events

- **Chests and geodes** in four rarities. Opening one is a small show: lid
  pops, a colored beam of light with glow, loot arcs out.
- **Caches** (Topsoil), **geodes** (Stone), **fossils**, **crystal
  clusters** (light sources), **lava pockets**, **rune stones**.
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
