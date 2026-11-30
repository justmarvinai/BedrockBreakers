# Balance

All numbers live in `src/game/balance.ts`. This file explains them. Anything
marked *draft* is a starting point for its milestone and will be re-tuned in
the milestone 7 balance pass with a headless simulator.

## Pacing targets

| Goal | Target |
| --- | --- |
| First ore sold | under 1 minute |
| First upgrade bought | under 2 minutes |
| First slab (100 m) broken | about 10 minutes |
| Reach the Core (600 m), first run | 2-3 hours |
| Reach the Core after the first prestige | about 45 minutes |
| Something affordable | at least every 30-60 seconds while active |

Suggested time per biome on the first run: 10 / 15 / 20 / 25 / 35 / 45 minutes.

## In the game now (milestone 1)

| Constant | Value | Meaning |
| --- | --- | --- |
| `BASE_TILE_HP` | 3 | Topsoil dirt at the surface: three starting hits |
| `HP_GROWTH_PER_ROW` | 10^(1/100) | Tile HP x10 per 100 m biome |
| material `hp` | dirt 1, rock 2.5 | Hardness multiplier per tile type |
| `BASE_PICK_POWER` | 1 | Damage per hit |
| `BASE_PICK_RADIUS` | 0 | Tiles: 0 = one tile, 1 = plus, 1.5 = 3x3, 2 = diamond |
| `RADIUS_EDGE_FALLOFF` | 0.5 | Damage at the rim of the area vs. the center |
| `HOLD_HITS_PER_SEC` | 6 | Hit rate while holding the button |
| `CLICK_MIN_INTERVAL` | 1/14 s | Fastest accepted clicking |
| `UPGRADE_COST_GROWTH` | 1.15 | `cost = base * 1.15^level` for every upgrade |
| darkness | clear 12 rows at 0 m -> 3 rows at 300 m, 8-row fade | See GDD "Darkness" |

`tileHp(material, row) = round(3 * material * 10^(row/100))`, minimum 1.

So a dirt tile is 3 HP at 0 m, 30 HP at 100 m, 3 000 HP at 300 m and 3 000 000
HP at 600 m. Everything else in the economy is built to keep up with that x10
per biome.

## Draft: the economy (milestones 2-3)

The shape of the curve:

- **Tile HP** grows x10 per biome.
- **Ore value** grows x12 per biome (common ore; rare ore is worth x5). Value
  grows a little faster than HP so a new biome feels richer, not just harder.
- **Upgrade effects** grow slower than their costs, so each line has
  diminishing returns and the player is pushed to spread money across lines
  and to dig deeper for better ore.

| Upgrade | Effect at level L (*draft*) | Base cost |
| --- | --- | --- |
| Pick Power | `1.09^L * (1 + 0.1 L)` damage per hit | 10 |
| Click Radius | `0.1 * L` tiles, max 5.0 (50 levels) | 30 |
| Elevator Speed | `4 * 1.06^L` m/s | 25 |
| Elevator Capacity | `8 + 4 L` gems | 40 |
| Magnet Radius | `4 + 0.75 L` tiles, max 24 | 60 |
| Drills | `0.8 * 1.10^L * L` damage/s under the bucket | 100 |
| Moles | L <= 6: one mole per level; then `x1.12` damage per level | 500 |
| Dynamite | damage `40 x pick power x 1.08^L`, radius `2 + 0.1 L`, charge `30 / (1 + 0.05 L)` s | 2 000 |
| Ore Value (biome b) | `x(1 + 0.25 L)` for that biome's ores | `50 * 12^b` |
| Lantern Radius | `3 + 0.5 L` tiles | 1e6 |

Note on Click Radius: the area only gains tiles at certain radii (1.0 = plus,
1.5 = 3x3, 2.0, 2.3, 2.9, 3.0 ...), but every level also raises the damage
dealt toward the rim, so no level is wasted. Small steps keep the standard
1.15 cost curve meaningful for an upgrade that would otherwise have very few
levels.

Ore frequency (*draft*): common ore 6 % of tiles in its biome, rare ore 1.5 %,
in blobby veins (value noise), slightly richer in the lower half of a biome.

Ore value (*draft*): common `1 * 12^b`, rare `5 * 12^b`, for biome index b = 0..6.

## Draft: slabs (milestone 4)

- Pool HP = `150 x` the HP of one normal tile at that depth x material 1
  (so about 1.5 rows of tiles' worth of damage, concentrated).
- Dynamite deals x2 to slabs.
- Payout = `600 x` the current income per second (about 10 minutes of income),
  with a floor of `200 x` the common ore value of the biome.

## Draft: prestige (milestone 6)

- Shards on Tectonic Shift: `10 + 5 x (slabs broken beyond the 6th) + floor(sqrt(lifetime earnings / 1e12))`.
- Skill tree nodes cost 1 / 2 / 4 shards down a branch; capstones cost 8.
- Target effect of a first prestige with ~12 shards: roughly x3 overall speed,
  which is what turns a 150-minute run into a 45-minute one.

## Draft: offline (milestone 6)

`money = incomeRate x min(seconds away, 8 h) x 0.5`, where `incomeRate` is an
exponential moving average (5-minute time constant) of money earned from sales.

## How the tuning pass will work (milestone 7)

1. `scripts/sim.ts` runs the pure game logic headlessly with a scripted player
   ("click the best exposed tile 5 times per second, buy the upgrade with the
   best payback, break slabs with dynamite when charged").
2. It prints time-to-depth for each biome, money over time and upgrade levels
   at each slab, for a first run and for a post-prestige run.
3. Tune in this order: ore value per biome (biome time), upgrade base costs
   (something affordable every minute), slab HP (boss length), prestige
   multipliers (the 45-minute target).
4. Verify with a real play session; the simulator only finds the neighborhood.
