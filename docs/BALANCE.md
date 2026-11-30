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
