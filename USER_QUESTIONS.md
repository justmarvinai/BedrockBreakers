# Questions for you (v2)

Rewritten after your feedback on the prototype. Every question has a
**recommended default**; if you answer nothing, I build the default. Short
answers are fine: "Q1 A, Q3 B, rest default".

Only the first block is needed before I start the next milestone.

---

## Settled by your feedback (no answer needed)

- The fixed 32-color palette is gone. Color is free, organised into ramps.
- The game fills any desktop window (720p to 4K, ultrawide) with sharp pixels.
- The art target is "paid Steam game", not "retro web game".
- Scope grows to a full release: about 2 hours for a first run, far more with
  prestige, dozens of upgrade lines, many reward systems.
- The game gets a unique mechanic.

How each of these is planned: `docs/GDD.md`, `docs/ART_GUIDE.md`,
`docs/CONTENT.md`, `ROADMAP.md`.

---

## Needed before milestone 1 (the look) and milestone 3 (the twist)

### Q1. The unique twist: cave-ins

Rock needs support from below. Tunnel under it and knock out the last pillar,
and the whole mass falls, shatters into loot, damages what it lands on and
charges a seismograph that can trigger a quake. Slab bosses take triple
damage from a roof dropped on them. Drills and moles cut blocks loose on
their own, so it also works while idle. Details: GDD sections 1 and 5.

- **A (default):** yes, build the game around this.
- **B:** a lighter version: no falling rock, only chain reactions (cracks
  that jump from tile to tile). Cheaper to build, much less distinctive.
- **C:** you have a different twist in mind. Tell me and I will plan it.

It gets its own play-test (milestone 3) before any content depends on it.

### Q2. Where the art comes from

- **A (default):** I produce it in code: procedural terrain, autotiled edges,
  authored sprites, real lighting and glow. You judge it on the milestone 1
  slice, and nothing else is built until you approve the look.
- **B:** you plan to bring a pixel artist or a licensed asset pack. Then I
  build the same pipeline with stand-in art and a PNG import path from day one.

Either way a PNG can replace any generated piece later without code changes.
I am confident this will be a big step up from the prototype; whether it
reaches the bar you have in mind is exactly what the slice is for.

### Q3. Shaft width

- **A (default):** 24 tiles of 16 px, always fully visible, no sideways
  panning. Cave-ins are about reading the whole structure, and this leaves a
  proper 208 px panel for the shop at 16:9.
- **B:** keep 32 tiles and pan sideways as in the prototype.

### Q4. Renderer

- **A (default):** stay on Canvas 2D. At the internal resolution we render,
  layered blending covers lighting, glow and thousands of particles.
- **B:** WebGL2 with shaders (heat haze, shockwave distortion, heavier
  effects). More up-front work; can be swapped in later if A runs out of room.

### Q5. Animation and characters

Your original brief said no animated characters.

- **A (default):** animated machinery, moles, critters and effects (a few
  frames each). No player character; the pointer is your pick.
- **B:** also a small miner who walks to where you dig and swings the pick.
- **C:** keep everything static as originally specified.

### Q6. Sound and music

- **A (default):** sound effects synthesised in code, plus generated ambient
  layers per biome. Volume sliders. Audio files can be dropped in later.
- **B:** you will supply music (and perhaps sounds); I build the mixer and
  placeholders.
- **C:** no audio for now.

### Q7. Which games should it feel close to?

Name up to three games whose look or feel you want this to sit near. It is
the fastest way to aim the color scripts, the UI and the effects.

- **Default if you name none:** the lit, layered underground look common to
  modern pixel-art mining games, with a clean UI in the same pixel style.

---

## Scope (answer when convenient)

### Q8. Length

- **Default:** first run to the Core in about 2 hours, credits after 6-8
  hours (4-6 prestiges), everything collected in 10-14 hours.

### Q9. Eleven milestones

The plan grew from 7 to 11 milestones (ROADMAP.md).

- **Default:** proceed in that order.
- Alternative: aim first at a polished **demo** (Topsoil and Stone, cave-ins,
  machines, the first two slabs): milestones 1-4 plus the slab system pulled
  forward. Useful if you want a Steam demo or festival build early.

### Q10. Name check

I have not searched for existing games called "BEDROCK Breakers", because
that would send your project name to an outside search service.

- **Default:** I leave it alone; you check Steam and trademarks yourself.
- Say "check the name" and I will search.

### Q11. Languages, controller

- **Default:** English at launch, all text in a string table so translation
  is possible. Mouse and keyboard; Steam Deck checked later via trackpad.

---

## Design defaults (speak up only to change one)

| Topic | Default |
| --- | --- |
| Scale | 1 tile = 1 m, 100 m per biome, 700 m to the bottom of the Core |
| What can be hit | Only tiles touching open space; dynamite reaches buried tiles |
| Digging | Click = one hit; hold = 6 hits/s (upgradeable) |
| Lift | Cage in a center shaft under a headframe; leaves when full or idle |
| Gems | Bounce and settle; magnet near the lift, pointer sweep elsewhere |
| Ores | Coal/Copper, Iron/Silver, Amber/Gold, Amethyst/Sapphire, Obsidian/Ruby, Jade/Sun Gold, Core Ore/Star Diamond |
| Drills | Under the lift, bore the center shaft |
| Moles | Tunnel sideways, later carry gems and sniff ore |
| Dynamite | Charges over time; right-click or Space throws at the pointer |
| Buying | Click, hold to repeat; x10 / x100 / MAX from a blueprint |
| Biome specials | Caches, geodes, fossils, darkness, heat, rune stones, regrowth |
| Slabs | One HP pool, boss bar, one special rule each, weak to impact |
| Levels and perks | XP from every tile; choose 1 of 3 perks per level (new) |
| Museum | 9 sets, 40 pieces, permanent bonuses, a building that grows |
| Prestige | Tectonic Shift at the Core; keeps museum, trophies, shards, tree |
| Shift cards | Choose 1 of 3 permanent world rules per prestige (new) |
| Offline | Cash only, 50 % of recent income, capped at 8 h |
| Saves | Three slots, autosave every 10 s, export / import |
| Costs | `base x 1.15^level` for every shop line |
