# CLAUDE.md

The project rules live in AGENTS.md so every coding agent shares one source of
truth. Read it in full:

@AGENTS.md

## Claude-specific notes

- To review art, run `npm run sprites:png` and open `artifacts/sprites.png`
  with the Read tool (it displays images). For detail, crop and enlarge with
  nearest-neighbor first (`python3` + Pillow is available), because the full
  sheet is downscaled when displayed.
- For in-game checks use `npm run shot -- ...` and Read the PNG, rather than
  reasoning about what the canvas probably looks like.
- `artifacts/` is git-ignored scratch output. Do not commit it.
- Stop at the end of each milestone and summarise what to play-test.
