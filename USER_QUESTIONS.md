# Questions for you (v4)

**Status: milestone 2 (the core loop) is built and waiting for your
play-test.** What to try is in `docs/PLAYTEST.md`. The questions below all
have defaults that are already built; nothing here blocks you.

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

## Waiting for you now (after milestone 2)

None of these block anything: each has a default that is already built.
Answer only where you want something different.

### P1. The pickaxe

You asked for a better, animated pickaxe. It is redrawn (steel head, brass
collar, wooden handle, wrapped grip) and swings: raised while idle, strikes
on the pointer, pulls out, swings back.

- **Default:** keep it as built.
- Tell me if it should be bigger, heavier, faster, or a different shape.

### P2. Collecting ore

The magnet collects gems near the lift cage; the rest wait until your
pointer passes over them.

- **Default (built):** half automatic, as above. Magnet Coil widens it.
- Alternative: everything flies to the lift by itself (less to do, the lift
  becomes the only bottleneck).
- Alternative: no magnet at the start, sweep everything (more active).

### P3. The lift follows the middle of the shaft

The cage only goes as deep as the two middle columns are dug.

- **Default (built):** yes. It makes the shaft something you build, and the
  drills of milestone 4 will dig exactly those columns.
- Alternative: the cage always reaches the deepest point, wherever you dug.

### P4. Sound

I could not hear the new sounds. Tell me what to change after listening:
the pickup tones, the sale, the purchase, the depth flag, the lift.

- **Default:** keep them until the audio milestone (9).

### P5. Performance on your machine (still open from milestone 1)

Press F3 and tell me your graphics card and the frame time at High quality.
If Auto picked something lower than High, tell me that too.

### Settled by your go-ahead for milestone 2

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
