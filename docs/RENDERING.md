# Rendering

How the game is drawn. The owner's instruction (2026-11-30): use the best
rendering method available so effects are outstanding, while it stays pixel
art. This document is the spec for that; [ART_GUIDE.md](ART_GUIDE.md) covers
what the art itself looks like, [ARCHITECTURE.md](ARCHITECTURE.md) where the
code lives.

## 1. Decision: a custom WebGL2 renderer

No engine and no runtime dependencies, as before; the browser's GPU API
replaces Canvas 2D for everything on screen.

| Option | Verdict |
| --- | --- |
| Canvas 2D | Dropped. No shaders: no real shadows, no normal-mapped light, no distortion, weak at particle counts in the tens of thousands. |
| **WebGL2** | **Chosen.** Programmable shaders, multiple render targets, half-float buffers, instancing. Runs on every desktop GPU and browser and in Electron on Windows, macOS, Linux and Steam Deck. |
| WebGPU | Not now. Its extra over WebGL2 is compute shaders, which nothing planned needs; as of mid-2026 it is still behind a flag in Chrome on Linux (the Steam Deck platform) and not shipped in Firefox on Linux. The GPU code sits behind one small device layer so a WebGPU backend can be added later. |

For a 2D game rendered at about 640x360 the visual ceiling of WebGL2 and
WebGPU is the same; the difference is reach and risk. See DECISIONS.md.

Checked in the development environment (headless Chromium 158, software
GPU): WebGL2 with 8 draw buffers, half-float and float render targets and
float filtering all work without flags, and screenshots capture the result.
The art review loop therefore keeps working. Software rendering there is
slow, so frame-time numbers must come from real hardware, not from that setup.

Canvas 2D remains only as an offline tool: baking generated art into pixel
buffers before upload, and the DOM parts of the `/art` gallery.

## 2. Staying pixel art on a GPU

A GPU makes it easy to stop being pixel art by accident. These rules prevent it.

1. **Everything in the world is rendered at art resolution** into offscreen
   targets, then scaled to the screen by a whole number with nearest-neighbor
   sampling. Effects are computed per art pixel, so light edges, shadows,
   distortion and particles all sit on the same pixel grid as the sprites.
2. Art textures are always sampled with nearest filtering at texel centers.
   Sprites are placed on whole art pixels.
3. No free rotation or non-integer scaling of sprites. Rotation uses baked
   frames or 90 degree steps. Camera zoom effects are not used; impact is sold
   with shake, flash, distortion and time, never with scaling.
4. Distortion displaces by whole art pixels.
5. The camera is the only thing allowed between art pixels: world targets
   carry a margin and the final blit is offset by whole *device* pixels, so
   scrolling is smooth and nothing is resampled.
6. One optional exception, as a setting: "soft glow" upsamples the bloom
   contribution at screen resolution. It adds smooth light on top and never
   changes the art pixels beneath. Default is decided at the art gate.

## 3. Frame graph

All world targets are internal resolution plus a small margin.

| Target | Format | Holds |
| --- | --- | --- |
| `albedo` | RGBA8 | Unlit color of everything in the world |
| `normal` | RGBA8 | Surface normal (xy), height, depth layer (back wall / rock / foreground) |
| `emissive` | RGBA8 | Self-lit color: ore glints, lava, crystals, runes, sparks |
| `occluder` | R8 | Light-blocking mask (rock, slabs, rubble) |
| `light` | RGBA16F | Accumulated light (falls back to RGBA8 if half-float targets are missing) |
| `scene` | RGBA16F | Lit, HDR scene |
| `distort` | RG16F | Displacement vectors for shockwaves and haze |
| `bloom[0..4]` | RGBA16F | Downsample / upsample chain |
| `ui` | RGBA8 | Interface, at art resolution, never post-processed with the world |

Status after milestone 1: passes 1-7 and 9-12 exist. Pass 8 draws the dust
field; light shafts are not built yet. The three G-buffer targets are
`albedo`, `normal` (xy, plus a "receives light" flag in alpha) and
`emissive` with the occluder mask in its alpha channel.

| # | Pass | Writes | Notes |
| - | --- | --- | --- |
| 1 | Backdrop | albedo, normal | Sky and parallax at the surface; back wall with parallax below |
| 2 | Terrain | albedo, normal, emissive, occluder | One quad per cached chunk; animated materials (lava, crystal shimmer, regrowth) are driven in the shader from a material id |
| 3 | Sprites | albedo, normal, emissive, occluder | One instanced batch: lift, machines, moles, gems, rubble in motion, lit debris |
| 4 | Ambient light | light | The per-tile daylight grid, sampled smoothly |
| 5 | Point lights | light (additive) | Falloff x normal response x shadow, one quad per light |
| 6 | Emissive bounce | light (additive) | Blurred emissive fed back as light, so every glint lights its surroundings |
| 7 | Resolve | scene | `albedo x light + emissive` |
| 8 | Atmosphere | scene | Dust and smoke lit by the light buffer; light shafts down the open shaft |
| 9 | Unlit effects | scene, emissive, distort | Sparks, beams, shock rings, crack lightning, trails |
| 10 | Bloom | bloom chain | Bright pass, down, up, add |
| 11 | Final | backbuffer | Distortion, chromatic split, color grade, vignette, flash; integer upscale with the camera's sub-pixel offset |
| 12 | UI | backbuffer | Composited last, with its own glow and transitions |

## 4. What art provides to the renderer

Every terrain material and sprite is baked on the CPU into matching channels
and packed into shared atlas layouts:

- **Albedo:** color with only soft form shading. Directional highlights are
  no longer painted in; the renderer provides them.
- **Height -> normal:** materials already compute a height field to shade
  themselves; the same field becomes a normal map. Sprites get height from an
  authored height grid or from an automatic bevel of their silhouette.
- **Emissive:** which pixels glow, and how strongly.
- **Occluder and depth layer:** what blocks light, and whether a pixel is back
  wall, rock or foreground.

Terrain chunks are re-baked and re-uploaded only when a tile in them changes.

## 5. Lighting

- **Daylight:** a value per tile, flooding from the surface through open
  cells (best straight down), fading with depth and soaking a tile or two
  into rock. From the Crystal Caves down it is zero.
- **Work light:** every dug-out cell carries a flat level of light, so the
  mine you have opened is always readable. It soaks into the rock faces
  around it and fades out toward the Crystal Caves, where darkness becomes
  the biome's mechanic.
- **Floor ambient:** unexplored rock is dim, not black, so what lies below
  the dig front can be made out. This also fades toward the Crystal Caves.
  (Lesson from the first build: a physically "correct" dark cave is too dark
  to play.)
- **Entity light (milestone 2):** the cage lamp is a shadow-casting point
  light that is dimmed in daylight; flying gems get an additive halo instead
  of a light each. Sprites in dug-out space sit in the work light plus these
  lamps, so they are authored darker than they should appear.
- **Point lights:** lantern at the pointer, lift lamp, torches, crystals,
  lava surfaces, explosions, muzzle flashes of hits. Each has color, radius,
  height above the wall and flicker. Up to 32 on screen.
- **Shadows:** the brightest lights (lantern, lift lamp, explosions; up to
  8-12) cast soft shadows by marching through the occluder mask. Rock faces
  toward a light are lit; light soaks about two tiles into solid rock, so the
  lantern still shows the rock it is pointed at.
- **Normal response:** light rakes across rock, bricks and metal as it moves.
  This is the single biggest step away from the flat prototype.
- **Emissive bounce:** hundreds of tiny glowing pixels light their
  neighborhood for free.
- **Style switch (decided at the art gate):** smooth light, or light
  quantized into bands with ordered dithering between them for a more
  hand-pixelled look. Both are one shader parameter; milestone 1 shows both.

## 6. Effects

Building blocks:

- **Instanced sprites** with per-instance tint, flash, outline, dissolve
  (noise threshold with a glowing edge) and palette swap.
- **Simulated particles** (CPU, pooled): chips, gems, rubble bits that
  collide with tiles. Up to a few thousand, drawn in one batch, lit like sprites.
- **Stateless GPU particles:** position computed in the vertex shader from
  spawn data and time. Tens of thousands of sparks, embers, dust motes and
  spores at almost no cost.
- **Dust and smoke field:** a low-resolution fluid field on the GPU that
  flows around rock and is lit by the light buffer. Cave-ins and blasts
  inject into it. (High and Ultra quality; a particle fallback below that.)
- **Distortion sources:** expanding shock rings, heat haze, the Core's ripple.
  As built (milestone 6): heat haze is a rectangle over each lava pool (and
  along a venting slab) written into the distortion buffer by its own small
  shader: a sideways sine that rolls with time, strongest at the bottom
  over the heat, fading to the top and the sides. The post pass rounds the
  displacement to whole art pixels, so the haze is a one-pixel shimmer.
  The Core's ripple is a weak shock ring from the bottom of the view on
  each heartbeat. The render-target view (F4) can show the buffer.
- **Lines:** crack lightning racing through rock, beams, ropes and cables.
- **Decals:** scorch marks and chipped edges. As built (milestone 4), scorch
  is a sprite drawn over the lit scene with alpha and fades in 30 s;
  baking it into the chunk's albedo would cost a re-bake per blast.
- **Screen:** shake, hit-stop, slow motion, flash, chromatic split, vignette
  pulse, biome color grade with cross-fade (built in milestone 5: the
  grade, daylight and work light blend over the 20 rows around a biome
  border).

Catalog by event (each is built together with its feature, not later):

| Event | Effect |
| --- | --- |
| Pick hit (built) | Flash of light at the hit, sparks that light the rock, chips that bounce, crack stage. No shake: the owner's call in milestone 9, only falling rock shakes the view |
| Critical hit (built) | Radial flash, a gold number ("84!", a white double "1.2K!!"), ring of sparks, small shock ring, ping; a 30 ms hit-stop at most twice a second, 60 ms for a double |
| Tile breaks (built) | Chips in its own colors, a dust puff into the dust field, a light flash. Not built: a dissolve. The tile is re-baked the moment it breaks, so a dissolve would need a copy of its old pixels kept on the GPU; the chips and dust carry the moment well enough |
| Pick swing (built) | The cursor pick strikes on the pointer: bite, pull out, swing back, settle; one smear arc on the way down |
| Ore in the rock (built) | Glints twinkle on the ore's own pixels, brighter for rare ore, also in unexplored rock |
| Ore breaks (built) | Gems arc out, sparkle burst, short light pulse in the ore's color, new gems flash white |
| Gem waiting / flying (built) | Tagged gems pulse; in flight they burn bright with a halo and a trail of sparks |
| Gem collected (built) | Flash and sparks at the cage, cage squash, pickup tone that climbs a scale |
| Lift (built) | A lamp in the cage lights the shaft and casts shadows as it travels; clunk on leaving and landing; an arrow with its load when it is out of view |
| Sale (built) | Coin fountain with bloom at the headframe, counter roll-up with a pulse, "+$" popup |
| Upgrade bought (built) | The row flashes gold, rising three-note sound; a refused purchase buzzes |
| Depth flag (built) | Banner with the depth and reward, fanfare, coin burst at the flag |
| Keystone hover (built) | Tint and outline around everything that would fall, tile count at the pointer, a keystone marker on the tile |
| Stress view (built) | Hold Shift: rock that hangs on one tile turns yellow, keystones pulse red with a marker |
| Cave-in warning (built) | The whole mass shivers by a pixel, harder as its time runs out; grit trickles from its underside; low rumble; seismograph needle starts to swing |
| Cave-in (built) | The mass falls as one piece of the real terrain, speed streaks above each column; on landing: chips, sparks on stone, dust curtain, shock ring (distortion), shake and hit-stop by size, crash; "MAGNITUDE x.x" call-out with the payout; the rock crumbles to rubble row by row |
| Rubble moving (built) | Pieces drop and slide off ledges with the look they had; a thud |
| Chain (built) | Rising tone per link; indicator with the time left |
| Quake (built) | Banner and alarm; pulsing warm grade, tighter vignette, slight chromatic split, constant tremor, embers, tiles cracking by themselves. (Planned, not built: screen-wide crack lightning) |
| Dynamite (built) | Thrown with a whoosh; the stick sputters sparks and lights its surroundings, its fuse hisses, it blinks in the last 0.4 s. The blast: white HDR flash, shock ring, sparks, embers, shake, 50 ms hit-stop, a light that rises with the smoke column so the shadows move, then a scorch decal that fades over 30 s. Aftermath: a smaller second blast. Burning ground: glowing tiles shedding embers |
| Aiming (built) | Dynamite cursor with a sputtering fuse; the tiles the blast would reach glow orange, warmer toward the middle, where the stick will come to rest |
| Splinter, Spark Strike, lucky find (built) | Shards in eight directions / a trail of sparks to the struck tile / a golden burst with "x2 ore!"; a short crack or a sparkle up the scale |
| Drill rig (built) | Spinning bit (four frames), grit and dust from the face it grinds, a lamp on its housing, steel cables up to the headframe; a puff and a thump when it moves down a row; a running grind that fades with distance from the view |
| Overdrive (built) | The rig shakes, its bits glow white-hot with a flickering orange light and a glow, sparks with the grit; "OVERDRIVE!", a rising whoosh, a falling one when it ends |
| Moles (built) | Walk, climb, dig, fall, plant and daze frames, a helmet lamp each, chips and quiet scratching while digging, a sack when they carry; a charge with a blinking fuse, then a pop with a flash and smoke; stars and a boing when knocked aside |
| Shop (built) | A note under the cash counter when lines open (chime); NEW marks on the line, its group and the Shop tab; a milestone banner with its extra's name and a fanfare; a charge-ready "ding" over the ability bar |
| Deep Magnet (built) | A blue crackle from the cage to the rubble it pulls apart, a zap |
| Slab met (built) | Banner with the slab's name in its biome's color, a low horn and a rumble, a shake; the boss bar slides in under the cash |
| Slab hit (built) | Heavy chips in the plate's own colors, sparks, a short light; falling rock and blasts add dust and a gold number; numbers are summed and shown at most five times a second |
| Slab cracks (built) | Long jagged cracks across tile borders, baked into the plate: a new family of cracks per fifth of the pool lost, older ones widening, each with a lit far lip; the Mirror Plate cracks pale and faintly glowing. Re-baked in the background when the level changes (also when the Granite Shelf heals) |
| Slab rule (built) | Armor: dull sparks, a short ring of metal, "Armored". Unlit Mirror Plate: a cold glint, a glassy ping, "Unlit!". Granite regrowing: green motes rising off the plate, a blinking green edge on the bar. Mirror Plate: glints where a light falls on it |
| Slab break (built) | 150 ms hit-stop, white-out, chromatic pulse, two shock rings, chips and dust along the whole width, cracks racing to both walls as sparks, a big light and, for two seconds, shafts of light through the breach; "HARDPAN BROKEN" with the payout and the cores, a coin fountain, pink core sparks; then its chest |
| Level-up (built) | At the pointer (or the cage): a ring of gold sparks, embers rising, a column of light, a warm flash and a soft shock ring; "LEVEL n" floats up; a bright run of notes. 0.6 s later the play area dims and three perk cards slide up one after another: the family in its color, the icon in a slot with a glow of the rarity's color, the rarity's frame (a legendary one pulses), a shine sweeping over epic and legendary cards; a card lifts under the pointer. Taking one: the card flashes white, a snap and notes that grow with the rarity, a banner with what it does |
| XP and perks in the HUD (built) | "Lv n" under the depth with a gold bar to the next level; while a choice waits, a glowing PERK button (PERK x2 ...) |
| Chest / geode (built) | A column of light in the rarity's color (white, blue, violet, gold) that grows with the rarity, sparkles, a colored light, a shake; a creak and a jingle that grows with the rarity; the rarity's name in its color. A geode throws crystal shards first and its gems arc out |
| Fossil (built) | Golden dust rising, a warm light that lingers, a soft rising arpeggio; a banner names the piece and the set's progress. A crumbled one: a dull crumble and "The fossil crumbled" |
| Crystal cluster (built) | Exposed, it is a light in its color, the nearest four with shadows. Broken: shards in its color, a flash, a glassy chime |
| Plate Cores (built) | Pink sparks spiralling up, a deep shimmer, "+3 Plate Cores" |
| Workshop (built) | Hammer on anvil and a banner with the pick's passive; the cursor changes to the new pick; hits throw sparks in its colors |
| Biome change (built) | Banner with the biome's name in its color, its depth and one line about it; a short sting in its own key; the ambience changes (birds near the surface, drips in Stone, a gust of dry wind in the Fossil Beds, crystal chimes in the Caves) |
| Biome signatures | Topsoil: sun shafts and pollen. Stone: cold light, water glints. Fossil Beds: dust motes, amber glow. Crystal Caves: colored crystal lights with shadows, shimmer. Magma: heat haze, flickering lava light, rising embers. Ruins: torch flicker, runes pulsing in sequence, spores. Core: light pulsing like a heartbeat, ripple distortion. Built in milestone 5: pollen, cold motes and drips from ceilings in Stone, dust motes in the Fossil Beds, crystal lights with shadows and sparkling motes in the Caves. Built in milestone 6: all of the Magma's, Ruins' and Core's (below) |
| Lava (built) | Self-lit sprites over open cells, four frames of wavy melt rolling sideways with drifting crust, a white-hot rim where it meets the air; a flickering light per pool (the two nearest the middle cast shadows), a glow, heat haze over it, embers; steam when it sets or something lands in it. A pocket bursts with molten drops, steam, a hot flash, a gush |
| Heat (built) | A thermometer beside the pointer, orange to red; overheating: red sparks and steam at the pick, "Too hot!", a sizzle and a falling whistle, a blinking "!"; a click while too hot hisses; cooled: a bright ping |
| Basalt Cap (built) | Steam and embers from the plate where it is open, haze along it; a seep throws molten drops |
| Ruins (built) | Wall torches (three flame frames, a warm flickering light) on opened masonry; exposed rune stones pulse green one after another; relic chests glint gold. A keystone breaks: dust along the arch, its stones break ring by ring, a crack and a cascade of stone, "The arch gives way". A rune stone: a green ring of sparks, a light, a ripple, an old chime, a banner with the tablet. A relic: a legendary beam, coins, cores, a royal fanfare. A rune lock: green ring and chips, "Rune lock broken: 3 left"; the last: a flash, a big ring, "THE SEAL IS BROKEN" |
| Core (built) | Glowing veins (baked emissive); a heartbeat: two low thumps, a slight warming of the grade and a soft ripple from the bottom of the view; rock growing back: pink motes drawn into the cell, a glow, a soft crunch. The Bedrock's phase change: a ring through the plate, a flash in its color, a horn, a banner with its new rule; segments on its boss bar |
| Workshop abilities (built) | Flare: sparks as it is struck, a red-pink light with shadows while it burns, sparks off its head. Pillar charge: a small blast on the prop. Seismic Hammer: a full shake, a flash, chromatic split, two wide shock rings, dust across the view, a deep boom and 100 ms hit-stop. Auto-Mortar: a hollow thunk and the dynamite's usual. Rubble Chute: grit at the bottom of the shaft, a rattle. Aiming a flare: the ring of its counted light where it will land; a pillar charge: the tile it will blow, outlined, with what it holds |
| Sight aids (built) | Ore Scanner: a small diamond in the ore's color on every unreached ore tile in view; Seam Finder: a faint amber line through unreached seams; Stress Lens: numbers on every keystone in the stress view and the magnitude at the pointer |
| Museum (built) | A piece from a cache, geode, crystal, lava pocket or star diamond: a warm column of light, sparkles rising, a bell, a banner with the piece and the set's progress. A whole set: a fountain of gold and white sparks, a tall beam, a ring, a small flash and 80 ms hit-stop, a fanfare on a long chord, "SET COMPLETE" with the bonus. On the surface the museum's door glows once there is a piece, and a niche of its frieze lights for every whole set |
| Contracts (built) | The HUD lists them under the cage with an icon and a thin bar each; a new one: a quiet tick of paper. Done: a stamp and the till, coins out of the tracker, its line reads "Done! $x" in gold for two seconds. A buff: a rising sweep and a banner (a falling one when it ends); its seconds count down in the HUD |
| Achievement (built) | A toast slides in at the bottom right over the play area: a trophy that flashes, "Achievement", the name, what its trophy adds; two bright bells. More than three at once (an old save catching up) make one toast |
| Golden Vein (built) | A shimmer of rising notes and a banner with the time it lasts; a seam of gold drawn flat over each tile (three patterns), glowing in a slow pulse, with a warm light and glints rising off it; its seconds count down in the HUD. A golden tile broken in time: a gold burst, coins, a flash, a chime, "GOLD! $x", 40 ms hit-stop |
| Gem Rain, Tremor (built) | Gem Rain: a cascade of high notes and a banner; gems fall across the shaft. Tremor: a long low rumble, a hard shake, dust all over the view, a banner; damaged tiles crumble |
| Lost Cart (built) | A riveted cart heaped with glinting ore (two wheel frames, a rattle on the joints) with its own small lamp, rolling along a floor with a clatter; caught: wood and iron splinters, sparks, dust, a crash, "Got it!" and its chest; gone: its rattle fades, "The cart rolled away" |
| The Heart (built) | A terrain material: large lobes of dark red rock, some seams glowing like veins (baked emissive), the rest dark creases. A pink light inside it swells on every beat and casts shadows through the chamber; the view's heartbeat (thumps, warm grade, ripple) follows the Heart's own beat. Its chamber opening: a low horn and the beat, a banner, a shake. A blow: chips of its rock, pink sparks, a flush of its light, a deep wet thump, the damage summed like a slab's. Its boss bar: pink, the white chip, a pulse on every beat |
| The Heart breaks (built) | 300 ms hit-stop, a full white-out, a strong chromatic split, three shock rings, a fountain of its rock and of pink and white light, three beams, a light that fills the chamber and fades over 2.5 s; a crack through the world, a long falling tone and a chord rising out of it; a banner and the payout; 3 s later the credits |
| Credits (built) | The screen darkens; lines rise slowly over it (the title in the display face, the last line in the Abyss's color), fading in and out at the edges; soft chords; "Click to go on" |
| The Abyss (built) | Core rock in cold blue with sparse veins of cyan light (only where a slow noise lets them run), its own color script blended in over twenty rows, its name in the HUD in its color, a band of its own at the bottom of the depth gauge |
| Tectonic Shift (built) | Confirmed: the ground heaves for 1.6 s, harder and harder, dust falling all over the view, a swelling rumble; then a flash and the cards. Taken: a white-out, a shock ring through the new world, stone on stone and a chime, a sweep into a bright chord, "Tectonic Shift n" in the core's pink |
| Shift cards (built) | Dealt one after another over the darkened screen, stone tablets framed in the core's pink: "SHIFT CARD", the icon in a slot, the name, what it gives in green and what it costs in red, "Taken 2x" for a card already held; a card lifts under the pointer; no click in the first 0.6 s |
| Tectonic Tree (built) | A constellation over the dimmed play area: links in each branch's color once taken, nodes in slots (brass when owned, a pulsing glow in the branch's color when they can be taken, dark when out of reach), keystones larger with a gold edge, the price under the nodes within reach; taken: the node flashes white, a rising ping (a chord for a keystone) |
| Slab fragment, Breaker (built) | Plate Tectonics: pink core sparks, a beam and a light, "+1 Plate Core: a slab fragment". Breaker: the Seismic Hammer's whole show and "Breaker!" |
| Welcome back (built) | A panel over the darkened screen: the time away, the amount in the display face with a coin, what share of the income it was; coins and a warm chord on Collect, then the counter rolls up |
| UI | Shine sweep on affordable buttons, glow on rare frames, sliding panels, dissolving transitions. As built: the interface has two layers; the perk cards, the achievement toast and the tooltip are drawn over the floating numbers and banners. Milestone 9: every price that can be paid catches a slanted shine about every three seconds (each at its own time); a dock page slides up into place when its tab opens; rare frames glow (the perk cards). Dissolving transitions wait for the game shell |
| Numbers by size (built, milestone 9) | Cash numbers are drawn by how they compare with a usual sale: a trickle small and quick, a usual one bold, a big one in the display face, a huge one (2.5x the usual or more, and the first sale of a run) drops in white on a dark plate, stays longer and punches the cash counter. "Zoom punches" are these: the world never zooms (section 2) |
| Screen shake (milestone 9) | Only rock coming down shakes the view: a cave-in landing, a quake, an arch, a blast, the Seismic Hammer. At most 2.5 art pixels at Full, the square of the shake's strength, mostly vertical; Half is the default. The seismograph's needle swings on its own (the ground moving without the view moving) |
| Factory (built, milestone 9) | A tower of rooms in cross-section beside the headframe, lit like everything else. The Smelter: ore rides an inclined conveyor from the headframe and fills the hopper (its fill shows), the furnace's fire flickers in three frames (dimmer while it waits), a warm light; a pour lights the molds and throws sparks, with a hiss and a clink, and "+1 ingot"; ingots pile up on a pallet. The Forge's power hammer lifts slowly and drops (sparks off the glowing bar, a distant clank), its hearth's coals flicker; the Drone Bay's pad lights chase; the Assembly Line's belt runs with parts and two robot arms; the Refinery's press stamps and its gauge glows. A smokestack up the side smokes (steadily while the furnace works), the roof's beacon blinks red. Scaffolding stands where the next floor can go up. A new floor: dust along its deck, weld sparks, a warm flash, rivets and a rising chord, a banner with what it does |
| Drones (built, milestone 9) | Small quadcopters (two rotor frames, an amber stripe) with a cold lamp that lights where they work; they bob while hovering and shake while drilling; each strike throws grit and cold sparks with a thin buzz (one in nine ticks at most) |
| The swarm (update 1) | Each job has its own stripe and tool (Miner amber with a bit, Sapper red with a chisel, Hauler green with a hook, Breaker steel-blue with a ram on a wider hull). A Sapper's strike adds a spit of red sparks and a warm glint, with a dry, lower click; a Breaker's ram a dull flash and steel chips, with a muffled thud (the slab's own hit effect and sound come with it); a Hauler sending gems off, green and gold motes rising and a soft two-note pluck (one in twelve ticks at most) |
| Guided start (built, milestone 9) | The tutorial's plate with "n/7"; arrows in the world (into the shaft's floor, at the nearest ore) and at interface controls (the Shop tab, Pick Power's price, the Factory tab, the Smelter's price), bobbing toward them; the factory's prompt shows the factory's icon instead of a number |

### Falling rock without re-baking (milestone 3)

Baking terrain costs about a quarter of a millisecond per tile on the
development machine, far too much to do for hundreds of moving tiles. A
cave-in therefore never bakes anything while it moves:

1. **Trembling:** the affected tiles are drawn a second time, from the
   terrain texture itself, shifted by a pixel, on top of the terrain.
2. **Falling:** when a tile lets go, the view remembers where its picture
   is on the terrain texture (cell and a per-row "stamp"). The row is marked
   *stale* instead of re-baked. Each frame the piece is drawn from that old
   picture at the body's position. A square of back wall covers the place
   it left.
3. **Landing:** a piece that stays as rubble keeps being drawn from its old
   picture, at rest, until its row is re-baked.
4. **Catching up:** stale rows are re-baked two per frame, strictly from
   the bottom up, and never past a row that a body in the air is still
   drawn from. Because rock only falls down, every picture a lower row needs
   is in a row above it, so this order never destroys a picture in use.

The visible result: the mass comes down intact and crumbles into rubble a
moment later, bottom row first. If a picture is not available (the row was
off screen and never baked, or scrolled back in and was baked fresh), a
plain block of the material is drawn instead.

The light map is not recomputed while bodies are in the air.

## 7. Quality and performance

Rendering at about 640x360 keeps even heavy per-pixel work cheap. Targets:
60 fps on integrated graphics and Steam Deck at Medium, 144 fps on a mid
desktop GPU at High, at any output resolution (the output scale only affects
the final blit).

| Setting | Low | Medium | High | Ultra |
| --- | --- | --- | --- | --- |
| Shadowed lights | 0 | 4 | 8 | 12 |
| Normal-mapped light | yes | yes | yes | yes |
| Bloom levels | 2 | 3 | 4 | 5 |
| Distortion | off | on | on | on |
| Dust field | particles | particles | fluid | fluid, finer |
| GPU particles | 5k | 15k | 40k | 80k |
| Point lights per frame (milestone 9) | 48 | 64 | 96 | 128 |
| Light shafts | off | on | on | on |

The level is chosen automatically from measured frame time on first start
and can be changed in settings. Low must still look good, not broken.

As built (milestone 10), the settings' Graphics page holds the level, the
pixel size (Auto or 2x-6x; a size that would leave the view under 640 wide
or 300 high is refused), smooth or banded light, the pixel-grid or soft
glow, screen shake (0-100 %, Half by default), flashes (0-100 %: the white
flashes and the chromatic split, 70 % by default), distortion on or off
(heat haze, shock rings, ripples; off at Low anyway) and fullscreen. It
also shows the view's size, the level in use and the frame time, for
measuring on real hardware.

Under the title the interface is hidden and the shaft stands in the middle
of the screen; the terrain is then baked across the whole width (the outer
columns the chunks always had are the ground beside the shaft) and narrows
back once the shaft has slid back between the panels. Nothing else of the
frame changes.

## 8. Robustness

- WebGL2 is required. Without it the game shows a plain explanation page
  instead of failing silently.
- Optional extensions (half-float targets, float filtering) have fallbacks.
  The smoke test runs the game with the float-target extensions taken away
  (8-bit targets, no errors) and with WebGL2 taken away (the explanation).
- All shaders compile at boot behind a loading bar; a failure reports which
  one and falls back to a reduced pipeline.
- Context loss is handled: every GPU resource is rebuilt from CPU-side
  sources, which is cheap because all art is generated in code.
- No reliance on driver-specific behavior; shaders are checked in ANGLE
  (Windows), Metal (macOS) and Mesa (Linux / Steam Deck) before release.

## 9. Tooling

- `/art` gallery: every material and sprite with its channels (color,
  normal, emissive, occluder), lit by a movable test light.
- `/fx` lab: a button for every effect that exists, quality and style
  switches and a frame-time readout.
- `npm run art:png`, `npm run shot`: headless renders for review.
- F3 overlay: fps, frame time, quality, draw calls. F4 cycles through the
  render targets (albedo, normal, emissive, light, bloom). Milestone 9
  added the last five seconds' frame times (mean, p95, worst), the GPU's
  time per frame where the browser offers a timer
  (`EXT_disjoint_timer_query_webgl2`, `engine/gl/timer.ts`; desktop
  Chrome and Edge do, most others do not) and the lights drawn.
- `?bench` (milestone 9): a 30-second stress scene on a seeded, unsaved
  run: a ragged pit, every machine and five drones, dynamite every second,
  a block of rock brought down every five seconds, a crit-heavy pick. It
  records every frame after a 3 s warm-up and shows the mean, median, p95,
  p99 and worst frame (and the GPU's, where it can), peak quads and lights,
  and logs the same as JSON. Combine with `?q=`. This is how the owner
  measures the targets of section 7 on real hardware; the headless
  software renderer here says nothing about speed.
- `node scripts/audiocheck.cjs` (milestone 9): renders the music of every
  biome (quiet and busy) and a pile-up of effects offline through the
  game's own mix and reports peak and loudness; full scale fails it.
- Shaders live in `render/shaders.ts` as strings; Vite reloads the page when
  they change.
- Not built yet: a fixed clock for reproducible captures, golden-image
  comparison.
