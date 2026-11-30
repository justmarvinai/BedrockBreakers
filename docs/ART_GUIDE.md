# Art Direction (v2)

The prototype looked rough and dated. This document defines the new look and
how it is produced. It replaces the Endesga-32 / 8 px / 320x180 rules.

## 1. Target

**Lit pixel art for desktop.** Detailed 16 px tiles, hue-shifted color ramps,
terrain that reads as continuous rock instead of a grid of squares, real
lighting and glow on top, and a UI that looks like a shipped game.

What "dated" meant in the prototype, and what replaces it:

| Prototype | v2 |
| --- | --- |
| 320x180, each pixel 6 screen pixels at 1080p | About 640x360 at 1080p (3 screen pixels per art pixel), fills any window |
| 8 px tiles, 3 flat colors each | 16 px tiles, 5-7 shades per material, texture that flows across tiles |
| Square tiles with a black line around holes | Autotiled edges: lit rims, shadowed undersides, rounded corners, crust |
| Flat, even brightness | Daylight from above, dark unexplored rock, light sources, glow |
| One 32-color palette for everything | A color script per biome, built from shared ramps |
| 3x5 capitals-only font | Two proper pixel fonts with lower case |
| Static world | Animated machinery, helpers, ore sparkle, dust, parallax sky |
| Boxy grey panel | A designed UI kit with icons, frames, bars, tooltips |

Mood reference for the direction (not for copying): the lit, layered
underground look that modern pixel-art digging games share. Tell me the games
you have in mind (Q7) and I will aim the color scripts at them.

## 2. Technical spec

- **Art pixel:** one pixel of the internal buffer. Scaled by a whole number to
  the screen; never blurred, never non-integer.
- **Tiles:** 16x16. **Sprites:** multiples of the same pixel size (no mixed
  pixel densities, in the world or in the UI).
- **Reference frame:** 640x360 art pixels. Layouts must work from 600x340 to
  about 1300x540 (ultrawide, 16:10, odd windows).
- **Color:** free, but disciplined (section 3).
- **Lighting and glow** are smooth gradients computed at art-pixel resolution.
  This is the one place non-palette colors appear, on purpose.
- **Alignment:** everything in the world is aligned to the art-pixel grid
  relative to everything else. Only the camera may move in finer steps.

## 3. Color

No fixed palette, but no free-for-all either. All colors come from
`src/art/ramps.ts`:

- **Ramps:** each material has a ramp of 5-7 shades from highlight to deep
  shadow. Ramps are *hue-shifted*: highlights lean warm (toward yellow),
  shadows lean cool (toward blue-violet) and lose saturation. A ramp is never
  one hue at different brightness.
- **Biome color script:** each biome picks 3-4 ramps (rock, accent, back wall,
  emissive) and a light color. Two biomes never share a dominant hue.
- **Value structure:** back wall is 2-3 shades darker and less saturated than
  the rock in front of it. Loot and interactive things are the most saturated
  pixels on screen. UI frames stay neutral so the world carries the color.
- **Black is not black:** the darkest color is a deep blue-violet, and
  outlines are a dark shade of the object's own ramp, not black.

| Biome | Rock | Accent | Back wall | Light / emissive |
| --- | --- | --- | --- | --- |
| Topsoil | warm umber | grass greens, root tan | deep chocolate | warm daylight |
| Stone | blue-grey | pale lichen, iron rust | slate navy | cool daylight |
| Fossil Beds | ochre sandstone | bone ivory, amber | burnt sienna | dusty gold |
| Crystal Caves | deep indigo | cyan, magenta crystal | near-black violet | crystal cyan, magenta |
| Magma | charcoal basalt | lava orange-yellow | dark maroon | lava orange |
| Ancient Ruins | moss teal stone | gold inlay, vine green | deep teal | torch amber, rune green |
| Core | plum-violet | hot pink, white | void purple | pulsing pink-white |

## 4. How art is made

Everything is still **defined in code and reviewed on a rendered sheet**, but
there are now three kinds of source:

1. **Procedural materials** (`src/art/materials/`). Terrain is not drawn tile
   by tile. A material is a small recipe: layered noise sampled in *world*
   coordinates, quantized to the material's ramp with ordered dithering, plus
   feature stamps (pebbles, strata lines, roots, bones). Because the texture
   is sampled in world space, shapes run across tile borders and no two
   screens repeat. Terrain is baked into cached chunk canvases.
2. **Autotile rules** (`src/art/autotile.ts`). For every solid tile the eight
   neighbors decide its edges: a lit crust on top faces, a shadow lip under
   overhangs, cut outer corners, filled inner corners, and ambient occlusion
   painted onto the back wall next to rock. Edges are jittered by noise so
   they look broken, not ruled.
3. **Authored sprites** (`src/art/sprites/`). Things with a designed shape
   (lift cage, drill, moles, gems, chests, fossils, icons, UI frames) are
   string grids with their own palette map, plus helpers for outlining,
   shading and frame animation.

An optional fourth source exists so a human artist can take over any piece
later: a PNG in `public/art/` with the same name replaces the generated
sprite. Nothing in the game code changes when that happens.

### Other building blocks

- **Damage:** 4 crack stages per material family, a hit squash, and chips
  flying in the material's own colors.
- **Ore:** authored crystal and nugget clusters (4+ variants each) set into
  the host rock, with a specular sparkle animation and a small emissive glow.
  Ores differ in **shape** as well as color (color-blind safe).
- **Rubble:** its own loose, pebbly material per biome.
- **Back wall:** the biome's wall ramp with sparse features (roots,
  stalactites, beams, wall paintings in the Ruins) and slow parallax.
- **Surface:** layered parallax sky (far hills, trees, clouds), headframe,
  shop hut and the museum, which grows.
- **Light:** per-tile daylight and emitters, smoothed. **Glow:** emissive
  pixels blurred and added on top.
- **Particles:** dust, chips, sparks, embers, gem trails, shock rings.
- **Animation:** allowed and wanted for machinery, helpers, critters, liquids
  and effects (2-8 frames). There is still no player character: the pointer
  is the pick (Q5).

## 5. UI

- One pixel density with the world. Frames, buttons, tabs, bars and tooltips
  come from a small authored UI kit (nine-slices with real corners and trim).
- **Fonts** (in code, with lower case): a body font with a 7 px cap height and
  a bold display font of about 11 px for money, headings and banners. Both
  have outlined variants for text over the world. Digits are tabular.
- **Icons:** 16x16, one per upgrade line, blueprint, perk and tab.
- Every interactive element has idle, hover, pressed and disabled states, and
  a tooltip. Affordable things glow; new things carry a marker.
- Motion: panels slide, numbers roll, buttons pop. Nothing snaps without a
  reason.

## 6. Rules

1. No mixed pixel densities. No rotation or non-integer scaling of pixel art
   (rotate by authoring frames, or in 90 degree steps).
2. Colors come from `ramps.ts`. A new color means a new or extended ramp.
3. Terrain comes from materials and autotile rules, never from one-off tiles.
4. Every sprite, material, animation and UI piece appears on the `/art`
   gallery page, in context (on its real backgrounds, lit and unlit).
5. **After any art change:** render the gallery, look at it, fix what reads
   poorly, repeat. Art that has not been looked at is not done.
6. Readability beats detail. If an ore, a keystone or a button is not obvious
   at a glance at 1080p, it is wrong, however nice it is up close.

## 7. Review workflow

```bash
npm run art:png
```

renders the gallery; `npm run shot -- ...` renders game states at chosen
resolutions (1280x720, 1920x1080, 2560x1440, 3440x1440). Check, in order:

1. Full-screen game shots at 1080p: does it look like a game you would pay for?
2. Terrain: any visible tile grid, repetition, or flat areas?
3. Edges: do cavities read as depth? Is the rock silhouette interesting?
4. Light: is the eye led to the dig front and the loot?
5. Sprites on their real backgrounds, lit and in the dark.
6. UI: every state, every font size, the smallest and largest layout.

(`art:png` and `/art` replace the prototype's `sprites:png` and `/sprites`
when milestone 1 lands.)

## 8. The art gate

Milestone 1 is a vertical slice of this look: Topsoil and Stone, digging,
lighting, the surface, fonts and the UI kit, shown at several resolutions.
**No further content is built until that slice is approved.** If the look is
still not where it should be after iteration, the fallback is the PNG
override route with a human artist or a licensed asset pack, and the code
keeps working unchanged.

## 9. Lessons kept from the prototype

- Scattered single pixels of a contrasting color read as static. Use clumps
  and directional strokes.
- A loud accent on a common tile becomes a polka-dot pattern. Make accents
  rare and in-ramp.
- Sparse dithering over texture reads as dirt, not shade.
- Check every sprite on the backgrounds it will really sit on.
- The cursor must not cover what it points at.
- In any font, check each glyph against its look-alikes.
