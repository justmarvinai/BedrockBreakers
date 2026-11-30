# BEDROCK Breakers

A pixel-art incremental digging game. A side-view cross-section of a mine
shaft: click and hold to break tiles, haul ore to the surface, upgrade, dig
through seven biomes and their bedrock slabs, reach the Core, and start again
stronger.

TypeScript + Vite + plain Canvas 2D. 320x180 internal resolution, Endesga 32
palette, every sprite defined in code.

**Status:** milestone 1 of 7 (foundation). See [ROADMAP.md](ROADMAP.md).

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

## Controls (milestone 1)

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
| [USER_QUESTIONS.md](USER_QUESTIONS.md) | Open design questions with recommended defaults |
| [ROADMAP.md](ROADMAP.md) | The seven milestones and their checklists |
| [CHANGELOG.md](CHANGELOG.md) | What changed in each milestone |
| [docs/GDD.md](docs/GDD.md) | Game design |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Code structure, save format, Electron readiness |
| [docs/ART_GUIDE.md](docs/ART_GUIDE.md) | Palette, sprite rules, art review workflow |
| [docs/BALANCE.md](docs/BALANCE.md) | Numbers, formulas, pacing targets |
| [docs/PLAYTEST.md](docs/PLAYTEST.md) | What to try after each milestone |
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | Rules for coding agents |
