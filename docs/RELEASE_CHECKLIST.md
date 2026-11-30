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
- [ ] Stable 60 fps at 1080p on integrated graphics; smooth at 144 Hz
- [ ] Every action has visual and audio feedback
- [ ] Consistent UI: all states, tooltips everywhere, no clipped text

## Shell

- [ ] Title screen: Continue, New Game, Load, Settings, Credits, Quit (wrapper)
- [ ] Three save slots, autosave, rolling backup, export / import
- [ ] Saves from older versions load (migrations tested)
- [ ] Pause menu; the simulation pauses or keeps running by setting
- [ ] Settings: pixel scale, UI scale, fullscreen (wrapper), master / sfx /
      music volume, screen shake, flashes, number notation, key bindings
- [ ] Offline progress on return

## Accessibility

- [ ] Shake and flash can be reduced or turned off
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
