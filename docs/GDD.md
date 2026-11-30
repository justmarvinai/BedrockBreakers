# BEDROCK Breakers - Game Design

The single source of truth for *what the game is*. Numbers live in
[BALANCE.md](BALANCE.md), code structure in [ARCHITECTURE.md](ARCHITECTURE.md),
art rules in [ART_GUIDE.md](ART_GUIDE.md). Items marked **(Qn)** are open
questions in [../USER_QUESTIONS.md](../USER_QUESTIONS.md); the text here
describes the default.

## 1. Pitch

A side-view cross-section of a mine shaft. You click and hold to break tiles,
ore falls out as bouncing gems, an elevator bucket hauls them to the surface
and sells them, and the money buys the tools that let you dig deeper. Seven
biomes, each ending in a bedrock slab boss. Reach the Core, trigger a Tectonic
Shift, and dig again, faster.

Pillars:

1. **Every click feels good.** Cracks, debris, shake, popups. Juice is core.
2. **The shaft is a place.** Things are physical: gems bounce, the bucket
   travels, moles tunnel, drills bore. Nothing is an invisible number ticking.
3. **Always something 30 seconds away.** A cheap upgrade, the next ore vein,
   the slab bar creeping down.
4. **Readable at 320x180.** One palette, 8 px tiles, whole pixels only.

## 2. Screen

Internal resolution 320x180, integer-scaled.

```
 0     8                                        232               320
 +-----+------------------------------------------+-----------------+
 |depth|  world view, 224 px = 28 tiles           |  panel, 88 px   |
 |meter|  HUD text top-left                       |  tabs + content |
 +-----+------------------------------------------+-----------------+
```

- **World view:** the shaft, 32 tiles wide **(Q1)**. The camera follows the
  deepest dug row and pans sideways with the pointer.
- **Depth meter:** the whole 700 m run. One colored segment per biome, grey
  until reached, a gap at each slab, a marker at the dig front.
- **Panel:** tabs Upgrades / Museum / Prestige (from milestone 3).

## 3. World

- 32 columns x 700 rows. Row 0 is the grass surface. 1 row = 1 m **(Q2)**.
- Generated from a seed by pure functions, so a save stores the seed and the
  dug cells, not the tiles.
- Outside the shaft is indestructible wall.
- Seven biomes of 100 rows. The last 3 rows of each are the slab.

| # | Biome | Depth | Special mechanic | Ores (common / rare) |
| - | --- | --- | --- | --- |
| 1 | Topsoil | 0-100 m | Buried caches **(Q15)** | Coal / Copper |
| 2 | Stone | 100-200 m | Geodes **(Q15)** | Iron / Silver |
| 3 | Fossil Beds | 200-300 m | Fossils = museum collectibles | Amber / Gold |
| 4 | Crystal Caves | 300-400 m | Darkness + lantern | Amethyst / Sapphire |
| 5 | Magma | 400-500 m | Heat meter **(Q16)** | Obsidian / Ruby |
| 6 | Ancient Ruins | 500-600 m | Rune stones, relics **(Q15)** | Jade / Sun Gold |
| 7 | Core | 600-700 m | Regrowth **(Q15)**, prestige | Core Ore / Star Diamond |

### Tiles

- Each tile has HP = material hardness x depth factor.
- Three crack stages show lost HP (shared overlay).
- A tile can only be damaged while it touches open space **(Q3)**. Dynamite
  ignores this.
- Each tile type has 3-4 art variants picked by a seeded hash of its position.

### Slabs

The last 3 rows of a biome form one slab: one shared HP pool, far larger than
normal tiles **(Q17)**. Hitting any exposed slab tile drains the pool. While
the slab is on screen a boss bar shows the pool. At zero: hit-stop, big shake,
all 96 tiles shatter, a large payout, fanfare, then the next biome's banner.

### Darkness

The rock below the dig front fades to black through a dithered gradient that
starts closer to the dig front the deeper you are **(Q4)**. From the Crystal
Caves on, ambient darkness covers the whole view; the lantern (a light around
the pointer, radius upgradeable), the elevator lamp and glowing crystals cut
through it.

## 4. Core loop

1. **Dig.** Click = one hit, hold = repeated hits **(Q5)**. A hit damages every
   exposed tile within the click radius, weaker toward the rim.
2. **Drop.** Ore tiles burst into gem particles that bounce and settle.
3. **Collect.** Gems inside the bucket's magnet radius fly to the bucket.
   Others wait; sweeping the pointer over them sends them too **(Q7)**.
4. **Haul.** When the bucket is full (or has waited a few seconds) it rides up
   the center shaft, sells at the surface and returns **(Q6, Q8)**.
5. **Spend.** Upgrades in the panel.
6. **Break the slab**, enter the next biome, repeat.

## 5. Systems

### Elevator

A headframe on the surface above the two center columns. The bucket descends
as far as those columns are open. Stats: capacity (gems per trip), speed
(m/s), magnet radius. The bucket squashes when gems land and when it stops.

### Upgrades

All costs are `base x 1.15^level`.

| Upgrade | Effect | Unlocks |
| --- | --- | --- |
| Pick Power | Damage per hit | start |
| Click Radius | Area of a hit | start |
| Elevator Speed | Bucket travel speed | first sale |
| Elevator Capacity | Gems per trip | first sale |
| Magnet Radius | Auto-collect range | first sale |
| Drills | Auto damage under the bucket **(Q10)** | 20 m |
| Moles | Sideways tunnellers **(Q11)** | 60 m |
| Dynamite | Charged area blast **(Q12)** | Stone |
| Ore Value: (biome) | Value multiplier for that biome's ores, one per biome | reaching the biome |
| Lantern Radius | Light radius | Crystal Caves |

### Drills, moles, dynamite

- **Drills** bore the center shaft below the bucket. They are what makes the
  game idle: the shaft deepens, the camera follows, the bucket follows.
- **Moles** (6x5 px, 2-frame wiggle) tunnel sideways from the shaft at the dig
  front, turn at the wall, drop a row. They widen the shaft and uncover ore.
- **Dynamite** has a charge bar. Thrown at the pointer, short fuse, area
  damage that ignores the "exposed" rule, double damage to slabs.

### Biome mechanics

- **Fossils / relics:** rare tiles in Fossil Beds / Ruins. Breaking one drops a
  collectible that goes straight to the museum (first copy) or sells for a
  bonus (duplicates).
- **Heat (Magma):** hits add heat, lava pockets add a lot, heat cools on its
  own. Overheated = pick and drills at 25 % until it cools below 50 %.
- **Rune stones (Ruins):** breaking one shatters all ruin bricks within 4 tiles.
- **Regrowth (Core):** damaged core tiles heal slowly.

### Museum

A screen "at the surface", opened from the Museum tab. Set pages of 3-5
pieces. A completed set gives a permanent bonus that survives prestige **(Q20)**.

| Set | Found in | Pieces | Bonus |
| --- | --- | --- | --- |
| Topsoil Oddities | Topsoil caches | 4 | +10 % pick power |
| Sea Floor | Fossil Beds | 4 | +25 % Fossil Beds ore value |
| Thunder Lizard | Fossil Beds | 5 | +1 mole |
| Crystal Garden | Crystal Caves | 4 | +20 % lantern radius |
| Royal Regalia | Ruins | 4 | +15 % all ore value |
| Lost Tablets | Ruins | 4 | +25 % dynamite damage |
| Heart of the World | Core | 3 | +10 % Core Shards |

### Prestige: Tectonic Shift

Available from 600 m (the Core). Resets money, upgrades and the world; keeps
Core Shards, skills, the museum and statistics **(Q21)**. Shards are spent in a
small permanent skill tree: three short branches (Strength, Wealth, Machines)
of 3 nodes each plus 3 capstones.

### Offline progress

On load, time away is capped at 8 h. The player receives their recent
automatic income per second x time x 50 % as money, shown in a "welcome back"
panel **(Q22)**.

### Saving

localStorage, every 10 s and when the page hides. One slot, versioned, with
export/import as text **(Q14)**.

## 6. Juice (milestone 5, but designed in from the start)

| Event | Feedback |
| --- | --- |
| Hit a tile | White flash on the tile, crack stage, 1-2 debris bits |
| Break a tile | Debris burst in the tile's own colors, shake scaled to HP |
| Ore breaks | Gems pop out with an arc, sparkle |
| Gem reaches bucket | Bucket squash, tick |
| Sale | Floating "+$12" at the money counter, counter rolls up |
| Dynamite | Big shake, flash ring, debris fountain |
| Slab breaks | Hit-stop (about 150 ms), maximum shake, screen flash, fanfare, payout popup |
| New biome | Banner slides across the view |
| Upgrade bought | Button flash, short pop |

Shake offsets the world view only (never the UI) and is always a whole number
of pixels. A settings toggle reduces shake and flashes **(Q19)**.

## 7. Number formatting

`999`, `1.2K`, `3.4M`, `5.6B`, `7.8T`, then scientific from 1e15: `1.0e15`.
One decimal, no trailing ".0" below 1000.

## 8. Out of scope

Electron / Steam packaging (but see ARCHITECTURE.md, "Electron readiness"),
accounts, cloud saves, multiplayer, music, localization, a phone layout.
