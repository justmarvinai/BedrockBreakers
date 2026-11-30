# CLAUDE.md

The project rules live in AGENTS.md so every coding agent shares one source of
truth. Read it in full:

@AGENTS.md

## Claude-specific notes

- **Do not write or change code until the owner explicitly says to start.**
  Updating plans and docs is fine; `src/`, `tests/` and `scripts/` are not.
- To review art, render the gallery (`npm run art:png`) and open the PNG with
  the Read tool. For detail, crop and enlarge with nearest-neighbor first
  (`python3` + Pillow is available), because large images are downscaled when
  displayed.
- Judge the look on full-screen game shots at 1920x1080 with `?q=high`
  (`npm run shot -- --w 1920 --h 1080 --route "/?q=high&seed=7" ...`), not
  only on the gallery. Transient effects are hard to catch in one frame in
  the software renderer: trigger them with `--eval` and a short `--wait`.
- WebGL2 renders in this environment's headless Chromium (software GPU).
  Screenshots are valid; timings are not.
- `artifacts/` is git-ignored scratch output. Do not commit it.
- Stop at the end of each milestone and summarise what to play-test.
- Milestone 3 is the twist gate. Milestone 4 needs the owner's explicit
  go-ahead like every milestone. If they give it without commenting on
  cave-ins, record in `docs/DECISIONS.md` that the gate is treated as
  passed (as was done for the look), and say so in the reply.
