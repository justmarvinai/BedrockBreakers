# BEDROCK Breakers - instructions for coding agents

A pixel-art incremental digging game: side-view cross-section of a mine shaft.
TypeScript + Vite + plain Canvas 2D. Static site (Vercel free tier now, an
Electron wrapper for Steam later).

Read this file first. Then, depending on the task:

| If you are about to... | Read |
| --- | --- |
| add or change a feature | `docs/GDD.md`, `ROADMAP.md` |
| touch code structure | `docs/ARCHITECTURE.md` |
| touch any sprite, color or the font | `docs/ART_GUIDE.md` |
| touch any number | `docs/BALANCE.md` |
| make a design decision | `USER_QUESTIONS.md` (the user's answers win over defaults) |

## Non-negotiable rules

Tech

- TypeScript, Vite, Canvas 2D. **No game engine, no runtime dependencies.**
- Internal resolution 320x180, integer scaling, nearest-neighbor
  (`imageSmoothingEnabled = false`). **No sub-pixel rendering**: everything is
  drawn at whole pixels (`Gfx` rounds for you; keep it that way).
- Fixed-timestep simulation (`TICK_DT` = 1/60 s). Game logic never reads the
  wall clock except for offline progress.
- Must build to a static `dist/` with relative asset paths (`base: './'`).
  No server code, no network requests, no CDN assets.

Art

- **Only Endesga 32.** Colors live in `src/palette.ts` and nowhere else. A
  test fails if a hex/rgb/hsl literal appears in any other `.ts` file. Use
  `C.<name>` indices in code and palette characters in sprites.
- **Every sprite is a string grid in `src/sprites.ts`** (one char = one palette
  index, `.` = transparent). Never draw a sprite with canvas primitives.
  `Gfx.rect` is only for bars and flat fills.
- Tiles are 8x8, 3-4 variants per tile type, one shared 3-stage crack overlay.
- No animated characters. Moles: 6x5, at most 2 frames.
- Darkness never uses alpha: it walks colors down palette ramps (`DARKER`).
- **After any art change:** `npm run sprites:png`, open
  `artifacts/sprites.png`, look at it, fix what reads poorly, repeat. Do not
  move on with art you have not looked at.

Process

- **Work in milestones (see `ROADMAP.md`) and stop after each one** so the user
  can play-test. Do not start the next milestone unprompted.
- Do not build things from later milestones early.
- When something is ambiguous, pick the recommended default, write the
  question into `USER_QUESTIONS.md`, and keep going.

## Commands

```bash
npm install            # once
npm run dev            # dev server (game at /, sprite sheet at /sprites)
npm run typecheck      # tsc --noEmit
npm test               # vitest unit tests
npm run build          # typecheck + production bundle in dist/
npm run smoke          # real-input end-to-end test (headless Chromium)
npm run verify         # tests + build + smoke test on the production bundle
npm run sprites:png    # render /sprites to artifacts/sprites.png
npm run shot -- --out artifacts/x.png --dig 150 --mouse 110,100   # game screenshot
```

`smoke`, `sprites:png` and `shot` use a globally installed Playwright
(resolved through `NODE_PATH`). It is deliberately not a project dependency.
Do not add it to `package.json`.

`scripts/shot.cjs` options: `--route`, `--out`, `--full`, `--w`, `--h`,
`--dpr`, `--eval "<js>"`, `--dig <rows>`, `--mouse x,y`, `--wait <ms>`.
The page exposes `window.__bb = { game, input, display }` for scripts.

## Definition of done (every change)

1. `npm run verify` passes.
2. New logic has unit tests in `tests/` (logic modules must stay importable
   without a DOM).
3. Art changed? The sprite sheet was rendered and reviewed, and new sprites
   are listed in `SPRITE_GROUPS`.
4. Gameplay changed? `scripts/smoke.cjs` still covers the basics; extend it
   when a new core interaction appears.
5. Docs match the code: `CHANGELOG.md` (Unreleased), `ROADMAP.md` checkboxes,
   `docs/BALANCE.md` for numbers, `docs/GDD.md` for behavior,
   `docs/PLAYTEST.md` at the end of a milestone.

## Where things go

- Colors -> `src/palette.ts`. Sprites -> `src/sprites.ts`. Glyphs -> `src/font.ts`.
- Layout and world size constants -> `src/config.ts`.
- **Every tuning number** -> `src/game/balance.ts`.
- `src/engine/` is game-agnostic and never imports `game/` or `ui/`.
- `src/game/` logic (world, digging, later economy/upgrades/save) must not
  touch the DOM or canvas. Drawing lives in `render.ts`, `game.ts`, `ui/`.
- Anything platform-specific (storage, later windowing) -> `src/platform/`.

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
- The font upper-cases everything. Lower-case `m`, `e`, `x` render as small
  unit glyphs **only next to a digit** (`123m`, `1.0e15`, `x2`).
- Float thirds: `crackStage` subtracts an epsilon so 1/3 lost HP is stage 1.
- A full-screen fractional dither looks like noise on tile art. Keep heavy
  dithering away from where the player is looking (see ART_GUIDE, "reads poorly").
- The camera pans sideways, so screen x != world x. Convert with
  `worldX = screenX - VIEW_X + camera.px`.
