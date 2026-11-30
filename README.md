# BEDROCK Breakers

An incremental digging game where the rock has weight. Dig a mine shaft in
cross-section, haul ore to the surface, upgrade, and work down through seven
biomes and their bedrock slabs. Rock needs support: tunnel under it, knock
out the last pillar, and the whole mass comes down.

Pixel art, built for desktop (Steam target), playable in the browser.
TypeScript + Vite + plain Canvas 2D.

**Status:** the code is the first prototype (milestone 0). The plan was
reworked after its play-test; the next step is milestone 1, the new look.
See [ROADMAP.md](ROADMAP.md) and [docs/DECISIONS.md](docs/DECISIONS.md).

## Run it

Needs Node 22.12 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the printed address. The sprite sheet is at `/sprites`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Typecheck and build the static site into `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm test` | Unit tests |
| `npm run smoke` | End-to-end test with real mouse input (needs Playwright installed globally) |
| `npm run verify` | Tests + build + smoke test on the production bundle |
| `npm run sprites:png` | Render the sprite sheet to `artifacts/sprites.png` |

## Controls (prototype)

Click or hold to dig. Move the pointer to pan across the shaft. Mouse wheel
looks up and down. Temporary dev keys: `[` `]` pick power, `-` `=` pick radius.
Details and a play-test checklist: [docs/PLAYTEST.md](docs/PLAYTEST.md).

## Deploy to Vercel

Import this repository in Vercel. `vercel.json` already sets the Vite preset,
the build command, the output folder and the `/sprites` route. The game is a
static site with no server code, so it fits the free Hobby plan.

## Documentation

| File | Contents |
| --- | --- |
| [USER_QUESTIONS.md](USER_QUESTIONS.md) | Open questions with recommended defaults |
| [ROADMAP.md](ROADMAP.md) | The eleven milestones and their checklists |
| [CHANGELOG.md](CHANGELOG.md) | What changed |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Why the plan is what it is |
| [docs/GDD.md](docs/GDD.md) | Game design, including the cave-in mechanic |
| [docs/CONTENT.md](docs/CONTENT.md) | Every upgrade, blueprint, perk, set, boss and event |
| [docs/ART_GUIDE.md](docs/ART_GUIDE.md) | Art direction and the art pipeline |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Code structure, rendering, saves, Steam readiness |
| [docs/BALANCE.md](docs/BALANCE.md) | Pacing targets and formulas |
| [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) | What release-ready means |
| [docs/PLAYTEST.md](docs/PLAYTEST.md) | What to try after each milestone |
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | Rules for coding agents |
