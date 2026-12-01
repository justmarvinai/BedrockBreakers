# Play-test notes

What to try after each milestone, and what feedback helps most.

## How to run

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173).

---

## Update 1 - The hidden dock and the swarm (built, waiting for your play-test)

Judge three things: *is the game nicer to watch with the dock away*, *does
the swarm feel like an army you command*, and *can you leave the mine
alone for a while and come back to progress*, while digging yourself is
still the fastest.

### The dock (two minutes)

1. Press **Tab**: the panel slides out to the right, the mine fills the
   screen and the shaft moves to the middle. Dig a little like that.
2. The handle at the right edge (a blinking dot when something is new in
   the dock) or Tab brings it back. Close the game and open it again: the
   panel is how you left it. Tab can be rebound (Settings, Controls).

### The swarm (fifteen minutes)

1. Build the Drone Bay (Factory tab, from 60 m) and raise it: a drone
   every two levels, up to thirteen. Under the floors, **The swarm** lists
   the jobs with a - and a + each; the drones without a job mine.
2. Put two drones on **Sappers**: they fly to the keystone that holds the
   most rock near the dig front and chip at it until the rock comes down
   (red stripe, red sparks).
3. Put two on **Haulers** and drop a big cave-in: they gather the loose
   gems and send them to the cage (green stripe, rising motes).
4. At a slab, put a few on **Breakers**: they ram the plate (and a sealed
   plate's rune locks first); the Heart stays yours.

### Nearly hands-free (as long as you like)

In the Workshop, the new **Automation** group: the Auto-Buyer (switch it
on for every group with AUTO), the **Perk Picker**, the **Pick Smith** and
the **Factory Foreman**. With them and a swarm, leave the game alone for
ten or fifteen minutes at a time and see how far it gets. Tell me if you
miss something it should do by itself.

---

## Milestone 11 - Balance and content tuning (built; you moved on to update 1)

Judge three things: *does a first run take about two hours and feel like
a climb, not a wall*, *is the second run (after a Shift) quicker but
still a run*, and *do the machines and the cave-ins matter as much as the
pick*. The numbers changed under everything, so an old save plays
oddly: start a **New Game in an empty slot** (your slot 1 stays as it was).

### A first run (as long as you like, an hour is plenty)

1. Time the first slab (100 m): the plan says 10-12 minutes.
2. The slab fights should take one to two minutes with the pick alone,
   less with a roof dropped on them.
3. After each slab the rock gets harder over the next 20 m, not at once.
   Tell me where you wait longest with nothing to buy.
4. Buy Drill Power and watch the rig: it now keeps up with your pick (its
   line says what share of your pick it is). Headcount, Claws and Powder
   work the same way, and so does falling rock (Collapse Power).
5. Leave the game alone for a few minutes in the middle of a biome: the
   machines alone should get about half as far as you would.

### After the Core (optional, with `?debug`)

`J` digs down to the next slab, so the Core is quick to reach. Shift,
take a card, spend the shards: the second run should take about 45-55
minutes to the Core. The Heart should hold out for four to six Shifts.

### The numbers behind it

`npm run sim` plays the game headless and writes
`artifacts/sim/report.md` (about half an hour for the full report;
`npm run sim -- --first --seeds 1-4` takes a few minutes). The report
shows each target beside what the scripted players reached.

---

## Milestone 10 - The game shell (built; you moved on to milestone 11)

Judge three things: *does the game now start and stop like a finished
game (title, slots, pause, settings)*, *is everything you want to change
in Settings*, and *is anything hard to read or to find*.

Your existing save is slot 1, and your settings come with it: open the
game as usual (`npm run dev`, no `?seed`, no `?fresh`).

### The title and the slots (five minutes)

1. The title shows your own mine behind the logo, paused. Hover Continue:
   it says where your run is. Continue: the shaft slides back between the
   panels and the run goes on.
2. Escape (or the gear at the top right of the dock): the pause menu. Exit
   to title, then New Game: it asks for a slot. Start one in slot 2, dig a
   little, exit to the title again and open Load Game: both slots with
   what they hold.
3. Export slot 2 to a file, Import that file into slot 3, then Erase slot
   3 (the red button asks first). Try importing any other file: it is
   refused.
4. Close the browser tab and open the game again: the slot you played last
   is behind the title.

### Settings (ten minutes)

- **Graphics:** quality, pixel size (sizes that would not fit your window
  are greyed out), light, glow, the shake and flash sliders, distortion,
  fullscreen. The line at the bottom shows the frame time: please tell me
  what it says on your machines at Medium and High.
- **Audio:** the master volume and the three mixes.
- **Game:** numbers (1.2M, 1.2e6 or 12.3e6), whether the mine waits in
  menus, the guided start on or off and "Start over" (it begins again on
  the run you are playing).
- **Controls:** change a key (say dynamite to Q) and look at the ability
  bar and the tooltips: they name the new key. Taking a key that another
  action had says so. Default keys puts everything back.

### Also new

- Rarity colors: blue (rare) and violet (epic) are now easier to tell
  apart, also for color-blind players.
- The first-time hints are quieter: they go with the guided start's
  switch, and the stress view's hint goes for good once you have used it.
- A damaged save no longer stops the game from starting.

### What helps most

- Anything that felt unfinished, slow or hard to find in the menus.
- Whether the interface is large enough on your screen (U1 in
  `USER_QUESTIONS.md`).
- The frame time from the Graphics page (or `/?bench`), and how it sounds
  (still open from milestone 9).

---

## Milestone 9 - Juice and audio, the factory (built; you moved on to milestone 10)

Judge three things above all: *are your four fixes right (the shake, the
camera, the hover box, the rig beside the cage)*, *is the factory easy to
run and does it add to the loop rather than distract from it*, and *does
the game sound good now (the music, the mix)*.

Use headphones or speakers for this one: much of it is sound, and I cannot
hear it.

### Your fixes (five minutes, a new game: `/?fresh`)

1. **Screen shake.** Dig: the view should never shake. Bring a block down
   (dig along the sand seam to the wall): a short, small shake when it
   lands. Try Off, Half (the default) and Full in the settings (the gear).
   Tell me if Half is still too much.
2. **The camera.** Dig downward: the view only comes down when you dig at
   its bottom edge. Wheel, arrow keys or W/S look around; Home brings you
   back to the dig front (a hint says so when you are far away).
3. **The hover box** sits on the tile under the pointer everywhere in the
   shaft (dim where the pick cannot strike).
4. **The rig** (Drill Power, from 25 m) digs its own lane to the right of
   the cage's shaft and cuts the cage's way down beside it as it goes. The
   cage should never be inside the rig.

### The guided start (a new game, five minutes)

Seven numbered prompts: dig, sweep gems to the cage, the cage sells, buy in
the shop, then the first cave-in's three. Each moves on as soon as you
have done the thing. Arrows point into the shaft, at ore, at the Shop tab
and at Pick Power's price. Too much? Too little? Anything confusing?

### The factory (ten to twenty minutes)

1. At **30 m** a prompt with a little factory icon points at the new
   **Factory** tab; scaffolding appears right of the headframe. Build the
   **Smelter** ($250).
2. From now on every sale also fills its hopper: the conveyor carries ore
   from the headframe, the furnace glows and the stack smokes, ingots pile
   up on the pallet ("+1 ingot"). The tab shows the hopper and the next
   ingot. Better ore (deeper biomes) is worth more ingots.
3. Ingots build the floors above: the **Forge** (pick power), the **Drone
   Bay** (60 m: mining drones), the **Assembly Line** (120 m: every
   machine) and the **Refinery** (200 m: sale price). Each floor is a room
   with its machine at work. Scroll up to see the tower.
4. **Drones** fly from the bay to the dig front, drill exposed rock (ore
   first) and send what they free to the cage. They light the dark
   biomes. Watch them bring rock down.

Quick look without the climb: `/?debug&fresh`, `J` once (it digs down to
the Hardpan and breaks it, about 100 m), `=` a few times for cash, then
build in the Factory tab.

### Sound and music

- **Music:** a mood per biome; it grows busier when you dig hard, bring
  rock down, or fight a slab. Does it fit? Is it too loud, too quiet, too
  repetitive?
- **The mix:** the settings have three volumes now (effects, music,
  ambience). M still mutes everything.
- New sounds: an ingot's pour, a floor going up, the drones' buzz, the
  Forge's distant clank.

### Performance (please)

On the machine you care about (and a Steam Deck, if you have one), open
`/?bench&q=medium` (and `&q=high`): 30 seconds of heavy play, then a panel
with frame times (mean, median, p95, worst). Send me the numbers (they are
in the browser console as one JSON line too). F3 shows frame times while
you play, and GPU time where the browser offers it.

### Also new

- Cash numbers come in sizes: a small trickle, a usual sale, a big one, and
  a huge one (well above your usual sale, and the first sale of a run) that
  drops in and makes the counter jump.
- A price you can pay catches a shine now and then; a dock page slides in.

### What helps most

- Is Half shake now comfortable? Should the default be Off?
- Does the free camera ever get in your way (losing the dig front)?
- Is the factory simple enough? Is it worth its tab?
- Music: keep, change, or off by default?
- The `?bench` numbers from your hardware.

---

## Milestone 8 - Tectonic Shift (played)

Judge two things above all: *does a Tectonic Shift feel like a reward you
want to earn again (the shards, the tree, the card), and does the next run
feel different, not just faster,* and *is the Heart a fight worth coming
back for?*

### Getting there

A first run takes a while to reach the Core. To see this milestone
without that, open `/?debug&fresh` and press `J` seven times (each press
digs down to the next slab and breaks it): you stand on The Bedrock at
697 m, and the Shift is open. `J` once more breaks The Bedrock and stops
at the Heart's chamber. `]` doubles the pick, `=` the cash. A `?fresh` run
is not saved.

### Try this first (about fifteen minutes)

1. **The Core (600 m).** A banner and a note: a Tectonic Shift is possible.
   A **Tectonics** tab appears (pink crystal). It shows your Core Shards,
   what a Shift would give now, part by part, the Shift cards you hold and
   records of all your runs.
2. **Shift.** Click Shift: a panel says what stays and what goes. Confirm:
   the ground heaves, then three **Shift cards** are dealt over the dark
   screen, each a gain (green) and a cost (red). Take one: a white-out,
   and a new run begins in a new world. **Back** returns to the run as it
   was.
3. **The Tectonic Tree** opens by itself on the new run: a constellation of
   45 nodes. Lit nodes can be taken (a click); the number under a node is
   its price. Hover for what it does. Copper Start, Powder Start, Rig Start
   and the like hand their item over at once.
4. **Play the second run.** It should go much faster. Try to notice the
   card: Narrow Shaft's casing, Lantern Dark's shorter lights, Restless
   Ground's Tremors.
5. **The Heart.** Under The Bedrock, dig through three rows into the
   chamber: a banner, a boss bar, a heart of glowing rock that beats. It
   heals on every beat, more when you stop: on a first run you cannot
   outpace it. Drop the chamber's ceiling on it (falling rock x3), blast it
   (x2), bring the rig.
6. **Close the game for a few minutes** (more than one) and open it again:
   a welcome-back panel says what the mine earned meanwhile.

### Things to try

| Try | What should happen |
| --- | --- |
| Escape on the cards | Back to the run, nothing lost; Shift again: the same three cards |
| Close the game while the cards are up | Nothing shifted; the same three cards come again |
| Buy a tree node during a run | It counts at once (the Tectonics tab keeps its glow while a node can be bought) |
| Take a card twice | It counts twice ("Taken 2x" on the card) |
| Narrow Shaft | The outer columns are casing; moles finish their galleries at it |
| Break the Heart (in `?debug`, many `]`) | The brightest moment of the game, the credits (a click goes on), then the Abyss below |
| The Abyss | Cold blue rock with veins of light, "The Abyss" in the HUD, a band on the depth gauge |
| `/fx` | A section with the Heart, the Shift, the credits and the welcome back |

### What to judge

- **Shards:** about 34-41 at the first Shift; is the tree's first purchase
  exciting? Is the Shift worth it at 600 m, or do you want to push deeper
  first (each slab and the square root of your cash add a few)?
- **The cards:** do they change how a run plays (T3)?
- **Pacing after a Shift:** the bots get much faster (T1).
- **The Heart:** a wall on the first run; how many Shifts before it falls
  (T1)?
- **The Abyss:** does a deep, dark, ever-harder place appeal, or do you
  want it truly endless (T2)?

### Known gaps (not bugs)

- Final pacing is milestone 11.
- The Abyss ends at 1300 m (no one should get there).
- I could not hear any of the new sounds.
- No title screen or save slots yet (milestone 10): "New game" in the
  Display tab erases the legacy too.

### Feedback that helps most

- When you made your first Shift, which card you took and why.
- Which nodes you bought first.
- How long the second run took to the Core compared with the first.
- How the Heart fight felt, and after how many Shifts it fell.

---

## Milestone 7 - Meta (built; you moved on to milestone 8)

Judge two things above all: *do the level-ups and perk cards feel like a
reward you look forward to, or an interruption,* and *do the museum,
contracts, trophies and events give you something to chase between the
slabs?*

### Try this first (about twenty minutes, a fresh game)

1. **Dig.** Every tile gives XP; "Lv 0" and a gold bar sit under the depth.
   The first level comes after a few minutes: a burst at the pointer, then
   the play area dims and three **perk cards** deal in. Read them, take one
   (a click), or press **Later**: a glowing **PERK** button waits in the
   HUD. Levels come at most once a minute.
2. **25 m: contracts.** Three goals appear under the cage ("12/30 Coal",
   "40/45 m", "0/25 at once"...). Finish one: the till rings and coins fly
   out of the list. The **Journal**'s first page shows what each pays and
   lets you swap one every 45 s. Some pay a minute's buff (Frenzy, Gold
   Rush...) that counts down under the contracts.
3. **Achievements** pop up at the bottom right as you go (Breaking Ground
   at 25 m, Gravity Works at the first cave-in...). The Journal's
   **Trophies** page shows all sixty, with progress; secrets show a "?".
4. **Museum.** Open a cache in the Topsoil: half of them hold a piece of
   the Topsoil Oddities. A **Museum** tab appears: every piece in a case,
   silhouettes for the missing, where each set comes from and what it
   gives. A whole set: a fanfare and its bonus. Scroll up to the surface:
   the museum stands left of the headframe, its door lit, a niche per set.
5. **Random events** (from 10 m, about every 4-5 minutes): a **Golden
   Vein** (glowing gold seams near the dig front: break them before the
   clock under the cage runs out), **Gem Rain**, a **Lost Cart** rolling
   along a floor (click it before it is gone) and a **Tremor**.

To see more at once, open `/?debug&fresh`: `J` digs down to the next slab,
`]` doubles the pick, `=` doubles the cash, `C` gives a Plate Core.

### Things to try

| Try | What should happen |
| --- | --- |
| Hold the mouse while the cards come up | Nothing is taken by accident: the cards ignore clicks in their first half second |
| Take a perk you already have | The card says "Upgrade"; the tooltip shows what you have now |
| Escape on the cards | They close; the PERK button waits (PERK x2 when more are queued) |
| Finish all three contracts | Each slot says "Done!", then waits 2.5 minutes for a new one |
| Workshop: Fourth Contract | A fourth slot |
| Journal: Records and Finds | Level, time played, best sale, best payout; carts caught, golden tiles |
| Break a slab with a big XP chunk | Its levels come one a minute, not all at once |
| `/fx` | A section with every effect and sound of this milestone |

### What to judge

- **Perk cards:** should they open by themselves (S2)? Are the perks
  worth reading, or too small to notice?
- **Contracts:** worth chasing, or noise in the corner of the screen (S3)?
- **Museum:** does the tab make you want the missing pieces? The surface
  building (S4)?
- **Achievements:** the toasts: welcome, or too many early on?
- **Events:** does the golden vein make you drop what you are doing? Did
  you see a lost cart?
- **Pacing:** with everything on, the game is faster than before (S1).

### Known gaps (not bugs)

- Final pacing is milestone 11: the bots reach the Core in 13-28 minutes
  now (S1).
- Heart of the World's bonus counts Core Shards, which arrive with the
  Tectonic Shift (milestone 8); so do offline progress and Night Shift.
- The Firefly Swarm event is not built (four of five events).
- I could not hear any of the new sounds.

### Feedback that helps most

- When your first level-up came, and how often after that.
- Which perks you took, and which you never wanted.
- How many contracts you finished, and whether you swapped any.
- F3: frame time during a golden vein and with the cards open.

---

## Milestone 6 - Biomes II (built; you moved on to milestone 7)

Judge two things above all: *do the Magma, the Ruins and the Core each ask
for something new (rest the pick, pull a keystone, outrun the rock growing
back),* and *do The Bedrock's phases feel like the last boss?*

### Getting there

A first run takes a while to reach 400 m. To look at the deep biomes now,
open `/?debug&fresh`, then:

- `J` digs the lift's shaft down to the next slab; standing on one, `J`
  breaks it and digs on to the next (nothing is paid for that rock). Five
  presses run the shaft through the Magma onto the Basalt Cap; dig sideways
  from it to see the biome.
- `]` doubles the pick's damage (press it a few times down there), `=`
  doubles your cash, `C` gives a Plate Core (for the Workshop).

### Try this first (about fifteen minutes)

1. **Magma (400 m).** Hold the pick on basalt: a gauge beside the pointer
   fills. Full, the pick stops ("Too hot!", steam) until it has cooled.
   Next to lava it heats twice as fast. Rock you drop never overheats: a
   cave-in is the way through.
2. **Lava pockets** are the orange cracked blobs in the rock. Break one:
   lava pours out, runs down and along the floor, glows, makes the air
   above it waver, and after a few seconds sets into slag (heavy rubble).
   In the lift's own shaft it steams away instead.
3. **497 m: the Basalt Cap** vents heat into your pick, and every tenth of
   its HP lava seeps up through a crack. Drop rock on it, use dynamite.
4. **Ancient Ruins (500 m).** Beside the shaft are buried rooms (cut
   stone, torches once you open them, a relic chest, glowing rune stones)
   and arches. Open a room: the chest gives a piece of the Royal Regalia, a
   Plate Core and cash; rune stones give tablets of the Lost Tablets. Cut
   around an arch, then break its **keystone** (the gold wedge at the top):
   the whole arch comes down, and what it held.
5. **597 m: the Sealed Floor** takes nothing until its four green rune
   locks are broken: dig along the top of the plate to each one.
6. **Core (600 m).** Glowing veins, a heartbeat in the light. Holes you
   leave open grow shut again after a while (pink motes); rock that grows
   back over nothing falls.
7. **697 m: The Bedrock** takes the rule of each slab above in turn: it
   grows back, then is armored, then only cracks where lit, then vents
   heat, then seals itself with rune locks. The bar shows where each rule
   starts.
8. **The Workshop** now has four groups. Try the **Flare** (key 3: a light
   that burns 20 s, which counts for the Mirror Plate), **Pillar Charges**
   (key 4: blow the prop that holds the most rock near the pointer), the
   **Seismic Hammer** (key 5: shake everything near the pointer, drop all
   that hangs on one tile), the **Second Cage** and the **Auto-Buyer** (an
   AUTO switch beside each shop group's name).

### Things to try

| Try | What should happen |
| --- | --- |
| Hold the pick on basalt with Heat Shield 0, then 20 | It overheats in about 4 s, then only after a long while |
| Break a lava pocket over a pit | The lava runs down, pools, glows, sets into slag |
| Bring a big cave-in down in the Fossil Beds or deeper | "+1 Plate Core: first 30-tile cave-in in ..." (also at 60 and 120) |
| Open a ruin room | Torches light, the relic glints, rune stones pulse one after another |
| Aim a pillar charge (key 4 away from the shaft, or its button) | The tile it would blow is marked, with how much it holds up |
| Ore Scanner, Seam Finder | Ore and seams show through rock you have not reached |
| Stress Lens, then hold Shift | Every keystone is numbered; the pointer says the magnitude of what would fall |
| Journal, then Collection | Four sets now, with tablets and regalia |
| `/fx` | A section with every effect and sound of this milestone |

### What to judge

- **Heat:** a fair push toward cave-ins, or just annoying? (USER_QUESTIONS R3)
- **Lava:** does it read as dangerous, and is it fun to set loose?
- **Ruins:** do rooms and arches feel built, and is pulling a keystone
  satisfying? (R4)
- **Core:** does the rock growing back make you hurry, or only annoy?
- **The Bedrock:** does it feel like a final exam of the slabs before it?
- **The Workshop:** which blueprints did you want first? Are the prices
  right? (R2)
- **Looks:** the Magma's light and haze, the Ruins' torches, the Core's
  veins and heartbeat; too dark anywhere?

### Known gaps (not bugs)

- Bots still finish faster than the 2-hour target (R1); final tuning is
  milestone 11.
- Under The Bedrock there is only a banner: the Heart, credits and the
  Abyss come with milestone 8. No museum or set bonuses yet (milestone 7).
- Fire Glass and Heart of the World (museum sets) and Fourth Contract wait
  for milestone 7.
- I could not hear any of the new sounds.

### Feedback that helps most

- How long the Magma took you, and how often you overheated.
- Which blueprints you built, and in what order.
- F3: frame time with several lava pools in view, in a lit ruin room, and
  during a Seismic Hammer.

---

## Milestone 5 - Biomes I and slabs (built; you moved on to milestone 6)

Judge two things above all: *does a slab feel like a boss worth planning
for (above all, worth dropping a roof on),* and *do the Fossil Beds and the
Crystal Caves feel like new places?*

### Try this first (about fifteen minutes)

1. Open `/?fresh` and dig as before. Below 12 m, Topsoil hides **caches**:
   small wooden chests in the ground. Break one: a beam in its rarity's
   color (white, blue, violet, gold), cash, and from epic on a Plate Core.
2. **97 m: the Hardpan.** When your shaft reaches it: a banner, a horn, and
   a boss bar at the top with its HP and its rule. Every hit goes into one
   pool, and cracks spread across the whole plate. Better than the pick:
   dig a room out above it and drop the roof on it (falling rock hits three
   times as hard), or throw dynamite at it (twice).
3. **The break:** white-out, the plate splits, "HARDPAN BROKEN", cash,
   three Plate Cores and a chest. A **Workshop** tab appears (the anvil).
   Build the Copper Pick: the cursor and its sparks turn copper, and pick
   power triples.
4. **Stone (100 m):** a banner and a sting. Geodes are gray stone balls
   that burst into gems. **197 m: the Granite Shelf** grows back when you
   leave it alone for 3 s (green motes, a blinking green edge in the bar).
5. **Fossil Beds (200 m):** layered sandstone that shatters easily when it
   falls. Fossils (spirals and bones in the rock) come out whole a quarter
   of the time by pick; a banner names the piece and the Journal's
   Collection page shows the sets. **297 m: the Bone Plate** is armored:
   only falling rock hits it in full.
6. **Crystal Caves (300 m):** dark; crystal clusters light the rock in
   cyan and magenta. **397 m: the Mirror Plate** only cracks where a light
   other than your lantern falls on it: the lift lamp, crystals near it,
   the drill's and the moles' lamps, dynamite flashes, the Crystal Pick's
   crit flashes. It glints where it can be hurt; elsewhere it says
   "Unlit!".

Faster: `/?debug`, then `=` doubles your cash, `]` doubles pick damage and
`C` gives you a Plate Core.

### Things to try

| Try | What should happen |
| --- | --- |
| Drop a roof on a slab | Big gold numbers, the bar drops in chunks, heavier chips and dust |
| Leave the Granite Shelf alone | It grows back: green motes off the plate, a blinking green edge on the bar |
| The pick on the Bone Plate | "Armored", dull sparks, half the number |
| The pick on the Mirror Plate, away from any light | "Unlit!", a cold glint, no damage |
| Hover the Workshop's rows | What each pick adds; each needs the one before |
| Journal, then Collection | Counts of finds; each fossil set with the missing pieces as silhouettes |
| `/fx` | A slabs, finds and biomes section: every effect and sound of this milestone |

### What to judge

- **Slab fights:** too long, too short? Do you feel the pull to drop a
  roof on one? Is each rule clear from the bar alone?
- **The break:** loud enough for the end of a biome?
- **The Workshop:** is x3 pick power per tier exciting, or too much?
- **Finds:** do you spot caches, geodes and fossils before you hit them?
  Are the rarities readable by color?
- **Crystal Caves:** dark enough to feel different, light enough to play?
  Is the Mirror Plate fair once you know its rule?
- **Biome changes:** do the banner, the sting and the change of light make
  each 100 m feel like a new place?

### Known gaps (not bugs)

- From about 150 m on, the economy still runs away (bots reach 700 m in 6-8
  minutes) and later slabs break in seconds. Measured; see USER_QUESTIONS
  P1.
- The three deep slabs (Magma, Ruins, Core) are plain basalt plates; their
  rules and looks come with their biomes in milestone 6.
- No museum, set bonuses or other collections yet (milestone 7).
- The Workshop has only the picks; the other blueprints come in milestone
  6 (five new ones are proposed in CONTENT.md).
- I could not hear any of the new sounds.

### Feedback that helps most

- How long your first slab took, and what you used on it.
- Anything you could not read: the boss bar, a rule, the Workshop.
- F3: frame time in the Crystal Caves with many crystals in view (each one
  is a light).

---

## Milestone 4 - Shop and machines (built; you moved on to milestone 5)

Judge two things above all: *do the machines make the mine feel alive and
working for you,* and *is the shop clear and worth planning in?*

### Try this first (about ten minutes)

1. Open `/?fresh` and play as before: dig, sell, buy. The Shop now has a
   row of **group icons** (Pick, Lift, Drills, Crew, Explosives, Gravity,
   Geology, Biome kit). A dark icon is still locked (its tooltip says how to
   open it), a gold mark means something new, a green dot something you can
   afford.
2. On the way down, new lines open at 10, 15, 20 and 30 m (Critical Eye,
   Quick Hands, Prospector's Luck, Splinter). A note under the cash counter
   says so; the line says NEW.
3. **25 m: the drill rig.** Drills, then Drill Power. A rig appears at the
   bottom of the lift shaft and bores it down by itself; the cage parks on
   top of it. Press **2** for Overdrive.
4. **50 m: moles.** Crew, then Headcount. A mole climbs out of the shaft,
   goes up, cuts a gallery along a seam, plants a little charge, runs and
   brings a block down. The **Crew tab** says what each mole is doing.
   They start high up: scroll up with the wheel to watch.
5. **75 m: dynamite.** Explosives, then Powder. Press **1** to throw at the
   pointer, or click the dynamite button at the bottom and then the spot.
   It blasts through buried rock too. Right-click or Escape cancels aiming.

Faster: `/?debug`, then `=` doubles your cash and `]` doubles pick damage.

### Things to try

| Try | What should happen |
| --- | --- |
| Bulk buttons x10, x100, Max | The price shows the total and the level shows "+10"; x10 buys all ten or nothing; holding the price keeps buying |
| Hover a line | Now and after, and the next milestone with its extra |
| Get Reach to 10 or Cage Size to 10 | A banner with the extra's name and a fanfare; bigger cages at 10, 25 and 50 |
| Throw at rock, then into an open room | Planted where it hits; in the open it falls to the floor first. The orange area shows what it will reach |
| A blast near a mole, or rock falling on one | It is knocked aside and sees stars; moles are never hurt |
| Overdrive | The rig shakes and glows white-hot, five times as fast for a few seconds; the button shows the cooldown |
| Buy Sacks (2 moles) and Nose (3 moles) | Moles collect gems and carry them to the cage; some go after ore |
| Critical Eye, Splinter, Luck | Gold crit numbers with a short freeze; shards flying to neighbors; "x2 ore!" |
| `/fx` | A machines section: crits, splinter, lucky find, rig, Overdrive, moles, dynamite, banner, shop note |

### What to judge

- **The rig:** useful, too slow, too fast? Does its running grind get on
  your nerves after a while?
- **Moles:** readable at your screen size? Charming? Do their cave-ins feel
  like a gift or like noise? Should they work closer to where you dig
  (USER_QUESTIONS M3)?
- **Dynamite:** does throwing feel good, and the blast? Is aiming clear?
- **Shop:** nine groups too many? Are bulk buying, NEW marks and the
  milestone track clear without explanation?
- **Crits:** is the short freeze satisfying or does it stutter?

### Known gaps (not bugs)

- Past about 250 m the economy speeds up sharply; bots reach the Core in a
  quarter of an hour. Known and measured, left for the balance milestone
  (USER_QUESTIONS M1).
- Six shop lines are not shown yet: they wait for geodes, fossils, heat,
  levels, offline progress and contracts.
- No Workshop yet (milestone 5); the machines come from the shop.
- I could not hear any of the new sounds or see the moles and the bit move
  at full speed: the screenshots here come from a slow software renderer.

### Feedback that helps most

- One line per machine: love it, fine, or annoying, and why.
- Anything you could not read or did not understand without these notes.
- F3: frame time with several moles, the rig in Overdrive and a blast.

---

## Milestone 3 - Cave-ins (built; gate treated as passed)

**This is the second gate.** Cave-ins are what is supposed to make this game
its own. Please judge one thing above all: *is bringing rock down fun, and
does it make you play differently from an ordinary digging game?* If not,
this is the moment to change it, before forty more upgrades are built on it.

### The rule in one line

Rock stays up only while rock connects it to the ground below. The shaft
walls hold nothing. Cut a block loose and it falls.

### Try this first (two minutes)

1. Open `/?fresh`. Dig your shaft down the middle to about 9 m. At 8 m there
   is a pale band of sand across the whole screen: a **soft seam**.
2. Dig along the seam from your shaft toward the left wall. A tutorial prompt
   walks you through it.
3. When one tile is left, hover it: an outline shows the whole block above,
   and how many tiles will fall.
4. Break it. The block trembles, drops, and you get "MAGNITUDE 3.4" and a
   payout. What is left is **rubble**: soft, with its ore still inside.
5. Do the same on the right side within two seconds for a **chain**.
6. Open the Shop: there is a second page now, **Gravity**.

### Things to try

| Try | What should happen |
| --- | --- |
| Dig a taller room (2-3 rows) under a block, leave a pillar, break the pillar | A longer drop: far more of the rock shatters straight into ore and nothing, less rubble |
| Hold Shift | Stress view: yellow rock hangs on a single tile, red tiles are those keystones |
| Dig rubble | One or two hits per tile; ore in it pops out like from rock |
| Dig under a rubble pile | It drops and spills, but never into the lift's two columns |
| Keep causing cave-ins | The seismograph on the left rail fills; when full: a 10 s Quake, ore worth double, the mine cracks by itself |
| `/fx` | "Cave-ins" buttons drop a big roof, a chain, a crumble, start a quake |
| Journal tab | Records: strongest, largest, longest chain |

Other pages and options are as in milestone 2 (`/?debug`, `?seed=7`,
`?q=high` ...). In `/?debug`, `]` multiplies pick damage: useful to cut
seams quickly while judging the cave-ins themselves.

### What to judge

1. **Is it fun?** The first cave-in, the tenth, the fiftieth. Do you start
   looking at the rock for the cheapest cut? Do you want a bigger one?
2. **Do you understand it?** Is it clear why a block fell, and why another
   did not? Did the tutorial help or get in the way? Does the outline tell
   you enough before you commit?
3. **Does it pay?** A cave-in pays cash at once, frees some ore at once, and
   leaves the rest in soft rubble. Is that visibly better than digging the
   same rock by hand? Too generous? (A bot that cuts every seam earns two
   to three times what a pure digger earns by 100 m.)
4. **Rubble.** A relief (soft, full of ore) or a nuisance (it fills what you
   dug)? Does it spill too far or not enough?
5. **Timing and weight.** Half a second of trembling, then the fall. Too
   slow, too fast, heavy enough? Is the shake right? Too much on big ones?
   (I tuned these on still frames; I have not seen them move in real time.)
6. **The picture.** The falling mass is the real terrain, moved; it crumbles
   to rubble a moment after landing. Any flicker, hole or wrong piece?
   Blocks falling in from above the screen use plain stand-in blocks: tell
   me if that is noticeable.
7. **Chains and the Quake.** Did you get a chain on purpose? Is the Quake a
   reward or just noise? Too often, too rare? (First one after about 1200
   tiles brought down.)
8. **Sound.** Rumble before, crash on landing, a tone per chain link, an
   alarm for the Quake. I could not hear any of it.
9. **Performance.** F3 during a big cave-in: does the frame time jump? The
   overlay now also shows how many pieces are falling.
10. **The six Gravity upgrades.** Clear what each does? Which did you buy
    first, and which never?

### Known gaps (not bugs)

- Only you cause cave-ins so far. Drills and moles that cut rock loose while
  you are away come with milestone 4.
- No slab bosses yet (milestone 5): "drop a roof on the slab" is not in.
- No natural caves or arches; the ground only offers seams.
- The Gravity lines have no milestone extras yet.
- Numbers are first guesses; the balance pass is milestone 11.

### Feedback that helps most

- "Cave-ins feel ... because ..." Even one sentence decides what happens
  next: keep, adjust (what?), or replace.
- The moment you understood the rule, or the moment it confused you.
- Anything that made you avoid causing one.

---

## Milestone 2 - Core loop (built)

Not blocked on anything: you started milestone 3. The notes below still
describe the loop and can be judged at any time.

### Pages

| Address | What it is |
| --- | --- |
| `/` | The game. It saves by itself and continues where you left off. |
| `/?fresh` | A new game for this visit; your save is left alone. |
| `/?seed=7` | A fixed world. Seeded runs are never saved. |
| `/?debug` | Developer keys: `]` `[` double / halve pick damage, `=` doubles your cash (later also `C` a Plate Core, `J` down to the next slab). |
| `/fx` | Effects lab, now with ore bursts, gem pickup, coin fountain, flag banner, pick swing |
| `/art` | Art gallery, now with ore, gems, the cage and the ten pick frames |

`?q=low|medium|high|ultra`, `?light=banded`, `?glow=soft` still work.

### Controls

| Input | Action |
| --- | --- |
| Click | One pick hit |
| Hold | Repeated hits (6 per second, more with Swing Speed) |
| Move the pointer over loose ore | Sends it to the lift |
| Click a price in the Shop tab | Buy one level; hold to keep buying |
| Mouse wheel (over the shaft) | Look up / down |
| M | Mute |
| F3 / F4 | Performance overlay / render targets |

### How the loop works

1. Ore sits in the ground in veins: **coal** (black lumps) and **copper**
   (orange nuggets, rarer, worth five times as much) in Topsoil; **iron**
   (rusty lenses) and **silver** (pale crystals) in Stone below 100 m.
2. A broken ore tile bursts into gems. Gems near the parked lift cage are
   pulled in by its magnet. Others lie where they fell until your pointer
   passes over them.
3. The cage holds 8 gems. It leaves when it is full, or 4 seconds after the
   last gem arrived, sells at the surface and comes back.
4. **The cage only goes as deep as the two middle columns are dug.** Dig the
   middle and it follows you down; leave it behind and you have to sweep
   everything by hand. (A hint appears when it falls far behind.)
5. Cash buys shop levels. The first three lines are open from the start, the
   lift lines open with your first income, Stone Ore at 100 m.
6. Every 25 m a depth flag pays a bonus.

### What to judge

1. **The pickaxe.** You asked for a better one. It is redrawn and animated:
   raised while idle, strikes on the pointer, swings back. Does it look right
   and feel right at your click and hold speed? Too big, too small, too slow?
2. **The first two minutes.** Is it obvious what to do without being told?
   Do the first ore, the first sale and the first upgrade come fast enough?
3. **Gems and the lift.** Is the burst, the flight to the cage and the sale
   satisfying? Is sweeping with the pointer a nice bit of activity or a
   chore? Is waiting for the cage annoying, and does that make Winch and
   Cage Size feel worth buying?
4. **Ore.** Can you spot it in the rock, also in the dim rock below the dig
   front? Do the four ores look different enough? Does rare ore feel rare?
5. **The shop.** Is every line's effect clear from the row and its tooltip?
   Does a purchase feel like something? Is the price rhythm right, or do you
   wait too long / buy too much at once?
6. **Sound.** I could not hear any of it: my environment has no audio. The
   pickup tones climb a scale while gems keep arriving; there are sounds for
   a sale, a purchase, a refused purchase, a depth flag and the lift. Tell
   me what is pleasant, what is annoying and what is missing.
7. **Saving.** Reload the page or close and reopen it: depth, cash, upgrades
   and display settings should be back. (Ore lying around and the cage's
   load are paid out when a save is loaded; tiles you had only cracked heal.)
8. **Pacing.** Roughly how long did you take to 25 m, 50 m and 100 m? A bot
   that never stops clicking needs 4-5 minutes to 100 m; the plan says about
   10 for a person, before cave-ins exist.
9. **Performance**, as before: F3, your GPU, frame time at High.

### Known gaps (not bugs)

- No cave-ins yet: that is milestone 3, and the reason the mine still feels
  like any other digging game.
- One save slot; no export, no offline progress.
- Below 200 m the biomes still use Stone's look and Stone's ore (worth more
  with depth). They get their own art in milestones 5 and 6.
- No drills, moles or dynamite, so the game is fully active for now.
- Numbers are first guesses. The balance pass is milestone 11.

### Feedback that helps most

- "The lift / the sweep / the shop feels ... because ..."
- Where you were bored, and where you did not know what to do next.
- Anything that looks out of place next to the rest (the cage, gems, flags,
  the cash plate).

---

## Milestone 1 - Look (built; gate passed with the go-ahead for milestone 2)

You started milestone 2 without asking for changes to the look, so the
direction is treated as approved, with the default styles (Smooth light,
Pixel-grid glow). Everything below can still be judged and changed.

### Pages

| Address | What it is |
| --- | --- |
| `/` | The game |
| `/fx` | Effects lab: a prepared cave with a button for every effect, quality and style switches |
| `/art` | Art gallery: ramps, materials, sprites, fonts, each with its channels |

Add `?q=low`, `?q=medium`, `?q=high` or `?q=ultra` to force a quality level,
`?light=banded` or `?glow=soft` for the style options, `?seed=7` for a fixed world.

### Controls

| Input | Action |
| --- | --- |
| Click | One pick hit on the tile under the pointer |
| Hold | 6 hits per second |
| Mouse wheel (over the shaft) | Look up / down; returns after 3 s or on digging |
| M | Mute |
| F3 | Overlay: fps, frame time, quality, draw counts |
| F4 | Cycle render targets: final, albedo, normal, emissive, light, bloom |

To reach Stone (100 m) quickly for a look at the art, open `/?debug&fresh`
and press `]` about ten times.

### What to judge

1. **First impression at your real resolution.** Fullscreen at 1080p or
   1440p: does one screenshot look like a game you would pay for?
2. **Any window size.** Resize freely, try an ultrawide or a small window:
   it should always fill the window with sharp pixels and a sensible layout.
3. **Terrain.** Does soil read as soil and rock as rock, not as squares? Do
   cavities look deep? Is the back wall clearly behind the rock?
4. **Light.** Daylight at the surface, the dimmer work light in what you have
   dug, dark unexplored rock, and the lantern at the pointer casting shadows
   and catching the surface. Too dark anywhere? Too flat?
5. **Effects.** Sparks, chips, dust and the light flash while digging, then
   everything in `/fx`: blasts, shock rings, the dust field (High and Ultra).
   Outstanding yet? Still pixel art?
6. **Two style choices** (Display tab, or the `/fx` buttons):
   - Light: **Smooth** or **Banded**
   - Glow: **Pixel grid** or **Soft**
7. **Performance.** F3 shows frame time. Try each quality level. I could not
   measure this: my environment renders in software. Tell me your GPU and the
   numbers you see, especially at High.
8. **Dig feel** with the new feedback and sound.
9. **Fonts and interface.** Readable? In one style with the world? The Shop
   tab is a preview of the design; the Display tab is fully working.
10. **The surface scene.** Sky, hills, clouds, headframe.

### Known limits

- No ore, money, lift or shop yet (milestone 2); the Shop tab cannot buy.
- Only Topsoil and Stone have art. Below 200 m everything still looks like Stone.
- No cave-ins yet (milestone 3).
- Nothing is saved: a reload starts a new world.
- The headframe is a set piece; its bucket does not move yet.

---

## Milestone 0 - Prototype (play-tested, superseded)

This is the build you already tried. Kept for reference; the feedback from
it produced plan v2.

### Controls

| Input | Action |
| --- | --- |
| Click | One pick hit on the tile under the pointer |
| Hold | 6 hits per second |
| Move pointer left / right | The view pans across the 32-tile shaft |
| Mouse wheel (over the world) | Look up / down; snaps back after 3 s or on digging |
| `]` / `[` | Double / halve pick power (temporary) |
| `=` / `-` | Grow / shrink pick radius by half a tile (temporary) |
| NEW WORLD button | New random world |

There are no upgrades yet, and tile HP grows x10 per 100 m, so use the dev
keys to get deep: press `]` about ten times and `=` four times, then hold the
button and drag downward to reach Stone (100 m) quickly.

### Things to look at

1. **Pixels.** Resize the window: the game should always be a sharp whole
   multiple of 320x180, centered, never blurry.
2. **Dig feel.** Click vs. hold speed. Cracks in three stages. The white hit
   flash. Tiles only break where they touch open space.
3. **Sideways pan.** Does the view sliding with the pointer feel natural or
   distracting? Compare with `?cols=28` (no pan). (Since settled: the new
   shaft is 24 tiles wide with no pan.)
4. **Camera.** Follow speed, where the dig front sits on screen, wheel look.
5. **Tiles.** Topsoil and Stone at 100 m. Are dirt and rock readable? Too
   busy, too plain?
6. **Darkness.** Below about 100 m the bottom of the screen fades out; by
   300 m it is close to the dig front. Too strong, too weak? (Since settled:
   replaced by real lighting.)
7. **Depth meter.** Segments light up when you reach a biome.
8. **Font and panel.** Readable at your window size?
9. **`/sprites`.** Anything that reads poorly to you.

### Known limits

- No ore, money, upgrades, particles or sound yet.
- Below 200 m everything still looks like Stone.
- Nothing is saved: a reload starts a new world.

### Outcome

Play-tested on 2026-11-30. Verdict: too simple, too small on screen, art too
rough and dated. That feedback produced plan v2 (`docs/DECISIONS.md`).
