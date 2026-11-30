# Questions for you (v3)

**Status: milestone 1 is built. Three things are waiting on you:** your
verdict on the look (the art gate) and the two style choices below. How to
judge them is in `docs/PLAYTEST.md`.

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

## Waiting for you now (the art gate)

### G1. Is the look right?

Open the game fullscreen at your resolution, dig a cave, try `/fx`.

- **Approve:** I continue with milestone 2 on this look.
- **Redirect:** tell me what is off (too dark, too busy, colors, terrain,
  interface, effects) and I iterate before building anything else.

### G2. Light style

Switch it in the Display tab ("Light") or in `/fx`.

- **Smooth (default):** soft gradients of light.
- **Banded:** light in flat steps with a dithered seam, closer to
  hand-drawn pixel art.

### G3. Glow

Display tab ("Glow") or `/fx`. The difference shows on the sun, the
headframe lamp, sparks and blasts.

- **Pixel grid (default):** glow stays on the art-pixel grid.
- **Soft:** glow is smoothed at screen resolution.

### G4. Performance on your machine

I could not measure this: my environment has no GPU. Press F3 in the game
and tell me your graphics card and the frame time at High quality (and at
Ultra if you like). If Auto picked something lower than High, tell me that too.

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
