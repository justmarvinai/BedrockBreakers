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

## Cave-ins (draft)

The system must be worth learning without making plain clicking pointless.

| Number | Draft | Meaning |
| --- | --- | --- |
| Trembling time | 0.5 s | Warning before an unsupported mass falls |
| Impact energy | `CollapsePower x fallHeight` per tile | Compared with tile HP |
| Shatter chance | `clamp(energy / tileHp, 0.1, 1)` | Else the tile becomes rubble |
| Rubble HP | 30 % of the source tile | Lowered by Loose Ground |
| Impact damage | `energy` to the tile landed on | x3 against slabs |
| Gravity Dividend | +25 % value on shattered loot | Raised by its shop line |
| Chain window | 2 s | Follow-up cave-ins multiply: x1.2 per link |
| Magnitude | `log10(total HP that fell) + 1` | Display and seismograph charge |
| Quake | 10 s: +100 % value, cracks spread | Triggered by a full seismograph |

Guard rails to check in the simulator:

- A thin wall-to-wall cut under a tall mass is the cheapest possible cave-in.
  With rubble at 30 % HP its ceiling is roughly a 3x saving, which is the
  intended reward for playing around gravity. It must not exceed about 4x.
- Starting Collapse Power is tuned so the first cave-ins leave mostly rubble;
  the shop line is what turns falls into direct loot.
- Machines alone should cause a cave-in every 1-2 minutes by mid-game.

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
