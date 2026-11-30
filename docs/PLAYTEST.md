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

## Milestone 2 - Core loop (built, waiting for your play-test)

The game is now an incremental game. Play it the way you would play any
clicker for ten or fifteen minutes; that is exactly what needs judging.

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
