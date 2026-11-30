# Decision log

Why the project is the way it is. Newest first. Read this before "fixing"
something that looks like it contradicts an older rule.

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
