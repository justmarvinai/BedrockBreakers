# BEDROCK Breakers - instructions for coding agents

A pixel-art incremental digging game for desktop (Steam target): a mine shaft
in cross-section where **rock needs support** and undermining it causes
cave-ins. TypeScript + Vite + a custom WebGL2 renderer. Static site (Vercel
free tier now, an Electron wrapper for Steam later).

**The plan changed on 2026-11-30 (v2, then v2.1 with the owner's answers).**
Read `docs/DECISIONS.md` first: it lists which original rules were replaced
and why.

## The first rule

**Never start coding without the owner explicitly saying so.** Planning,
questions and documentation may be updated at any time. Implementing a
milestone, or any part of one, waits for an explicit go-ahead. One-off
environment checks outside the repository are fine; changes to `src/`,
`tests/` or `scripts/` are not.

| If you are about to... | Read |
| --- | --- |
| do anything | `docs/DECISIONS.md`, `ROADMAP.md` |
| add or change a feature | `docs/GDD.md`, `docs/CONTENT.md` |
| touch code structure | `docs/ARCHITECTURE.md` |
| touch rendering, shaders or effects | `docs/RENDERING.md` |
| touch anything visual | `docs/ART_GUIDE.md` |
| touch any number | `docs/BALANCE.md` |
| make a design decision | `USER_QUESTIONS.md` (the owner's answers win over defaults) |
| judge "is this done" | `docs/RELEASE_CHECKLIST.md` |

## State of the code

Milestones 1 (the look), 2 (the core loop), 3 (cave-ins), 4 (shop and
machines), 5 (biomes I and slabs), 6 (biomes II), 7 (meta), 8 (the
Tectonic Shift), 9 (juice and audio, with the factory and the guided start
the owner asked for), 10 (the game shell) and 11 (balance and content
tuning) are built: every milestone of the roadmap. After them, update 1
(the owner's requests: the dock can be hidden, and the swarm of drones with
jobs and the Automation blueprints) is built and waiting for the owner's
play-test; the twist gate after milestone 3 was treated as passed (see
DECISIONS.md). Nothing more may be built before the owner says so.

- The rules live in `game/sim.ts`: `sim.step(input)` advances one tick and
  leaves a list of events in `sim.events`. `app/session.ts` turns the mouse
  into a `SimInput`, reacts to the events (effects, sound, interface) and
  draws. Nothing outside `game/` changes game state except through
  `SimInput` (and the debug pages).
- What exists: ore in veins, gems, the lift, selling, depth flags, one save
  slot with autosave, the string table; support and cave-ins
  (`game/support.ts`, `game/collapse.ts`), rubble, chains, the seismograph
  and Quake, soft seams, a four-prompt tutorial; all 45 shop lines in nine
  groups (39 offered) with milestone extras and bulk buying; crits,
  splinters, luck; the drill rig and Overdrive (`game/drill.ts`), moles
  that cut galleries and set cave-ins off (`game/moles.ts`), dynamite
  (`game/dynamite.ts`); the dock tabs Shop, Workshop, Crew, Journal and
  the gear; an ability bar (keys 1 and 2); slabs with four rules
  (`game/slabs.ts`), Plate Cores and seven pick tiers (`game/workshop.ts`),
  finds in four rarities (`game/finds.ts`, art in `art/finds.ts`): caches,
  geodes, fossils, crystal clusters; the Fossil Beds and the Crystal Caves
  with their own rock, ores and light; biome banners and ambience. From
  milestone 6: the Magma (the pick's heat in `game/heat.ts`, molten lava
  in `game/lava.ts`, lava pockets, the venting Basalt Cap), the Ruins
  (rooms and arches from `worldgen.ruinAt`, keystones, rune stones, relic
  chests, the Sealed Floor's rune locks), the Core (regrowing rock, The
  Bedrock's five phases); four collection sets; Plate Cores from deep
  cave-ins and relics; 23 Workshop blueprints in four groups, abilities on
  keys 3-5; `view/deep.ts` draws lava, flares, torches, rune light, the
  heartbeat and the Ore Scanner / Seam Finder overlays.
- Cave-ins in one paragraph: rock is held up only by rock that connects it
  to the ground below the deepest dug row, or by rubble directly under it.
  Unsupported rock trembles 0.5 s, then leaves the grid and falls as bodies
  (`collapse.bodies`); a landing body hits what is below, then shatters or
  becomes a rubble tile. The view never re-bakes terrain for this: it draws
  the baked pixels of each piece where the piece is (`view/debris.ts`) and
  the affected rows are re-baked afterwards, bottom-up.
- Machines in one paragraph: each is a module the simulation owns and
  hosts (`DrillHost`, `CrewHost`); every tile they break goes through
  `Sim.hitTile`, so ore, splinters and cave-ins work the same for all of
  them. Upgrades become numbers in `Sim.recompute()`, and milestone extras
  become ids in `sim.extras` (ask `extras.has(...)`, never a level).
  `view/machines.ts` draws them.
- Slabs in one paragraph: the last three rows of a biome are slab tiles
  that never take damage of their own. Every hit on one (pick, fall,
  blast, machine) goes through `Sim.slabHit` into the slab's pool
  (`Slabs.hit`), changed by the cause and the slab's rule. Slabs are rigid
  ground for the support solver, and `world.lockedBelow` refuses damage
  below the first whole slab. At 0 HP `Sim.breakSlab` opens the plate
  under the shaft, turns the rest to rubble, pays and drops a chest. The
  Mirror Plate asks `Sim.litAt`, which knows the game's own lights (radii
  in `balance.ts`); the view draws the same lights.
- Deep biomes in one paragraph: lava is a layer over open cells
  (`lava.cells`), never a tile, so support and light ignore it; it sets
  into slag, except in the lift's columns. Heat is the pick's only and
  blocks swings in `Sim.dig` while overheated. Breaking a keystone queues
  the arch stones joined to it (`Sim.archFall`); a broken rune lock is
  replaced by plate (`Sim.lockBroken`), and `Slabs.locksLeft` keeps a
  sealed plate at zero damage. `Slabs.rule(b)` is the rule in force (The
  Bedrock's changes with its phase); ask it, not `SLAB_DEFS[b].rule`.
  Core regrowth runs once a second (`Sim.regrow`) and never touches the
  lift's columns, the drill or anything standing in a cell.
- Meta in one paragraph (milestone 7): every broken tile gives XP
  (`Perks.addXp`); `Sim.step` levels up at most once a minute
  (`Perks.levelUp`) and deals three perk cards, taken through
  `SimInput.perk`; the interface draws them on its top layer. Perk points,
  set bonuses (`game/museum.ts`), trophies (`game/achievements.ts`) and
  contract buffs all become numbers in `Sim.recompute`. Contracts
  (`game/contracts.ts`) pay a share of `Sim.incomeRate`; random events
  (`game/events.ts`) are state the view draws (`view/meta.ts`). Meta rolls
  use `metaRng`, never the dig's `rng`. The museum on the surface is part
  of the backdrop (`view/backdrop.ts`).
- Prestige in one paragraph (milestone 8): a `Legacy` (`game/prestige.ts`)
  outlives the runs: shards, the tree (`game/tree.ts`), the cards, the
  museum and achievements (`Sim.collection` / `Sim.achievements` are
  getters onto it), whether the Heart is broken, records of all runs. A
  Shift (`game/shift.ts`) is a new `Sim(seed, undefined, legacy)` after
  `beginRun`; the session swaps it in (`Session.adopt`). Tree nodes and
  cards are numbers in `Sim.recompute`; what changes how the world is made
  is in `WorldRules`, which the world and the save keep. The world is 1300
  rows: under The Bedrock the Heart's chamber (`game/heart.ts`: a pooled,
  anchored boss that heals on its beat; `Slabs.floor` locks the ground
  under it), then the Abyss from 712 m. Offline progress
  (`game/offline.ts`) is applied by boot, which knows the clock. The
  session pauses the run for the Shift's heave and cards, the welcome-back
  panel and the credits.
- The factory in one paragraph (milestone 9): `game/factory.ts` holds
  five floors bought with ingots (the Smelter's first level with cash);
  every gem the cage catches adds its biome's number to `Sim.cargoUnits`,
  and a sale hands the sold share to the Smelter's hopper (`feedSmelter`),
  which melts into ingots in `Factory.update`. Floors are numbers in
  `Sim.recompute` (after everything else). Drones (`game/drones.ts`) hit
  through `Sim.droneHit` like the rig through `drillHit`; what they free
  is tagged for the cage. The tower and drones are drawn by
  `view/factory.ts` (art in `art/factory.ts`); the camera's `sky` lets the
  view rise to the tower's top.
- The rig (milestone 9) bores its own lane, the two columns right of the
  lift's, and reams the lift's columns down to its row (`Drill.ream`);
  Bit Width widens the lane away from the lift. The camera only moves when
  the player moves it (and `reveal` keeps the pick in view at the bottom
  edge); screen shake comes only from rock coming down (`Fx.shake`; the
  seismograph's needle is `groundShake`).
- The guided start (`ui/tutorial.ts`) reads the Sim and never steers it;
  its progress is `Sim.onboarding` (saved). It points at world cells and
  at interface controls by their `ui.rects` ids.
- Audio (milestone 9): effects, music and ambience buses meet in a master
  gain, a limiter and a soft clipper (`engine/audio.ts`); music is
  `engine/music.ts`, driven by `Session.musicTick` (the biome in view, how
  busy the mine is).
- The shell in one paragraph (milestone 10): `ui/menus.ts` is a stack of
  screens (title, slots, pause, settings) built after the interface into
  the same `ui.rects`; while one is open the interface and the mine get no
  input, and `Menus.pauses` says whether the run waits. Boot opens the
  slot played last (`save.lastSlot`) under the title; slots are keys of
  their own with a backup each. Settings are the player's
  (`app/settings.ts`, key `bedrock-breakers/settings`), apart from the
  slots; URL options go through `Session.forThisVisit` and are never
  stored. Key bindings map `ActionId`s to key codes: ask
  `pressedKey` / `heldKey`, and name keys in text with `keyName`.
  `platform/host.ts` is the only thing that touches fullscreen, files,
  quitting, achievements and presence.
- Balance in one paragraph (milestone 11): every number is in
  `game/balance.ts`, and `npm run sim` (`scripts/sim.cjs`,
  `scripts/sim/*`) plays the game headless with scripted players and
  writes `artifacts/sim/report.md` against the targets of BALANCE.md. The
  machines and falling rock hit with shares of the pick's damage a second
  (`pickDps`, computed at the end of `Sim.recompute`); pick tiers are x2;
  a biome's hardness step comes in over its first rows (`hardnessAt`).
  The runs after a Shift are shaped by Core Shards, the tree's values and
  trophies (+3 % each); the Heart is 12 x The Bedrock's pool. Change a
  number, then run the simulator on eight seeds before believing it.
- Update 1 in one paragraph: `computeLayout(w, h, hidden)` slides the
  dock off the right edge (Tab, the `dock:handle`; `settings.dockHidden`)
  and the play area takes its place. The Drone Bay makes up to 13 drones,
  each with a role (`game/drones.ts`): Miners dig, Sappers strike the
  keystone that holds the most (`Sim.sapperTarget`), Haulers send loose
  gems to the cage (`Sim.strayGem`, `Sim.haul`), Breakers strike the slab
  the dig has reached (`Sim.breakerTargets`, `Sim.droneBreak`); the player
  sets the jobs through `SimInput.droneJob`. The Workshop's Automation
  group holds the Auto-Buyer, the Perk Picker, the Pick Smith and the
  Factory Foreman.
- Not yet: measured performance on real hardware (the owner's, with
  `?bench`); keys for the dock (U4); a person's own times for the first
  run and the second (the simulator's person is a model).
- Developer keys exist only with `?debug` (`J` digs down to the next slab,
  stops at the Heart's chamber, then goes 100 m at a time). `?seed=N` and
  `?fresh` runs are not saved and skip the title; the smoke test relies on
  that. `?play` skips the title, `?title` forces it (for screenshots).
- Open boxes are listed in `ROADMAP.md`.

## Non-negotiable rules (v2)

Tech

- TypeScript, Vite, **a custom WebGL2 renderer. No game engine, no runtime
  dependencies.** Canvas 2D is used only to bake generated art on the CPU and
  for the DOM parts of debug pages.
- Only `src/engine/gl/` calls the WebGL API. Everything else goes through it.
- WebGL2 is required; optional extensions need fallbacks; context loss must
  be survivable; all shaders compile at boot.
- Static `dist/` with relative asset paths (`base: './'`). No server code, no
  network requests, no CDN assets. Must stay wrappable in Electron.
- **Resolution-adaptive:** whole-number pixel scale chosen from the window,
  internal resolution fills the window (about 640x360 art pixels at 16:9).
  Never letterbox.
- **It stays pixel art on the GPU** (RENDERING.md section 2): the world is
  rendered at art resolution and upscaled by a whole number with nearest
  sampling; effects are computed per art pixel; no bilinear sampling of art,
  no free rotation, no non-integer scaling, no camera zoom, no mixed pixel
  densities. Only the camera moves in finer steps.
- Fixed-timestep simulation (60 Hz), interpolated rendering. `game/` logic
  never touches the DOM, GPU, audio or wall clock (offline progress excepted)
  and is driven through `sim.step()`.
- Every effect respects the quality tiers (Low to Ultra); Low must still
  look good. Frame times are measured on real hardware, never in the
  headless software renderer.

Art

- Art is defined in code and reviewed on a rendered gallery: procedural
  materials, edge rules in the baker, authored sprites. (PNG overrides from
  `public/art/` are planned, not built.)
- Every piece provides four channels: color, height (becomes the normal
  map), emissive, occluder. **Do not paint directional light into color**;
  the renderer lights the scene. Emissive is a budget: loot, danger and
  interactive things glow, plain rock does not.
- Colors come from `src/art/ramps.ts` (hue-shifted ramps, biome color
  scripts) or from literals inside `src/art/`. A test fails if a color
  literal appears in any other folder except `src/debug/`.
- 16x16 tiles. Terrain comes from materials + autotiling, not one-off tiles.
- Animation is allowed for machines, helpers, critters, liquids, effects.
  No player character (decided).
- **After any art or effect change:** render the gallery (`npm run art:png`)
  and game shots of the affected thing at 1920x1080 (`npm run shot`), look at
  them, fix what reads poorly, repeat.
- The bar is "would this pass as a paid game on Steam", not "does it work".

Design

- Cave-ins are the identity of the game. New systems should interact with
  support, falling or impact where it makes sense.
- Every shop cost is `base x 1.15^level`.
- Every feature ships with its feedback (effect + sound), taken from the
  effect catalog in RENDERING.md. Juice is not a later pass.
- All content is data with stable string ids; all player-facing text goes
  through the string table.

Process

- **No coding without the owner's explicit go-ahead** (see "The first rule").
- **Work in milestones (`ROADMAP.md`) and stop after each one** so the owner
  can play-test. Do not start the next milestone unprompted.
- Two gates: the look (after milestone 1) and the twist (after milestone 3).
  Do not build content past a gate that has not been approved.
- When something is ambiguous, take the recommended default, record the
  question in `USER_QUESTIONS.md`, and keep going. The owner's standing rule:
  any question left unanswered takes the recommended default.
- Record direction-level decisions in `docs/DECISIONS.md`.

## Commands

```bash
npm install            # once
npm run dev            # dev server
npm run typecheck      # tsc --noEmit
npm test               # vitest unit tests
npm run build          # typecheck + production bundle in dist/
npm run smoke          # real-input end-to-end test (headless Chromium)
npm run verify         # tests + build + smoke test on the production bundle
npm run art:png        # render the /art gallery to artifacts/art.png
npm run audio:check    # render the music and an effects pile-up offline; fails at full scale
npm run sim            # headless balance runs (8 seeds, player and bot); report in artifacts/sim/
npm run sim -- --first --seeds 1-4 --profiles player   # a quick look at the first run
npm run shot -- --out artifacts/x.png --w 1920 --h 1080 --route "/?q=high&seed=7" --dig 30 --tile 12,28
```

`smoke`, `art:png` and `shot` use a globally installed Playwright (resolved
through `NODE_PATH`). It is deliberately not a project dependency. Do not add
it to `package.json`. The page exposes `window.__bb` for scripts.

`scripts/shot.cjs` options: `--route`, `--out`, `--full`, `--w`, `--h`,
`--dpr`, `--eval "<js>"`, `--dig <rows>`, `--tile c,r`, `--mouse x,y`,
`--wait <ms>`. Pages: `/` game, `/art` gallery, `/fx` effects lab. Query
options: `?q=low|medium|high|ultra`, `?light=banded`, `?glow=soft`,
`?scale=N`, `?seed=N` (fixed world, not saved, no title), `?fresh` (ignore the save),
`?play` (skip the title), `?title` (show the title even then),
`?debug` (developer keys), `?bench` (a 30-second stress scene with
frame-time percentiles; for real hardware, combine with `?q=`).

To catch a moment in a screenshot, freeze the simulation from `--eval`:
`window.__bb.game.loop.hitStop(30)`, then set the state you want (for
example `game.sim.sinceSwing = 0.05` for a pick frame). The interface is
built in `update()`: to freeze it at a chosen tick, set `game.ticks`, call
`game.update()` once, then the hit-stop.

Headless Chromium here renders WebGL2 through a software GPU without any
flags (multiple render targets, half-float targets and float filtering were
verified). It is correct but slow: use it for screenshots and tests, never
for performance numbers.

## Definition of done (every change)

1. `npm run verify` passes.
2. New logic has unit tests (logic modules stay importable without a DOM).
3. Visual change? Gallery, the affected effects and full-screen shots were
   rendered and looked at. No WebGL errors or warnings in the console.
4. New core interaction? The smoke test covers it.
5. Docs match the code: `CHANGELOG.md`, `ROADMAP.md` checkboxes,
   `docs/CONTENT.md` for content, `docs/BALANCE.md` for numbers,
   `docs/GDD.md` for behavior, `docs/RENDERING.md` for passes and effects,
   `docs/PLAYTEST.md` at the end of a milestone.

## Conventions

- Strict TypeScript, `verbatimModuleSyntax` (use `import type`), no `any`.
- Plain objects and small classes; no frameworks, no decorators.
- Tile ids are numbers in `Tile` (`as const` object, not a TS enum).
- Comments say why, or state a rule; they do not narrate the code.
- 2-space indent, single quotes, semicolons, about 120 columns.
- Commit messages: imperative, one topic per commit.

## Things that have already bitten

- `World.maxHpAt` / `tileDef` on a dug cell: air has a definition with 0 HP;
  do not divide by `maxHpAt` without checking the cell is solid.
- Input edges are latched per tick. Two presses of the same key inside one
  tick count once; tests must wait a few ticks between key presses.
- Float thirds: `crackStage` subtracts an epsilon so 1/3 lost HP is stage 1.
- Sparse dithering or scattered contrast pixels over a texture read as noise.
- A sprite that shares a color with its background disappears; preview every
  sprite on its real backgrounds.
- A cursor that covers its target hides the feedback the player needs.
- Do not claim a time or a feel you have not measured or looked at.
- WebGPU is only exposed on secure origins (https or localhost); a probe on a
  blank page reports it missing even when it is available.
- Row 0 of every offscreen image is texture v = 0. Only passes that draw to
  the canvas flip (`uFlipY`). Do not "fix" a pass by flipping it locally.
- The world pass has no blending: a sprite replaces all three G-buffer
  channels, including the occluder bit. Overlays on rock must use aux mode 2
  (flat + occluder), or light will leak through them.
- Too dark is the default failure of a lit cave. Dug-out space carries a
  work light and unexplored rock a dim ambient on purpose; check any light
  change at the surface, at 30 m and at 120 m.
- Terrain materials: cell noise with visible outlines everywhere reads as
  cobblestone. Soil gets its form from height, not from drawn cell borders.
  The back wall must use a different texture scale from the rock in front.
- A partial terrain re-bake must equal the same pixels of a full bake
  (there is a test). Anything that looks at neighbors needs the 1 px border.
- The headless software GPU takes 100+ ms per frame at High. Use `?q=low`
  in tests, `?q=high` for review shots, and never read timings there.
- Sprites in dug-out space receive the work light plus every lamp near
  them, well over 1x. A sprite authored at its "final" brightness washes
  out to white there (the cage and its rope did). Author cave sprites dark
  and check them next to a lamp.
- Digging starts on a press edge: a bot or test that only holds `down`
  never digs. Send `pressed` once first.
- Game data must not contain colors or words. Ore colors live in
  `art/ore.ts` and are spread into `game/ores.ts`; names live in
  `ui/strings.ts` under the item's id. Two tests enforce this (color
  literals, glyph coverage).
- A glyph that is thickened for the bold face can close up into a blob
  (`+` did). Check new punctuation in bold on the gallery.
- Cash is a float: gem values are fractions of a tile's worth. Compare with
  a small epsilon and format with `formatCash(x + 1e-6)`, or $10 shows as $9.
- Shell heredocs that write files can be refused by the environment's
  safety check. Write files with the editor tools instead.
- Baking terrain is slow (measured here: about 0.25 ms per tile, 9 ms per
  row). Never bake for something that moves. Falling rock is drawn from the
  pixels the terrain texture already has; rows are marked stale and re-baked
  two per frame afterwards. If you add something that changes many tiles at
  once, go through `terrain.markStale`, not `dirtyTile`.
- The view learns about changed tiles from `world.changes`, not from
  events. Anything that changes a tile must go through `World.damage` or
  `World.setTile`, or it will not be redrawn.
- A shattered tile leaves a gap, and the tiles above it then fall further.
  If fall height is measured per tile, each shatter raises the next tile's
  chance and whole columns vanish. Height is the gap under the column, the
  same for every piece of one cave-in (`collapse.land`).
- Tile HP is rounded with a floor of 1. Scaling an existing tile's HP by
  multiplying it is wrong near the floor; recompute it (`setLooseScale`).
- Rubble carries only what stands directly on it. It does not hold rock
  beside it or below it. `support.onRubble` is the single place for that.
- The light map is not recomputed while bodies are in the air: the cells
  they left already count as open, and lighting them makes the falling mass
  flare up.
- Staging a cave-in for a screenshot: after editing tiles and
  `game.refresh()`, wait about a second so the terrain is baked once, then
  advance with `game.update()` and freeze with `game.loop.hitStop(60)`.
  Without the wait, falling pieces have no picture and show stand-in blocks.
- A mouse press only starts digging if the pointer is over the ground when
  the button goes down. Scripts must move first, then press.
- Removing the tile *below* a keystone drops the keystone too. When a test
  expects "N tiles fall", count what really hangs on the tile.
- Interface draw commands are closures that run later, every frame. They
  must capture values that do not change afterwards: a `y` that is moved
  down after the push draws everything at the final `y` (the shop's group
  bar vanished under the first row that way). Copy to a `const` first.
- Machines break tiles on their own. A test that proves "the click did not
  dig" by counting broken tiles fails once a rig or a mole is working; ask
  the pick instead (`sim.sinceSwing`).
- Buying many levels in a test can cross a milestone and change the rules:
  Pick Power 25 adds Spark Strike, which damages extra tiles with every hit.
- Anything of the form `base ^ n`, where the player can grow `n` without
  bound, runs away once machines feed it. The chain bonus and fall energy
  are capped for that reason (`CHAIN_MAX_LINKS`, `FALL_ROWS_MAX`).
- A running sound (the drill's grind) keeps playing when the page is hidden:
  the loop stops, WebAudio does not. `audio.pause()` is wired to visibility.
- The bottom center of the play area is shared by the ability bar, the hint
  line, the tutorial plate and the arrow to a cage below the view; they make
  room for each other (`ui.barRoom`, `cageBelow` in the HUD).
- The top center is shared too: cash, the boss bar, the shop note, banners,
  the shout and the arrow to a cage above the view. While the boss bar is
  up, the others move down (`ui.bossShown`, `BOSS_ROOM`). Banners queue: two
  in one tick (a depth flag and a new biome) used to hide each other.
- Anything that damages tiles must send slab tiles to `Sim.slabHit`
  (`World.damage` refuses them). A new damage source that calls
  `World.damage` directly does nothing to slabs, silently.
- Do not draw per-tile crack sprites on a slab: identical marks in every
  tile read as a grid. Its cracks are baked into the plate by level
  (`BakeSource.slabCrack`) and the session re-bakes its three rows when the
  level changes.
- Darkness comes from low work light and ambient, not from near-black
  albedo: a warm lantern on a blue-black wall shows nothing. Keep biome
  rock and walls bright enough to answer a light.
- A slab material must not have cracks or cell outlines of its own, or the
  fight's cracks get lost in it (the first Hardpan was cracked clay).
- Layout that depends on wrapped text has to wrap while building
  (`wrapText`), not in the draw closure, or what comes below cannot make
  room (the Workshop's intro ran into its header).
- A rule tied to light must not count the lantern at the pointer: the pick
  always strikes where it shines, so the rule would never bite.
- The lift caches its rest row on the assumption that its two columns only
  ever open. Anything that could fill them (slag, regrowing rock, the
  conveyor, the chute) has to skip the lift's columns.
- The Ruins' rooms are generated full of rubble. A count of rubble over
  the whole world (the smoke test had one) picks them up: count the rows
  you mean (`world.countLoose(r0, r1)`).
- Opening the whole row above a slab drops the mine onto it: every wall
  rests on that row. Open single cells to expose a plate in a test.
- A bot or test that keeps its target while the tile changes underneath
  it (a rune lock turning back into plate) hits the plate forever.
- Every new Plate Core source buys picks first and moves the whole pacing.
  Re-measure with the bots after touching cores or blueprint prices.
- Heat haze and shock rings are invisible in a still frame: check them in
  the render-target view (F4, "distortion").
- Never pass an endless blow on. Finisher set a hit's damage to infinity;
  Crackle and the Iron Pick share a hit with the tiles around it, and a
  slab beside a finished tile lost its whole pool at once. A finishing blow
  is the HP that is left.
- A cheap multiplier line with no cap is bought up as income soars (the
  bots had Field Notes and the Contract Board at x8). Cap it.
- A reward that comes often must not be a fixed number of tiles' worth: it
  is minutes of income at first and nothing later. Pay it in recent income
  (`Sim.incomeRate`).
- XP floods in when machines reach a new biome. Without `LEVEL_MIN_SECONDS`
  a player gets a pile of perk choices at once.
- Bots vary a lot by seed, and one run with a system switched off can come
  out faster than the full game. Measure a balance change on two seeds and
  against a baseline run of the same bot on the previous milestone's code
  (a scratch git worktree).
- Interface on the play area that must cover the floating numbers and
  banners (the perk cards, toasts) goes on the interface's top layer
  (`onTop`); the tooltip is drawn last of all.
- A level-up during a smoke-test step opens cards over the play area and
  swallows its clicks: the smoke test holds level-ups off
  (`perks.levelAt = Infinity`) outside its own step.
- A six-digit hex constant anywhere outside `src/art/` (a seed mix like
  `0x51f15e`) trips the color-literal test. Use eight digits.
- `Sim.recompute()` resets the derived stats: a test that sets `sim.power`
  by hand loses it at the next recompute (an achievement, a purchase). Use
  `cheatPower` for a pick of a given strength.
- Generated open space (the Heart's chamber) is not dug space: `deepestDug`
  follows digging only, and the save covers one row below the dig front.
  A scan for open cells must not count the chamber as dug
  (`World.decodeGrid`).
- A Heart broken in this run is not in the world's rules: the save marks
  it and `restore` turns `rules.heart` off, or the rows below the saved
  grid grow it back.
- A narrow shaft (Narrow Shaft card) puts casing (`Tile.Wall`) into the
  outer columns of the grid. Anything that walks a row to the wall (the
  moles' galleries, the slab break) has to stop at it or keep it.
- The session pauses the run (the Shift, the welcome-back panel, the
  credits): something that must happen every tick even then belongs in
  `Session.pausedTick` as well.
- An endless blow (`Infinity`, meant for keystones) is never the Heart's:
  `Heart.hit` ignores it, and keystone searches skip pooled tiles.
- The dev server serves the files as they are on disk. Editing `src/`
  while `npm run smoke` runs can hand a later step (a reload) a
  half-finished change; the smoke test then fails for no reason of its own.
- Vitest 5 does not print the console output of passing tests: a scratch
  bot has to write its numbers to a file.
- `batch.drawn` keeps counting until the F3 overlay resets it: count a
  frame's quads as the difference across the frame.
- A soft clipper whose tanh curve is scaled to reach the ceiling also
  raises quiet sound (its slope at zero is above one). Keep the curve
  linear below its knee and feed the shaper half the signal.
- The pick only strikes rock that is open on a side. A scripted cut must
  start at the open end and work outward.
- The rig's lane does not open the cage's way down; its reamer does
  (`Drill.ream`). Without it the cage stays behind while the rig goes
  down, and the idle loop stops paying.
- One seed is not a measurement. A change looked seven minutes slower to
  the Core on one seed; over eight seeds it was within 2 %. Compare
  pacing on eight seeds before believing a difference.
- The shop's prices are drawn by `priceButton`, not `button`: an effect
  for every price (the shine) has to go into both.
- A click in a script lands wherever the pointer is. The smoke test once
  clicked "nothing" on the dock and hit the gear that the previous step had
  left the pointer on: the pause menu stayed open and every later step ran
  on a paused game. Move the pointer to a known spot first.
- Settings changed by URL options must not be written back: `?q=high` used
  to end up in the stored settings with the next change of any setting.
  Apply them through `Session.forThisVisit`.
- A damaged save must be refused, never throw: one wrong number in a save
  threw while building the world and would have left a blank page at
  boot. `parseSave` checks the world's size; `restore` returns null for
  anything it cannot build (`tests/savefuzz.test.ts`).
- A world nobody started (no save at boot, or its slot just erased) is
  `Session.unsaved`: saving it on page hide would fill the slot again.
- Under the title the shaft is moved to the middle (`Session.titleX`) and
  the terrain is baked across the width: anything placed on screen from
  `layout.shaftX` instead of `camX` is off while the title is up.
- The menus and the interface share `ui.rects`, rebuilt every tick: an id
  that a menu also uses (`settings:...`, `slot:...`) must be unique across
  both.
- Under any menu the interface gets `MUTED` input, also for the panels that
  normally take input when the play area is covered (the tree, the Shift's
  confirm, the cards, the welcome, the credits).
- The machines and falling rock hit with shares of the pick's damage a
  second (`pickDps`). A test that wants a strong rig, a blast that breaks
  rock or a fall that smashes the floor needs a pick with a few levels.
- A permanent multiplier is worth far more than it reads: power per shop
  level grows about 1.065x while prices grow 1.15x, so x2 pick power is
  about eleven levels of Pick Power, cash worth x4-5. Tree nodes, cards and
  trophies compound through that. Judge them on whole campaigns
  (`npm run sim`), never on one run.
- A biome's time grows almost in step with the product of the hardness
  steps above it (about H^0.9): raising one step slows every biome below
  it. Raise a step and lower the next one to keep the floors below.
- A slab fight earns nothing: no purchases for its length. The simulator
  does not count a boss fight as a wait, and its person does not pause in
  one (the Granite Shelf regrows and the Heart heals in a pause).
- The rock under a slab is no harder than above it: a biome's step comes
  in over its first 20 rows (`hardnessAt`). Ask `tileHp`, never the step
  table, for what a row holds.
- One seed is noise and so is one config: biome times on eight seeds move
  by a minute between runs of nearly the same numbers. Read means and
  ranges, and change one lever at a time when it matters.
- Scripts and tests must read balance numbers from the game (a tile's HP,
  the shards of a Shift), not write them in: the smoke test counted three
  clicks for a 3 HP tile and broke when the balance pass made it 6.
- A new dock tab slides the others along. A script that reads a control's
  rect and clicks at once can hit its neighbor; the smoke test's `press`
  waits until the rect stands still.
- Drones a smoke step leaves behind keep freeing gems, and a later load
  pays the loose ore out: the save step's sums were a dollar off. A step
  that adds machines for its own check takes them away again.
- With the dock slid away its controls are not built: `ui.rects` has no
  `tab:...` and no shop buttons. Anything that points at a dock control
  (the guided start) needs a way to the handle instead.
- Text that names a number of the data must read it from the data: the
  trophy toast said "+1 %" for a whole milestone after trophies became
  +3 % (`trophyText` now formats `TROPHY_STEP`), and the picks said "x3"
  after the tiers became x2 (`blueprintText` reads `PICK_TIER_MULT`).
