# Play-test notes

What to try after each milestone, and what feedback helps most.

## How to run

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173). The sprite sheet
is at `/sprites`.

---

## Milestone 1 - Look (next, waiting for your go-ahead)

Not built yet. It will be drawn by the new GPU renderer (`docs/RENDERING.md`).
What you will be asked to judge:

1. **First impression at your real resolution.** Fullscreen at 1080p or
   1440p: does one screenshot look like a game you would pay for?
2. **Any window size.** Resize freely, try an ultrawide or a small window:
   it should always fill the window with sharp pixels and a sensible layout.
3. **Terrain.** Does rock read as rock rather than squares? Are cavities deep?
4. **Light.** Daylight at the surface, darkness in unexplored rock, the
   lantern around the pointer casting moving shadows and catching the
   surface of the rock.
5. **Effects.** Dig sparks, chips, dust and glow in the game, plus the `/fx`
   lab where every effect has a button. Are they outstanding, and do they
   still look like pixel art?
6. **Two style choices,** shown side by side: smooth or banded light;
   pixel-grid or soft glow.
7. **Performance** on your machine at each quality setting (the game shows
   frame time in the debug overlay).
8. **Dig feel** with the new feedback and sound.
9. **Fonts and UI kit.** Readable, and in one style with the world?
10. **The surface scene.** Sky, hills, headframe.

Your verdict on this milestone is a gate: approve the direction, or tell me
what is off, before anything else is built on it.

---

## Milestone 0 - Prototype (play-tested, superseded)

This is the build you already tried. Kept for reference; the feedback from
it produced plan v2.

### Controls

| Input | Action |
| --- | --- |
| Click | One pick hit on the tile under the pointer |
| Hold | 6 hits per second |
| Move pointer left / right | The view pans across the 32-tile shaft |
| Mouse wheel (over the world) | Look up / down; snaps back after 3 s or on digging |
| `]` / `[` | Double / halve pick power (temporary) |
| `=` / `-` | Grow / shrink pick radius by half a tile (temporary) |
| NEW WORLD button | New random world |

There are no upgrades yet, and tile HP grows x10 per 100 m, so use the dev
keys to get deep: press `]` about ten times and `=` four times, then hold the
button and drag downward to reach Stone (100 m) quickly.

### Things to look at

1. **Pixels.** Resize the window: the game should always be a sharp whole
   multiple of 320x180, centered, never blurry.
2. **Dig feel.** Click vs. hold speed. Cracks in three stages. The white hit
   flash. Tiles only break where they touch open space.
3. **Sideways pan.** Does the view sliding with the pointer feel natural or
   distracting? Compare with `?cols=28` (no pan). (Since settled: the new
   shaft is 24 tiles wide with no pan.)
4. **Camera.** Follow speed, where the dig front sits on screen, wheel look.
5. **Tiles.** Topsoil and Stone at 100 m. Are dirt and rock readable? Too
   busy, too plain?
6. **Darkness.** Below about 100 m the bottom of the screen fades out; by
   300 m it is close to the dig front. Too strong, too weak? (Since settled:
   replaced by real lighting.)
7. **Depth meter.** Segments light up when you reach a biome.
8. **Font and panel.** Readable at your window size?
9. **`/sprites`.** Anything that reads poorly to you.

### Known limits

- No ore, money, upgrades, particles or sound yet.
- Below 200 m everything still looks like Stone.
- Nothing is saved: a reload starts a new world.

### Outcome

Play-tested on 2026-11-30. Verdict: too simple, too small on screen, art too
rough and dated. That feedback produced plan v2 (`docs/DECISIONS.md`).
