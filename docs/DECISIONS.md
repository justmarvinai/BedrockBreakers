# Decision log

Why the project is the way it is. Newest first. Read this before "fixing"
something that looks like it contradicts an older rule.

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
| Darkness | Palette-ramp dither | Real lighting and glow |
| Animation | None except a 2-frame mole | Animated machinery, helpers and effects; still no player character |
| Sub-pixel rule | Everything on whole pixels | World stays on one pixel grid; the camera moves smoothly |
| Font | 3x5 capitals | Two fonts with lower case |
| Scope | 7 milestones, small | 11 milestones, release quality, content bible |
| Twist | None | Cave-ins: rock needs support (see GDD) |

**What did not change:** TypeScript + Vite + Canvas 2D with no engine and no
runtime dependencies; a static build that runs on Vercel's free tier and can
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

**Why still Canvas 2D.** At about 640x360 internal resolution, layered
compositing (multiply for light, additive for glow) is cheap and covers the
planned effects. The renderer sits behind `engine/gfx.ts` and
`engine/layers.ts`; if effects ever outgrow it, a WebGL backend can replace
those two files. This is an open question for the owner (Q4).

**Risk stated plainly.** The art is produced by code, not painted by a human
artist. The new pipeline (procedural materials, autotiling, lighting) is a
large step up from the prototype, but whether it reaches "paid Steam game"
is something only a rendered result can show. That is why milestone 1 is an
art gate, and why PNG overrides exist as a fallback.

## 2026-11-30 - Prototype decisions (milestone 0, now historical)

- Darkness as a gradient below the dig front, because a full-screen
  fractional dither made the tile art look cross-hatched.
- Unit glyphs `m`, `e`, `x` render small only next to a digit.
- Playwright is a global dev tool, not a project dependency.
