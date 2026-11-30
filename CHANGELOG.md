# Changelog

All notable changes to BEDROCK Breakers. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
One entry per milestone; work in progress goes under "Unreleased".

## [Unreleased]

Nothing yet. Next: milestone 2 (ore drops, particle physics, elevator, money).

## [0.1.0] - 2026-11-30 - Milestone 1: Foundation

### Added

- Project: TypeScript + Vite + Canvas 2D, no runtime dependencies, Vercel config.
- Endesga 32 palette (`src/palette.ts`) with named indices and darkness ramps.
- Sprite system: every sprite is a string grid in `src/sprites.ts`.
- Bitmap font in code (`src/font.ts`): capitals, digits, symbols, unit glyphs,
  outline / shadow / scale options.
- 320x180 rendering with integer scaling in device pixels and nearest-neighbor.
- Fixed 60 Hz simulation loop with latched pointer, wheel and key input.
- `/sprites` debug page (also `#/sprites`): all sprites at 4x, tiled patches,
  overlays on backgrounds, real-renderer scenes, palette ramps, font, UI.
- `npm run sprites:png` / `npm run shot`: render any route or game state to PNG.
- Tile world: 32 x 700 tiles, seeded generation, Topsoil and Stone tiles with
  3-4 hashed variants each, back walls, shared 3-stage crack overlay, black
  edges toward open space, sky, clouds, sun, grass tufts.
- Digging: click or hold, only exposed tiles, radius with falloff, hit flash.
- Camera: follows the dig front, pans sideways with the pointer, wheel free look.
- Depth meter with a segment per biome and a marker at the dig front.
- Darkness: palette-ramp dithered gradient below the dig front.
- Right panel with title, live stats and a button with hover / pressed states.
- Tests: 34 unit tests, a real-input smoke test (`npm run smoke`).
- Docs: game design, architecture, art guide, balance, roadmap, play-test
  notes, agent instructions, open questions.

### Notes

- Temporary until milestone 3: dev keys `[` `]` (pick power) and `-` `=`
  (pick radius), and the NEW WORLD button.
- Biomes 3-7 exist in data and on the depth meter but use Stone art until
  milestone 4.
- `?cols=28` in the URL switches to a 28-tile shaft without sideways pan, to
  compare layouts (see USER_QUESTIONS.md, Q1).
