# BEDROCK Breakers - instructions for coding agents

A pixel-art incremental digging game for desktop (Steam target): a mine shaft
in cross-section where **rock needs support** and undermining it causes
cave-ins. TypeScript + Vite + a custom WebGL2 renderer. Static site (Vercel
free tier now, an Electron wrapper for Steam later).

**The plan changed on 2026-11-30 (v2, then v2.1 with the owner's answers).**
Read `docs/DECISIONS.md` first: it lists which original rules were replaced
and why.

## The first rule

**Never start coding without the owner explicitly saying so.** Planning,
questions and documentation may be updated at any time. Implementing a
milestone, or any part of one, waits for an explicit go-ahead. One-off
environment checks outside the repository are fine; changes to `src/`,
`tests/` or `scripts/` are not.

| If you are about to... | Read |
| --- | --- |
| do anything | `docs/DECISIONS.md`, `ROADMAP.md` |
| add or change a feature | `docs/GDD.md`, `docs/CONTENT.md` |
| touch code structure | `docs/ARCHITECTURE.md` |
| touch rendering, shaders or effects | `docs/RENDERING.md` |
| touch anything visual | `docs/ART_GUIDE.md` |
| touch any number | `docs/BALANCE.md` |
| make a design decision | `USER_QUESTIONS.md` (the owner's answers win over defaults) |
| judge "is this done" | `docs/RELEASE_CHECKLIST.md` |

## State of the code

Milestone 1 (the look) is built: the WebGL2 renderer, procedural terrain,
lighting, effects, fonts, interface and debug pages described in the docs
exist in `src/`. It is waiting for the owner's verdict (the art gate).

- Gameplay so far is digging only. Ore, the lift, money and the shop are
  milestone 2; cave-ins are milestone 3.
- Temporary until the shop exists: test keys `[` `]` `-` `=` and the
  non-functional Shop preview in `ui/interface.ts`.
- `app/session.ts` currently orchestrates input, rules and drawing in one
  place. Milestone 2 moves the rules behind `game/sim.ts` and an event bus.
- Open boxes of milestone 1 are listed in `ROADMAP.md`.

## Non-negotiable rules (v2)

Tech

- TypeScript, Vite, **a custom WebGL2 renderer. No game engine, no runtime
  dependencies.** Canvas 2D is used only to bake generated art on the CPU and
  for the DOM parts of debug pages.
- Only `src/engine/gl/` calls the WebGL API. Everything else goes through it.
- WebGL2 is required; optional extensions need fallbacks; context loss must
  be survivable; all shaders compile at boot.
- Static `dist/` with relative asset paths (`base: './'`). No server code, no
  network requests, no CDN assets. Must stay wrappable in Electron.
- **Resolution-adaptive:** whole-number pixel scale chosen from the window,
  internal resolution fills the window (about 640x360 art pixels at 16:9).
  Never letterbox.
- **It stays pixel art on the GPU** (RENDERING.md section 2): the world is
  rendered at art resolution and upscaled by a whole number with nearest
  sampling; effects are computed per art pixel; no bilinear sampling of art,
  no free rotation, no non-integer scaling, no camera zoom, no mixed pixel
  densities. Only the camera moves in finer steps.
- Fixed-timestep simulation (60 Hz), interpolated rendering. `game/` logic
  never touches the DOM, GPU, audio or wall clock (offline progress excepted)
  and is driven through `sim.step()`.
- Every effect respects the quality tiers (Low to Ultra); Low must still
  look good. Frame times are measured on real hardware, never in the
  headless software renderer.

Art

- Art is defined in code and reviewed on a rendered gallery: procedural
  materials, edge rules in the baker, authored sprites. (PNG overrides from
  `public/art/` are planned, not built.)
- Every piece provides four channels: color, height (becomes the normal
  map), emissive, occluder. **Do not paint directional light into color**;
  the renderer lights the scene. Emissive is a budget: loot, danger and
  interactive things glow, plain rock does not.
- Colors come from `src/art/ramps.ts` (hue-shifted ramps, biome color
  scripts) or from literals inside `src/art/`. A test fails if a color
  literal appears in any other folder except `src/debug/`.
- 16x16 tiles. Terrain comes from materials + autotiling, not one-off tiles.
- Animation is allowed for machines, helpers, critters, liquids, effects.
  No player character (decided).
- **After any art or effect change:** render the gallery (`npm run art:png`)
  and game shots of the affected thing at 1920x1080 (`npm run shot`), look at
  them, fix what reads poorly, repeat.
- The bar is "would this pass as a paid game on Steam", not "does it work".

Design

- Cave-ins are the identity of the game. New systems should interact with
  support, falling or impact where it makes sense.
- Every shop cost is `base x 1.15^level`.
- Every feature ships with its feedback (effect + sound), taken from the
  effect catalog in RENDERING.md. Juice is not a later pass.
- All content is data with stable string ids; all player-facing text goes
  through the string table.

Process

- **No coding without the owner's explicit go-ahead** (see "The first rule").
- **Work in milestones (`ROADMAP.md`) and stop after each one** so the owner
  can play-test. Do not start the next milestone unprompted.
- Two gates: the look (after milestone 1) and the twist (after milestone 3).
  Do not build content past a gate that has not been approved.
- When something is ambiguous, take the recommended default, record the
  question in `USER_QUESTIONS.md`, and keep going. The owner's standing rule:
  any question left unanswered takes the recommended default.
- Record direction-level decisions in `docs/DECISIONS.md`.

## Commands

```bash
npm install            # once
npm run dev            # dev server
npm run typecheck      # tsc --noEmit
npm test               # vitest unit tests
npm run build          # typecheck + production bundle in dist/
npm run smoke          # real-input end-to-end test (headless Chromium)
npm run verify         # tests + build + smoke test on the production bundle
npm run art:png        # render the /art gallery to artifacts/art.png
npm run shot -- --out artifacts/x.png --w 1920 --h 1080 --route "/?q=high&seed=7" --dig 30 --tile 12,28
```

`smoke`, `art:png` and `shot` use a globally installed Playwright (resolved
through `NODE_PATH`). It is deliberately not a project dependency. Do not add
it to `package.json`. The page exposes `window.__bb` for scripts.

`scripts/shot.cjs` options: `--route`, `--out`, `--full`, `--w`, `--h`,
`--dpr`, `--eval "<js>"`, `--dig <rows>`, `--tile c,r`, `--mouse x,y`,
`--wait <ms>`. Pages: `/` game, `/art` gallery, `/fx` effects lab. Query
options: `?q=low|medium|high|ultra`, `?light=banded`, `?glow=soft`,
`?scale=N`, `?seed=N`.

Headless Chromium here renders WebGL2 through a software GPU without any
flags (multiple render targets, half-float targets and float filtering were
verified). It is correct but slow: use it for screenshots and tests, never
for performance numbers.

## Definition of done (every change)

1. `npm run verify` passes.
2. New logic has unit tests (logic modules stay importable without a DOM).
3. Visual change? Gallery, the affected effects and full-screen shots were
   rendered and looked at. No WebGL errors or warnings in the console.
4. New core interaction? The smoke test covers it.
5. Docs match the code: `CHANGELOG.md`, `ROADMAP.md` checkboxes,
   `docs/CONTENT.md` for content, `docs/BALANCE.md` for numbers,
   `docs/GDD.md` for behavior, `docs/RENDERING.md` for passes and effects,
   `docs/PLAYTEST.md` at the end of a milestone.

## Conventions

- Strict TypeScript, `verbatimModuleSyntax` (use `import type`), no `any`.
- Plain objects and small classes; no frameworks, no decorators.
- Tile ids are numbers in `Tile` (`as const` object, not a TS enum).
- Comments say why, or state a rule; they do not narrate the code.
- 2-space indent, single quotes, semicolons, about 120 columns.
- Commit messages: imperative, one topic per commit.

## Things that have already bitten

- `World.maxHpAt` / `tileDef` on a dug cell: air has a definition with 0 HP;
  do not divide by `maxHpAt` without checking the cell is solid.
- Input edges are latched per tick. Two presses of the same key inside one
  tick count once; tests must wait a few ticks between key presses.
- Float thirds: `crackStage` subtracts an epsilon so 1/3 lost HP is stage 1.
- Sparse dithering or scattered contrast pixels over a texture read as noise.
- A sprite that shares a color with its background disappears; preview every
  sprite on its real backgrounds.
- A cursor that covers its target hides the feedback the player needs.
- Do not claim a time or a feel you have not measured or looked at.
- WebGPU is only exposed on secure origins (https or localhost); a probe on a
  blank page reports it missing even when it is available.
- Row 0 of every offscreen image is texture v = 0. Only passes that draw to
  the canvas flip (`uFlipY`). Do not "fix" a pass by flipping it locally.
- The world pass has no blending: a sprite replaces all three G-buffer
  channels, including the occluder bit. Overlays on rock must use aux mode 2
  (flat + occluder), or light will leak through them.
- Too dark is the default failure of a lit cave. Dug-out space carries a
  work light and unexplored rock a dim ambient on purpose; check any light
  change at the surface, at 30 m and at 120 m.
- Terrain materials: cell noise with visible outlines everywhere reads as
  cobblestone. Soil gets its form from height, not from drawn cell borders.
  The back wall must use a different texture scale from the rock in front.
- A partial terrain re-bake must equal the same pixels of a full bake
  (there is a test). Anything that looks at neighbors needs the 1 px border.
- The headless software GPU takes 100+ ms per frame at High. Use `?q=low`
  in tests, `?q=high` for review shots, and never read timings there.
