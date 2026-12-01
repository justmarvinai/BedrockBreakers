# Release checklist

What "release-ready for Steam" means for this project. Milestone 10 walks
through this list. Items marked (wrapper) belong to the later Electron /
Steamworks work and are listed so the game code leaves room for them.

**Walked through in milestone 10 (2026-12-01).** A checked box was built
and verified here (how is said after it); an open box says who closes it
and when. "Owner" means it needs real hardware, ears or a play-test.

## The game

- [ ] A first run reaches the Core in about 2 hours; credits in 6-8 hours.
      Open, milestone 11: the bots reach the Core in 16-27 minutes on a
      first run (they play without pause); the pacing is tuned there.
- [x] No soft locks: the player can always progress, including after a
      cave-in buries the lift area. The lift's two columns only ever open
      (rubble, slag, regrowing rock and the factory's conveyor skip them),
      digging never costs money, and every boss can be hurt with the pick.
      A damaged save is refused (its slot says so) instead of stopping the
      game from starting (fuzz test).
- [x] An ending (the Heart, credits) and a post-game (the Abyss). Milestone 8.
- [ ] Every system is introduced by a prompt the first time it matters.
      Partly: the guided start prompts digging, ore, the cage, the shop,
      the first cave-in and the factory; banners introduce every biome,
      slab and rule; hints cover the view, the stress view, heat and
      aiming. The Workshop, museum, Tectonics and the perk cards are
      introduced by NEW marks, their own panels and tooltips. Owner's
      play-test: is that enough?
- [x] Nothing placeholder: all art is made in code (no borrowed art), no
      "TODO" text in the game (searched), developer keys only with `?debug`.

## Presentation

- [x] Fills the window at 1280x720, 1366x768, 1920x1080, 1920x1200,
      2560x1440, 3440x1440, 3840x2160 and 1280x800 with sharp pixels. The
      smoke test sets each size and checks the view and the scale.
- [x] Every action has visual and audio feedback; every entry of the effect
      catalog (RENDERING.md) is implemented. Milestone 9; the menus click.
- [x] Still pixel art everywhere: no blurred, rotated or non-integer-scaled
      art, no effect off the pixel grid (except the optional soft glow). By
      construction (RENDERING.md section 2); the title's logo is pixel art
      on the same grid.
- [x] Consistent UI: all states, tooltips everywhere, no clipped text.
      Reviewed on 1920x1080 shots of every menu screen and the dock; a test
      fits the shop's text into the narrowest dock; key names in tips follow
      the bindings. (A play-test may still find a clipped line somewhere.)

## Graphics

- [x] Quality tiers Low / Medium / High / Ultra, chosen automatically on
      first start (Auto), changeable in settings; Low still looks good.
- [ ] 60 fps on integrated graphics and Steam Deck at Medium; 144 fps on a
      mid desktop GPU at High; measured on real hardware. Owner: `?bench`
      (milestone 9 built it; the Graphics page shows the frame time).
- [ ] Checked on Windows (ANGLE / Direct3D), macOS (Metal) and Linux / Steam
      Deck (Mesa). Owner.
- [x] GPU context loss recovers without losing the session (smoke test; the
      menus, slot and settings survive it too).
- [x] Missing WebGL2 shows an explanation instead of a blank page (smoke
      test, with WebGL2 taken away).
- [x] Missing optional extensions fall back cleanly (smoke test without
      float render targets: 8-bit targets, no errors; the GPU timer and the
      renderer name are optional).
- [ ] No WebGL errors or warnings in a full play session. The smoke test
      checks for errors at every step and fails on any console error; a
      full session on real hardware is the owner's. (Headless Chromium
      prints driver performance notes when screenshots read pixels back.)

## Shell

- [x] Title screen: Continue, New Game, Load, Settings, Credits, Quit
      (wrapper: shown when the host can quit).
- [x] Three save slots, autosave, rolling backup, export / import (smoke
      test: a file out of slot 2 into slot 3, a bad file refused, erase).
- [x] Saves from older versions load (migrations tested: version 1 and 2
      files, 700-row worlds, settings that lived inside the save; saves are
      now fuzz-tested).
- [x] Pause menu; the simulation pauses or keeps running by setting.
- [x] Settings: graphics quality, pixel scale, UI scale (the pixel size, see
      U1), soft glow, fullscreen (browser now, wrapper later), master /
      effects / music / ambience volume, screen shake, flashes, distortion,
      number notation, key bindings, the guided start.
- [x] Offline progress on return. Milestone 8.

## Accessibility

- [x] Shake, flash and distortion can be reduced or turned off; nothing
      needed to play is conveyed by an effect alone (a quake has its timer
      and the seismograph, a cave-in its tremble, sound and outline, a
      slab's rule its banner and boss bar).
- [x] Ores, rarities and states differ by shape or icon, not only color.
      Checked by simulating protan, deutan and tritan vision (ART_GUIDE.md
      section 3): each ore has its own silhouette; rarities are always
      named, and their colors were changed so rare and epic also differ by
      color; keystones carry a marker; perk families and tree branches are
      named.
- [x] UI scale option; body text never below 7 px cap height at 3x. The
      option is the pixel size (U1); the body face has a 7 px cap height.
- [ ] Fully playable with the mouse alone; keyboard shortcuts for
      everything. The mouse alone plays everything (abilities have buttons,
      the wheel moves the view; the stress view is a help, not needed). Keys
      exist for the abilities, the view, the stress view, mute and the menu;
      the dock (tabs, buying) is mouse only. Open: U4.

## Technical

- [x] No network requests; works offline (no request code in the game,
      every asset made in code or bundled).
- [ ] No runtime errors in a 2-hour soak run of the simulator and the
      browser. The simulator: the bots play whole games (hours of game
      time) without errors. The browser: not run for two hours here
      (owner, or before release).
- [x] `npm run verify` green; save round-trips fuzz-tested
      (`tests/savefuzz.test.ts`: random play saves and loads to the same
      file; damaged files are refused, never a crash).
- [x] `platform/storage.ts` and `platform/host.ts` are the only places that
      touch the host environment (storage, fullscreen, files, quitting,
      achievements, presence; searched).
- [x] Achievement ids defined in data, ready to map to Steam (wrapper):
      `host.unlockAchievement` gets each stable id as it is earned.
- [x] All text in the string table (tests: every name and text the data
      asks for exists, every character is in the font; no text literals in
      the interface code).

## Not part of the game code (owner / later)

- Electron wrapper, code signing, Steamworks integration, cloud saves
- Store page: capsule art, screenshots, trailer, description, tags, price
- A name search on Steam and a trademark check for the title
- Play-tests with people who have not seen the game
