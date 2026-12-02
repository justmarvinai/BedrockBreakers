# Questions for you (v15)

**Status: update 1 (the hidden dock and the swarm, your requests after
milestone 11) is built and waiting for your play-test.** You answered its
questions as recommended: W1-W5 keep their defaults, which are what was
built. What to try is in `docs/PLAYTEST.md`. All eleven milestones of the
roadmap are built.

## Waiting for you now

No open questions. What only you can give:

- your play-test of update 1 (`docs/PLAYTEST.md`);
- **sound and music**, and **performance** on your machines (`?bench`);
- **your own times** for a first run and a second one.

Working agreement:

- I never start coding without you explicitly saying so.
- Any question you leave unanswered takes my recommended default.
- I stop after every milestone so you can play-test.

---

## Your answers (2026-11-30)

| # | Topic | Decision | From |
| - | --- | --- | --- |
| Q1 | Unique twist | **Cave-ins.** Rock needs support from below; undermining it drops it. Validated at its own gate (milestone 3). | default accepted |
| Q2 | Where the art comes from | **I produce it in code**, judged on the milestone 1 slice; nothing else is built until you approve the look. Replacing pieces with an artist's PNGs later is planned for, not built yet. | default accepted |
| Q3 | Shaft width | **24 tiles of 16 px**, always fully visible, no sideways panning. | default accepted |
| Q4 | Renderer | **The strongest renderer that keeps true pixel art: a custom WebGL2 pipeline.** See below. | **your answer** |
| Q5 | Animation | Animated machinery, moles, critters, liquids and effects. No player character; the pointer is the pick. | default accepted |
| Q6 | Sound | Sound effects synthesised in code plus generated ambience per biome, with volume sliders. Audio files can replace them later. | default accepted |
| Q7 | Reference games | None named. Default mood: the lit, layered underground look of modern pixel-art mining games, with a clean UI in the same pixel style. | default accepted |
| Q8 | Length | About 2 hours to the Core on a first run, credits after 6-8 hours, everything in 10-14 hours. | default accepted |
| Q9 | Milestones | Eleven milestones in roadmap order (no early demo track). | default accepted |
| Q10 | Name check | Not searched. Checking Steam and trademarks for the title stays with you. | default accepted |
| Q11 | Languages, input | English at launch with all text in a string table; mouse and keyboard; Steam Deck checked later. | default accepted |

The design defaults table from the previous version (scale, lift, gems, ores,
drills, moles, dynamite, buying, biome specials, slabs, perks, museum,
prestige, Shift cards, offline, saves, costs) is accepted as written. It now
lives in `docs/GDD.md`, `docs/CONTENT.md` and `docs/BALANCE.md`.

---

## What Q4 turned into

You asked for the best rendering method possible, with outstanding effects,
still pixel art. The plan now is:

- **A custom WebGL2 renderer** instead of Canvas 2D. Still no engine and no
  runtime dependencies.
- **What it buys:** lights that cast real shadows and rake across the rock
  surface, HDR glow, a dust and smoke field that flows through the tunnels,
  shockwave and heat distortion, tens of thousands of particles, animated
  materials (lava, crystals), per-biome color grading.
- **How it stays pixel art:** the whole world is rendered at art resolution
  and scaled to the screen by a whole number, so every effect sits on the
  same pixel grid as the sprites. No blurry scaling, no free rotation.
- **Why not WebGPU,** the newer API: for a 2D game at this resolution it has
  the same visual ceiling; what it adds is compute shaders, which nothing
  planned needs. As of mid-2026 it is still behind a flag in Chrome on Linux,
  which is the Steam Deck platform. The renderer is built so a WebGPU backend
  can be added later if that changes.
- **Cost:** milestone 1 gets bigger (it now includes the renderer), and
  graphics quality settings (Low to Ultra) become part of the game.

Full spec: `docs/RENDERING.md`.

---

## Your answers after update 1 (2026-12-02)

"For all questions: as you recommend": W1-W5 keep their defaults (below,
kept for reference). Nothing changes in the game: the defaults are what
update 1 built.

## Questions after update 1, kept for reference

### W1. New drones start as Miners

A new drone joins the Miners; you hand out the jobs in the Factory tab
(- and + per job), and they stay through saves.

- **Default (built):** as described.
- Alternative: new drones follow the mix you set (for example "a quarter
  Sappers"), so a growing swarm keeps its shape by itself.

### W2. Breakers fight slabs, never the Heart

Drones left bosses alone until now (F3). Breakers are the exception you
choose: they ram the slab the dig has reached, by its rules. The Heart
stays your own fight.

- **Default (built):** as described.
- Alternative: Breakers may hit the Heart too (fully hands-free credits),
  or slabs stay drone-free as before.

### W3. The Automation blueprints cost Plate Cores every run

The Auto-Buyer, Perk Picker, Pick Smith and Factory Foreman are Workshop
blueprints (9 cores together), lost at a Shift like every blueprint.

- **Default (built):** as described: a choice against the next pick.
- Alternative: a Tectonic Tree node (or a Shift card) that starts every
  run with them.

### W4. Tab hides the dock

- **Default (built):** Tab (rebindable), and the handle.
- Alternative: another key, or the panel hidden whenever the mouse is not
  over it.

### W5. Still open

- **Sound and music**, and **performance** on your machines (`?bench`).
- **Your own times** for a first run and a second one.

## Your answers after milestone 11 (2026-12-01)

"For all questions: as you recommend": V1-V5 keep their defaults (below,
kept for reference). You also asked for a way to hide the dock and for an
army of automation; that is update 1 (ROADMAP.md).

## Questions after milestone 11, kept for reference

Nothing here blocks. Unanswered questions keep their defaults. The
numbers are the scripted person's of `npm run sim` (eight seeds); a person
still learning the game will be slower on a first run.

### V1. The machines work with the pick's technology

The rig, the moles, dynamite and falling rock now do a share of your
pick's damage a second (their lines set the share: "43 % of your pick").
Before, each had its own curve, and from 200 m on the machines alone dug
almost nothing. Now they keep up: left alone, they get about half as far
as you would, and they break about half the ore's worth.

- **Default (built):** as described.
- Alternative: machines with curves of their own again (stronger idle
  play early, useless later unless every line is kept up).

### V2. Harder ground that comes in after a slab, not at once

The first run is about 100 minutes to the Core for the scripted person
(the plan: about two hours for you, 1.5-2.5 h acceptable); its biomes
take 10 / 14 / 14 / 14 / 19 / 26 minutes against the plan's 11 / 14 / 17
/ 20 / 24 / 28. Each biome's step in hardness comes in over its first
20 m, so there is no wall right behind a slab. Slab fights take one to
three minutes, except the Sealed Floor (about six: its rune locks first),
which closes the first run.

- **Default (built):** as described.
- Alternative: the step at once under the slab (a wall to grind through,
  as before).

### V3. The runs after a Shift, and the Heart

Every Shift used to make the next run about twice as fast, and the Heart
needed about twenty Shifts. Now the second run takes about 50 minutes to
the Core, later ones less, and the Heart breaks after four to eight
Shifts (about six), the credits after about seven and a half hours. Trophies are
worth +3 % each (most come on the first run, so they make the second run
quicker), the tree's gains are halved (x2 nodes are x1.4), Core Shards
are 8 + 2 a slab, and the Heart's pool is 12 x The Bedrock's.

- **Default (built):** as described.
- Alternative: every Shift also cracks the Heart (its pool smaller after
  each Shift), so the number of Shifts decides more and the luck of the
  run less.

### V4. Master of Collapse counts every run

A run brings down about a hundred cave-ins; "1000 cave-ins" never
happened inside one. The trophy now counts all your runs.

- **Default (built):** as described.
- Alternative: keep it per run and make it 250.

### V5. Still open from earlier milestones

- **Sound and music:** I can measure the levels but not hear them.
- **Performance:** `/?bench&q=medium` and `/?bench&q=high` on your
  machines.
- **Your own times:** how long your first slab, your Core and your second
  run take is the measurement the simulator cannot make.

### Settled by your go-ahead for milestone 11

| Was | Outcome |
| --- | --- |
| U1. The interface size is the pixel size | Default kept. |
| U2. The title stands over your own mine | Default kept. |
| U3. Rarity colors changed | Default kept. |
| U4. No keys for the dock | Default kept (until the controller work). |
| U5. One key per action | Default kept. |
| U6. Still open | Sound and performance still open (V5); the pacing is milestone 11 (V2, V3). |

---

## Questions after milestone 10, kept for reference

### U1. The interface size is the pixel size

The view is about 640x360 art pixels because that is the smallest that
holds the rail, the whole shaft and the dock side by side, and world and
interface share one pixel grid. A bigger interface on its own would cover
part of the shaft on a 16:9 screen. So the size you can choose is the
pixel size (Auto, or 2x-6x where it fits the window): bigger pixels make
everything bigger. Body text is 21 px tall at 3x (1920x1080). A window
narrower than 1280 pixels gets 1x pixels (the shaft and the panels need
640 art pixels across), which is small; that rule is older than the
shell.

- **Default (built):** as described.
- Alternative: a "large interface" mode where the dock becomes a drawer
  that slides over the play area (bigger text, the shaft partly covered
  while the drawer is open).

### U2. The title stands over your own mine

Behind the title is the slot you played last, paused, its surface in view
(your museum, your factory). A first start shows a fresh world.

- **Default (built):** as described.
- Alternative: a fixed title scene, the same for everyone.

### U3. Rarity colors changed

Rare (blue) and epic (violet) looked the same to deuteranopes. Rare is now
a lighter blue and epic a deeper violet; they still read as blue and
violet. Ores kept their colors: each has its own shape.

- **Default (built):** the new colors.
- Alternative: the old ones back (the names are always written anyway).

### U4. No keys for the dock

Keys exist for the abilities, the view, the stress view, mute and the
menu. The dock (its tabs, buying) is mouse only. The release checklist
asks for "keyboard shortcuts for everything".

- **Default:** leave the dock to the mouse until the controller and Steam
  Deck work (after milestone 11), when the whole interface gets a way to
  move between controls without the mouse.
- Alternative: keys for the dock tabs now (for example Q and E to step
  through them).

### U5. One key per action once you change it

Rebinding gives the action that one key and takes it from any other
action (the controls page says so). The second keys (the number pad, the
arrow keys) come back with Default keys.

- **Default (built):** as described.
- Alternative: two keys per action (a first and a second column).

### U6. Still open from earlier milestones

- **Sound and music** (F7): I can measure the levels but not hear them.
  The menus click like the rest of the interface.
- **Performance** (F7): `/?bench&q=medium` and `/?bench&q=high` on your
  machines; the Graphics page now shows the frame time too.
- **The pacing** (R1, S1, T1): the first run is still far faster than the
  2-hour plan with the bots; milestone 11 tunes it.

### Settled by your go-ahead for milestone 10

| Was | Outcome |
| --- | --- |
| F1. The factory starts over after a Shift | Default kept. |
| F2. How much the factory gives | Default kept; final tuning in milestone 11. |
| F3. Drones leave bosses alone | Default kept. |
| F4. The guided start cannot be skipped | Built: Settings, Game: the guided start on or off, and start over. |
| F5. Half shake by default | Default kept; shake is now a slider (Settings, Graphics). |
| F6. Music made in code | Default kept. |
| F7. Sound and performance | Still open (U6). |

---

## Questions after milestone 9, kept for reference

### F1. The factory starts over after a Shift

The factory belongs to the run, like the shop: a Shift tears it down.
Rebuilding it is quick (the Smelter at 30 m, ingots come fast early on),
and keeping it would add to the snowball after a Shift (T1).

- **Default (built):** it starts over.
- Alternative: keep it through a Shift, or keep a share through a new
  node of the Tectonic Tree.

### F2. How much the factory gives

Floors stop at level 25: the Forge x3.5 pick power, the Assembly Line x3.5
machines, the Refinery x2 sale price, five drones. Measured with the bots
(eight seeds): the first run is about 5 % faster by 300 m and about 13 %
faster to the Core with the factory than without.

- **Default (built):** as described; final tuning in milestone 11.
- Alternative: more (a factory you must build to keep up) or less (a
  side project).

### F3. Drones never touch slabs or the Heart

They dig rock near the dig front (ore first) and start cave-ins, but a
boss is yours (and your rig's, moles' and dynamite's).

- **Default (built):** as described.
- Alternative: drones help against slabs too.

### F4. The guided start cannot be skipped

Each prompt goes away as soon as you have done its thing, so an
experienced player clears them in a minute. A "skip the tutorial" switch
belongs with the settings of milestone 10.

- **Default (built):** no skip button yet; one in milestone 10.

### F5. Screen shake: Half by default

Only rock coming down shakes the view now, at most 2.5 art pixels at Full
(it was up to 10).

- **Default (built):** Half.
- Alternative: Off by default (you said it made you motion sick; tell me
  if Half still does).

### F6. Music made in code

A mood per biome in three layers that follow how busy the mine is. Music
at 50 % and ambience at 75 % by default. Audio files can replace it later.

- **Default (built):** as described.
- Alternative: music off by default, or only between moments (no music
  while digging).

### F7. Still open from earlier milestones

- **Sound:** everything new in milestone 9 (the music, the mix, the
  factory, the drones). I can measure levels (`npm run audio:check`) but I
  cannot hear any of it.
- **Performance:** please run `/?bench&q=medium` and `/?bench&q=high` on
  the machines you care about and send me the numbers (T5).

### Settled by your go-ahead for milestone 9 (kept for reference)

| Was | Outcome |
| --- | --- |
| T1. Runs after a Shift snowball | Default kept: tuned in milestone 11. |
| T2. The Heart heals on its beat | Default kept. |
| T3. The Shift happens when a card is taken | Default kept. |
| T4. The Abyss is deep, not endless | Default kept. |
| T5. Sound and performance | Still open (F7): the tools to measure are built. |

---

## Questions after milestone 8, kept for reference

### T1. After a Shift the runs get fast, and keep getting faster

With the bots (two seeds, cheapest tree nodes first, the first card
offered): the first run reaches the Core in 16-27 minutes, the second in
6.5-8.7 (2.4-3.1x faster, as the plan asks: "about 3x"), the third in
3-4, and later runs in a minute or two. Each Shift adds about 41 shards.
I made Copper Start dearer and Seed Money smaller after a first
measurement had the second run 5x faster.

- **Default:** leave it for the balance milestone (11), with the rest of
  the pacing (R1, S1).
- Alternative: slow the snowball now (fewer shards per Shift, or dearer
  nodes along the branches).

### T2. The Heart heals on its beat

It beats every 1.6 s and heals 0.4 % of its pool each beat (3 % once
nothing has hit it for 5 s), so you must out-damage the beat; time alone
does not break it. Its pool is 200 x The Bedrock's. Measured with the bots
(pick only): on the first runs it never took a scratch that lasted; it
fell after 3-4 Shifts, in a 10-13 minute fight (with 100 x: also after 3-4
Shifts, in 4 minutes). The plan says 4-6 Shifts. Dropping the chamber's
ceiling on it (x3) or dynamite (x2) is faster than the pick.

- **Default (built):** as described.
- Alternative: no healing, a much larger pool (a long grind that always
  ends), or a smaller one (credits sooner).

### T3. The Shift happens when you take a card

"Shift" asks to be confirmed; then the ground heaves, three cards are
dealt, and taking one makes the Shift. "Back" (or Escape) returns to the
run unchanged; closing the game during the choice changes nothing and
deals the same three cards again.

- **Default (built):** as described.
- Alternative: the Shift is final once confirmed (no way back from the
  cards).

### T4. The Abyss is deep, not endless

Under the Heart there are 588 m of Abyss, each 100 m harder to pay for
than the last (HP x15 per 100 m against value x12). Nobody should reach
the bottom; if someone does, it is solid casing.

- **Default (built):** as described.
- Alternative: a world that keeps growing below as you dig (a bigger
  change to how the world is stored; better done with the balance
  milestone).

### T5. Still open from earlier milestones

- **Sound:** new in milestone 8: the Heart's chamber opening, its hits
  and its break, the Shift's rumble and chord, cards, tree nodes, the
  welcome back and the credits' chords. I cannot hear any of it.
- **Performance:** F3 in the Heart's chamber (its light casts shadows
  and pulses) and during the Heart's break.

### Settled by your go-ahead for milestone 8

| Was | Outcome |
| --- | --- |
| S1. Pacing | Default kept: final tuning in milestone 11 (now also T1). |
| S2. Perk cards open by themselves | Default kept. They now wait while another panel (the tree, the Shift) is open. |
| S3. Contracts pay a share of income | Default kept. Offline progress uses the same income rate. |
| S4. Museum niches | Default kept. The museum outlasts every Shift. |
| S5. Sound and performance | Still open (T5). |

---

## Questions after milestone 7, kept for reference

### S1. The meta layer makes the game faster still

Perks, trophies, contracts, events and the museum all add power on top of
an economy tuned without them. The same bots as in milestone 6 now reach
the Core (600 m) in 13-28 minutes instead of 29-62. I cut what ran away
(contracts paid far too much, two shop lines had no cap, perks were twice
as strong) and spaced level-ups to one a minute at most.

- **Default:** leave the final tuning for milestone 11, as R1.
- Alternative: weaken the meta layer now (trophies +0.5 %, smaller perks).

### S2. The perk cards open by themselves

A level-up shows its burst, and 0.6 s later the play area dims and three
cards come up (the dock still works). "Later" or Escape puts the choice
behind a PERK button; choices queue. At most one level-up a minute.

- **Default (built):** as described.
- Alternative: never open by themselves, only from the PERK button.

### S3. Contracts pay a share of what you earn

A contract pays about 8 seconds of your recent income (a little more for
the harder kinds), sometimes a Plate Core (5 %) or a minute's buff (15 %:
double pick damage, ore value, lift speed or Collapse Power). A slot
refills 2.5 minutes after its contract is done; one swap every 45 s.

- **Default (built):** as described.
- Alternative: fewer, bigger contracts (one slot every 5 minutes, 30 s of
  income each).

### S4. The museum lights a niche per set

The museum stands on the surface left of the headframe: its door glows
once there is a piece, and one of nine niches on its frieze lights for
every whole set. The plan said "a wing per set"; nine wings do not fit
next to the headframe at this scale.

- **Default (built):** niches.
- Alternative: a smaller hall that grows wings (it would have to stand
  further from the shaft, where it is rarely in view).

### S5. Still open from earlier milestones

- **Sound:** new in milestone 7: the level-up, perk cards, museum pieces,
  set complete, contracts, buffs, achievements, and each random event.
  I cannot hear any of it.
- **Performance:** F3 during a golden vein (a light per golden tile) and
  with the perk cards open.

### Settled by your go-ahead for milestone 7 (kept for reference)

| Was | Outcome |
| --- | --- |
| R1. Pacing | Default kept: final tuning in milestone 11 (now also S1). |
| R2. Plate Cores | Default kept: picks first, a handful of the rest; contracts add a few (5 % each). |
| R3. Heat stops the pick | Default kept. Fire Glass (-20 % heat) now helps. |
| R4. Arches break apart | Default kept. |
| R5. Sound and performance | Still open (S5). |

---

## Questions after milestone 6, kept for reference

### R1. Pacing: faster than the 2-hour target, but the right shape

After the first balance pass, bots that play without pause and buy the best
pick at once reach the Core (600 m) in 29-62 minutes and the bottom in
39-71, depending on the world. Every biome now takes them a little longer
than the one above (it used to be the other way round). A human plays
slower; how much slower, only your play-test tells.

- **Default:** leave the final tuning for milestone 11, with your numbers.
- Alternative: slow the deep biomes now (harder rock from the Magma down).

### R2. Plate Cores buy the picks first, then a few of sixteen machines

Plate Cores now also come from the first big cave-ins of each deep biome
(30, 60 and 120 tiles) and from relics; picks cost 3, 3, 5, 6, 7, 8, 9 so
they stay on schedule, and the sixteen other blueprints cost 1 to 4. A run
earns about 45-50 cores: every pick and a handful of the rest. Which ones
is your choice.

- **Default (built):** as described.
- Alternatives: cheaper blueprints (all of them in one run), or blueprints
  that survive a Tectonic Shift (a milestone 8 decision).

### R3. Heat stops the pick

At the top of the Magma about four seconds of swinging overheat the pick,
which then rests about two seconds. Heat Shield, its Cool Head and the
Coolant Pump shorten that a lot; rock you drop never overheats.

- **Default (built):** a full stop.
- Alternative: a softer rule (the pick only slows down while hot).

### R4. Arches break apart

Breaking a keystone breaks every arch stone joined to it, ring by ring, in
dust and chips, and whatever only the arch held caves in. The stones
themselves do not fall as pieces.

- **Default (built):** as described.
- Alternative: the stones turn into falling rubble (more work, more mess).

### R5. Still open from earlier milestones

- **Sound:** I cannot hear anything here. New in milestone 6: lava, steam,
  overheating, arches, rune stones, relics, rune locks, regrowing rock, The
  Bedrock's phases, the heartbeat, flares, pillar charges, the hammer, the
  mortar, the chute, and the ambience of the Magma and the Ruins.
- **Performance:** F3, your graphics card, frame time in the Magma with
  several lava pools in view (each is a light, with haze over it), in a
  ruin room with torches, and during a Seismic Hammer.

### Settled by your go-ahead for milestone 6

| Was | Outcome |
| --- | --- |
| P1. Runaway economy | Default kept: a first pass on the growth curves at the start of milestone 6 (see BALANCE.md). |
| P2. Pick tiers x3 | Default kept. Their prices rose with the new Plate Core sources (R2). |
| P3. Mirror Plate and the lantern | Default kept: the lantern does not count. |
| P4. Five new blueprints | Default kept: built, with the other eleven. |
| P5. Sound and performance | Still open (R5). |

---

## Questions after milestone 5, kept for reference

### P1. Slabs do not stop the runaway economy

Measured with bots that play without pause: the first slab (Hardpan) takes
them 1.5-2.5 minutes, as planned. Every later slab breaks in 0-13 seconds,
and they reach 400 m in 6-8.5 minutes (milestone 4 without slabs: 13-17).
Slabs bring the runaway forward from 250 m to about 150 m, because their
payout and the pick tiers feed it. Lowering the payout (done: 0.4 of the
pool, about ten minutes of income) or the pick tiers (x2 instead of x3:
almost no change) does not fix it; the growth curves do (ore value x12 per
biome against HP x10, Reach, the stacking lines). Bosses, heat and rune
locks in milestone 6 will not be felt either while this lasts.

- **Default:** a first pass on the growth curves at the start of milestone
  6, aimed at slab fights of 60-120 s for the bots and a first run near its
  2-hour target. Milestone 11 keeps the full tuning.
- Alternative: leave everything for milestone 11 as planned.

You will probably not get past the second slab in a first session; if you
do, the game speeds up sharply after it.

### P2. Pick tiers: x3 pick power each

As the content list says: Copper to Core, x3 each, 2 to 5 Plate Cores, each
with a passive. Every slab buys about one tier.

- **Default (built):** keep x3.
- Alternative: x2, or pricier tiers (one every two slabs).

### P3. The Mirror Plate ignores your lantern

The lantern follows the pointer, so with it counting, the pick always hit
where it was lit and the rule did nothing. Now only other lights count: the
lift lamp, the rig and mole lamps, blasts, crit flashes of the Crystal Pick
and crystal clusters you leave standing near the plate. It glints where it
can be hurt; elsewhere it says "Unlit!".

- **Default (built):** as described.
- Alternative: the lantern counts, but only as far as Lantern Oil makes it
  bright (a weaker rule).

### P4. Five new Workshop blueprints

They replace the five the shop took in milestone 4 (M2 below): **Seam
Finder** (seams show through unexplored rock), **Flare** (an ability: a
light that burns where it lands for 20 s), **Auto-Overdrive**, **Slab Bit**
(the rig hits slabs x3) and **Rubble Chute** (rubble in the lift columns
pours its ore into the cage).

- **Default:** build them in milestone 6 with the other blueprints.
- Alternative: name the ones you would rather have.

### P5. Still open from earlier milestones

- **Sound:** I cannot hear anything here. New in milestone 5: slab hits,
  the horn when a slab is met, the break, armor and unlit deflections,
  chests and geodes by rarity, crystals, fossils, Plate Cores, the anvil,
  four biome stings and the ambience per biome.
- **Performance:** F3, your graphics card, frame time in the Crystal Caves
  with many crystals in view (each is a light) and during a slab break.

#### Settled by your go-ahead for milestone 5

| Was | Outcome |
| --- | --- |
| M1. Economy past 250 m | Default kept: left for milestone 11 and measured again with slabs (P1). |
| M2. Machines from the shop | Default kept: they stay in the shop; five new blueprints proposed (P4). |
| M3. Where the moles work | Default kept: top-down. |
| M4. Ability keys | Default kept: 1 and 2. |
| M5. Sound and performance | Still open (P5). |

---

## Earlier questions, kept for reference

### M1. The economy runs away past about 250 m (measured, not new)

Headless bots that play without pause reach the Core in 14-17 minutes, the
2-hour target notwithstanding. Most of it is old: with only milestone 3's
14 lines the same bot already reached the Core in 22-24 minutes. Up to
about 250 m every variant is close (13-15 minutes); below that, income
grows about tenfold per 50 m. Two runaway terms that machines exposed are
fixed (chains and long falls, see DECISIONS.md). The rest is the growth
curves themselves (ore value x12 per biome against HP x10, cheap Reach,
the new crit and value lines stacking).

- **Default:** leave it for milestone 11 (balance). Milestone 5 puts a slab
  at every 100 m, which is a gate by design, and the numbers will be
  measured again then.
- Alternative: a quick interim damper now (for example, ore value x10 per
  biome instead of x12, and a lower Reach cap), before milestone 5.

You will probably not reach 250 m in a first play-test session, but if you
do, the game speeds up sharply there; that is this, not a bug.

### M2. Machines come from the shop, not from Workshop blueprints

The content list unlocks the drill rig, moles, dynamite, Overdrive and bulk
buying with Workshop blueprints, paid in Plate Cores from slabs (milestone
5). Built: the first level of Drill Power, Headcount and Powder brings each
machine (at 25, 50 and 75 m); Overdrive and bulk buying come with them.

- **Default (built):** keep it that way. The Workshop then needs five other
  blueprints; I propose them when milestone 5 starts.
- Alternative: move the machines behind blueprints in milestone 5 (they
  would disappear from early play again).

### M3. Where the moles work

Each mole cuts galleries sideways from the shaft along the next seam, from
the top of the mine downward, and sets the cave-in off itself. A new crew
starts high up and reaches the dig front after a few galleries.

- **Default (built):** as described: they clear the mine top-down while you
  dig at the bottom.
- Alternative: they always work just above the dig front, where you see
  them (more spectacle, but they compete with your own cuts).

### M4. Controls of the two abilities

- **Default (built):** key 1 throws dynamite at the pointer; the button, or
  key 1 with the pointer off the shaft, aims and the next click throws;
  right-click or Escape cancels. Key 2 or its button starts Overdrive.
- Alternative: say which keys you would rather use.

### M5. Still open from earlier milestones

- **Sound:** I cannot hear anything here. New in milestone 4: the drill's
  running grind (loudest near the view's middle), Overdrive, crits, lucky
  finds, splinters, the milestone fanfare, the "new in the shop" chime, mole
  scratches, ticks and pops, fuse hiss and the blast.
- **Performance:** F3, your graphics card, frame time at High with eight
  moles, the rig in Overdrive and a blast on screen.

### Settled by your go-ahead for milestone 4

| Was | Outcome |
| --- | --- |
| T1. Are cave-ins fun? | Treated as **Keep**: you moved on without redirecting it. |
| T2. Cave-ins pay cash at once | Default kept: the payout stays. |
| T3. How a Quake starts | Default kept: by itself when the seismograph is full. |
| T4. Rubble | Default kept: it spills a little, then stays. |

### Settled earlier

| Was | Outcome |
| --- | --- |
| G1. Is the look right? | Treated as approved: you moved on without redirecting it. Say so if anything should still change. |
| G2. Light style | Default: **Smooth**. Banded stays in the Display tab. |
| G3. Glow | Default: **Pixel grid**. Soft stays in the Display tab. |

---

## New, low priority (defaults apply unless you object)

### N1. Minimum hardware

- **Default:** 60 fps on integrated graphics and Steam Deck at Medium quality;
  the Low setting exists for older machines.

### N2. Browsers without WebGL2

- **Default:** show a short explanation page. There is no Canvas 2D fallback
  renderer; maintaining two renderers would cost more than it is worth, and
  the Steam build always has WebGL2.

### N3. Size of milestone 1 (settled)

Built as one milestone, as defaulted.
