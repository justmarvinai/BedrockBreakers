# Decision log

Why the project is the way it is. Newest first. Read this before "fixing"
something that looks like it contradicts an older rule.

## 2026-12-02 - Update 1's questions keep their defaults

The owner answered "for all questions: as you recommend", so W1-W5 keep
the defaults update 1 already built: a new drone starts as a Miner and
the player hands out the jobs (W1); Breakers fight slabs, never the Heart
(W2); the Automation blueprints cost Plate Cores every run, a choice
against the next pick (W3); Tab and the handle hide the dock (W4). Sound,
real-hardware performance and a person's own run times stay open (W5):
they need the owner's machine and play. Nothing new is built until the
owner asks.

## 2026-12-01 - Update 1 built: decisions made along the way

- **A drone with nothing of its job to do digs.** Sappers without a
  keystone in reach, Haulers without stray gems and Breakers before a
  slab mine meanwhile, so a job never wastes a drone.
- **Sappers gang up on one keystone**, the one that holds the most rock
  within 24 rows of the front, searched at most once a second (the search
  weighs the whole mine's support). It keeps them on the cave-in that
  pays most, and costs one search, not one per drone.
- **Haulers send, they do not carry**: a Hauler tags the loose gems around
  the one it flew to, and they fly to the cage like gems the pointer or
  the magnet sent. It needs no new rules for the cage.
- **Breakers obey the slab's rules** (armor, regrowth, rune locks first)
  and their lamps count for the Mirror Plate, like the rig's and the
  moles'. The Heart is not theirs: F3 holds for the final fight.
- **The Workshop gets a fifth group, Automation**: the Auto-Buyer moves
  there from Comfort, with the Perk Picker (2 cores), the Pick Smith (2)
  and the Factory Foreman (2). The Comfort group would no longer have fit
  the dock's height. They are blueprints, like the Auto-Buyer: paid with
  Plate Cores every run, a choice against the next pick.
- **The Perk Picker waits 8 seconds** before it takes the rarest card,
  so a player who is there still chooses. The Factory Foreman never pays
  the Smelter's foundation (cash): it spends ingots only.
- **The dock's handle rides its edge**: one control, on the dock while it
  is there and at the screen's edge while it is away. Tab is its key
  (rebindable); the browser's own use of Tab is blocked.
- **The trophy and pick texts read their numbers from the data**: they
  said "+1 %" and "x3 pick power" after milestone 11 made them +3 % and
  x2.

## 2026-12-01 - Milestone 11's questions keep their defaults; update 1 starts

The owner answered "for all questions: as you recommend", so V1-V5 keep
their defaults: the machines work with the pick's technology (V1), the
hardness steps come in over the first rows of a biome (V2), the Heart is
12 x The Bedrock's and a Shift does not crack it (V3), Master of Collapse
counts every run (V4); sound and real-hardware performance stay open
(V5).

The owner then asked for two things, the go-ahead to build them:

- **Hide the dock** for a "fullscreen" game: Tab (rebindable) or the
  drawer handle on the dock's edge slides the panel out; the mine fills
  the screen with the shaft in the middle, and a handle at the right edge
  brings the panel back.
- **More automation inside the mine, "an army"**, so the game can be
  played nearly hands-free, while active play stays the main way to play.
  Built as update 1 (after the roadmap): the Drone Bay grows to a swarm of
  up to 13 drones, and every drone has a job the player gives it in the
  Factory tab: Miner (as before), Sapper (strikes the keystone that holds
  the most rock: cave-ins), Hauler (gathers loose gems for the cage) or
  Breaker (strikes the slab the dig has reached, rune locks first; never
  the Heart, which stays the player's own fight). Three Workshop
  blueprints take the remaining routine decisions: Perk Picker (takes the
  level-up cards), Pick Smith (builds the next pick when the cores are
  there) and Factory Foreman (spends ingots on the floors).
- This revisits F3 ("drones leave bosses alone", kept in milestone 9):
  Miners still do; Breakers are the drones the player sends at a slab.

## 2026-12-01 - Milestone 11 built: the balance pass

The numbers were set with `npm run sim` (scripted players on eight seeds;
docs/BALANCE.md, "Tuning method" and "Measured (milestone 11)"). What was
decided on the way, and why:

- **The machines work with the pick's technology.** The rig, the moles, a
  stick of dynamite and falling rock now do a share of the pick's damage a
  second (`pickDps`: power, tier, swing speed, the crits' average); their
  own lines set the share (rig 30 % + 1.2 points a level, moles 15 % + 0.8,
  dynamite 1.5 s + 0.1 s, falls 12 % + 0.4 a row). Each had a curve of its
  own before, tied to Pick Power levels; pick tiers, crits and swing speed
  never reached them, and from 200 m on the machines alone dug almost
  nothing and cave-ins left only rubble. Now the idle share is 40-60 % by
  depth and falls and machines break two thirds of the ore's worth.
- **Pick tiers are x2, not x3.** Seven tiers of x3 are x2187; with the shop
  on top, the middle biomes went by in minutes.
- **Harder ground, stepped in.** Tile HP starts at 6 (was 3) and the
  hardness steps are 1, 3.5, 41.7, 50.6, 12.45, 1.46, 1.34 (were 1, 2, 6,
  18, 8, 3, 1.5): the first run lasts about as long as the plan says, biome
  by biome. A step now comes in over the first 20 rows of its biome
  (`HARDNESS_RAMP_ROWS`): all at once, the rock right behind a slab was a
  wall of several minutes without anything to buy.
- **Slab pools are 100 rock tiles, not 150**, and rune locks have the HP of
  5 soil tiles, not 12: the person of the simulator spent three to six
  minutes on a slab, the target is one to two.
- **Levels come at an even pace:** XP for level N is `600 x 1.1^N` (was
  `400 x 1.135^N`, which made late levels ten minutes apart).
- **The runs after a Shift.** With milestone 8's numbers every Shift made
  the next run about twice as fast as the one before, and the Heart (200 x
  The Bedrock's pool) fell only after about twenty Shifts once the
  machines followed the pick. Now: Core Shards are `8 + 2 a slab` (were
  `10 + 4`), the tree's plain nodes give half (+10 % to +25 %) and its x2
  nodes x1.4, trophies give +3 % each (were +1 %: most are won on the
  first run, so they make the second run quicker without speeding up every
  later one), and the Heart's pool is 12 x The Bedrock's.
- **Master of Collapse counts every run.** A run brings down about a
  hundred cave-ins; a thousand in one run never happened. The legacy keeps
  the count of the runs before (saved; old saves start at zero).
- **The simulator's person** (`player`) is the yardstick for the targets,
  not the bot: it pauses, aims, shops in looks, and does not pause in a
  boss fight. Its first run is a person who already knows the game: a real
  first run will be slower, which is why its Core comes at 1.5-1.8 hours
  and not exactly 2.

## 2026-12-01 - Milestone 10's open questions keep their defaults

The owner said "Start with Milestone 11" (changes, reworks and fixes to
come after it) without comments on milestone 10, so U1-U6 keep their
defaults: the interface size is the pixel size (U1), the title stands over
the player's own mine (U2), the new rarity colors stay (U3), the dock stays
mouse-only until the controller work (U4), a rebound action has one key
(U5). Sound and real-hardware performance stay open (U6).

## 2026-12-01 - Milestone 10 built: decisions made along the way

Choices made while building the shell that the design above did not fix.

- **The title's picture.** The camera holds the surface across the middle
  of the screen (past the player's own limit) and the shaft stands in the
  middle: the logo in the sky, the headframe under it, the menu on the
  darkened ground. The ground beside the shaft is the terrain's own outer
  columns, baked across the width while the title is up. Leaving the
  title, the shaft slides back between the panels in whole pixels.
- **A world nobody started is not saved.** With nothing saved, the world
  behind the title is a backdrop: it is written only once a game starts.
  Otherwise closing the page on the title would fill slot 1, and erasing
  the slot being played would refill it at once.
- **Slots open from the title only.** New Game and Load Game are on the
  title; Exit to title saves first. So the run on screen is always in its
  slot when another opens, and the run loaded at boot is not saved again
  before the player chooses it (its offline earnings are paid when it is
  opened, once).
- **URL options are for the visit.** `?q=high` and the like used to be
  written into the save with any other change of settings. Now a setting a
  URL option changed is stored as it was, until the player changes it.
- **A damaged save never stops the game.** A new fuzz test found that one
  wrong number in a save (the shaft's width) threw while loading, which
  would have left a blank page at boot. `parseSave` now checks the world's
  size, and `restore` refuses anything it cannot build.
- **The gear opens the pause menu.** The dock's Display page is gone; its
  controls are in Settings, and its frame-time line is on the Graphics
  page (for measuring on real hardware).
- **Key names follow the bindings** in every tip and hint. Rebinding gives
  an action one key and takes it from any other action (the menu says so);
  Default keys restores the second keys (the number pad, the arrows).
- **Hints go with the guided start.** Turning the guided start off also
  silences the first-time hints; the stress view's hint is remembered for
  good (in the settings, so for every slot) once the view has been used.
- **Rarity colors changed for color-blind players.** Rare and epic were the
  same for deuteranopes (delta E 4); now every pair is at least 27 apart in
  every simulated vision. Ores keep their colors: each has its own shape.
- **Red means cannot be undone.** Erasing a slot, starting over in one and
  replacing it with a file ask in a dialog whose button is red.
- **Version 0.11.0**, and a test keeps `VERSION` and `package.json` equal.

## 2026-12-01 - Milestone 9's open questions keep their defaults; the shell's design

The owner said "Start with Milestone 10" without comments on milestone 9,
so F1-F7 keep their defaults: the factory starts over after a Shift (F1),
its strength stays as built until milestone 11 (F2), drones leave bosses
alone (F3), a skip for the guided start comes with the settings (F4, now),
Half shake stays the default (F5), music made in code stays (F6). Sound and
performance stay open until the owner hears and measures them (F7).

The game shell, as designed for milestone 10:

- **The title screen stands over the live mine.** The last played slot is
  loaded behind it, paused, its surface in view (the museum, the
  headframe, the factory as built), with the logo over it. Continue, New
  Game, Load Game, Settings, Credits, and Quit where the host can quit (the
  desktop build). Test and developer runs (`?seed`, `?fresh`, `?bench`)
  skip it.
- **Three save slots, settings apart from them.** A slot is the save file
  as before (slot 1 keeps the old key, so an existing save simply is slot
  1), each with a rolling backup. Settings are the player's, not a run's:
  they get their own key, taken over once from the old save. Export writes
  a slot to a file, import reads one back (checked like any save).
- **A pause menu** on Escape or the gear: Resume, Settings, Save, Exit to
  title, Quit (desktop). The run waits under every menu, unless the player
  turns that off (the release checklist asks for the choice).
- **One settings screen** in four pages (graphics, audio, game, controls)
  replaces the settings page in the dock. Shake and flashes become
  sliders, distortion can be turned off, volumes are sliders with a master,
  numbers can be letters, scientific or engineering, every key can be
  rebound, and the guided start can be turned off or started over.
- **Interface size is the pixel size.** The view is about 640x360 art
  pixels because that is the smallest that holds the rail, the whole shaft
  and the dock side by side; world and interface share one pixel grid (no
  mixed densities). A larger interface would hide part of the shaft on a
  16:9 screen, so the size choice offered is the pixel size (Auto or a
  fixed scale; sizes that do not fit the window are refused). Body text has
  a 7 px cap height (21 px at 3x). A larger interface with the dock as a
  drawer over the play area is recorded as a question (U1).
- **The host is one module.** `platform/host.ts` owns fullscreen, quit,
  files (export / import), achievements and rich presence; on the web they
  are the browser's (fullscreen, a download, a file picker) or nothing
  (quit, achievements, presence), and the desktop build replaces them.

## 2026-12-01 - Milestone 9 built: decisions made along the way

The owner said "Start with Milestone 9", asked for four fixes first, and
offered two additions (a simple factory, a guided start) "if it fits".
Both fit; "for all questions go with your recommended defaults". These
choices were not in the plan, or changed it.

- **Screen shake only from rock coming down.** The owner found it far too
  strong even at Half, and asked that digging never shake. Now: a cave-in
  landing, a quake, an arch, a blast, the Seismic Hammer, the slab and
  Heart breaks shake the view; the pick, crits, slab hits, chests, the
  rig and everything else do not. The strength is the square of a decaying
  trauma, at most 2.5 art pixels at Full (it was up to 10), mostly
  vertical; Half stays the default. The seismograph's needle swings on its
  own value, so the ground can be seen moving without the view moving.
- **A camera the player moves.** It used to follow every row dug. Now the
  wheel (3 rows a notch), arrow keys or W/S, Page Up/Down move it, Home
  brings it back to the dig front, and a hint names Home when the front is
  far away. The one exception: when the pick breaks a tile below 82 % of
  the view's height, the view comes down to put that row at 55 %, so a
  player digging down never digs blind.
- **The hover box is always shown** (dim where the pick would not strike).
- **The rig has a lane of its own.** The two columns right of the lift's;
  the cage no longer rides through it. Alone, that would leave the cage
  behind while the rig goes down, and the idle loop would stop paying. So
  the rig reams the lift's two columns down to its own row as it goes
  (with the force of its bit, on top of it): the two stay side by side and
  the cage follows. Bit Width now widens the lane away from the lift.
  Measured (bots, eight seeds, first 300 m): without the reamer 6 % slower
  than with it; with it within 2 % of milestone 8. (One seed looked seven
  minutes slower at first; over eight seeds that was that seed's chaos.
  The bot digs the cage's shaft itself, so an idle player would feel the
  reamer more.)
- **The factory is meant to be easy to run.** One new currency (ingots),
  five floors in a fixed order, each a plain number or a machine; no
  routing, belts to place or recipes. Ingots come from the ore the cage
  sells *without taking anything from the sale*, so the factory never
  competes with the shop for cash. It opens at 30 m (after the first steps
  and the first cave-in), the Smelter costs $250 (a first purchase anyone
  can make by then), the floors above open at 30, 60, 120 and 200 m.
- **The factory belongs to the run** and starts over after a Shift, like
  the shop (USER_QUESTIONS F1). Floors stop at level 25: the Forge then
  gives x3.5 pick power, the Assembly Line x3.5 machines, the Refinery x2
  sale price (it was +8 % a level, halved: price multiplies everything).
- **Drones** are the factory's automation for the mine: they strike with a
  share of the pick's power (so they grow with the player), dig near the
  dig front (ore first), never touch a slab or the Heart, and what they
  undermine comes down: they make cave-ins like everything else.
- **The guided start** is seven numbered prompts: four first steps (dig,
  sweep up gems, the sale, the shop) and the first cave-in's three (its
  old four prompts, with the keystone one as a variant of the second),
  then a prompt with the factory's icon at 30 m. It watches and never
  takes control; each step ends when the player has done the thing, in
  any order. Saves from before begin after the first steps.
- **Music is made in code** like the effects (Q6): a mood per biome, three
  layers that follow how busy the mine is. Defaults: effects 100 %, music
  50 %, ambience 75 %. A limiter and a soft clipper sit on the master: a
  pile-up of effects measured +0.1 dBFS with the limiter alone, -2.4 with
  both.
- **No zoom punches.** The world never zooms (pixel art, RENDERING section
  2). The "punch" is in the interface: a huge number drops in on a plate
  and the cash counter pulses.
- **Not built:** a dissolve for breaking tiles (the tile is re-baked at
  once; a dissolve would need a GPU copy of its old pixels) and sun shafts
  in Topsoil (the daylight that reaches into the shaft carries it).
- **Performance is measured by the owner.** Built here: a light cap per
  quality, the GPU timer and frame-time percentiles in F3, and `?bench`.
  The headless renderer here is software and says nothing about speed (T5
  stays open).

## 2026-12-01 - Milestone 8's open questions keep their defaults

The owner said "Start with Milestone 9" and "for all questions go with
your recommended defaults". So: the snowball after a Shift is tuned in
milestone 11 (T1); the Heart heals on its beat, pool 200 Bedrocks (T2);
the Shift is made when a card is taken (T3); the Abyss is deep, not
endless (T4). Sound and performance stay open until the owner hears and
measures them (T5).

The same message asked for four fixes before milestone 9: a much weaker
screen shake that only falling rock sets off, a camera the player moves
(not one that follows every dug row), the hover box always visible, and
the drill rig out of the cage's way. It also asked, optionally, for a
simple factory on the surface that builds up into the sky and for a
guided start. Both are built with milestone 9 (see the next entry).

## 2026-12-01 - Milestone 8 built: decisions made along the way

The owner said "Start with Milestone 8". These choices were not in the
plan, or changed it, and should not be undone by accident.

- **The world is 1300 rows.** Under The Bedrock: a three-row ceiling, the
  Heart's chamber (an oval cave, 703-708 m), a three-row floor, then the
  Abyss from 712 m. "Endless" became "deeper than anyone will dig": 588 m
  of Abyss in which every 100 m is about a quarter harder to pay for than
  the last (HP x1.5 per 100 m on top of the usual x10, value x12). A world
  that grows as it is dug would be a bigger change (USER_QUESTIONS T4).
  Saves of 700 rows load into the deeper world.
- **The Heart is a boss of its own, not an eighth slab.** 22 tiles in the
  shape of a heart, one pool 200 x The Bedrock's, falling rock x3 and
  dynamite x2 like a slab. It **heals on its beat** (0.4 % of the pool
  every 1.6 s, 3 % once it has not been hit for 5 s), so time alone does
  not break it: the damage has to outpace the beat. Its tiles are
  *anchors* for the support solver (they hold by themselves and never
  fall), *pooled* like slab tiles (no damage of their own), and while it
  is whole nothing under its chamber can be dug (`Slabs.floor`). An endless
  blow is never the Heart's. Measured with the bots (pick only): with a
  pool of 100 Bedrocks it fell after 3-4 Shifts in about 4 minutes of
  fighting; with 200 still after 3-4 Shifts, but in 10-13 minutes, which
  is a better fight. The plan's 4-6 Shifts waits for the balance
  milestone.
- **Breaking the Heart** pays 2000 tiles' worth of Core ore, 12 Plate
  Cores and a legendary chest, adds 25 Core Shards to the next Shift, rolls
  the credits (skippable) and opens the Abyss. Worlds made afterwards have
  no Heart; its chamber stays, empty. The credits name no one.
- **The Shift opens at 600 m** and pays `10 + 4 per slab broken + the
  square root of the run's cash in trillions (+25 for the Heart)`, times
  the museum's Heart of the World and the tree's Shard Seeker. The draft
  said lifetime cash; it is the run's, or every later Shift would pay for
  the earlier runs again.
- **The Shift is made when a card is taken,** not when it is confirmed:
  confirm, the ground heaves (1.6 s), three cards; "Back" returns to the
  run unchanged. The run waits and is not saved while the cards are up,
  and the three cards come from the run's seed and the number of Shifts,
  so closing the game does not deal others (T3).
- **What a Shift keeps:** shards, the tree, the cards, the museum,
  trophies, the Heart once broken, records of all runs (deepest, cash of
  all runs, fastest run to the Core), the shop's NEW marks, and the
  tutorial's progress. Everything else goes: cash, shop levels, Plate
  Cores, blueprints, perks, contracts, the world.
- **The tree:** 45 nodes as a constellation over the play area (spine at
  x = 0, branches out to the sides; positions are data in
  `game/tree.ts`), 346 shards in all. It opens by itself after a Shift. A
  node counts at once; **"start with" nodes also hand their item over at
  once** (otherwise buying Copper Start right after a Shift did nothing
  until the next one). Measured: Copper Start at 4 shards and $1,000 of
  seed money made the second run 5x faster than the first; at 6 shards
  and $500 it is 2.4-3.1x, as the plan asks. Iron Start went from 10 to
  14.
- **Twelve cards, each a gain and a cost, stacking.** Two were changed to
  fit what exists: Deep Roots is "cave-ins pay more, rubble is tougher";
  Restless Ground is "a Tremor every two minutes, quakes sooner, rock a
  little tougher". Narrow Shaft puts casing in the outer columns (the
  grid keeps it; moles stop at it; a slab break keeps it). Lantern Dark
  shrinks the lights the Mirror Plate counts as well.
- **Offline progress** pays the recent income rate (the contracts'
  average) x time away (at most 8 h, nothing under a minute) x 50 %, plus
  2 points per Night Shift level and 25 for Night Owl, at most all of it.
  Boot applies it (it knows the clock); a welcome-back panel shows it and
  the run waits under it. Night Shift opens at 100 m: all 45 shop lines
  are offered.
- **Pauses:** the Shift's heave and cards, the welcome-back panel and the
  credits pause the run; under those full-screen panels nothing else takes
  the pointer.
- **The Heart's look:** large lobes of dark red rock, only some seams
  glowing (a first try with every seam lit read as cobblestone), a pink
  light inside that swells with each beat; the view's heartbeat follows
  the Heart's own beat. The Abyss's veins run only where a slow noise lets
  them (dense veins read as noise).

## 2026-12-01 - Milestone 7's open questions keep their defaults

The owner said "Start with Milestone 8" without answering S1-S5. So: the
final pacing stays with milestone 11 (S1); the perk cards open by
themselves (S2); contracts pay a share of recent income (S3); the museum
lights a niche per set (S4). Sound and performance stay open (S5).

## 2026-12-01 - Milestone 7 built: decisions made along the way

The owner said "Start with Milestone 7". These choices were not in the
plan, or changed it, and should not be undone by accident.

- **XP comes from every broken tile** (material x (biome + 1)), whatever
  broke it, and **a level-up comes at most once a minute.** Machines in a
  new biome flood the game with XP; without the spacing a bot got 17 perk
  choices in two and a half minutes. Level N needs `400 x 1.135^N`.
- **The perk cards open by themselves** 0.6 s after a level-up, over the
  play area only (the dock still works), and take no click in their first
  half second, so a click meant for the rock does not take a card. "Later"
  (or Escape) keeps the choice behind a PERK button; offers queue, nine at
  most.
- **Perks, contracts, museum pieces and events draw from their own random
  stream** (`metaRng`), so the dig's rolls are what they were before.
- **Contracts pay a share of recent income** (8 s of an average over about
  three minutes, contract pay left out), not a fixed number of tiles: 50
  tiles was 70 % of all income in the first minutes and nothing later. A
  slot refills 150 s after its contract is done. **Field Notes and the
  Contract Board stop at 20 levels:** uncapped, the bots bought both to x8.
- **Perk steps were halved** after the first measurement (perks alone
  doubled the bots' pace). With everything of this milestone on, bots are
  still about twice as fast as in milestone 6; final pacing stays with
  milestone 11 (R1, S1).
- **The museum is a dock tab and a building in the surface backdrop**
  (left of the headframe), not a world sprite: a building on the ground
  would float once the cells under it are dug. Its door glows once there is
  a piece; a niche on its frieze lights for every whole set (instead of a
  wing per set, S4). The Journal's collection page moved into the Museum.
- **The Journal has four pages** (contracts, trophies, records, finds)
  behind icon buttons like the shop's groups: four labels do not fit.
- **Achievement toasts** slide in at the bottom right of the play area,
  above the hint line; more than three at once make one toast.
- **Events start from 10 m**; the lost cart is clicked, and the click is
  checked before the pick swings. A cart that finds no floor, or a vein
  that finds no rock, simply does not happen that time.
- **The interface has two layers:** the perk cards, the achievement toast
  and the tooltip are drawn over the floating numbers and banners.
- **No endless blows:** Finisher used to set a hit's damage to infinity;
  Crackle and the Iron Pick pass a share of a hit on, and a slab beside a
  finished tile lost its whole pool. A finishing blow is now the HP that is
  left.

## 2026-12-01 - Milestone 6's open questions keep their defaults

The owner said "Start with Milestone 7" without answering R1-R5. So: the
final pacing stays with milestone 11 (R1); Plate Core prices stay as built,
picks first and a handful of the rest (R2); an overheated pick stops (R3);
arches break apart (R4). Sound and performance stay open (R5).

## 2026-12-01 - Milestone 6 built: decisions made along the way

The owner said "Start with Milestone 6". These choices were not in the
plan, or changed it, and should not be undone by accident.

- **Lava is a layer over open cells, not a tile.** A cell holds lava or
  not; the tile under it stays air, so support, digging and light treat it
  as open space. Lava runs down, then at most three cells along a floor,
  and after 5 s at rest it sets into slag, a heavy rubble tile. In the
  lift's two columns it cools to steam instead: the cage's shaft only ever
  opens (the lift relies on that).
- **Heat belongs to the pick alone.** Every swing in the Magma adds heat at
  the same rate per second whatever the swing speed (twice as much next to
  lava or on a venting slab); full heat stops the pick until it is down to
  35 %. Machines and falling rock never overheat: in the Magma, rock you
  drop beats rock you hit. Heat Shield takes a share off, Cool Head and the
  Coolant Pump drain it faster.
- **Lava pockets are tiles** that pour three cells of lava when broken (by
  pick, a gush of heat as well). **Magma rock is heavy:** it lands 1.5x as
  hard (it does not shatter more for it).
- **The Basalt Cap vents:** picks heat twice as fast on it, and every tenth
  of its pool lost, lava seeps up next to the hit.
- **The Ruins are built beside the shaft:** rooms (masonry walls, a floor
  of rubble, a relic chest, rune stones in the walls) and arches (arch
  stones round a keystone, rubble under the span). Breaking a keystone
  breaks every arch stone joined to it, ring by ring, and what only the
  arch held caves in. The stones break apart; they do not fall as pieces.
- **Rune stones and relic chests fill two new collection sets** (Lost
  Tablets, Royal Regalia), the first missing piece first; a piece already
  owned sells. Relics also pay cash and a Plate Core. Set bonuses wait for
  the museum (milestone 7), and so do Fire Glass and Heart of the World.
- **The Sealed Floor:** four rune locks in its top row, tough tiles; while
  one is left the plate takes nothing. A broken lock becomes plate again.
- **Core rock grows back** into cells that have been open 8 s with two or
  more core neighbors (8 % a second), never in the lift's columns, under
  the drill or where something stands. Regrown rock that hangs caves in.
- **The Bedrock takes the rules of the five slabs above, one per fifth of
  its pool:** grows back, armored, only where lit, venting, sealed. At four
  fifths it seals itself (the blow that gets there stops there) and four
  rune locks appear. Breaking it shows a banner about what beats below; the
  Heart and the credits are milestone 8.
- **More Plate Core sources, pricier late picks.** The first cave-in of
  30, 60 and 120 tiles in each biome from the Fossil Beds down drops a
  Plate Core (the GDD's "deep cave-ins"), and so does every relic. Picks
  now cost 3, 3, 5, 6, 7, 8, 9 (were 3, 3, 4, 4, 5, 5, 6): measured, the
  new cores otherwise bought the picks a tier early and the deep biomes
  went faster than the shallow ones. The sixteen other blueprints cost 1
  to 4. A run earns about 45-50 cores: the picks, and a handful of the
  rest; the rest is a choice.
- **Sixteen Workshop blueprints in three groups:** machines (Coolant Pump,
  Lantern Rig, Ore Scanner, Conveyor, Rubble Chute, Slab Bit, Second Cage),
  abilities (Flare, Pillar Charges, Auto-Overdrive, Auto-Mortar, Seismic
  Hammer) and comfort (Seam Finder, Stress Lens, Sweeper Moles,
  Auto-Buyer). Fourth Contract waits for contracts (milestone 7). The
  Workshop shows them in four groups, like the shop.
- **Ability keys 3, 4 and 5** are the Flare, Pillar Charges and the Seismic
  Hammer; the first two aim like dynamite. Pillar Charges and the hammer
  never pick the ground under the dig front as a "support".
- **The Second Cage is a counterweighted twin:** when the full cage leaves,
  the empty one comes down on the same rope, drawn in the back of the shaft;
  the bottom one fills while the top one unloads.
- **The Rubble Chute takes rubble under and beside the parked cage;** the
  Conveyor moves gems on floors and now and then a rubble tile toward the
  shaft, but never into the lift's columns and never out from under rock.
- **The deep biomes get some work light back** (0.46 from 415 m; the
  Crystal Caves keep 0.3), brighter back walls, and lights of their own:
  lava, wall torches in the ruin rooms, pulsing rune stones, the Core's
  heartbeat. They were near-black at first.

## 2026-11-30 - Milestone 5's open questions keep their defaults

The owner said "Start with Milestone 6" without answering P1-P5. So:
milestone 6 starts with a first pass on the growth curves, aimed at slab
fights of 60-120 s for the bots and a first run near its target (P1); pick
tiers stay at x3 (P2); the Mirror Plate keeps ignoring the lantern (P3);
the five proposed blueprints (Seam Finder, Flare, Auto-Overdrive, Slab
Bit, Rubble Chute) are built in milestone 6 with the rest of the Workshop
(P4). Sound and performance stay open (P5).

## 2026-11-30 - Milestone 5 built: decisions made along the way

The owner said "Start with Milestone 5". These choices were not in the
plan, or changed it, and should not be undone by accident.

- **A slab is tiles that never take damage of their own.** Its cells hold
  one slab tile id per biome; `World.damage` refuses them and every hit
  goes into the slab's pool through `Sim.slabHit`, whatever caused it. That
  keeps the support solver, the baker and saving unchanged: slab tiles are
  rigid ground like any rock.
- **Nothing below a whole slab can be dug** (`World.lockedBelow`), so the
  biome below cannot be reached around it by blasts, machines or falls.
- **The break opens the plate under the shaft and turns the rest to
  rubble.** Rubble keeps carrying the rock that stands on it, so breaking a
  slab never drops the walls of the biome above.
- **A plate that is not in the ground counts as broken:** saves from before
  slabs and hand-made test worlds load with those slabs already gone.
- **The Mirror Plate ignores the lantern.** The lantern follows the pointer,
  so the pick always strikes where it shines: the rule as written did
  nothing. Lights that count: the lift lamp, the rig's lamp and Overdrive,
  mole lamps, blasts, Crystal Pick crit flashes and exposed crystal
  clusters near the plate. Its rule text says so.
- **The payout is 0.4 of the pool,** about ten minutes of income at the
  first slab, as BALANCE.md asked. The first guess, 0.6, was 12-16 minutes.
- **Plate Cores 3, 3, 4, 4, 5, 5, 6 per slab** (the draft said 2-3), and
  pick tiers cost 2, 2, 3, 3, 4, 4, 5: every slab buys about one tier, so
  the first slab ends with a new pick. Pick tiers are x3 pick power each,
  as the content list says, and keep their passives as the next tier comes.
- **The three deep slabs are plain basalt plates** (no rule) until their
  biomes arrive in milestone 6.
- **Finds are tiles in the rock** with their own art, opened by breaking
  them; a find that falls always cracks open. Rarity weights 60/28/10/2.
  Fossils come out whole a quarter of the time by pick, half that by fall,
  blast or machine. Two sets for now (Sea Floor, Thunder Lizard); the
  museum and set bonuses stay in milestone 7.
- **Geode Cracker and Fossil Brush are offered** now that geodes and
  fossils exist, each with a new extra at 25 (Lucky Crack, Clean Cut).
- **Five Workshop blueprints are proposed** to replace the ones the shop
  took in milestone 4 (USER_QUESTIONS M2): Seam Finder, Flare,
  Auto-Overdrive, Slab Bit, Rubble Chute. They are listed in CONTENT.md and
  built in milestone 6 with the rest of the Workshop.
- **The Hardpan is cemented ground with pebbles, not cracked clay:** the
  cracks of the fight have to read on a slab, so slab materials carry no
  cracks of their own. The fight's cracks are baked into the plate by
  level; per-tile crack sprites read as a grid.
- **The Crystal Caves keep about half of Stone's work light** (0.3 instead
  of 0.08) and a floor ambient of 0.35: with almost none, a warm lantern on
  their blue-black rock lit nothing. Their darkness is now a mood, and the
  Mirror Plate carries the mechanic.
- **Banners queue.** A depth flag and a new biome arrive in the same tick at
  every 100 m; the second used to replace the first.
- **The economy still runs away, now from 150 m.** Measured with slabs: the
  first fight takes the bots 1.5-2.5 minutes as planned, every later one
  seconds, and they reach 400 m in 6-8.5 minutes. The cause is the growth
  curves from milestone 4, fed earlier by the payouts and pick tiers. Asked
  as P1 in USER_QUESTIONS, with a first pass at the start of milestone 6 as
  the recommended default.

## 2026-11-30 - Milestone 4's open questions keep their defaults

The owner said "Start with Milestone 5" without answering M1-M5. So: the
economy's runaway past 250 m is left for milestone 11 and measured again
with slabs in place (M1); machines stay in the shop and the Workshop gets
five other blueprints, proposed with this milestone (M2); moles work the
mine from the top down (M3); dynamite and Overdrive stay on keys 1 and 2
(M4).

## 2026-11-30 - Milestone 4 built: decisions made along the way

The owner said "Start with Milestone 4". These choices were not in the
plan, or changed it, and should not be undone by accident.

- **Machines arrive through the shop, not Workshop blueprints.** The
  content list puts Drill Rig, Mole Burrow and Powder Shed (and Overdrive
  and Bulk Buy) in the Workshop, which needs Plate Cores from slabs
  (milestone 5). Waiting for that would have left milestone 4 without
  machines. Now the first level of Drill Power installs the rig (opens at
  25 m), the first Headcount brings the first mole (50 m), the first Powder
  the dynamite (75 m, with a full store). Overdrive is there as soon as the
  rig is; bulk buying is part of the shop. The Workshop needs five new
  blueprints in milestone 5 instead (see USER_QUESTIONS, M2).
- **45 lines defined, 39 offered.** Geode Cracker, Fossil Brush, Heat
  Shield, Field Notes, Night Shift and Contract Board have nothing to act on
  yet (geodes, fossils, heat, levels, offline, contracts). They exist in
  the data with a "waits for" unlock and are not shown.
- **One milestone extra per line, at a level the line can reach.** The
  content list's examples assumed levels some lines never get (Blast
  Radius 50 with a cap of 30, for example), and two pointed at systems
  that do not exist (geodes, caches). Those became: Aftermath at Blast
  Radius 20, Self-Sweep at Loose Ground 25, Crack Supports at Aftershock
  25, Momentum at Swing Speed 25, Leap at Legs 25, Jackpot (a cave-in pays
  x5) instead of a geode at Dividend 25, Vein Follow instead of caches at
  Nose 25. Sacks carry from level 1; its extra at 10 is Collector. Lantern
  Oil gets Bright Lantern at 25. All 33 extras are in CONTENT.md.
- **The rig is its own machine at the bottom of the shaft,** and the cage
  parks on top of it. It grinds the row under the two lift columns (up to
  four with Bit Width) and lowers itself when the row is open; if the
  player digs the shaft deeper, it just follows.
- **Moles cut galleries along seams and set the cave-in off themselves.**
  A mole digs sideways from the shaft along the next seam (or a plain row
  if none is near), checks every tile it reaches for being the keystone,
  plants a small charge there, walks to a column the fall cannot reach and
  lets it pop. Each side has its own gallery depth, so they work down the
  shaft over time. Moles are never hurt: falling rock or a blast knocks
  them aside, dazed for two seconds.
- **Moles climb.** They walk on any open cell that touches rock (also
  diagonally), so they go up and down shaft walls and gallery mouths
  without ladders. Their paths are a breadth-first search over open cells.
- **Dynamite hits buried rock too.** A stick thrown at solid ground is
  planted where it lands; one thrown into the open falls until it rests.
  The blast damages every tile within its radius, more at the middle,
  through the rock. Gems are pushed outward; moles are dazed.
- **Dynamite aims by key or button.** Key 1 throws straight at the pointer
  when it is over the shaft; the button (or key 1 elsewhere) starts aiming,
  the next click throws, right-click or Escape cancels. A press that threw
  never also digs.
- **Bulk buy is all or nothing** for x10 and x100 (it buys fewer only at a
  line's cap); Max buys as many as the cash allows. Holding a price button
  repeats whatever the bulk choice buys.
- **A line is "new" until it has been on screen for 2.5 s.** The Shop tab
  and the group icon carry a mark meanwhile, and a note under the cash
  counter names what opened. Seen lines are saved; a save from before
  milestone 4 counts its old 14 lines as seen.
- **The chain bonus counts at most six links (x3.0).** Machines and the
  gravity extras keep cave-ins coming; uncapped, 1.2 to the power of the
  chain's length paid x9 at link 13 and the bot's economy exploded. The
  chain itself still counts on for the record and the call-out.
- **A fall counts at most 16 rows for its impact.** The rig bores shafts
  hundreds of rows deep; rock dropping all the way down hit with the
  energy of a 300-row fall and punched through biomes with a hundred times
  the HP.
- **Drill 4x and moles 2.5x pick power** at a level. With 1.5x, a level-5
  rig at 150 m needed almost three minutes a row; a bought machine has to
  be seen working.
- **Rich Veins regenerates untouched ground.** Ore density depends on a
  biome's richness, so raising it re-generates the cells below the dig
  front that were never touched, deterministically from the seed. Dug,
  damaged or rubble cells keep what they are.
- **No save format bump.** The new fields (charges, free throw, trips,
  gallery rows, seen lines) have defaults when missing.
- **The Quake button stays out.** Abilities are Dynamite and Overdrive; the
  Quake still starts by itself (T3 default).

Measured, and left for milestone 11: the economy outruns the 2-hour target
past about 250 m for an optimal bot, with or without machines, and already
did with milestone 3's lines. See BALANCE.md, "Measured (milestone 4)".

Could not be done here: hearing the new sounds (the drill's running grind
above all), seeing the moles walk and the blast in real time, and frame
times with many moles on real hardware.

## 2026-11-30 - Twist gate treated as passed

The owner said "Start with Milestone 4" without commenting on cave-ins.
Following the standing rule (unanswered questions take the default), the
twist gate is treated as passed: cave-ins stay the core mechanic, and the
three open defaults of milestone 3 stand: a cave-in pays cash on the spot
(T2), a full seismograph starts the Quake by itself (T3), rubble spills a
little and then stays put (T4). The owner can still redirect any of them.

## 2026-11-30 - Milestone 3 built: decisions made along the way

The owner said "Start with Milestone 3". These choices were not in the plan,
or changed it, and should not be undone by accident.

- **A cave-in pays cash on the spot** for the rock it brings down (by HP,
  times Dividend, chain and quake). The plan had only "shatters into loot".
  Measured with bots: without a payout, cutting every seam earned about
  30 % more than plain digging for more work, which changes nobody's play.
  With it, about 2.5x by 100 m. It also gives the moment of the crash its
  number. The factor (`CAVE_IN_BOUNTY`) is the main balance knob.
- **Fall height is the gap under the column,** not how far each tile
  travelled. Per-tile height made every shattered tile raise the chance of
  the one above it, and whole columns vanished from a one-row fall.
- **Rubble carries only what stands on it.** Rock on a rubble pile is
  supported; rock beside or under rubble is not. Simple to explain and it
  matches what players expect from a heap.
- **Rubble spills a little, then stays.** Free-flowing rubble would pour
  into every hole dug near a pile ("sand trap"). Each fresh piece may slide
  twice. Piles look heaped and the mine stays workable.
- **The lift's columns are off limits to sliding rubble.** The cage must
  never be buried; nothing else guarantees it as cheaply.
- **Impact reaches one tile by default** and is halved by each rubble tile
  it passes. An unlimited "heavy mass drills down" was tried on paper: a
  10-row block would have dug three rows of floor per cut. Aftershock is the
  upgrade that widens it.
- **Anything under six tiles is a crumble.** Digging leaves dangling tiles
  all the time; they now fall (nothing floats), but they do not pay, count,
  shout or chain.
- **The Quake starts by itself** when the seismograph is full. The content
  list calls it "player-triggered", which can also mean a button. A button
  belongs with the abilities of milestone 4; see USER_QUESTIONS.
- **Soft seams are the invitation.** One weak row every 9-16 m, the first
  fixed at 8 m and full width so the tutorial can point at it. Natural
  caves and arches were left out: they complicate light, saving and the
  lift for a first version.
- **Stress view shows keystones, not a count of supports.** "How many
  supports hold this tile" is a min-cut problem per tile. What a player
  needs is "what hangs on one tile, and which tile": one depth-first walk
  over the rock graph answers that for the whole screen.
- **Falling rock is the terrain's own pixels, moved.** Baking is too slow
  to redraw a falling mass (0.25 ms per tile). See RENDERING.md, "Falling
  rock without re-baking". The cost is a stand-in block for pieces that
  fall in from rows that were never drawn.
- **The light map waits while rock is in the air.** Otherwise the falling
  mass flares up, because the cells it left already count as open.
- **Save format 2 stores the ground.** With rubble, the world is no longer
  "seed plus dug cells". Format 1 still loads.
- **The Journal is a tab with records only.** The full journal
  (achievements) is milestone 7; the tab exists now because cave-in records
  were on this milestone's list.
- **`game/seismo.ts` was not created.** A charge and a countdown do not need
  a module.

Could not be done here: hearing the sounds, seeing the collapse move in
real time (the software renderer runs it in slow motion), and measuring
frame time during a large cave-in.

## 2026-11-30 - Milestone 2 built: decisions made along the way

The owner said "Start with Milestone 2, also improve ... the pickaxe, it
looks ugly and is not animated at all."

- **The art gate counts as passed.** The owner moved on to milestone 2
  without redirecting the look or choosing between the two style options,
  so the direction stands and both defaults apply: Smooth light, Pixel-grid
  glow. Both stay switchable in the Display tab.
- **The pickaxe is a set of drawn frames, not a rotated bitmap.** Rotating
  a sprite freely breaks the pixel grid (a rule of the renderer). Ten swing
  angles are generated from the pick's geometry, each a clean piece of pixel
  art. The down-swing is a single smear frame: a hit lands on the same tick
  as the click, and the animation plays out afterwards.
- **The pick's tip, not its middle, is the pointer.** Idle, it is raised so
  the tile under the pointer stays visible; it comes down onto the pointer.
- **The rules are one class with a list of events,** not a bus plus
  economy and state modules as first planned. Nothing needs more yet; see
  `docs/ARCHITECTURE.md` for when to split.
- **The lift goes only as deep as the two middle columns are dug.** This
  makes the shaft a thing the player builds, and is the hook the drills
  (milestone 4) and "the lift column stays clear" (milestone 3) hang on.
- **Collecting is half automatic on purpose.** The magnet covers the area
  around the cage; the pointer has to sweep the rest. That keeps the hands
  busy now and gives Magnet Coil, and later moles with sacks, something to
  replace. Nothing can be lost: a stray gem tags itself after a minute, and
  when 400 gems are loose the oldest is paid out directly.
- **Gems fly through rock.** A gem on its way to the cage ignores terrain.
  Path-finding around walls would be slower to watch and no more fun.
- **Depth flags are interface, not world sprites.** At 16:9 the shaft fills
  the play area exactly, so there is no wall beside it to plant a flag in,
  and a lit sprite would vanish in dark rock. They are drawn on the left
  edge of the play area, with the next one shown as a goal.
- **The cash counter has a plate.** Near the surface the headframe scrolls
  through the top center of the screen, right under the counter.
- **Saving a seeded run is off.** `?seed=N` is for tests and screenshots;
  it must never overwrite a real save. `?fresh` does the same for one visit.
- **A save pays out what was in transit.** Loose gems and the cage's load
  become cash when a save is loaded; cracked tiles heal. The save file stays
  small (seed + one bit per cell) and nothing can be left half-collected.
- **One save slot for now,** with a backup copy. Slots, export and import
  belong to the game shell (milestone 10).
- **Game data holds ids and numbers only.** Words are in `ui/strings.ts`,
  ore colors in `art/ore.ts`. Shop lines expose `stat(level)`, and the
  string table words it.
- **"First sale" means first income.** The lift lines unlock when any cash
  has been earned, which a depth flag also does. Simpler, and harmless.
- **Developer keys are behind `?debug`.** The old test keys are gone from
  the normal game.

Could not be done here: hearing the sounds (no audio device) and measuring
frame rates (no GPU). Pacing was measured with a bot only.

## 2026-11-30 - Milestone 1 built: decisions made along the way

The owner said "Start with Milestone 1". These are the choices that were not
in the plan and should not be undone by accident.

- **Explored space is always lit.** The first lit build followed the plan
  literally (daylight plus lantern only) and was too dark to play. Dug-out
  cells now carry a "work light", and unexplored rock a dim floor ambient, so
  the mine is readable and what lies below the dig front can be made out.
  Both fade out toward the Crystal Caves, keeping that biome's darkness
  mechanic. Tuning lives in `game/lightGrid.ts` and `app/session.ts`.
- **The lantern soaks about two tiles into rock** instead of being blocked at
  the surface, because the player points it *at* the rock they dig.
- **One hand-drawn font, three faces.** Bold and display are derived from the
  body face in code. Less to maintain, and the faces cannot drift apart.
- **Icons and frames are built from drawing primitives** with an automatic
  outline, not typed as grids. World sprites with a designed silhouette
  (cursor) are still grids.
- **Only the visible columns of terrain are baked.** At 16:9 that is the
  shaft plus the casing; ultrawide windows bake more. A wider window resets
  the terrain cache once.
- **Shaders are TypeScript strings** in `render/shaders.ts`, not `.glsl`
  files. One file, no loader, and Vite reloads on change anyway.
- **Automatic quality uses frame intervals,** not GPU timer queries: it steps
  down when frames take over 22 ms and back up (to High at most) after a
  sustained run under 12 ms. Ultra is never chosen automatically.
- **Banded light is flat bands with a narrow dithered seam.** Dithering the
  whole band looked like noise.
- **The Shop tab is a labelled preview.** It shows the planned row design so
  the interface can be judged at the art gate; nothing in it can be bought.
- **Test keys stay** (`[` `]` `-` `=`) until the shop exists, so depth can be
  reached while there are no upgrades.

Left open on purpose (see ROADMAP.md): GPU timer queries, light shafts, hit
squash, reproducible fixed-clock captures.

Could not be done here: measuring frame rates. The development environment
has no GPU; every performance statement in the docs is a target until the
owner's machine confirms it.

## 2026-11-30 - Owner's answers to the v2 questions (plan v2.1)

**Answers.** One explicit answer, everything else left to the recommended
defaults (the owner's standing rule: unanswered means default).

| Question | Decision |
| --- | --- |
| Q1 Twist | Cave-ins, as designed. Still validated at the milestone 3 gate. |
| Q2 Art source | Produced in code; judged at the milestone 1 gate; PNG overrides remain possible. |
| Q3 Shaft | 24 tiles, fully visible, no panning. |
| **Q4 Renderer** | **"The best rendering method possible ... effects insanely well ... while still keeping it pixel art."** -> custom WebGL2 renderer. |
| Q5 Animation | Machinery, helpers, critters, liquids, effects. No player character. |
| Q6 Audio | Synthesised effects and generated ambience; files can replace them. |
| Q7 References | None named; default mood stands. |
| Q8-Q11 | Length targets, eleven milestones, no name search, English + mouse/keyboard: all defaults. |

**Working agreement added by the owner:** never start coding without an
explicit go-ahead. Planning and documentation may proceed; implementation
of any milestone waits for "go".

**Why WebGL2 is "the best method possible" here.**

- For a 2D game rendered at about 640x360 art pixels, WebGL2 and WebGPU have
  the same visual ceiling. Everything in the effect catalog (shadow-casting
  normal-mapped lights, HDR bloom, a GPU dust field, distortion, tens of
  thousands of particles) is ordinary WebGL2 work.
- WebGPU's real addition is compute shaders. Nothing planned needs them;
  the dust field and particle simulation run as render passes.
- Reach: WebGL2 runs in every desktop browser and in Electron on Windows,
  macOS, Linux and Steam Deck. WebGPU, as of the implementation status page
  last updated 2026-05-28, was still behind a flag in Chrome on Linux and not
  shipped in Firefox on Linux; Safari has it from version 26, Firefox on
  Windows from 141. A paid game cannot depend on a flag on Steam Deck.
  Sources: <https://web.dev/blog/webgpu-supported-major-browsers>,
  <https://github.com/gpuweb/gpuweb/wiki/Implementation-Status>.
- Verified in the development environment (headless Chromium 158, software
  GPU, no flags): WebGL2 with 8 draw buffers, half-float and float render
  targets and float filtering; screenshots capture the output. So the
  render-and-look art review loop survives the switch. WebGPU there needs a
  flag and was only checked as far as getting an adapter.
- "No engine, no runtime dependencies" stays. A hand-written renderer keeps
  full control over the pixel grid, which general-purpose 2D engines tend to
  fight.
- Exit: only `engine/gl/` talks to the GPU API, so a WebGPU backend can be
  added if a future effect truly needs compute.

**Consequences.**

- New spec: `docs/RENDERING.md` (frame graph, pixel-art rules on a GPU,
  lighting, effect catalog, quality tiers, robustness).
- Art now delivers four channels per piece (color, height, emissive,
  occluder) and must not paint directional light into color.
- Milestone 1 grows: it includes the renderer and an effects lab.
- Graphics quality settings (Low to Ultra) join the game shell; WebGL2
  becomes a hard requirement with an explanation page as the only fallback.
- Two style choices are deferred to the art gate, with pictures: smooth vs.
  banded light, and pixel-grid vs. soft glow.
- Frame-time measurements must come from real hardware: the headless
  environment renders in software and is only valid for correctness.

## 2026-11-30 - Direction change after the first play-test (plan v2)

**Feedback from the owner on the milestone 0 prototype:**

1. It looks far too simple, rough and dated, like a cheap flash game. The
   pixel art must improve drastically. A fixed palette is no longer required.
2. It must be a normal, resolution-adaptive desktop game (1920x1080, 2K, ...),
   not a tiny fixed screen. The end goal is a release-ready, paid Steam game.
3. Much more content: at least 1-2 hours on a first playthrough, more with
   prestige; tons of upgrades, flashy effects, systems that keep you playing.
4. It needs a unique twist while remaining a typical incremental.

**What changed because of it:**

| Area | Before (v1 spec) | Now (v2) |
| --- | --- | --- |
| Resolution | Fixed 320x180, letterboxed | Adaptive, about 640x360 art pixels at 16:9, fills the window, whole-number scale |
| Tiles | 8x8 | 16x16 |
| Shaft | 32 tiles, sideways pan | 24 tiles, always fully visible (needed to read supports) |
| Color | Endesga 32 only | Free color through curated, hue-shifted ramps per biome |
| Art source | String grids only | Procedural materials + autotile + authored grids; PNG overrides possible |
| Darkness | Palette-ramp dither | Real lighting and glow (GPU, see v2.1) |
| Animation | None except a 2-frame mole | Animated machinery, helpers and effects; still no player character |
| Sub-pixel rule | Everything on whole pixels | World stays on one pixel grid; the camera moves smoothly |
| Font | 3x5 capitals | Two fonts with lower case |
| Scope | 7 milestones, small | 11 milestones, release quality, content bible |
| Twist | None | Cave-ins: rock needs support (see GDD) |

**What did not change:** TypeScript + Vite with no engine and no runtime
dependencies (Canvas 2D at the time; replaced by WebGL2 in v2.1 above); a static build that runs on Vercel's free tier and can
be wrapped in Electron; art defined in code and reviewed on a rendered
gallery; fixed-timestep logic; `base x 1.15^level` costs; the seven biomes,
slabs, museum and Tectonic Shift; stopping after every milestone.

**Why cave-ins as the twist.** A quick look at the current market (Steam and
itch.io listings, November 2026) showed that "dig to the center, hire
helpers, fill a skill tree" describes most digging incrementals, including
the game named as inspiration. Cave-ins and structural stress turned up only
in action and survival games, not as the core of an incremental. The search
was brief, not exhaustive. Cave-ins also fit the name, the slab bosses and
the "Tectonic Shift" prestige, and they give skill and automation something
visible to do. The mechanic is validated at its own gate (milestone 3)
before content is built around it.

**Why still Canvas 2D** *(superseded the same day: see the entry above; the
owner chose the strongest renderer, so it is now WebGL2).* At about 640x360
internal resolution, layered compositing is cheap and would have covered a
more modest effect set.

**Risk stated plainly.** The art is produced by code, not painted by a human
artist. The new pipeline (procedural materials, autotiling, lighting) is a
large step up from the prototype, but whether it reaches "paid Steam game"
is something only a rendered result can show. That is why milestone 1 is an
art gate, and why PNG overrides are planned as a fallback.

## 2026-11-30 - Prototype decisions (milestone 0, now historical)

- Darkness as a gradient below the dig front, because a full-screen
  fractional dither made the tile art look cross-hatched.
- Unit glyphs `m`, `e`, `x` render small only next to a digit.
- Playwright is a global dev tool, not a project dependency.
