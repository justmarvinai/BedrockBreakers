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

## Milestone 4 - Shop and machines (built, waiting for your play-test)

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
| `/?debug` | Developer keys: `]` `[` double / halve pick damage, `=` doubles your cash. |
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
