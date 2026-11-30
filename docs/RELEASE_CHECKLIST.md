# Release checklist

What "release-ready for Steam" means for this project. Milestone 10 walks
through this list. Items marked (wrapper) belong to the later Electron /
Steamworks work and are listed so the game code leaves room for them.

## The game

- [ ] A first run reaches the Core in about 2 hours; credits in 6-8 hours
- [ ] No soft locks: the player can always progress, including after a cave-in
      buries the lift area
- [ ] An ending (the Heart, credits) and a post-game (the Abyss)
- [ ] Every system is introduced by a prompt the first time it matters
- [ ] Nothing placeholder: no borrowed art, no "TODO" text, no dev keys

## Presentation

- [ ] Fills the window at 1280x720, 1366x768, 1920x1080, 1920x1200,
      2560x1440, 3440x1440, 3840x2160 and 1280x800 with sharp pixels
- [ ] Every action has visual and audio feedback; every entry of the effect
      catalog (RENDERING.md) is implemented
- [ ] Still pixel art everywhere: no blurred, rotated or non-integer-scaled
      art, no effect off the pixel grid (except the optional soft glow)
- [ ] Consistent UI: all states, tooltips everywhere, no clipped text

## Graphics

- [ ] Quality tiers Low / Medium / High / Ultra, chosen automatically on
      first start, changeable in settings; Low still looks good
- [ ] 60 fps on integrated graphics and Steam Deck at Medium; 144 fps on a
      mid desktop GPU at High; measured on real hardware
- [ ] Checked on Windows (ANGLE / Direct3D), macOS (Metal) and Linux / Steam
      Deck (Mesa)
- [ ] GPU context loss recovers without losing the session
- [ ] Missing WebGL2 shows an explanation instead of a blank page
- [ ] Missing optional extensions fall back cleanly
- [ ] No WebGL errors or warnings in a full play session

## Shell

- [ ] Title screen: Continue, New Game, Load, Settings, Credits, Quit (wrapper)
- [ ] Three save slots, autosave, rolling backup, export / import
- [ ] Saves from older versions load (migrations tested)
- [ ] Pause menu; the simulation pauses or keeps running by setting
- [ ] Settings: graphics quality, pixel scale, UI scale, soft glow,
      fullscreen (wrapper), master / sfx / ambience volume, screen shake,
      flashes, number notation, key bindings
- [ ] Offline progress on return

## Accessibility

- [ ] Shake, flash and distortion can be reduced or turned off; nothing
      needed to play is conveyed by an effect alone
- [ ] Ores, rarities and states differ by shape or icon, not only color
- [ ] UI scale option; body text never below 7 px cap height at 3x
- [ ] Fully playable with the mouse alone; keyboard shortcuts for everything

## Technical

- [ ] No network requests; works offline
- [ ] No runtime errors in a 2-hour soak run of the simulator and the browser
- [ ] `npm run verify` green; save round-trips fuzz-tested
- [ ] `platform/storage.ts` and `platform/host.ts` are the only places that
      touch the host environment
- [ ] Achievement ids defined in data, ready to map to Steam (wrapper)
- [ ] All text in the string table

## Not part of the game code (owner / later)

- Electron wrapper, code signing, Steamworks integration, cloud saves
- Store page: capsule art, screenshots, trailer, description, tags, price
- A name search on Steam and a trademark check for the title
- Play-tests with people who have not seen the game
