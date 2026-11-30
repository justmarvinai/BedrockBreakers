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

## Growth curves (draft)

- **Tile HP:** `3 x material x 10^(row / 100)`: x10 per biome.
  Materials: soil 1, rock 2.5, ore host x1.5, slab pooled (below).
- **Ore value:** common `1 x 12^biome`, rare x5. Value outgrows HP slightly so
  each biome feels richer.
- **Shop cost:** `base x 1.15^level` for every line, as specified. Lines with
  few meaningful steps (Reach, Bit Width) use many small steps or a cap
  rather than a different curve.
- **Blueprints:** fixed Plate Core prices; a slab drops about enough for two.
- **XP:** level N needs `20 x 1.35^N` XP; a tile gives XP equal to its
  material multiplier x biome index + 1. Target: a level every 2-4 minutes.

## Cave-ins (built in milestone 3; first numbers)

The system must be worth learning without making plain clicking pointless.

| Number | Value | Meaning |
| --- | --- | --- |
| Trembling time | 0.5 s | Warning before an unsupported mass falls |
| Impact energy | `CollapsePower x rows` | Rows = height of the gap under the column |
| Collapse Power | `0.8 x` Pick Power of the same level | Has to be kept up with depth, like the pick |
| Shatter chance | `clamp(energy / tileHp, 0.1, 1)` | Else the tile becomes rubble |
| Rubble HP | 30 % of the source tile | Loose Ground: x0.95 per level, 30 levels |
| Impact damage | `energy` to the tile landed on | Halved for every rubble tile it passes through; Aftershock gives it a radius |
| Rubble that falls again | half the energy; shatters only from 2 rows up | |
| Rubble slides | 2 per fresh tile | Then it only drops straight |
| Bounty | `0.035 x HP that fell` | Paid at once; x Dividend x chain x quake |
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
| Crit damage | `x(3 + 0.25 L)` | Heavy Head; Double Crit rolls a crit once more |
| Splinter | 6 % at level 1, +1.25 % a level, cap 55 % | A broken tile hits its four neighbors for 40 % of the damage; 3 generations with Chain Splinter |
| Luck | 4 % at level 1, +1 % a level, cap 60 % | Double ore; a fifth of them triple with Triple Find |
| Spark Strike, Crackle | 25 % of a hit | To one exposed tile within 2.5 tiles / to the four tiles around a crit |
| Momentum | up to +50 % swings over 3 s of holding | |
| Market Contact | `x(1 + 0.1 L)` sale price | Bonus Trip: every 10th trip x2 |
| Quick Hands | waiting and unloading `x0.92^L`, 26 levels | Instant Unload at 25 |
| Express Sale | sells 50 m below the surface | When the shaft is deeper than that |
| Deep Magnet | every 1.5 s | Pulls the nearest ore-bearing rubble apart within the magnet's range |
| Drill | `4 x pickPower(L - 1)` damage per second per tile | Level 1 installs the rig; Second Bit x2; Spark Bit adds 25 % to the row below |
| Bit Width | 2, 3, 4 columns | |
| Overdrive | x5 for `3 + 0.5 L` s, 45 s cooldown | 30 levels; Hot Cables doubles the lift's speed meanwhile |
| Moles | `2.5 x pickPower(L)` damage per second | Claws; Sharp Claws: crits at the pick's chance, at least 10 % |
| Mole speed | `2.5 + 0.15 L` tiles per second | Legs, 40 levels |
| Sacks | L gems per mole | 20 levels; Collector picks up whatever they pass |
| Nose | 12 % + 2.7 % a level, cap 90 % | Chance a mole goes after ore it smells |
| Galleries | the next seam 5-18 rows below the last, else a plain row 12 below | One mole per side; the charge pops 0.8 s after the mole is clear |
| Blast damage | `12 x pickPower(L - 1)` | Powder; level 1 brings a full store |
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

## Slabs (draft)

Pool HP = 150 x a normal tile at that depth. Impact x3, dynamite x2. Payout:
about 10 minutes of current income, plus 2-3 Plate Cores, plus a guaranteed
chest. A slab fight should last 60-120 s for a player at the expected power,
and about a third of that with a well-prepared roof drop.

## Prestige (draft)

- Shards per Shift: `10 + 4 x slabs broken + floor(sqrt(lifetime cash / 1e12))`.
- Tree node costs: 1-3 near the root, 5-12 mid, 25+ for keystones.
- A first Shift (about 30 shards) should make the next run about 3x faster.

## Offline (draft)

`cash = incomeRate x min(time away, 8 h) x efficiency`, efficiency 50 %
(raised by Night Shift and the tree). `incomeRate` is a 5-minute moving
average of sales. Depth does not advance offline.

## Tuning method (balance milestone)

1. `npm run sim`: the pure game logic with a scripted player (digs the best
   exposed tile, robs a pillar when the preview shows a fall above a size
   threshold, buys by payback time, uses abilities on cooldown).
2. Output: time to each slab, cash and levels at each slab, cave-ins per
   minute, share of loot from cave-ins vs. direct hits, for a first run, a
   post-Shift run and an idle-only run.
3. Tune in order: ore value (biome time), shop base costs (purchase rhythm),
   collapse numbers (the guard rails above), slab HP, prestige multipliers.
4. Confirm with real play sessions; the simulator only finds the neighborhood.

## In the code today

All of it is in `game/balance.ts`. First guesses, to be tuned in the
balance milestone.

| Thing | Value |
| --- | --- |
| Tile HP | 3 at the surface, x10 per 100 m; rock x2.5; ore tiles x1.5 of their host |
| Ore density | about 6 % of host tiles common, 1.5 % rare; up to 2.5 points richer at the bottom of a biome; coal guaranteed in rows 1-4 |
| Ore value per tile | coal 3, copper 15, iron 36, silver 180; x12 per biome below its own (while deep biomes borrow Stone's ore) |
| Gems per tile | 3 common, 4 rare; the tile's value is split between them |
| Pick Power | `1.09^L x (1 + 0.1 L)` damage |
| Reach | level 1 = plus shape (1.0 tiles), +0.1 per level, cap 5.0 at level 41; rim damage 50 % |
| Swing Speed | `6 x 1.04^L` hits/s while holding, cap 20; click cap 14/s |
| Winch | `6 x 1.06^L` m/s |
| Cage Size | `8 + 4 L` gems |
| Magnet Coil | `4 + 0.75 L` tiles around the parked cage, cap 24 |
| Ore value lines | `1 + 0.25 L` |
| Lift | leaves when full or 4 s after the last gem; 0.6 s to unload |
| Pointer sweep | 15 px; stray gems tag themselves after 60 s; at most 400 loose gems |
| Shop base costs | Pick Power 10, Winch 25, Reach 40, Cage Size 40, Swing Speed 50, Topsoil Ore 50, Magnet Coil 60, Stone Ore 600; x1.15 per level |
| Depth flags | every 25 m, `15 x 10^(depth / 100)` cash |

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
