# Architecture (v2.1)

TypeScript + Vite + a custom **WebGL2** renderer. No engine, no runtime
dependencies. The game is a static site: `npm run build` produces `dist/`,
which runs on Vercel's free tier today and inside an Electron window for
Steam later. The rendering pipeline itself is specified in
[RENDERING.md](RENDERING.md).

Milestone 1 replaced the prototype's presentation layer; its foundations
(fixed-timestep loop, latched input, seeded world, digging rules, pure-logic
tests, tooling) were kept.

## Folder map

What exists today:

```
src/
  main.ts                 route switch: game, /art gallery, /fx lab
  config.ts               tile size, world size, layout metrics
  style.css               page chrome and debug-page styles
  app/
    boot.ts               creates display, device, input, session, loop; opens the
                          slot played last under the title; the player's settings,
                          URL options for the visit; WebGL2-missing page; GPU
                          context recovery
    session.ts            one running game: update() and render(); slots, settings
    settings.ts           the player's settings: defaults, checking, storing apart
                          from the slots, key bindings
  engine/                 game-agnostic
    display.ts            window -> pixel scale -> art-pixel view size
    loop.ts               60 Hz simulation, interpolated render, hit-stop
    input.ts              pointer, wheel, keys (latched per tick)
    audio.ts              WebAudio synth voices; the mix (effects, music and ambience
                          buses, master, limiter, soft clipper), a voice cap
    music.ts              music made in code: a mood per biome, pad, melody, pulse
    perf.ts               frame-time summaries (mean, median, p95, p99, worst)
    rng.ts                seeded hash, value noise, PRNG (world generation)
    gl/                   the only code that talks to WebGL2
      device.ts           context, capabilities, context loss
      shader.ts           compile, link, uniform cache
      target.ts           textures and render targets
      batch.ts            instanced quad batch
      timer.ts            GPU time per frame, where the browser offers a timer
  render/                 the frame graph (see RENDERING.md)
    frame.ts              targets and pass order
    shaders.ts            every GLSL program (TypeScript strings)
    quality.ts            Low / Medium / High / Ultra
    particles.ts          stateless GPU particles; CPU-simulated lit chips
    dust.ts               GPU dust and smoke field
  art/                    everything visual, generated on the CPU (no DOM)
    ramps.ts              all color ramps and biome color scripts
    noise.ts              hash, value noise, fbm, cellular noise, dither
    materials.ts          procedural terrain recipes (color + height + emissive)
    bake.ts               tiles -> pixels: edges, outlines, bevels, contact shadows
    pix.ts                small CPU image with color / height / emissive
    atlas.ts              packing and normal-map derivation
    sprites.ts            sky, hills, clouds, headframe, cages, pick frames, cracks,
                          drill rig and bits, mole frames, dynamite, scorch
    ore.ts                how each ore looks: clusters in rock, loose gems
    finds.ts              caches, geodes, fossils, crystal clusters, rune stones,
                          relics, keystones and rune locks in the rock
    deep.ts               lava frames, the flare, wall torches; icons of the
                          new blueprints and collection pieces
    meta.ts               icons of perks, trophies and events, the museum's pieces
    prestige.ts           the Core Shard, the Heart's icon, the four keystones
    factory.ts            the factory's floors and moving parts, roof, stack,
                          scaffold, conveyor, drones, ingots and their icons
    font.ts               the hand-drawn face and its derived faces
    logo.ts               the title's logo (carved stone and gold)
    uikit.ts              frames and icons
  game/                   rules and state (no DOM, no GPU, no audio)
    sim.ts                the simulation: step(input) -> events
    balance.ts            every tuning number
    tiles.ts, biomes.ts, ores.ts, worldgen.ts, world.ts
    digging.ts            which tiles a pick hit damages
    support.ts            what holds the rock up; what falls if a tile goes; keystones
    collapse.ts           cave-ins: tremble, let go, fall, impact, shatter or rubble, chains
    drill.ts              the drill rig: its own lane beside the lift shaft, grinds the row
                          below, Overdrive
    factory.ts            the factory: floors, ingot costs, the Smelter's hopper and melt,
                          what each floor gives
    drones.ts             mining drones: choose a tile near the dig front, fly, strike
    moles.ts              the crew: pathing, galleries, keystone charges, carrying, sniffing ore
    dynamite.ts           charges, sticks (falling, planted, fuse), blasts, burning ground
    slabs.ts              the boss plates: pools, rules (and The Bedrock's phases),
                          regrowth, rune locks, the break, the lock below
    heart.ts              the Heart: its pool, its beat (healing), the chamber's call-out
    prestige.ts           the Legacy (what outlasts a Shift), Shift cards and their
                          effects, the card offer, the shard formula
    tree.ts               the Tectonic Tree: 45 nodes, where they sit, what they cost
    shift.ts              the Tectonic Shift itself, and what Clockwork keeps
    offline.ts            what the mine earns while the game is closed
    finds.ts              rarities, cache and geode contents, collection sets and pieces
    workshop.ts           blueprints paid in Plate Cores: picks, machines,
                          abilities, comfort
    heat.ts               the pick's heat in the Magma: build-up, overheat, drain
    perks.ts              the miner's level and XP, 36 perks in four families, offers
    museum.ts             which sets are whole, and the bonuses they give
    contracts.ts          three or four slots of goals, rewards, buffs, swaps
    achievements.ts       sixty goals over numbers the game keeps; trophies per stat
    events.ts             random events: the scheduler, the golden vein, the cart's floor
    lava.ts               molten lava over open cells: pour, run, rest, set into slag
    gems.ts               loose ore: a pool of bouncing, settling, flying bodies
    lift.ts               the cage (and the Second Cage's twin): docked, rising,
                          unloading, descending
    shop.ts               45 upgrade lines in 9 groups: ids, costs, unlocks, stats,
                          milestone extras, bulk prices
    format.ts             1.2K, 3.4M, $ amounts; letters, scientific or engineering
    save.ts               save file: serialize, parse, restore, versions; three
                          slots, their summaries, export and import
    lightGrid.ts          daylight and work light per tile
  platform/
    storage.ts            where saves live (localStorage now, files later)
    host.ts               what the game asks of the program around it: fullscreen,
                          quit, files, achievements, presence
  view/                   turns state into draw data
    assets.ts             builds the atlas and uploads it
    entities.ts           headframe, rope, cage, cargo, loose ore, their lights
    machines.ts           rig, cables, bits, moles, charges, sticks, burning glow, scorch
    debris.ts             rock on the move, drawn from the pixels the terrain already has
    deep.ts               lava (sprites, light, haze), embers, flares, ruin torches,
                          rune light, the Core's heartbeat, Ore Scanner / Seam Finder
    meta.ts               the golden vein (seams, glints, light) and the lost cart
    factory.ts            the tower, its moving parts, the conveyor's ore, the drones,
                          their lights
    terrain.ts            chunk textures, background baking, partial re-bakes
    backdrop.ts           sky, parallax hills, the museum on the surface
    camera.ts             moved by the player (wheel, keys, Home); comes down only to
                          keep the pick in view; may rise to the factory's tower;
                          held over the surface under the title
    fx.ts                 the effect director (catalog entries live here)
  ui/
    layout.ts             rail / shaft / dock for any view size
    canvas.ts             sprites, nine-slices, rectangles, text
    interface.ts          rail, HUD (level, contracts, buffs), boss bar, ability bar,
                          perk cards, dock (shop groups, factory, workshop, crew,
                          journal with contracts / trophies / records / finds, museum,
                          tectonics; the gear opens the pause menu), toasts, tooltips
                          (immediate mode, two layers)
    menus.ts              the shell: title, save slots, pause menu, settings (four
                          pages), dialogs; over everything, takes the input
    floaters.ts           "+$" numbers, banners (queued), the magnitude call-out
    strings.ts            the string table: every word the player reads
    tutorial.ts           the guided start (first steps, the first cave-in, the factory)
  debug/
    gallery.ts            the /art page
    fxlab.ts              the /fx page
    bench.ts              `?bench`: the stress scene and its report
scripts/                  shot.cjs, smoke.cjs, audiocheck.cjs, sim.cjs (the balance simulator)
  sim/
    player.ts             scripted players: bot, player, idle, digger, hands (only `SimInput`)
    record.ts             reads `sim.events`: depths, firsts, fights, cash by source, rhythm
    runs.ts               a campaign: the first run, Shifts, the Heart, the idle share
    report.ts             the Markdown report with the targets of docs/BALANCE.md
tests/                    world, art, sim (rules, shop, save), cavein (support, collapse, seams),
                          machines (shop, crits, drill, moles, dynamite, extras, save),
                          slabs (pools, rules, the break, finds, workshop, save), deep, meta,
                          heart (the deep world, the Heart), prestige (tree, cards, Shift,
                          offline, the legacy's save), factory (floors, smelting, drones,
                          save), onboarding (the guided start), camera (and frame
                          statistics), strings, shell (settings, keys, slots, export
                          and import, notation, the whole string table, the version),
                          savefuzz (random play round-trips; damaged files refused),
                          simulator (the scripted players, determinism, the report)
```

Planned additions, by milestone (create them when the milestone starts):

| Milestone | New modules |
| --- | --- |
| 6 | `game/heat.ts`, `art/materials/*` per biome if `materials.ts` grows too long |
| 8 | `game/prestige.ts`, `game/tree.ts`, `game/offline.ts` (built, with `game/heart.ts` and `game/shift.ts`) |
| 9 | built: `game/factory.ts`, `game/drones.ts`, `art/factory.ts`, `view/factory.ts`, `engine/music.ts`, `engine/perf.ts`, `engine/gl/timer.ts`, `debug/bench.ts` |
| 10 | built: `ui/menus.ts`, `platform/host.ts`, `app/settings.ts`, `art/logo.ts` |
| 11 | built: `scripts/sim.cjs`, `scripts/sim/*` |

## Rules of the codebase

1. `engine/` imports nothing from `game/`, `render/`, `view/`, `ui/`, `art/`
   or `app/`.
2. **Only `engine/gl/` calls WebGL.** `render/` composes passes out of it.
   This is the seam where another backend (WebGPU) could be added.
3. `game/` never touches the DOM, GPU, audio or wall clock. It is driven
   by `sim.step(input)` and talks to the outside through the list of events
   that step leaves in `sim.events`. This is what makes unit tests, the
   smoke test and the balance simulator possible. (`save.ts` is handed the
   current time and a `KeyValueStore`; it asks for neither.)
4. `view/` and `ui/` read state and events; they never change game state
   except by sending commands (buy, dig, use ability).
5. `art/` produces plain pixel buffers on the CPU with no DOM, so it is unit
   tested. It knows nothing about the GPU; `view/` uploads what it produces.
6. Colors live in `art/` (ramps, sprite palettes, `art/ore.ts`); tuning
   numbers in `game/balance.ts`; layout metrics in `config.ts` and
   `ui/layout.ts`. Game data that needs a look (an ore) spreads the art's
   definition into its own.
7. Every content item (upgrade, perk, blueprint, node, piece) is data with a
   stable string `id`. Saves store ids and levels, never array positions.
8. All player-facing text goes through `ui/strings.ts`. Game data carries
   ids, never words; a test checks every character against the font.

## The simulation step (milestone 2)

```
Session.update()                      once per tick (1/60 s)
  ui.build()                          clicks on the interface -> buyQueue
  sim.step({ pointer, pressed, down, buy })
      buy lines -> dig -> quake -> collapse.update -> gems -> lift -> depth flags
      sim.events = [hit, break, gem, depart, sale, dock, buy, denied, flag,
                    tremble, cavein, impact, quake]
  react(events)                       effects, sound, popups
  redraw(world.changes)               changed cells -> terrain (at once, or deferred)
  debris.track(collapse)              which bodies appeared and landed this tick
Session.render(alpha)                 reads sim state, interpolates, draws
```

What was planned as separate `bus`, `economy` and `state` modules turned
out not to need them yet: the event list is a plain array that lives one
tick, cash and levels are fields of `Sim`, and prices are one function in
`shop.ts`. Split them out when a second consumer appears (machines in
milestone 4, the balance simulator in milestone 11).

Saving (format 2): `serialize(sim)` stores the seed, the tile grid from the
surface to one row below the deepest dug row (run-length encoded: a few
kilobytes), cash, levels, records, the seismograph and the tutorial step.
Everything below the saved rows is regenerated from the seed. Loose gems,
the cage's load and ore in falling rock are paid out; cracked tiles heal.
Format 1 saves (seed + one bit per dug cell) still load. The previous save
is kept as a backup and used if the main one does not parse.

## Cave-ins (milestone 3)

```
World                 tiles + hp; version counter; list of changed cells
  ^ reads / setTile
Support               flood from solid ground  -> unsupported rock
                      same flood minus one tile -> "what falls if"
                      one depth-first walk      -> every keystone (stress view)
Collapse              timers per unsupported cell (trembling)
                      Bodies (structure of arrays): rock and rubble in the air
                      wake list: rubble to look at again (drop, slide)
  -> CollapseHost     callbacks: trembling, caveIn, landed, destroyed
Sim implements it     turns them into events, pays the bounty, charges the seismograph
```

- **Rules live in two classes.** `Support` only answers questions about the
  grid. `Collapse` owns time: who trembles, who falls, where it lands.
- **Collapse knows nothing about cash, gems or events.** It calls its host.
  That is what lets the unit tests drive it through a plain `Sim`.
- **Rubble pours, but not forever.** A fresh rubble tile may slide sideways
  twice (`RUBBLE_SLIDES`); after that it only ever drops straight down.
  Without the limit, a tall pile would flow into every hole dug near it.
- **The lift's shaft stays clear** because no rubble tile may slide into the
  two lift columns. Rock can only fall inside them from above, and above
  the cage the shaft is open to the sky by definition.
- **The view follows through two channels.** `world.changes` says which
  cells to redraw; `collapse.released` / `collapse.landed` say which bodies
  appeared and came to rest in the last tick (plain number triples, no
  objects). Events are only for effects and sound.
- The planned `game/seismo.ts` was not needed: the seismograph is a number
  and the quake a countdown, both in `Sim`.

## Machines (milestone 4)

The drill, the crew and the explosives are game modules like the lift: the
simulation owns one of each, calls them once per tick from `Sim.machines()`
and is their host. Each host is a small interface (`DrillHost`,
`CrewHost`), so a module asks the simulation to damage a tile, pop a charge
or hand over gems, and every break still goes through `Sim.hitTile`: its
ore, splinters, cave-in bookkeeping and events stay in one place. They
never touch the world's tiles directly.

- **Upgrades into numbers:** `Sim.recompute()` turns levels into derived
  stats (crit chance, drill damage, crew skills, blast numbers, cage tier)
  and collects the milestone extras into `sim.extras`, a set of ids. Code
  asks `extras.has('splash')`, never a level.
- **Moles plan with their own support solver** (`Crew.probe`), so asking
  "is this tile a keystone" never disturbs the hover preview's solver.
- **Abilities are input:** `SimInput.throwAt` and `SimInput.overdrive`.
  The session decides from keys, the ability bar and the aiming state; the
  simulation only checks that a charge or the cooldown allows it.
- **Buying:** `SimInput.buy` carries orders `{ id, count }` (a plain id is
  one level). `count: Infinity` is Max. Purchases emit `buy`, `milestone`
  and, when lines open, `unlock` events.
- **Drawing:** `view/machines.ts` reads the modules and draws into the
  world pass (lit, with the atlas), adds their lights, and draws scorch in
  the effects pass. Tiles broken by machines are redrawn at once up to six
  per tick (`IMMEDIATE_REDRAWS` in the session); the rest, and everything a
  blast breaks, goes through the deferred bottom-up re-bake like a cave-in.

## Slabs, finds and the Workshop (milestone 5)

- **Slabs are not tiles that break.** Their cells hold slab tiles (one id
  per biome) that `World.damage` refuses; `Sim.slabHit` turns any hit on
  one into damage to the pool in `Slabs` (x3 for impact, x2 for blasts,
  then the rule). Every damage source routes there: the pick in `swing`,
  machines and splinters in `hitTile`, falling rock in `collapse.strike`
  (through the `slabStrike` host call), blasts in `blastAt`.
- **The lock:** `World.lockedBelow` is the last row of the first whole
  slab; nothing below it takes damage, and the support solver treats slab
  tiles as rigid ground. `Slabs.sync()` moves the lock after a break.
- **Light as a rule:** `Sim.litAt(x, y)` answers for the Mirror Plate from
  the lights the game knows (lift lamp, rig lamp and Overdrive, mole lamps,
  flashes of blasts and crit flashes, exposed crystal clusters near the
  slab). Their radii live in `balance.ts` and the view uses the same
  numbers; the lantern at the pointer is deliberately not one of them.
- **Finds** are tiles too (`FIND[tile]`): worldgen places them, the baker
  draws them from `art/finds.ts`, and `Sim.broke` opens them
  (`openFind`). A find that falls always cracks open.
- **The Workshop is input:** `SimInput.blueprint` asks to build one; the
  simulation checks the cores and the order and emits `blueprint` or
  `denied`. Pick tiers become numbers in `Sim.recompute()`; their passives
  are checked with `blueprints.has(...)` where they act.
- **Drawing a slab fight:** the boss bar reads `sim.slabs`; the plate's
  cracks are baked by level (`BakeSource.slabCrack`), and the session marks
  the three rows stale when the level changes, so they re-bake two per
  frame like rows after a cave-in. A Granite Shelf that grows back heals
  the same way.

## The deep biomes and the rest of the Workshop (milestone 6)

- **Lava is not a tile.** `Lava.cells` marks open cells that hold lava;
  the tile there stays air, so support, digging, the light grid and the
  lift see open space. `Sim.step` updates it after the cave-ins: it runs
  down, spreads along floors and sets into slag after resting, except in
  the lift's columns (the lift caches its rest row on the assumption that
  its columns only open). Something landing in it quenches it.
- **Heat is the pick's:** `Sim.heatSwing` adds heat per swing (per second
  of swinging), `Sim.dig` refuses to swing while `heat.overheated`, and
  `Heat.update` drains it. Machines and falling rock never touch it.
- **Rules as a function of time:** `Slabs.rule(b)` is the rule in force;
  The Bedrock's depends on how much of its pool is gone (`Slabs.phase`).
  A hit that crosses into its last phase stops there and asks the
  simulation to set rune locks (`slabHitResult.locks`); the Basalt Cap asks
  for a seep every tenth of its pool (`slabHitResult.seep`).
- **Structures:** `worldgen.ruinAt` builds rooms and arches beside the
  shaft from the seed. Breaking a keystone queues every arch stone joined
  to it with a delay by ring (`Sim.archFall`, `archFalls`); they break as
  `'arch'`, re-baked with the cave-ins. A rune lock that breaks is put back
  as plate (`Sim.lockBroken`).
- **Regrowth** runs once a second over the Core's open cells
  (`Sim.regrow`) with an age per cell; new rock goes through `setTile`, so
  the collapse code sees it and drops it if it hangs.
- **Workshop machines** are small steps of `Sim.workshopMachines`; the
  abilities are `SimInput` fields (`flareAt`, `pillarAt`, `hammer`) with
  cooldowns in `sim.cooldowns`; the Auto-Buyer's groups are a set toggled
  by `SimInput.autoBuy`. The sight aids (Ore Scanner, Seam Finder, Stress
  Lens) are view-only and ask `sim.blueprints`.

## The meta layer (milestone 7)

- **Levels:** `Sim.broke` gives XP for every broken tile (`Perks.addXp`);
  the level-up itself happens at the end of `Sim.step`, at most one per
  `LEVEL_MIN_SECONDS` (`Perks.levelUp`), and deals an offer of three cards.
  Offers queue (up to nine); `SimInput.perk` takes a card of the oldest.
  The session opens the cards a moment after the `levelUp` event; the
  interface draws them on its top layer, over the floating numbers.
- **One random stream for the meta layer:** perks, contracts, museum
  pieces and events draw from `metaRng`, a second generator seeded from
  the world, so adding them did not change any roll of the dig.
- **Everything is a multiplier in `Sim.recompute`:** perk points, set
  bonuses (`museumBonus`), trophies (`trophyCounts`, +1 % a trophy) and
  buffs become the same numbers the shop's lines do. Achievements are
  checked every half second against numbers the game already keeps; the
  ids are stable for Steam.
- **Contracts** pay a share of recent income: `Sim.incomeRate` is an
  average of the cash coming in, contract payouts left out, and the
  board's `ContractHost.reward` reads it. Progress comes from the places
  the game already reports (deliveries, cave-ins, breaks by cause, finds,
  depth).
- **Events** are state in `RandomEvents`: the golden cells, the cart (its
  floor found by `findRun`), the running event and its clock. A press on
  the cart is checked before the pick swings (`Sim.hitCart`).

## The Tectonic Shift (milestone 8)

- **One `Legacy` outlives the runs.** It holds the shards, the tree, the
  cards, whether the Heart is broken, records of all runs, and the museum
  and achievements (`Sim.collection` and `Sim.achievements` are getters
  onto it). `new Sim(seed, world?, legacy?)`; a Sim without one gets a fresh
  legacy, so tests and a new game need nothing.
- **A Shift is a new Sim.** `tectonicShift(sim, card, seed)` pays the
  shards into the legacy, takes the card, and returns `new Sim(seed,
  undefined, legacy)` after `beginRun`: what the tree hands every run, and
  what Clockwork kept. The session swaps it in (`Session.adopt`, which
  `newWorld` uses too) and saves at once. The Sim never replaces itself.
- **Cards and the tree become numbers in `Sim.recompute`,** like
  everything else; what changes how the world is made (HP, rubble, slab
  pools, the narrow shaft, finds, veins, Mother Lode, the Heart) goes into
  `WorldRules`, which a world keeps and the save stores: a loaded world is
  generated by the rules it was made with, not the legacy's current ones.
- **The Heart is pooled, like a slab, but not a slab.** `POOLED` tiles
  never take damage of their own (`World.damage` refuses them); `hitTile`,
  the pick and falling rock (`slabStrike`) send a Heart tile's blow to
  `Sim.heartHit`. `ANCHOR` tiles are ground for the support solver, so the
  Heart never falls. `Slabs.floor` locks the world under its chamber while
  it is whole.
- **The session can pause the run:** during the Shift's heave and cards,
  the welcome-back panel and the credits, `Session.update` builds the
  interface and runs the views but does not step the Sim (and does not
  autosave). Under those full-screen panels the interface reads a muted
  input everywhere but the panel.
- **Offline progress is applied by boot,** which knows the clock:
  `offlineGain(sim, seconds)` and `applyOffline` are pure; boot hands the
  result to the session for the welcome-back panel.

## The factory and the guided start (milestone 9)

- **The factory is a module the Sim owns** (`Sim.factory`, `Sim.drones`),
  like the drill and the crew. Its floors become numbers in
  `Sim.recompute` (pick power, machines, sale price) after everything else;
  the drones are set to their count there and updated in `Sim.machines`.
- **Ore units travel with the cage.** Every gem caught adds its biome's
  number to `Sim.cargoUnits`; a sale hands the sold share of them to the
  Smelter's hopper (`feedSmelter`), which melts a little every tick in
  `Factory.update`. The sale's cash is untouched. The save puts the cage's
  units into the hopper, as if it had sold.
- **Drones hit through `Sim.droneHit`** (a `DroneHost`): like the drill's
  hits it goes through `hitTile`, so slabs, ore, splinters and cave-ins
  work as for everything else; what a drone frees is tagged for the cage.
  Drones never choose a pooled tile.
- **Buying a floor is a `SimInput`** (`floor`), answered by a `floor`
  event (or `denied`); the Smelter pours `ingot` events, each drone blow a
  `droneHit` event for the view's sparks and buzz.
- **The guided start lives in the interface** (`ui/tutorial.ts`), like
  the first cave-in's prompts before it: it reads the Sim, never steers it,
  and keeps its progress in `Sim.onboarding` (saved) so it survives a
  reload. It points at world cells and at interface controls by the ids
  they register in `ui.rects`.

## The shell (milestone 10)

- **Boot** opens the slot played last (`save.lastSlot`) behind the title,
  with its offline earnings, and applies the player's settings
  (`app/settings.ts`, their own storage key; saves before 0.11 carried them
  inside and are read once). URL options (`?q`, `?scale`, ...) are applied
  through `Session.forThisVisit`: they are never written into the stored
  settings unless the player changes that setting again. With nothing
  saved, the world behind the title is a backdrop (`Session.unsaved`): it is
  not written until a game is started, so an erased slot stays empty. Test,
  seeded and bench runs skip the title (`?play` skips it too, `?title`
  forces it).
- **Menus** (`ui/menus.ts`) are a stack of screens built every tick after
  the interface, in the same immediate-mode style, into the same `rects`
  map (the smoke test presses them by id). While a screen is open the
  interface gets no input and nothing reaches the mine (no digging, keys,
  aiming or scrolling); `Menus.pauses` says whether the run waits (always
  under the title and the slots; under the pause menu and the settings by
  setting). Escape closes what is on top, or opens the pause menu when no
  aim or panel would take it. A key being bound does nothing else.
- **The title** hides the interface and draws only the mine: the camera is
  held with the surface across the middle (`Camera.title`, past the
  player's limits) and the shaft stands in the middle of the screen
  (`Session.titleX`, whole pixels). The terrain is baked across the whole
  width meanwhile (its outer columns are the ground beside the shaft), and
  narrows again once the shaft has slid back between the panels.
- **Slots** are the save file as before, one per key (slot 1 keeps the old
  key); every write keeps the previous one as that slot's backup. Opening a
  slot adopts its run like a Shift does (`Session.adopt`), and the interface
  forgets what it knew of the last run (`Interface.forget`). Export hands
  the slot's text to `host.saveFile`; import reads `host.openFile`, checks
  the text like a load (`parseSave` and `restore`), then writes it.
- **The host** (`platform/host.ts`) is the only thing that touches
  fullscreen, files, quitting, achievements and presence. The web build
  answers with the browser or nothing; the desktop build replaces
  `webHost()`. Achievements are passed on by their stable ids as they are
  earned; presence is a line every 30 s.
- **Keys** are `ActionId`s mapped to `KeyboardEvent.code`s; the session asks
  `pressedKey` / `heldKey`, and every tip that names a key asks `keyName`.
  Escape, F3 and F4 are fixed.

## The hidden dock and the swarm (update 1)

- **The dock slides away.** `computeLayout(w, h, hidden)` puts the dock
  `hidden` pixels off the right edge and gives that width to the play
  area; the shaft stays in the middle of it. The session moves its
  `dockSlide` toward the setting (`settings.dockHidden`, Tab or the
  handle) every tick, easing out in whole pixels, and rebuilds the layout
  as it goes; while the dock is away or sliding the terrain is baked
  across one range that covers every place the shaft can stand (between
  the panels, in the middle of the play area, in the middle of the
  screen), so a slide re-bakes once. The interface builds the dock only
  while some of it is on screen (`Session.dockGone`), and always its
  handle (`dock:handle`), which rides the dock's edge.
- **The swarm** lives in `game/drones.ts`: every drone has a `role`;
  `Drones.jobs` counts the drones on each job and the rest mine
  (`assign`, `setJobs`, `fitJobs`: jobs never outnumber the drones, the
  last handed out give way first). The update asks the host
  (`DroneHost`, the Sim) for a job's target: `sapperTarget` (the keystone
  that holds the most, `Sim.bestKeystone`, searched once a second),
  `breakerTargets` (a sealed slab's rune locks, else the plate's exposed
  tiles; cached by `world.version`), `strayGem` and `haul`. A drone with
  nothing of its job to do falls back to mining. Blows go through
  `Sim.droneHit` (rock) and `Sim.droneBreak` (slabs, rune locks), so every
  rule of the mine applies. The jobs are in the save's factory block.
- **Automation blueprints** (Perk Picker, Pick Smith, Factory Foreman)
  run in the Sim's per-tick automation next to the Auto-Buyer; they only
  call what the player's own input would (`choosePerk`, `build`,
  `buyFloor`).

## The simulator (milestone 11)

- **`npm run sim`** (`scripts/sim.cjs`) plays the real game logic
  headless. Worker processes (one per CPU, at most eight) load
  `scripts/sim/runs.ts` through Vite's SSR loader, so the TypeScript in
  `src/game` runs as it is, without a build; the launcher hands out one
  job per seed and profile and writes `report.md` and `report.json`
  (default `artifacts/sim/`). Workers load the code once: what is edited
  during a run is not in it.
- **Players** (`scripts/sim/player.ts`) act only through `SimInput`, like
  the interface. `bot` is the upper bound (never rests, buys a level a
  tick, abilities on cooldown); `player` models a person (stretches of
  digging and pauses, time to aim, a look at the shop now and then that
  spends everything cheapest first, random cards and tree nodes, no pause
  in a boss fight); `idle` never swings; `digger` (no cuts for cave-ins)
  and `hands` (no machines) look for a dominant strategy; `afk` (update 1)
  plays nearly hands-free: it never digs, looks in every 10-15 minutes and
  sets the automation up. Every player hands out the swarm's jobs
  (`wantedJobs`: a quarter Sappers, a quarter Haulers, one in five a
  Breaker).
- **The recorder** (`scripts/sim/record.ts`) reads `sim.events` after every
  step: the minute of each depth, the firsts, slab fights, the Heart, cash
  by source, ore by what broke it, the rhythm of purchases (a boss fight
  is not a wait) and a line a minute.
- **A campaign** (`scripts/sim/runs.ts`) is one player's game on one seed:
  the first run, then Shift after Shift (a run past the Core ends after 5
  minutes without progress; after the credits, after an hour at most)
  until the Heart breaks, or with `--beyond` until the hours run out, with
  the hours at which the tree, the trophies and the museum were complete.
  The idle share forks the first run through its save at given depths and
  plays the same minutes with the hands, with the machines alone, and
  nearly hands-free (the fork gets the Automation blueprints built).
- Everything is seeded: the same code and options give the same report.

## Display and resolution

```
byHeight = floor((windowHeight_devicePx + 40) / 360)   // 1080p -> 3, 1440p -> 4, 4K -> 6
byWidth  = floor(windowWidth_devicePx / 600)            // never let the view get narrower than 600
scale    = max(1, min(byHeight, byWidth))
internal = ceil(window_devicePx / scale)                // e.g. 640x360, 853x360, 640x400
```

- The internal resolution always covers the whole window: no letterboxing.
- The scale is a whole number of device pixels, so pixels are square and
  sharp at any OS scaling. A settings option overrides the automatic scale.
- World render targets are internal resolution; the canvas backing store is
  the window in device pixels; the final pass does the integer upscale.
- The UI is laid out by `ui/layout.ts` from the internal size: left rail and
  right dock at the edges, the 24-tile shaft centered between them, extra
  width going to the dock and rail.
- Tested sizes: 1280x720, 1366x768, 1920x1080, 1920x1200, 2560x1440,
  3440x1440, 3840x2160, 1280x800 (Steam Deck).

## Loop

Simulation runs at a fixed 60 Hz. Rendering runs every display frame and
interpolates the camera, particles and moving entities between the last two
simulation states, so 120 / 144 Hz monitors get smooth motion. The camera may
sit between art pixels; the final pass offsets by whole *device* pixels, so
nothing is resampled.

## Rendering in one paragraph

Art is generated on the CPU into albedo, normal, emissive and occluder
channels and uploaded as atlases and terrain chunks. Each frame, the world is
drawn into those channels at art resolution, light is accumulated (daylight
grid, shadow-casting point lights, emissive bounce), the scene is resolved in
HDR, atmosphere and unlit effects are added, then bloom, distortion and color
grade, and the result is scaled to the screen by a whole number. The UI is
drawn last and is never post-processed with the world. Details, formats,
quality tiers and the effect catalog: [RENDERING.md](RENDERING.md).

### Terrain chunks

The world is baked in chunks of 8 tile rows spanning the visible columns.
Chunks on screen are baked at once; the ones below the view one strip per
frame, so scrolling never waits. A broken tile re-bakes only the 3x3 tiles
around it (about 1 ms). Cracks are sprites, so hitting a tile never re-bakes
anything. Chunks that have been off screen for a while are dropped. A
partial re-bake is guaranteed (by a unit test) to produce exactly the pixels
of a full bake.

### Light data from the game

`game/lightGrid.ts` computes two values per tile when tiles change (about
0.2 ms): daylight flooding down from the sky, and a work light in every
dug-out cell. It is uploaded as a tiny two-channel texture. Point lights
(lantern, headframe lamp, hit flashes) are assembled in `app/session.ts` and
`view/fx.ts`; from milestone 5 `game/lightSources.ts` owns the list.

## The cave-in solver

- `support.ts`: after any tile breaks, flood-fill rock connectivity upward
  from the solid ground below the deepest dug row. Anything not reached is
  unsupported. Casing and slabs are special cases (never fall; casing never
  supports). Cost is linear in the dug region; it runs at most once per tick
  and only when something broke.
- `support.ts` also answers "what falls if this tile goes?" for the hover
  preview and the stress view, with the same flood fill.
- `collapse.ts`: unsupported components tremble, then fall column by column
  with simple granular rules (straight down, then slide diagonally). Landing
  resolves shatter-or-rubble per tile and applies impact damage, which can
  break more supports: chains.
- Everything here is pure grid logic with thorough unit tests (it is the
  system most likely to have edge cases). The renderer only visualises it.

## State and saving

One plain serialisable `GameState`. Saves are versioned JSON with forward
migrations, written through `platform/storage.ts` every 10 s and on hide /
quit, with a rolling backup. Three slots plus export / import as text.

Persisted per run: seed, dug bitset, rubble cells, slab pools, cash, shop
levels, blueprints, perks, XP, contracts. Persisted forever: museum,
trophies, shards, tree, Shift cards, statistics, settings.

As built (milestone 7), the same slot also keeps the level, XP, perks and
offers waiting, achievements, the contracts with their refill timers, and
the recent income; buffs and random events end with the session.

As built (milestone 8), the slot keeps the legacy (shards, tree, cards,
records; the museum and trophies stay where they were), the run's world
rules and the Heart (its pool and call-out while whole, and whether this
run broke it). A Heart broken in this run stays broken in the rows the
save does not cover. Saves of 700 rows load into the 1300-row world; a
narrow shaft's casing is accepted in the saved ground. While the Shift's
cards are up nothing is saved.

As built (milestone 4), one slot: format 2 with the ground run-length
encoded, plus dynamite charges, the free throw, trips sold, the moles'
gallery rows per side, and the shop lines the player has seen (interface
state that travels with the save). Missing fields take defaults, so saves
of milestones 2 and 3 load. Gems in the air, in the cage and in moles'
sacks are paid out on saving; sticks of dynamite in flight go back into
the store; the rig is parked at the shaft bottom on loading.

As built (milestone 10): three slots (`slotKey`, each with a backup), the
slot played last remembered, settings in their own key. A file that does not
parse or does not build a world is refused: `restore` returns null instead
of throwing, so a damaged slot never stops the game from starting (it shows
as "cannot be read").

## Platform layer (Electron / Steam readiness)

Out of scope to build, in scope not to block:

- Relative asset URLs (`base: './'`); hash routes for debug pages.
- No network requests, no CDN assets; fully offline.
- WebGL2 is available in every Electron build on Windows, macOS and Linux.
- `platform/storage.ts`: localStorage on web, files or Steam Cloud later.
- `platform/host.ts` (built in milestone 10): `setFullscreen`, `quit`,
  `saveFile`, `openFile`, `unlockAchievement`, `setRichPresence`. On the
  web: the Fullscreen API, a download, a file picker, and no-ops (`canQuit`
  is false, so Quit is not shown). Game code calls only these; the Electron
  build implements them.
- The game owns its own pause, settings and quit menu, and reacts to window
  resize, focus loss and GPU context loss.

## Performance budget

60 fps on integrated graphics and Steam Deck at Medium quality; 144 fps on a
mid desktop GPU at High. Script time under 4 ms per frame. Caps by quality
tier are in RENDERING.md. Frame times are measured on real hardware; the
headless test environment renders in software and is only used for
correctness and screenshots.

## Testing and tools

| Command | What it proves |
| --- | --- |
| `npm test` | Pure logic: world, digging, support, collapse, economy, saves |
| `npm run build` | Typecheck + production bundle |
| `npm run smoke` | Real mouse and keyboard in headless Chromium, several window sizes, no GL errors |
| `npm run verify` | tests + build + smoke test on the production bundle |
| `npm run art:png` | Renders the `/art` gallery for review |
| `npm run shot -- ...` | Screenshot of any game state at any resolution |
| `npm run audio:check` | Renders the music and a pile-up of effects offline through the game's mix; fails at full scale |
| `?bench` | A 30-second stress scene with frame-time (and GPU) percentiles: for real hardware |
| `npm run sim` | Headless balance runs with scripted players on several seeds; a Markdown report against the targets (milestone 11) |

The page exposes `window.__bb` for these scripts and the console.
