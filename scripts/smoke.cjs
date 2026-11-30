#!/usr/bin/env node
/**
 * End-to-end smoke test with real mouse and keyboard input in headless
 * Chromium. Run it after every gameplay change: `npm run smoke`.
 *
 * It checks the things unit tests cannot: that the page boots without
 * console errors, that pointer coordinates map onto the right tiles, that
 * holding the button digs, that the camera follows, that UI buttons click,
 * and that both forms of the /sprites route render.
 *
 *   node scripts/smoke.cjs          against the Vite dev server
 *   node scripts/smoke.cjs --dist   against the production build in dist/
 *
 * Playwright comes from the global install (see scripts/shot.cjs).
 */
const assert = require('node:assert/strict');

async function main() {
  const { chromium } = require('playwright');
  const { createServer, preview } = await import('vite');
  // --dist tests the production build in dist/ (run `npm run build` first)
  const useDist = process.argv.includes('--dist');
  const server = useDist
    ? await preview({ logLevel: 'error', preview: { port: 5197, strictPort: false, host: '127.0.0.1' } })
    : await createServer({ logLevel: 'error', server: { port: 5198, strictPort: false, host: '127.0.0.1' } });
  if (!useDist) await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const browser = await chromium.launch();
  const errors = [];
  let step = 'start';

  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => errors.push(`[${step}] ${e}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`[${step}] ${m.text()}`);
    });

    const state = () =>
      page.evaluate(() => {
        const { game } = window.__bb;
        return {
          depth: game.depth,
          broken: game.world.tilesBroken,
          cols: game.world.cols,
          camX: game.camera.px,
          camY: game.camera.py,
          power: game.pickPower,
          radius: game.pickRadius,
          seed: game.world.seed,
          hover: game.hover,
        };
      });
    const box = async () => page.locator('canvas.screen').boundingBox();
    /** Moves the pointer to internal (320x180) coordinates. */
    const moveTo = async (x, y) => {
      const b = await box();
      await page.mouse.move(b.x + ((x + 0.5) / 320) * b.width, b.y + ((y + 0.5) / 180) * b.height);
    };

    // ---- boot
    step = 'boot';
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas.screen');
    await page.waitForFunction(() => window.__bb !== undefined);
    const b = await box();
    assert.equal(b.width, 1280, 'canvas is scaled 4x to fill a 1280x720 window');
    assert.equal(b.height, 720);
    let s = await state();
    assert.equal(s.cols, 32, 'default shaft is 32 tiles wide');
    assert.equal(s.depth, 0);
    assert.equal(s.camY, -80, 'camera starts at the surface with 10 rows of sky');

    // ---- pointer mapping: the grass row is at screen y 80..87
    step = 'hover';
    await moveTo(120, 84);
    await page.waitForTimeout(400);
    s = await state();
    assert.equal(s.hover.row, 0, 'pointer on the grass row hovers row 0');
    assert.equal(s.hover.col, Math.floor((120 - 8 + s.camX) / 8), 'hovered column matches the camera pan');

    // ---- one click = one hit; grass has 3 HP at the surface
    step = 'click';
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(150);
    assert.equal((await state()).broken, 0, 'one hit does not break a 3 HP tile');
    for (let i = 0; i < 2; i++) {
      await page.mouse.down();
      await page.mouse.up();
      await page.waitForTimeout(150);
    }
    s = await state();
    assert.equal(s.broken, 1, 'three clicks break the first tile');
    assert.equal(s.depth, 1);

    // ---- holding digs repeatedly, straight down, and the camera follows
    step = 'hold';
    // key presses are read once per simulation tick, so leave a few ticks between them
    const press = async (code) => {
      await page.keyboard.press(code);
      await page.waitForTimeout(80);
    };
    for (let i = 0; i < 3; i++) await press('BracketRight');
    assert.equal((await state()).power, 8, '] doubles pick power');
    await page.mouse.down();
    for (let row = 1; row <= 12; row++) {
      const cam = (await state()).camY;
      await moveTo(120, row * 8 + 4 - cam);
      await page.waitForTimeout(450);
    }
    await page.mouse.up();
    s = await state();
    assert.ok(s.depth >= 8, `holding the button dug down (depth ${s.depth})`);
    await page.waitForTimeout(1200);
    s = await state();
    assert.ok(s.camY > -80, `camera followed the dig front (camY ${s.camY})`);

    // ---- sideways pan follows the pointer
    step = 'pan';
    await moveTo(12, 40);
    await page.waitForTimeout(700);
    assert.equal((await state()).camX, 0, 'pointer at the left edge pans fully left');
    await moveTo(228, 40);
    await page.waitForTimeout(700);
    assert.equal((await state()).camX, 32, 'pointer at the right edge pans fully right');

    // ---- radius key
    step = 'keys';
    await press('Equal');
    assert.equal((await state()).radius, 0.5, '= widens the pick radius');
    await press('Minus');
    assert.equal((await state()).radius, 0);

    // ---- UI button: NEW WORLD regenerates
    step = 'button';
    const seedBefore = (await state()).seed;
    await moveTo(276, 152);
    await page.waitForTimeout(100);
    await page.mouse.down();
    await page.waitForTimeout(100);
    await page.mouse.up();
    await page.waitForTimeout(200);
    s = await state();
    assert.notEqual(s.seed, seedBefore, 'NEW WORLD creates a new seed');
    assert.equal(s.broken, 0);

    // ---- layout experiment: ?cols=28 has no sideways pan
    step = 'cols';
    await page.goto(base + '/?cols=28', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__bb !== undefined);
    await moveTo(228, 40);
    await page.waitForTimeout(400);
    s = await state();
    assert.equal(s.cols, 28);
    assert.equal(s.camX, 0, '28-wide shaft never pans');

    // ---- sprite sheet, both route forms
    for (const route of ['/sprites', '/#/sprites']) {
      step = `sprites ${route}`;
      await page.goto(base + route, { waitUntil: 'networkidle' });
      await page.waitForSelector('h1');
      const canvases = await page.locator('canvas').count();
      assert.ok(canvases > 40, `${route} shows the sprite grid (${canvases} canvases)`);
    }

    assert.deepEqual(errors, [], 'no console or page errors');
    console.log(`smoke test passed (${useDist ? 'production build' : 'dev server'})`);
  } catch (e) {
    console.error(`smoke test FAILED at step "${step}"`);
    console.error(e.message ?? e);
    if (errors.length > 0) console.error('page errors:\n' + errors.join('\n'));
    process.exitCode = 1;
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
