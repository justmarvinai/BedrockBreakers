# BEDROCK Breakers - instructions for coding agents

A pixel-art incremental digging game for desktop (Steam target): a mine shaft
in cross-section where **rock needs support** and undermining it causes
cave-ins. TypeScript + Vite + plain Canvas 2D. Static site (Vercel free tier
now, an Electron wrapper for Steam later).

**The plan changed on 2026-11-30 (v2).** Read `docs/DECISIONS.md` first: it
lists which original rules were replaced and why.

| If you are about to... | Read |
| --- | --- |
| do anything | `docs/DECISIONS.md`, `ROADMAP.md` |
| add or change a feature | `docs/GDD.md`, `docs/CONTENT.md` |
| touch code structure | `docs/ARCHITECTURE.md` |
| touch anything visual | `docs/ART_GUIDE.md` |
| touch any number | `docs/BALANCE.md` |
| make a design decision | `USER_QUESTIONS.md` (the owner's answers win over defaults) |
| judge "is this done" | `docs/RELEASE_CHECKLIST.md` |

## State of the code (important)

`src/` is still the **milestone 0 prototype**, written under the old rules:
320x180, 8 px tiles, Endesga 32 only, `src/sprites.ts`, `src/palette.ts`,
`/sprites`, and a test that forbids colors outside that palette. Milestone 1
of the v2 roadmap replaces the presentation layer in one go. Until then:

- Do not patch the prototype's visuals to "half-follow" v2.
- Do not delete the old palette test separately; it goes with the old art.
- The logic modules (`world`, `digging`, `rng`, `balance`), the loop, input,
  tests and scripts are kept and extended.

## Non-negotiable rules (v2)

Tech

- TypeScript, Vite, Canvas 2D. **No game engine, no runtime dependencies.**
- Static `dist/` with relative asset paths (`base: './'`). No server code, no
  network requests, no CDN assets. Must stay wrappable in Electron.
- **Resolution-adaptive:** whole-number pixel scale chosen from the window,
  internal buffer fills the window (about 640x360 art pixels at 16:9). Never
  letterbox, never scale pixel art by a non-integer, never mix pixel densities.
- Fixed-timestep simulation (60 Hz), interpolated rendering. `game/` logic
  never touches the DOM, canvas, audio or wall clock (offline progress
  excepted) and is driven through `sim.step()`.
- World objects share one art-pixel grid. Only the camera moves in finer steps.

Art

- Art is defined in code and reviewed on a rendered gallery: procedural
  materials, autotile rules, authored sprite grids. PNGs in `public/art/` may
  override any piece.
- Colors come from `src/art/ramps.ts` (hue-shifted ramps, biome color
  scripts) or a sprite's own palette map. No stray color literals elsewhere.
- 16x16 tiles. Terrain comes from materials + autotiling, not one-off tiles.
- Animation is allowed for machines, helpers, critters, liquids, effects.
  No player character unless the owner says otherwise (Q5).
- **After any art change:** render the gallery (`npm run art:png` from
  milestone 1; `npm run sprites:png` in the prototype), look at it, fix what
  reads poorly, repeat. Also check full-screen shots at 1080p and 1440p.
- The bar is "would this pass as a paid game on Steam", not "does it work".

Design

- Cave-ins are the identity of the game. New systems should interact with
  support, falling or impact where it makes sense.
- Every shop cost is `base x 1.15^level`.
- Every feature ships with its feedback (effect + sound). Juice is not a
  later pass.
- All content is data with stable string ids; all player-facing text goes
  through the string table.

Process

- **Work in milestones (`ROADMAP.md`) and stop after each one** so the owner
  can play-test. Do not start the next milestone unprompted.
- Two gates: the look (after milestone 1) and the twist (after milestone 3).
  Do not build content past a gate that has not been approved.
- When something is ambiguous, take the recommended default, record the
  question in `USER_QUESTIONS.md`, and keep going.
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
npm run sprites:png    # prototype: render /sprites to artifacts/sprites.png
npm run shot -- --out artifacts/x.png --w 1920 --h 1080 --dig 150 --mouse 110,100
```

`smoke`, `sprites:png` and `shot` use a globally installed Playwright
(resolved through `NODE_PATH`). It is deliberately not a project dependency.
Do not add it to `package.json`. The page exposes `window.__bb` for scripts.

## Definition of done (every change)

1. `npm run verify` passes.
2. New logic has unit tests (logic modules stay importable without a DOM).
3. Visual change? Gallery and full-screen shots were rendered and looked at.
4. New core interaction? The smoke test covers it.
5. Docs match the code: `CHANGELOG.md`, `ROADMAP.md` checkboxes,
   `docs/CONTENT.md` for content, `docs/BALANCE.md` for numbers,
   `docs/GDD.md` for behavior, `docs/PLAYTEST.md` at the end of a milestone.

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
