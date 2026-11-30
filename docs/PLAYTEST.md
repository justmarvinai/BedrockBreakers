# Play-test notes

What to try after each milestone, and what feedback helps most.

## How to run

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173).

---

## Milestone 1 - Look (built, waiting for your verdict)

This is the art gate: approve the direction, or tell me what is off, before
anything else is built on it.

### Pages

| Address | What it is |
| --- | --- |
| `/` | The game |
| `/fx` | Effects lab: a prepared cave with a button for every effect, quality and style switches |
| `/art` | Art gallery: ramps, materials, sprites, fonts, each with its channels |

Add `?q=low`, `?q=medium`, `?q=high` or `?q=ultra` to force a quality level,
`?light=banded` or `?glow=soft` for the style options, `?seed=7` for a fixed world.

### Controls

| Input | Action |
| --- | --- |
| Click | One pick hit on the tile under the pointer |
| Hold | 6 hits per second |
| Mouse wheel (over the shaft) | Look up / down; returns after 3 s or on digging |
| `]` / `[` | Double / halve pick power (temporary, until the shop exists) |
| `=` / `-` | Grow / shrink pick reach by half a tile (temporary) |
| M | Mute |
| F3 | Overlay: fps, frame time, quality, draw counts |
| F4 | Cycle render targets: final, albedo, normal, emissive, light, bloom |

Tile HP still grows x10 per 100 m and there are no upgrades yet: press `]`
about ten times and `=` three or four times to reach Stone (100 m) quickly.

### What to judge

1. **First impression at your real resolution.** Fullscreen at 1080p or
   1440p: does one screenshot look like a game you would pay for?
2. **Any window size.** Resize freely, try an ultrawide or a small window:
   it should always fill the window with sharp pixels and a sensible layout.
3. **Terrain.** Does soil read as soil and rock as rock, not as squares? Do
   cavities look deep? Is the back wall clearly behind the rock?
4. **Light.** Daylight at the surface, the dimmer work light in what you have
   dug, dark unexplored rock, and the lantern at the pointer casting shadows
   and catching the surface. Too dark anywhere? Too flat?
5. **Effects.** Sparks, chips, dust and the light flash while digging, then
   everything in `/fx`: blasts, shock rings, the dust field (High and Ultra).
   Outstanding yet? Still pixel art?
6. **Two style choices** (Display tab, or the `/fx` buttons):
   - Light: **Smooth** or **Banded**
   - Glow: **Pixel grid** or **Soft**
7. **Performance.** F3 shows frame time. Try each quality level. I could not
   measure this: my environment renders in software. Tell me your GPU and the
   numbers you see, especially at High.
8. **Dig feel** with the new feedback and sound.
9. **Fonts and interface.** Readable? In one style with the world? The Shop
   tab is a preview of the design; the Display tab is fully working.
10. **The surface scene.** Sky, hills, clouds, headframe.

### Known limits

- No ore, money, lift or shop yet (milestone 2); the Shop tab cannot buy.
- Only Topsoil and Stone have art. Below 200 m everything still looks like Stone.
- No cave-ins yet (milestone 3).
- Nothing is saved: a reload starts a new world.
- The headframe is a set piece; its bucket does not move yet.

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
