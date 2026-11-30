# Questions for you

Every question has a **recommended default**. If you answer nothing, I build the
default. Answer inline (write under a question) or just tell me the numbers,
for example "Q1: B, Q4: side rail, rest default".

Questions are grouped by the milestone they block, so you only need to look at
the next group before each milestone.

---

## Already decided for Milestone 1 (tell me if any is wrong)

### Q1. The shaft does not fit next to the panel. Which do you prefer?

32 tiles x 8 px = 256 px. A 90 px panel leaves 230 px on a 320 px screen, so
the full shaft width and the panel cannot both be on screen.

- **A (default, built):** keep the shaft 32 tiles wide and the panel 88 px. The
  view shows 28 tiles and the camera pans sideways with the pointer (4 tiles of
  travel). Everything stays reachable.
- **B:** make the shaft 28 tiles wide. No sideways pan, the view is a fixed
  cross-section.
- **C:** keep 32 tiles, shrink the panel to 64 px. No pan, but upgrade rows get
  cramped (16 characters per line).

You can compare A and B right now: open the game with `?cols=28` added to the
URL for option B.

### Q2. Scale: 1 tile = 1 m, so a biome is 100 tiles deep

- **Default:** yes. 700 rows in total, about 4.5 screens per biome.
- Alternative: 1 tile = 2 m (50 rows per biome) for a faster-scrolling, shorter world.

### Q3. Only tiles that touch open space can be dug

- **Default:** yes. You dig from the surface down; you cannot click a tile that
  is still buried. A wide pick radius damages every *exposed* tile inside it.
- Alternative: any tile on screen can be hit (faster, but it stops feeling like digging).

### Q4. Darkness

- **Default (built):** the rock *below the dig front* fades to black through a
  dithered gradient, and the fade creeps closer to the dig front the deeper you
  are. The tiles you are working on stay clean. From the Crystal Caves on, the
  whole view goes dark and only lights (lantern, glowing crystals) cut through.
- Alternative: one global darkness level over the entire screen that rises with
  depth. I tried it first: a permanent dither pattern over all the tile art made
  it look cross-hatched, which is why it is not the default.

Darkness never uses transparency. Each color steps down its own ramp inside
Endesga 32 (see the ramp chart at the top of `/sprites`).

### Q5. Input feel

- **Default:** click = one hit (up to ~14 per second), holding the button =
  6 hits per second. Mouse wheel over the world scrolls the view up to look
  around; it snaps back after 3 s or when you dig.
- Tell me if holding should be faster or slower than clicking.

---

## Needed before Milestone 2 (ore, elevator, money)

### Q6. Where does the elevator run?

- **Default: a center shaft.** A headframe stands on the surface above the two
  middle columns. The bucket hangs from it and can go down as far as those two
  columns are dug. You (later: the drills) keep the center shaft dug so the
  bucket follows the dig front.
- Alternative: a rail on the left wall that always reaches the dig front by
  itself. Simpler, but the elevator stops being something you play around.

### Q7. How do gems get to the bucket?

- **Default:** gems bounce, settle, and any gem inside the bucket's magnet
  radius flies to it. Gems outside the radius wait on the ground; sweeping the
  pointer over them also sends them to the bucket. The magnet upgrade makes the
  sweeping unnecessary.
- Alternative: every settled gem always flies to the bucket and the magnet
  radius only changes how fast.

### Q8. When does the bucket leave?

- **Default:** when it is full, or after 4 s with no new gem if it holds
  anything. It rises, sells at the surface, comes back down. Travel time grows
  with depth, which is what the speed upgrade is for.

### Q9. Ores per biome (two each, default names)

| Biome | Common | Rare |
| --- | --- | --- |
| Topsoil | Coal | Copper |
| Stone | Iron | Silver |
| Fossil Beds | Amber | Gold |
| Crystal Caves | Amethyst | Sapphire |
| Magma | Obsidian | Ruby |
| Ancient Ruins | Jade | Sun Gold |
| Core | Core Shard Ore | Star Diamond |

**Default:** as listed. Rename anything you like.

---

## Needed before Milestone 3 (upgrades, drills, moles, dynamite, save)

### Q10. Drills

- **Default:** drills are mounted under the elevator bucket and bore the center
  shaft straight down. Each level adds damage per second.
- Alternative: abstract auto-damage spread over random exposed tiles.

### Q11. Moles

- **Default:** each mole is a 6x5 sprite that tunnels sideways from the center
  shaft, turns around at the wall and drops a row. The first levels add moles
  (up to 6), later levels make them stronger.

### Q12. Dynamite

- **Default:** a charge bar fills over time. When it is full, right-click (or
  Space) throws a stick at the pointer; it explodes after a short fuse and
  damages everything in its radius, buried tiles included. Levels raise damage
  and radius and shorten the charge.
- Alternative: dynamite fires by itself at the pointer whenever it is charged.

### Q13. Buying

- **Default:** click buys one level, holding the button keeps buying. A small
  x1 / x10 / MAX toggle sits at the top of the Upgrades tab.

### Q14. Saves

- **Default:** one save slot in localStorage, autosave every 10 s and when the
  tab closes, plus "export / import save as text" in a small settings menu so
  you can move a save between browsers (and later into the Steam build).

---

## Needed before Milestone 4 (biomes and slabs)

### Q15. The four biomes without a special mechanic

You named three specials (fossils, darkness, heat). Proposed for the others:

- **Topsoil - Buried caches:** occasional pouch tiles that burst into coins.
  A gentle first reward.
- **Stone - Geodes:** rare tough round tiles that burst into 6-10 gems.
- **Ancient Ruins - Rune stones:** breaking a rune tile shatters every ruin
  brick within 4 tiles in a chain reaction. Relics drop here for the museum.
- **Core - Regrowth:** core tiles slowly heal unless you keep hitting them, so
  raw damage per second matters.

**Default:** all four as described.

### Q16. Magma heat meter

- **Default:** every hit in the Magma biome adds heat, lava pocket tiles add a
  lot. Heat cools by itself. At 100 % the pick and drills run at 25 % until the
  meter falls below 50 %. So you dig in bursts.

### Q17. Slabs

- **Default:** rows 98-100 of every biome are one slab with a single shared HP
  pool (about 150x a normal tile row). A boss bar appears while it is on screen.
  Dynamite does double damage to slabs. Breaking it pays about 10 minutes of
  income and opens the next biome.

---

## Needed before Milestone 5 (juice)

### Q18. Sound

You asked for a fanfare. There are no audio files in the plan.

- **Default:** small synthesized sound effects made in code with WebAudio (dig
  ticks, gem pickup, sale, explosion, slab fanfare), with a mute button. No
  music.
- Alternative: no sound at all, visual fanfare only.

### Q19. Accessibility switches

- **Default:** a settings toggle for "reduced shake and flashes".

---

## Needed before Milestone 6 (museum, prestige, offline)

### Q20. Museum size

- **Default:** 7 sets, 28 pieces in total (Topsoil oddities, two fossil sets,
  crystal formations, two relic sets, core fragments). Bonuses are permanent
  and survive prestige.

### Q21. What prestige resets

- **Default:** Tectonic Shift resets money, upgrades and the world. It keeps
  Core Shards, the skill tree, the museum and statistics. It becomes available
  on reaching the Core (600 m); breaking the Core slab first gives a shard bonus.

### Q22. Offline progress

- **Default:** on return you get money only: your recent automatic income per
  second x time away (max 8 h) x 50 %. Depth does not advance while away, so
  slab breaks always happen while you are playing.
- Alternative: drills also advance the depth while away.

---

## Anytime

### Q23. Mobile / touch

- **Default:** mouse first. Touch works for digging (it is the same pointer
  code) but there is no phone layout.

### Q24. Language

- **Default:** English only. The pixel font is capitals plus digits and symbols.

### Q25. The Vercel project

- **Default:** I do not touch Vercel. You import the GitHub repo in Vercel once
  (framework preset "Vite"; `vercel.json` already sets the build command, the
  output folder and the `/sprites` route).
