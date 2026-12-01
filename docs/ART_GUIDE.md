# Art Direction (v2.1)

The prototype looked rough and dated. This document defines the new look and
how it is produced. It replaces the Endesga-32 / 8 px / 320x180 rules.
v2.1 applies the owner's answers of 2026-11-30: the art is produced in code
and judged at the art gate, animation is allowed, and the game is drawn by a
GPU renderer ([RENDERING.md](RENDERING.md)), which changes how art is
authored (section 4).

## 1. Target

**Lit pixel art for desktop.** Detailed 16 px tiles, hue-shifted color ramps,
terrain that reads as continuous rock instead of a grid of squares, light
that casts shadows and catches the surface of the rock, glow, dust and
distortion on top, and a UI that looks like a shipped game.

What "dated" meant in the prototype, and what replaces it:

| Prototype | v2 |
| --- | --- |
| 320x180, each pixel 6 screen pixels at 1080p | About 640x360 at 1080p (3 screen pixels per art pixel), fills any window |
| 8 px tiles, 3 flat colors each | 16 px tiles, 5-7 shades per material, texture that flows across tiles |
| Square tiles with a black line around holes | Autotiled edges: a weathered crust, raised rims that catch the light, occluded undersides, rounded corners |
| Flat, even brightness | Daylight from above, dark unexplored rock, shadow-casting lights, normal-mapped surfaces, HDR glow |
| One 32-color palette for everything | A color script per biome, built from shared ramps |
| 3x5 capitals-only font | Two proper pixel fonts with lower case |
| Static world | Animated machinery, helpers, ore sparkle, flowing dust, heat haze, parallax sky |
| Boxy grey panel | A designed UI kit with icons, frames, bars, tooltips |

Mood reference for the direction (not for copying): the lit, layered
underground look that modern pixel-art digging games share. No specific
reference games were named, so this default stands; naming up to three at
any time will sharpen the color scripts and the UI.

## 2. Technical spec

- **Art pixel:** one pixel of the internal buffer. Scaled by a whole number to
  the screen; never blurred, never non-integer.
- **Tiles:** 16x16. **Sprites:** multiples of the same pixel size (no mixed
  pixel densities, in the world or in the UI).
- **Reference frame:** 640x360 art pixels. Layouts must work from 600x340 to
  about 1300x540 (ultrawide, 16:10, odd windows).
- **Color:** free, but disciplined (section 3).
- **Lighting, shadows, glow and distortion** are computed by the GPU at
  art-pixel resolution. This is the one place non-ramp colors appear, on
  purpose. Whether light is smooth or quantized into dithered bands is
  decided at the art gate (section 8).
- **Alignment:** everything in the world is aligned to the art-pixel grid
  relative to everything else. Only the camera may move in finer steps.

## 3. Color

No fixed palette, but no free-for-all either. All colors come from
`src/art/ramps.ts` (authored sprites and UI frames may add a few literals of
their own inside `src/art/`; a test keeps color literals out of every other folder):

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

### Color-blind check (milestone 10)

Color never carries something alone: a second cue (shape, a name, a
marker, a place) always goes with it. Checked by simulating protan, deutan
and tritan vision (Machado et al. 2009 at full strength) and measuring the
distance between colors (CIE76 delta E; under about 10, two colors look
the same):

- **Ores:** each has its own silhouette (chunk, nugget, band, shard, drop,
  flake, prism, facet, blade, brilliant, pebble, sun, orb, star). Two pairs
  that share a biome come close in color: amethyst and sapphire (7 protan,
  10 deutan) and amber and gold (14 deutan). Their shapes (a tall prism
  and a cut gem, a teardrop and a flake) keep them apart, as the simulated
  gallery shows. Gold and sun gold are close in every vision (different
  biomes, different shapes).
- **Rarities** are always written beside their color. Rare (blue) and epic
  (violet) were 4 apart for deuteranopes; they now differ in lightness as
  well (`RARITY_COLORS`: 62b8ff, a458f8), and every pair is at least 27
  apart in every vision.
- **The stress view:** keystones (red) also pulse and carry a key marker;
  hanging rock (amber) and the rest (blue) differ in lightness.
- **Perk families and tree branches** are named on the card and at the tips
  of the tree's branches, which also have a place of their own.

The script that measured this is not part of the repository; the numbers
above are what it gave.

## 4. How art is made

Everything is still **defined in code and reviewed on a rendered sheet**.
Because the renderer lights the scene itself, every piece of art is more
than a picture: it provides **color (albedo), height (which becomes a normal
map), emissive (what glows) and an occluder mask (what blocks light)**.
There are three kinds of source:

1. **Procedural materials** (`src/art/materials.ts`). Terrain is not drawn tile
   by tile. A material is a small recipe: layered noise sampled in *world*
   coordinates, quantized to the material's ramp with ordered dithering, plus
   feature stamps (pebbles, strata lines, roots, bones). Because the texture
   is sampled in world space, shapes run across tile borders and no two
   screens repeat. The same recipe outputs the height field (cracks are low,
   pebbles and crystal facets are high) and the emissive mask. Terrain is
   baked into cached chunks.
2. **Edge rules** (in the baker, `src/art/bake.ts`). For every solid tile the eight
   neighbors decide its edges: a weathered crust band along exposed faces, a
   raised rim in the height field (so the renderer's light catches it),
   ambient occlusion under overhangs, cut outer corners, filled inner
   corners, and occlusion painted onto the back wall next to rock. Edges are
   jittered by noise so they look broken, not ruled.
3. **Authored sprites** (`src/art/sprites.ts`, `src/art/uikit.ts`). Things with a designed shape
   (lift cage, drill, moles, gems, chests, fossils, icons, UI frames) are
   string grids with their own palette map, plus helpers for outlining and
   frame animation. Height comes from an optional authored height grid or an
   automatic bevel of the silhouette; emissive from a marked palette entry.

A fourth source is planned so a human artist can take over any piece later:
a PNG in `public/art/` with the same name replacing the generated sprite,
with no change to game code. It is not built yet (nothing needs it so far);
the atlas builder is the single place it will hook into.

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
- **Light, glow, dust, distortion, particles:** provided by the renderer;
  the full list of effects per game event is the catalog in RENDERING.md.
  Effect colors come from the same ramps as the art.
- **Animated materials:** lava flow, crystal shimmer, ore glints and the
  Core's regrowth are animated in the shader from a material id, on top of
  the baked pixels.
- **Animation:** wanted for machinery, helpers, critters and liquids
  (2-8 authored frames). There is no player character: the pointer is the
  pick (decided).
- **The pick (milestone 2):** ten frames, one per swing angle from -6 to 64
  degrees, each drawn from the pick's geometry in `art/sprites.ts`
  (`pickFrame`), never a rotated bitmap. All frames turn around the same
  hand pixel. A later pick (Copper, Iron ...) is the same function with
  other ramps and head shape.
- **Ore:** one shape language per ore so they differ by silhouette and not
  only by color: coal = angular lumps, copper = round nuggets, iron = flat
  rusty lenses, silver = pointed crystals with a dark rim. The cluster in
  the rock and the loose gem are drawn separately (`art/ore.ts`): a 9x9 gem
  needs its silhouette chosen pixel by pixel.

### Authoring for dynamic light

- **Do not paint directional light into albedo.** No baked top-left
  highlights or drop shadows on terrain and world sprites: the renderer adds
  them, and baked ones would fight a light coming from the other side. Soft
  form shading and ambient occlusion in crevices are fine.
- Everything must still read under flat ambient light alone (the gallery
  shows each piece unlit, lit from four directions, and in the dark).
- Height is exaggerated for small features so a 2 px pebble still catches light.
- **Emissive is a budget.** If everything glows, nothing does: loot, danger
  and interactive things glow; plain rock never does.
- UI art is not lit by the world and keeps its own painted highlights.

## 5. UI

- One pixel density with the world. Frames, buttons, tabs, bars and tooltips
  come from a small authored UI kit (nine-slices with real corners and trim).
- **Fonts** (in code, with lower case): one hand-drawn face with a 7 px cap
  height ("body"), and two faces derived from it so they always match:
  "bold" (strokes thickened by a pixel) and "display" (doubled with corner
  smoothing: 14 px capitals for the biome name, money and banners). Each has
  an outlined variant for text over the world. Digits are tabular.
- **Icons:** 16x16, one per upgrade line, blueprint, perk and tab. They are
  built from drawing primitives plus an automatic outline (`art/uikit.ts`).
- Every interactive element has idle, hover, pressed and disabled states, and
  a tooltip. Affordable things glow; new things carry a marker.
- Buttons speak by color: green goes ahead (Continue, Play, Resume), gold is
  the choice that is on, red is what cannot be undone (erasing a slot,
  starting over, replacing it with a file). Every question about something
  that cannot be undone is asked in a dialog first.
- **The title** (milestone 10): the logo in the sky over the live mine,
  BEDROCK in carved stone (the body face's shapes four times as big, plain,
  because corner smoothing turned B into 8 and D into O at that size) and
  BREAKERS in gold in the display face. The camera holds the surface across
  the middle of the screen, the shaft stands in the middle (the ground
  beside it is the terrain's own outer columns), and the menu lies on the
  darkened ground below the headframe.
- Motion: panels slide, numbers roll, buttons pop. Nothing snaps without a
  reason.

## 6. Rules

1. No mixed pixel densities. No rotation or non-integer scaling of pixel art
   (rotate by authoring frames, or in 90 degree steps).
2. Colors come from `ramps.ts`. A new color means a new or extended ramp.
3. Terrain comes from materials and autotile rules, never from one-off tiles.
4. Every sprite, material, animation and UI piece appears on the `/art`
   gallery page with all its channels, in context (on its real backgrounds,
   unlit, lit and in the dark). Every effect appears in the `/fx` lab.
5. **After any art change:** render the gallery, look at it, fix what reads
   poorly, repeat. Art that has not been looked at is not done.
6. Readability beats detail. If an ore, a keystone or a button is not obvious
   at a glance at 1080p, it is wrong, however nice it is up close.

## 7. Review workflow

```bash
npm run art:png
```

renders the gallery; `npm run shot -- ...` renders game states at chosen
resolutions (1280x720, 1920x1080, 2560x1440, 3440x1440) with a fixed clock,
so images are reproducible. Check, in order:

1. Full-screen game shots at 1080p: does it look like a game you would pay for?
2. Terrain: any visible tile grid, repetition, or flat areas?
3. Edges: do cavities read as depth? Is the rock silhouette interesting?
4. Light: is the eye led to the dig front and the loot? Do shadows and
   surface detail move convincingly when the lantern moves?
5. Sprites on their real backgrounds, lit and in the dark; their normal and
   emissive channels.
6. Effects: each catalog entry in the `/fx` lab, at Low and at High quality.
7. UI: every state, every font size, the smallest and largest layout.


## 8. The art gate

Milestone 1 is a vertical slice of this look: Topsoil and Stone, digging,
the lighting and effects pipeline, the surface, fonts and the UI kit, shown
at several resolutions. **No further content is built until that slice is
approved.** Two style choices are made at the gate from side-by-side shots:

- **Light style:** smooth, or quantized into dithered bands.
- **Glow:** strictly on the art-pixel grid, or "soft glow" at screen resolution.

If the look is still not where it should be after iteration, the fallback is
the PNG override route with a human artist or a licensed asset pack (color,
height and emissive images per piece), and the code keeps working unchanged.

## 9. Lessons from milestone 1

- **Too dark is the default failure.** The first lit build was unplayable:
  light only where daylight or the lantern reached. Dug-out space now carries
  a work light and unexplored rock a dim ambient. Check every lighting change
  at the surface, at 30 m and at 120 m.
- **Cell noise with outlines reads as cobblestone.** Fine for rock, wrong for
  soil. Soil keeps the cells in its height field (so light finds the clods)
  but draws almost no borders.
- **The back wall must not repeat the rock in front of it.** Same pattern,
  darker, makes cavities look flat. Walls use a larger, calmer texture.
- **A dither that covers everything is noise.** Banded light uses flat bands
  with a narrow dithered seam, not dithering across the whole band.
- **Symmetric generators draw figures.** Cracks radiating from a tile's
  center looked like stick figures; fissures that cross the tile do not.
- **Thickening a font closes its gaps.** `m`, `w`, `M`, `W`, `N` keep their
  regular weight in the bold face.
- **Describe what a row can hold.** A shop description ran under its price
  button; row text has a hard width, and the copy has to respect it.

## 10. Lessons kept from the prototype

- Scattered single pixels of a contrasting color read as static. Use clumps
  and directional strokes.
- A loud accent on a common tile becomes a polka-dot pattern. Make accents
  rare and in-ramp.
- Sparse dithering over texture reads as dirt, not shade.
- Check every sprite on the backgrounds it will really sit on.
- The cursor must not cover what it points at.
- Pale ore in pale rock needs a dark rim, or it reads as scratches (silver
  in Stone did).
- Soft seams differ from their surroundings by structure, not only by
  color: sand is pale with thin wavy layers, shale is dark, flat plates. A
  seam is one tile thick, so its layering has to read at 16 px.
- Rubble is small stones in the ramp of the rock it came from, with dark
  gaps: it must read as a heap at a glance, next to the big forms of rock.
- Things painted onto the rock to explain it (fall outline, stress tint,
  keystone marker) are flat, warm and unlit, so they never look like part
  of the terrain.
- A sprite that sits in lamp light is authored darker than it should look.
- In any font, check each glyph against its look-alikes.
