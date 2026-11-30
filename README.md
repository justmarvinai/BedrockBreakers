# BEDROCK Breakers

An incremental digging game where the rock has weight. Dig a mine shaft in
cross-section, haul ore to the surface, upgrade, and work down through seven
biomes and their bedrock slabs. Rock needs support: tunnel under it, knock
out the last pillar, and the whole mass comes down.

Pixel art with GPU lighting and effects, built for desktop (Steam target),
playable in the browser. TypeScript + Vite + a custom WebGL2 renderer, no
engine and no runtime dependencies.

**Status:** milestone 5 of 11 is built: the renderer and the look, the core
loop (ore, gems, the lift, selling, saving), cave-ins (the game's twist),
the full shop with machines (a drill rig, moles, dynamite), and now the
first four biomes with a slab boss at the bottom of each, Plate Cores and
the Workshop's pick tiers, and finds to collect. It is waiting for the
owner's play-test. See [ROADMAP.md](ROADMAP.md).

## Run it

Needs Node 22.12 or newer and a browser with WebGL2.

```bash
npm install
```

```bash
npm run dev
```

Then open the printed address. `/` is the game, `/fx` the effects lab,
`/art` the art gallery.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Typecheck and build the static site into `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm test` | Unit tests |
| `npm run smoke` | End-to-end test with real mouse input (needs Playwright installed globally) |
| `npm run verify` | Tests + build + smoke test on the production bundle |
| `npm run art:png` | Render the art gallery to `artifacts/art.png` |

## Controls

Click or hold to dig. Rock needs support: cut a block loose (along a pale
seam, from your shaft to the wall) and it comes down. Hover a tile to see
what its removal would drop; hold Shift for the stress view. Move the
pointer over loose ore to send it to the lift. Buy upgrades in the Shop tab
(hold a price to keep buying). Mouse wheel looks up and down. M mutes, F3 shows frame time, F4 cycles render
targets. Graphics options and "New game" are in the Display tab. The game
saves by itself. Details and what to judge: [docs/PLAYTEST.md](docs/PLAYTEST.md).

## Deploy to Vercel

Import this repository in Vercel. `vercel.json` already sets the Vite preset,
the build command, the output folder and the `/art` and `/fx` routes. The game is a
static site with no server code, so it fits the free Hobby plan.

## Documentation

| File | Contents |
| --- | --- |
| [USER_QUESTIONS.md](USER_QUESTIONS.md) | Questions and the owner's answers |
| [ROADMAP.md](ROADMAP.md) | The eleven milestones and their checklists |
| [CHANGELOG.md](CHANGELOG.md) | What changed |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Why the plan is what it is |
| [docs/GDD.md](docs/GDD.md) | Game design, including the cave-in mechanic |
| [docs/CONTENT.md](docs/CONTENT.md) | Every upgrade, blueprint, perk, set, boss and event |
| [docs/ART_GUIDE.md](docs/ART_GUIDE.md) | Art direction and the art pipeline |
| [docs/RENDERING.md](docs/RENDERING.md) | The WebGL2 renderer: frame graph, lighting, effect catalog, quality tiers |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Code structure, saves, Steam readiness |
| [docs/BALANCE.md](docs/BALANCE.md) | Pacing targets and formulas |
| [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) | What release-ready means |
| [docs/PLAYTEST.md](docs/PLAYTEST.md) | What to try after each milestone |
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | Rules for coding agents |
