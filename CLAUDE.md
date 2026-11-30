# CLAUDE.md

The project rules live in AGENTS.md so every coding agent shares one source of
truth. Read it in full:

@AGENTS.md

## Claude-specific notes

- **Do not write or change code until the owner explicitly says to start.**
  Updating plans and docs is fine; `src/`, `tests/` and `scripts/` are not.
- To review art, render the gallery (`npm run sprites:png` in the prototype,
  `npm run art:png` from milestone 1) and open the PNG with the Read tool. For
  detail, crop and enlarge with nearest-neighbor first (`python3` + Pillow is
  available), because large images are downscaled when displayed.
- Judge the look on full-screen game shots at 1920x1080 and 2560x1440
  (`npm run shot -- --w 1920 --h 1080 ...`), not only on the gallery, and
  judge effects in motion by capturing several frames, not one.
- WebGL2 renders in this environment's headless Chromium (software GPU).
  Screenshots are valid; timings are not.
- `artifacts/` is git-ignored scratch output. Do not commit it.
- Stop at the end of each milestone and summarise what to play-test.
