# Questions for you (v6)

**Status: milestone 4 (shop and machines) is built and waiting for your
play-test.** What to try is in `docs/PLAYTEST.md`. Nothing of milestone 5
is started.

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

## Waiting for you now (after milestone 4)

Nothing here blocks. Unanswered questions keep their defaults.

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
