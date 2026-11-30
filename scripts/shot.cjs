#!/usr/bin/env node
/**
 * Screenshot tool: starts a Vite dev server, opens a route in headless
 * Chromium and saves a PNG. Used to review art and UI without a human.
 *
 *   node scripts/shot.cjs --route /art --out artifacts/art.png --full --w 1500
 *   node scripts/shot.cjs --route "/?q=high" --w 2560 --h 1440 --dig 30 --tile 12,28
 *   node scripts/shot.cjs --out artifacts/game.png --eval "window.__bb.game.sim.cash = 5000"
 *   node scripts/shot.cjs --out artifacts/dig.png --w 1920 --h 1080 --dig 40 --tile 12,38
 *
 * Options
 *   --route <path>    page to open (default "/")
 *   --out <file>      output PNG (default artifacts/shot.png)
 *   --full            capture the whole scrollable page
 *   --w / --h         viewport size (default 1280x720)
 *   --dpr <n>         device scale factor (default 1)
 *   --eval <js>       JavaScript to run in the page before the capture
 *   --dig <rows>      dig a ragged pit this many rows deep (uses window.__bb)
 *   --mouse <x,y>     move the pointer to art-pixel coordinates
 *   --tile <c,r>      move the pointer onto a world cell
 *   --hold <code>     keep a key down during the capture, e.g. ShiftLeft (stress view)
 *   --wait <ms>       extra wait before the capture (default 300)
 *
 * Playwright is resolved from the global install (NODE_PATH); it is not a
 * project dependency, so Vercel builds stay light.
 */
const fs = require('node:fs');
const path = require('node:path');

function parseArgs(argv) {
  const args = { route: '/', out: 'artifacts/shot.png', w: 1280, h: 720, dpr: 1, wait: 600 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    if (key === 'full') args.full = true;
    else args[key] = argv[++i];
  }
  for (const k of ['w', 'h', 'dpr', 'wait', 'dig']) if (args[k] !== undefined) args[k] = Number(args[k]);
  return args;
}

/** Digs a ragged pit by damaging tiles directly, row by row from the top. */
function digScript(rows) {
  return `(() => {
    const { game } = window.__bb;
    const w = game.world;
    const mid = Math.floor(w.cols / 2);
    for (let r = 0; r < ${rows}; r++) {
      const half = 2 + ((r * 7) % 4);
      const shift = Math.round(Math.sin(r * 0.45) * 3);
      for (let c = mid + shift - half; c <= mid + shift + half; c++) w.damage(c, r, Infinity);
    }
    // the lift's two columns, all the way down, so the cage can reach the bottom
    for (let r = 0; r < ${rows}; r++) for (const c of [mid - 1, mid]) w.damage(c, r, Infinity);
    // a side gallery, so there is an overhang and a cave to light
    const gr = Math.max(2, ${rows} - 5);
    for (let c = 2; c < mid; c++) for (let r = gr; r < gr + 3; r++) w.damage(c, r, Infinity);
    // leave a few cracked tiles around the bottom of the pit
    for (let i = 0; i < 10; i++) {
      const c = mid - 5 + i, r = ${rows} - 1 + (i % 2);
      w.damage(c, r, w.maxHpAt(c, r) * (0.3 + (i % 3) * 0.25));
    }
    game.refresh();
  })()`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { chromium } = require('playwright');
  const { createServer } = await import('vite');

  const server = await createServer({ logLevel: 'error', server: { port: 5199, strictPort: false, host: '127.0.0.1' } });
  await server.listen();
  const address = server.httpServer.address();
  const base = `http://127.0.0.1:${address.port}`;

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: args.w, height: args.h }, deviceScaleFactor: args.dpr });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto(base + args.route, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas');
    if (args.dig) await page.evaluate(digScript(args.dig));
    if (args.eval) await page.evaluate(args.eval);
    // pointer position: --mouse in art pixels, or --tile as a world cell
    let target = null;
    if (args.mouse) target = String(args.mouse).split(',').map(Number);
    if (args.tile) {
      const [c, r] = String(args.tile).split(',').map(Number);
      target = await page.evaluate(
        ([c, r]) => {
          const { game } = window.__bb;
          return [c * 16 + 8 - game.camX, r * 16 + 8 - game.camera.y];
        },
        [c, r],
      );
    }
    if (target) {
      const view = await page.evaluate(() => ({ w: window.__bb.display.w, h: window.__bb.display.h }));
      const box = await page.locator('canvas.screen').boundingBox();
      await page.mouse.move(box.x + ((target[0] + 0.5) / view.w) * box.width, box.y + ((target[1] + 0.5) / view.h) * box.height);
    }
    if (args.hold) await page.keyboard.down(args.hold);
    await page.waitForTimeout(args.wait);
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    await page.screenshot({ path: args.out, fullPage: Boolean(args.full) });
    console.log(`saved ${args.out}`);
    if (errors.length > 0) {
      console.error('page errors:\n' + errors.join('\n'));
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
