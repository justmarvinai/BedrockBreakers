#!/usr/bin/env node
/**
 * End-to-end smoke test with real mouse and keyboard input in headless
 * Chromium. Run it after every gameplay or rendering change: `npm run smoke`.
 *
 * It checks what unit tests cannot: the page boots and draws with WebGL2
 * without errors, the view fills the window at whole-number scales for
 * several resolutions, pointer positions land on the right tiles, clicking
 * and holding dig, the camera follows, ore becomes gems that ride the lift
 * and sell, the shop sells upgrades, a block of rock that is cut loose comes
 * down as a cave-in and leaves rubble, the game saves and loads, the title
 * screen, pause menu, settings and save slots work (with export to a file
 * and import from one), the renderer survives a lost GPU context, and the
 * debug pages render.
 *
 *   node scripts/smoke.cjs          against the Vite dev server
 *   node scripts/smoke.cjs --dist   against the production build in dist/
 *
 * Headless Chromium renders through a software GPU, so this proves
 * correctness only. It runs at Low quality to stay fast; never read
 * performance numbers from it. Playwright comes from the global install.
 */
const assert = require('node:assert/strict');

async function main() {
  const { chromium } = require('playwright');
  const { createServer, preview } = await import('vite');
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
        const { game, display, device } = window.__bb;
        return {
          depth: game.depth,
          broken: game.world.tilesBroken,
          cols: game.world.cols,
          camX: game.camX,
          camY: game.camera.y,
          power: game.sim.power,
          cash: game.sim.cash,
          earned: game.sim.earned,
          levels: { ...game.sim.levels },
          gems: game.sim.gems.count,
          lift: { load: game.sim.lift.load, phase: game.sim.lift.phase, y: game.sim.lift.y },
          stats: { ...game.sim.stats },
          preview: game.sim.preview.tiles,
          falling: game.sim.collapse.bodies.count,
          trembling: game.sim.collapse.unstableCount,
          // the Topsoil only: the Ruins' rooms are generated full of rubble
          rubble: game.sim.world.countLoose(0, 99),
          boss: game.ui.bossShown,
          slab: { current: game.sim.slabs.current, hp: game.sim.slabs.hp[0], met: game.sim.slabs.met },
          cores: game.sim.cores,
          tier: game.sim.pickTier,
          stressView: game.stressView,
          tutorial: game.tutorial.caveStep,
          onboarding: game.sim.onboarding,
          seismo: game.sim.seismo,
          saved: game.store !== null,
          hover: game.hover,
          chips: game.fx.chips.count,
          tab: game.ui.tab,
          aim: game.aim,
          settings: { ...game.settings },
          quality: game.frame.quality.name,
          view: [display.w, display.h, display.scale],
          canvas: [display.canvas.width, display.canvas.height],
          glError: device.error(),
          lost: device.lost,
        };
      });
    /** Moves the pointer to art-pixel coordinates. */
    const moveTo = async (x, y) => {
      const { box, w, h } = await page.evaluate(() => {
        const d = window.__bb.display;
        const r = d.canvas.getBoundingClientRect();
        return { box: { x: r.left, y: r.top, width: r.width, height: r.height }, w: d.w, h: d.h };
      });
      await page.mouse.move(box.x + ((x + 0.5) / w) * box.width, box.y + ((y + 0.5) / h) * box.height);
    };
    /** Screen position (art pixels) of the center of a world cell. */
    const cell = (col, row) =>
      page.evaluate(([c, r]) => [c * 16 + 8 - window.__bb.game.camX, r * 16 + 8 - window.__bb.game.camera.y], [col, row]);
    const click = async () => {
      await page.mouse.down();
      await page.waitForTimeout(60);
      await page.mouse.up();
      await page.waitForTimeout(140);
    };
    /** Clicks an interface control by the id it registered this tick. */
    const press = async (id) => {
      const rect = () => page.evaluate((id) => window.__bb.game.ui.rects.get(id) ?? null, id);
      let r = await rect();
      assert.ok(r, `interface control "${id}" exists`);
      // a control that is still sliding into place (a new tab makes the others move) is aimed at once it stands still
      for (let tries = 0; tries < 10; tries++) {
        await page.waitForTimeout(100);
        const again = await rect();
        assert.ok(again, `interface control "${id}" stays`);
        if (again.x === r.x && again.y === r.y) break;
        r = again;
      }
      await moveTo(r.x + r.w / 2, r.y + r.h / 2);
      await page.waitForTimeout(120);
      await click();
    };
    const key = async (code) => {
      await page.keyboard.press(code);
      await page.waitForTimeout(90); // keys are read once per simulation tick
    };
    /** The menu screen on top (title, slots, pause, settings), or null. */
    const menu = () => page.evaluate(() => window.__bb.game.menus.screen);
    const simTicks = () => page.evaluate(() => window.__bb.game.sim.ticks);
    /** After a menu closes the shaft slides back between the panels: wait until it is there before aiming at cells. */
    const settle = () => page.waitForFunction(() => window.__bb.game.camX === -window.__bb.game.layout.shaftX && Math.abs(window.__bb.game.camera.y - window.__bb.game.camera.prevY) < 0.01);

    // ---- boot
    step = 'boot';
    await page.goto(base + '/?q=low&seed=7', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__bb !== undefined);
    await page.waitForTimeout(500);
    let s = await state();
    assert.deepEqual(s.view, [640, 360, 2], '1280x720 gives a 640x360 view at 2x');
    assert.deepEqual(s.canvas, [1280, 720], 'the canvas fills the window');
    assert.equal(s.cols, 24, 'the shaft is 24 tiles wide');
    assert.equal(s.depth, 0);
    assert.equal(s.quality, 'low');
    assert.equal(s.glError, '', 'no WebGL error after the first frames');
    // level-ups wait for their own step: their perk cards cover the play area and would take the clicks below
    await page.evaluate(() => {
      window.__bb.game.sim.perks.levelAt = Infinity;
    });

    // the picture is not blank: sky at the top, ground below
    const shot = await page.screenshot({ clip: { x: 300, y: 20, width: 4, height: 4 } });
    assert.ok(shot.length > 80, 'the canvas produced an image');

    // ---- pointer mapping
    step = 'hover';
    let [x, y] = await cell(10, 0);
    await moveTo(x, y);
    await page.waitForTimeout(300);
    s = await state();
    assert.deepEqual(s.hover, { col: 10, row: 0 }, 'the pointer lands on the tile it is over');

    // ---- one click = one hit of a bare pick (1 damage): the first tile takes as many clicks as it has HP
    step = 'click';
    const hp = await page.evaluate(() => window.__bb.game.world.maxHpAt(10, 0));
    assert.ok(hp >= 2, 'a surface tile takes more than one hit');
    for (let i = 1; i < hp; i++) await click();
    assert.equal((await state()).broken, 0, `${hp - 1} hits do not break a ${hp} HP tile`);
    await click();
    s = await state();
    assert.equal(s.broken, 1, `${hp} clicks break the first tile`);
    assert.equal(s.depth, 1);
    assert.ok(s.chips > 0, 'breaking a tile throws chips');

    // ---- holding digs repeatedly; the view stays where it is while the dig is in view,
    // the wheel moves it, and Home brings it back to the dig front
    step = 'hold';
    await key('BracketRight');
    assert.equal(await page.evaluate(() => window.__bb.game.sim.cheatPower), 1, 'developer keys are off without ?debug');
    await page.evaluate(() => {
      window.__bb.game.sim.cheatPower = 8;
    });
    const camBefore = (await state()).camY;
    await page.mouse.down();
    for (let row = 1; row <= 6; row++) {
      [x, y] = await cell(10, row);
      await moveTo(x, y);
      await page.waitForTimeout(420);
    }
    await page.mouse.up();
    s = await state();
    assert.ok(s.depth >= 5, `holding the button dug down (depth ${s.depth})`);
    await page.waitForTimeout(600);
    s = await state();
    assert.equal(s.camY, camBefore, 'digging in view does not move the view');
    // at the bottom edge of the view, the view comes down after the pick
    await page.mouse.down();
    for (let row = 7; row <= 12; row++) {
      [x, y] = await cell(10, row);
      await moveTo(x, y);
      await page.waitForTimeout(420);
    }
    await page.mouse.up();
    await page.waitForTimeout(800);
    s = await state();
    assert.ok(s.depth >= 8, `holding the button dug on down (depth ${s.depth})`);
    assert.ok(s.camY > camBefore, `a dig at the bottom edge brings the view down (${camBefore} -> ${s.camY})`);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(600);
    const scrolled = (await state()).camY;
    assert.ok(scrolled > camBefore, `the wheel moves the view down (${camBefore} -> ${scrolled})`);
    await page.mouse.wheel(0, -900);
    await page.waitForTimeout(600);
    assert.ok((await state()).camY < scrolled, 'and up again');
    await key('Home');
    await page.waitForTimeout(800);
    s = await state();
    const home = await page.evaluate(() => window.__bb.game.camera.followY(window.__bb.display.h));
    assert.ok(Math.abs(s.camY - home) < 2, `Home goes back to the dig front (${s.camY} vs ${home})`);
    assert.equal(s.glError, '');

    // ---- ore -> gems -> lift -> sale. Column 10, row 1 is coal in this seed, and
    // close enough to the cage at the surface for the magnet to pull it in.
    step = 'sale';
    await page.waitForFunction(() => window.__bb.game.sim.earned > 0, null, { timeout: 20000 });
    s = await state();
    assert.ok(s.cash > 0, `the lift sold the ore (cash ${s.cash})`);
    assert.equal(s.lift.load, 0, 'the cage is empty after selling');

    // ---- shop: one click buys one level; holding keeps buying
    step = 'shop';
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 100;
    });
    await press('shop:pickPower');
    s = await state();
    assert.equal(s.levels.pickPower, 1, 'a click on the price buys one level');
    assert.equal(Math.round(s.cash), 90, 'and costs its price');
    assert.ok(s.power > 1, 'pick power went up');
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 10000;
    });
    await page.mouse.down();
    await page.waitForTimeout(1500);
    await page.mouse.up();
    await page.waitForTimeout(120);
    s = await state();
    assert.ok(s.levels.pickPower >= 4, `holding the price button keeps buying (level ${s.levels.pickPower})`);
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 0;
    });
    const levelBefore = s.levels.pickPower;
    await click();
    assert.equal((await state()).levels.pickPower, levelBefore, 'nothing is sold without the cash');
    assert.equal(s.saved, false, 'a seeded run is not saved');
    // the shop's groups: the first sale opened the lift and the ore values; Stone ore waits for 100 m
    const has = (id) => page.evaluate((id) => window.__bb.game.ui.rects.has(id), id);
    await press('group:lift');
    assert.ok(await has('shop:winch'), 'the first sale unlocked the lift upgrades');
    await press('group:geology');
    assert.ok(await has('shop:valueTopsoil'), 'and Topsoil ore value');
    assert.ok(!(await has('shop:valueStone')), 'Stone ore is still locked');
    // bulk buying: x10 buys ten levels with one click (on the Winch: Pick Power 25 would add Spark Strike)
    await press('group:lift');
    await press('bulk:1');
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 1e6;
    });
    await press('shop:winch');
    assert.equal((await state()).levels.winch, 10, 'x10 buys ten levels at once');
    await press('bulk:0');
    await press('group:pick');
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 0;
    });

    // ---- cave-in. The dug column 10 separates the ground left of it from the
    // rest; the soft seam at 8 m is the cut. Dig along it toward the wall with
    // real hits: the last tile is the keystone, and the block above comes down.
    step = 'cave-in';
    await page.evaluate(() => {
      window.__bb.game.sim.cheatPower = 64;
    });
    s = await state();
    assert.equal(s.stats.caveIns, 0);
    assert.equal(s.rubble, 0, 'no rubble before the first cave-in');
    [x, y] = await cell(9, 8);
    await moveTo(x, y); // the button has to go down over the ground, not over the shop
    await page.waitForTimeout(120);
    await page.mouse.down();
    for (let col = 9; col >= 1; col--) {
      [x, y] = await cell(col, 8);
      await moveTo(x, y);
      await page.waitForTimeout(300);
    }
    await page.mouse.up();
    assert.equal(await page.evaluate(() => window.__bb.game.world.isOpen(1, 8)), true, 'the seam is cut up to the last tile');
    assert.equal((await state()).stats.caveIns, 0, 'one tile still holds the block');
    [x, y] = await cell(0, 8);
    await moveTo(x, y);
    await page.waitForTimeout(250);
    s = await state();
    assert.equal(s.preview, 80, 'hovering the keystone shows what will fall: 10 columns x 8 rows');
    assert.equal(s.tutorial, 3, 'the tutorial names the keystone');
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(150);
    assert.equal((await state()).stressView, true, 'Shift shows the stress view');
    await page.keyboard.up('ShiftLeft');
    await click();
    await page.waitForFunction(() => window.__bb.game.sim.collapse.bodies.count > 0, null, { timeout: 5000 });
    await page.waitForFunction(() => !window.__bb.game.sim.collapse.busy, null, { timeout: 20000 });
    await page.waitForTimeout(600);
    s = await state();
    assert.equal(s.stats.caveIns, 1, 'the block came down');
    assert.equal(s.stats.biggestTiles, 80);
    // (falls hit with a share of the pick's damage a second: after the shop's first levels most of an 8-row fall shatters)
    assert.ok(s.rubble >= 1, `it left rubble (${s.rubble} tiles)`);
    assert.ok(s.rubble + s.stats.shattered >= 80, 'every tile of it is rubble or was shattered');
    assert.ok(s.seismo > 0, 'the seismograph registered it');
    assert.equal(s.tutorial, 4, 'the tutorial explains what happened');
    assert.equal(s.glError, '', 'a cave-in renders without WebGL errors');
    // the Gravity group of the shop is open now
    await press('group:gravity');
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 1000;
    });
    await press('shop:collapsePower');
    assert.equal((await state()).levels.collapsePower, 1, 'Collapse Power can be bought');
    await press('group:pick');
    await press('tab:journal');
    assert.equal((await state()).tab, 'journal', 'the Journal tab opens');
    await press('tab:shop');

    // ---- machines: the drill rig bores the lift shaft, a mole comes out,
    // Overdrive is key 2, dynamite is key 1 or the button on the ability bar
    step = 'machines';
    await page.evaluate(() => {
      const sim = window.__bb.game.sim;
      Object.assign(sim.levels, { drillPower: 5, headcount: 1, powder: 1 });
      sim.recompute();
      sim.explosives.charges = 1;
    });
    await page.waitForFunction(() => window.__bb.game.sim.crew.moles.length === 1, null, { timeout: 5000 });
    const rigRow = await page.evaluate(() => window.__bb.game.sim.drill.row);
    await page.waitForFunction((r) => window.__bb.game.sim.drill.row > r, rigRow, { timeout: 20000 });
    await key('Digit2');
    assert.ok(await page.evaluate(() => window.__bb.game.sim.drill.overdriving), 'key 2 starts an Overdrive');
    [x, y] = await cell(18, 5);
    await moveTo(x, y);
    await page.waitForTimeout(150);
    await key('Digit1');
    await page.waitForFunction(() => window.__bb.game.sim.stats.blasts === 1, null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => window.__bb.game.sim.explosives.charges), 0, 'the throw used the charge');
    assert.equal((await state()).glError, '', 'a dynamite blast renders without WebGL errors');
    await page.evaluate(() => {
      window.__bb.game.sim.explosives.charges = 1;
    });
    await press('ability:dynamite');
    assert.equal((await state()).aim, 'dynamite', 'the dynamite button starts aiming');
    // the bar lies over the ground: pressing it must not swing the pick
    assert.ok((await page.evaluate(() => window.__bb.game.sim.sinceSwing)) > 0.25, 'the button press did not dig');
    [x, y] = await cell(18, 5);
    await moveTo(x, y);
    await page.waitForTimeout(120);
    await page.mouse.down({ button: 'right' });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(150);
    assert.equal((await state()).aim, null, 'a right-click cancels aiming');
    await press('tab:crew');
    assert.equal((await state()).tab, 'crew', 'the Crew tab opens');
    await press('tab:shop');

    // ---- the first slab: the shaft is cut down onto the Hardpan (a debug edit), then
    // real clicks go into its pool, break it, and its Plate Cores build a pick
    step = 'slab';
    assert.ok(!(await has('tab:workshop')), 'no Workshop tab before the first Plate Core');
    await page.evaluate(() => {
      const g = window.__bb.game;
      const w = g.world;
      for (let r = 0; r <= 96; r++) for (const c of [10, 11, 12]) if (w.isSolid(c, r)) w.damage(c, r, Infinity);
      g.refresh();
      g.sim.cheatPower = 1;
    });
    await page.waitForFunction(() => window.__bb.game.ui.bossShown, null, { timeout: 5000 });
    s = await state();
    assert.equal(s.slab.met & 1, 1, 'the Hardpan has been met');
    const pool = s.slab.hp;
    [x, y] = await cell(11, 97);
    await moveTo(x, y);
    await page.waitForTimeout(150);
    await click();
    s = await state();
    assert.ok(s.slab.hp < pool, `a click on the plate goes into its pool (${pool} -> ${s.slab.hp})`);
    assert.ok(s.depth <= 97, 'nothing is dug below the plate');
    await page.evaluate(() => {
      window.__bb.game.sim.cheatPower = 1e9;
    });
    await click();
    await page.waitForFunction(() => window.__bb.game.sim.slabs.current !== 0, null, { timeout: 5000 });
    await page.waitForTimeout(300);
    s = await state();
    assert.equal(s.stats.slabs, 1, 'the Hardpan broke');
    assert.ok(s.cores >= 3, `and left Plate Cores (${s.cores})`);
    assert.ok(s.stats.caches >= 1, 'and its chest');
    assert.equal(s.boss, false, 'the boss bar is gone');
    assert.equal(s.glError, '', 'a slab breaking renders without WebGL errors');
    await press('tab:workshop');
    assert.equal((await state()).tab, 'workshop', 'the Workshop tab opens');
    const coresBefore = (await state()).cores;
    await press('blueprint:copperPick');
    s = await state();
    assert.equal(s.tier, 1, 'Plate Cores build the Copper Pick');
    assert.equal(coresBefore - s.cores, 3, 'for three of them');
    await press('tab:shop');

    // ---- the factory: below 30 m its tab is there; the Smelter is built with cash, the Forge with ingots
    step = 'factory';
    assert.ok(await has('tab:factory'), 'the Factory tab appears below 30 m');
    await press('tab:factory');
    assert.equal((await state()).tab, 'factory', 'the Factory tab opens');
    await page.evaluate(() => {
      const sim = window.__bb.game.sim;
      sim.cash = Math.max(sim.cash, 1000);
    });
    await press('floor:smelter');
    let floors = await page.evaluate(() => ({ ...window.__bb.game.sim.factory.levels }));
    assert.equal(floors.smelter, 1, 'the Smelter is built for cash');
    const power = await page.evaluate(() => window.__bb.game.sim.power);
    await page.evaluate(() => {
      window.__bb.game.sim.factory.ingots = 3;
    });
    await press('floor:forge');
    floors = await page.evaluate(() => ({ ...window.__bb.game.sim.factory.levels }));
    assert.equal(floors.forge, 1, 'ingots build the Forge');
    assert.ok((await page.evaluate(() => window.__bb.game.sim.power)) > power, 'the Forge makes the pick stronger');
    // the swarm: a Drone Bay of three drones, and one of them put on a job with the +
    await page.evaluate(() => {
      const sim = window.__bb.game.sim;
      sim.factory.levels.droneBay = 5;
      sim.recompute();
    });
    await page.waitForFunction(() => window.__bb.game.ui.rects.has('drone:hauler:more'), null, { timeout: 5000 });
    await press('drone:hauler:more');
    await page.waitForFunction(() => window.__bb.game.sim.drones.jobs.hauler === 1, null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => window.__bb.game.sim.drones.list.filter((d) => d.role === 'hauler').length), 1, 'the + puts a drone on a job');
    await press('drone:hauler:less');
    await page.waitForFunction(() => window.__bb.game.sim.drones.jobs.hauler === 0, null, { timeout: 5000 });
    // (the swarm goes again: what it frees would be paid out at a later load and spoil the sums of the save step)
    await page.evaluate(() => {
      const sim = window.__bb.game.sim;
      sim.factory.levels.droneBay = 0;
      sim.recompute();
    });
    assert.equal((await state()).glError, '', 'the factory renders without WebGL errors');
    await press('tab:shop');

    // ---- the deep biomes: the shaft is cut into the Magma (a debug edit); then real input
    // breaks a lava pocket, holds the pick on hot rock until it overheats, builds the Flare
    // in the Workshop's Abilities group and throws one with key 3
    step = 'deep';
    await page.evaluate(() => {
      const g = window.__bb.game;
      const sim = g.sim;
      const w = g.world;
      for (let b = 0; b < 4; b++) if (!sim.slabs.isBroken(b)) sim.slabs.breakSlab(b);
      for (let r = 0; r <= 430; r++) for (const c of [10, 11, 12]) if (w.isSolid(c, r)) w.damage(c, r, Infinity);
      // a lava pocket beside the shaft, plain basalt on the other side
      w.setTile(13, 424, 46);
      w.setTile(9, 420, 60);
      sim.cheatPower = 1e30;
      g.refresh();
    });
    await page.waitForTimeout(600);
    [x, y] = await cell(13, 424);
    await moveTo(x, y);
    await page.waitForTimeout(150);
    await click();
    await page.waitForFunction(() => window.__bb.game.sim.lava.count > 0, null, { timeout: 5000 });
    assert.ok(await page.evaluate(() => window.__bb.game.sim.heat.level > 0), 'breaking a lava pocket by pick heats the pick');
    await page.evaluate(() => {
      window.__bb.game.sim.cheatPower = 1;
    });
    [x, y] = await cell(9, 420);
    await moveTo(x, y);
    await page.waitForTimeout(150);
    await page.mouse.down();
    await page.waitForFunction(() => window.__bb.game.sim.heat.overheated, null, { timeout: 30000 });
    await page.mouse.up();
    const swung = await page.evaluate(() => window.__bb.game.sim.sinceSwing);
    await click();
    assert.ok((await page.evaluate(() => window.__bb.game.sim.sinceSwing)) > swung, 'an overheated pick does not strike');
    assert.equal((await state()).glError, '', 'lava and heat render without WebGL errors');
    await page.evaluate(() => {
      window.__bb.game.sim.cores += 2;
    });
    await press('tab:workshop');
    await press('workshop:abilities');
    await press('blueprint:flare');
    assert.ok(await page.evaluate(() => window.__bb.game.sim.blueprints.has('flare')), 'the Flare is built in the Abilities group');
    [x, y] = await cell(11, 418);
    await moveTo(x, y);
    await page.waitForTimeout(150);
    await key('Digit3');
    await page.waitForFunction(() => window.__bb.game.sim.flares.length === 1, null, { timeout: 5000 });
    await press('tab:shop');
    await page.evaluate(() => {
      window.__bb.game.sim.cheatPower = 64;
    });

    // ---- milestone 7: a level-up deals perk cards over the play area and a real click
    // takes one; the Museum tab comes with the first piece; the Journal's pages; a lost
    // cart rolling over the shaft's floor is caught with a click
    step = 'meta';
    await page.evaluate(() => {
      const pk = window.__bb.game.sim.perks;
      pk.levelAt = -Infinity;
      pk.addXp(pk.need - pk.xp + 1);
    });
    await page.waitForFunction(() => window.__bb.game.ui.perksOpen, null, { timeout: 5000 });
    await page.waitForTimeout(800); // the cards take no click in their first moment
    const taken = () => page.evaluate(() => [...window.__bb.game.sim.perks.points.values()].reduce((a, b) => a + b, 0));
    const pointsBefore = await taken();
    await press('perk:1');
    await page.waitForFunction(() => window.__bb.game.sim.perks.offers.length === 0, null, { timeout: 5000 });
    assert.ok((await taken()) > pointsBefore, 'a click on a card takes its perk');
    await page.waitForFunction(() => !window.__bb.game.ui.perksOpen, null, { timeout: 5000 });
    // (the lava pocket above may have held a piece: start the museum empty)
    await page.evaluate(() => {
      const sim = window.__bb.game.sim;
      sim.perks.levelAt = Infinity;
      sim.collection.clear();
    });
    await page.waitForTimeout(150);
    assert.ok(!(await has('tab:museum')), 'no Museum tab before the first piece');
    await page.evaluate(() => window.__bb.game.sim.collection.set('oldCoin', 1));
    await page.waitForTimeout(200);
    await press('tab:museum');
    assert.equal((await state()).tab, 'museum', 'the Museum tab opens');
    await press('tab:journal');
    await press('journal:trophies');
    assert.equal(await page.evaluate(() => window.__bb.game.ui.journalPage), 'trophies', 'the Journal turns to its trophies');
    await press('journal:contracts');
    assert.equal(await page.evaluate(() => window.__bb.game.ui.journalPage), 'contracts', 'and to its contracts');
    await press('tab:shop');
    // a short side tunnel off the shaft gives the cart a floor in view (a debug edit)
    const floor = await page.evaluate(() => {
      const g = window.__bb.game;
      const w = g.world;
      const r = Math.floor(g.camera.y / 16) + 8;
      for (let c = 13; c <= 17; c++) if (w.isSolid(c, r)) w.damage(c, r, Infinity);
      for (let c = 13; c <= 17; c++) if (!w.isOpen(c, r) || !w.isSolid(c, r + 1)) return null;
      const x = 14 * 16 + 6;
      g.sim.randomEvents.cart = { x, prevX: x, y: (r + 1) * 16, dir: 1, endX: 18 * 16 - 6 };
      return [14, r];
    });
    assert.ok(floor, 'there is a floor in view for the cart');
    const [cartX, cartY] = await page.evaluate(() => {
      const g = window.__bb.game;
      const cart = g.sim.randomEvents.cart;
      return [cart.x + 4 - g.camX, cart.y - 7 - g.camera.y];
    });
    await moveTo(cartX, cartY);
    await page.mouse.down();
    await page.waitForTimeout(60);
    await page.mouse.up();
    await page.waitForFunction(() => window.__bb.game.sim.stats.carts === 1, null, { timeout: 3000 });
    assert.equal(await page.evaluate(() => window.__bb.game.sim.randomEvents.cart), null, 'the caught cart is gone');
    assert.equal((await state()).glError, '', 'the meta layer renders without WebGL errors');

    // ---- interface: the pause menu and the settings
    step = 'interface';
    await key('Escape');
    assert.equal(await menu(), 'pause', 'Escape opens the pause menu');
    let ticks = await simTicks();
    await page.waitForTimeout(300);
    assert.equal(await simTicks(), ticks, 'the run waits under the pause menu');
    await press('pause:settings');
    assert.equal(await menu(), 'settings', 'Settings opens from the pause menu');
    await press('settings:light:1');
    assert.equal((await state()).settings.banded, true, 'Banded light can be selected');
    await press('settings:light:0');
    await press('settings:glow:1');
    assert.equal((await state()).settings.softGlow, true, 'Soft glow can be selected');
    await press('settings:quality:2');
    s = await state();
    assert.equal(s.settings.quality, 'medium');
    assert.equal(s.quality, 'medium', 'the quality buttons change the renderer');
    await press('settings:quality:1');
    await press('settings:page:audio');
    const music = await page.evaluate(() => window.__bb.game.ui.rects.get('settings:music'));
    await moveTo(music.x + 2, music.y + 5);
    await click();
    assert.ok((await state()).settings.music < 0.1, 'a click at the left end of a slider turns that mix down');
    await press('settings:page:controls');
    await press('settings:key:dynamite');
    await key('KeyM');
    s = await state();
    assert.deepEqual(s.settings.keys.dynamite, ['KeyM'], 'a key can be bound to an action');
    assert.deepEqual(s.settings.keys.mute, [], 'and is taken from the action that had it');
    assert.equal(s.settings.muted, false, 'the key being bound does nothing else');
    await press('settings:keys:reset');
    assert.deepEqual((await state()).settings.keys.mute, ['KeyM'], 'Default keys puts them back');
    await key('Escape');
    assert.equal(await menu(), 'pause', 'Escape goes back one screen');
    await press('pause:resume');
    assert.equal(await menu(), null, 'Resume closes the menu');
    ticks = await simTicks();
    await page.waitForTimeout(200);
    assert.ok((await simTicks()) > ticks, 'the run goes on');
    await press('dock:menu');
    assert.equal(await menu(), 'pause', 'the gear opens the pause menu');
    await key('Escape');
    assert.equal(await menu(), null);
    await key('KeyM');
    assert.equal((await state()).settings.muted, true, 'M mutes');
    // clicking on the dock must not dig (the machines break tiles meanwhile, so ask the pick);
    // a plain spot at its foot, away from the gear and the buttons
    const dock = await page.evaluate(() => window.__bb.game.layout.dock);
    await moveTo(dock.x + Math.floor(dock.w / 2), dock.h - 4);
    await page.waitForTimeout(120);
    await click();
    assert.ok((await page.evaluate(() => window.__bb.game.sim.sinceSwing)) > 0.15, 'clicks on the interface do not reach the ground');
    assert.equal(await menu(), null, 'and open nothing');

    // ---- the dock slides away with Tab (the mine fills the screen) and comes back with its handle
    step = 'dock';
    const shaftBefore = await page.evaluate(() => window.__bb.game.layout.shaftX);
    await key('Tab');
    await page.waitForFunction(() => window.__bb.game.layout.hidden >= window.__bb.game.layout.dock.w, null, { timeout: 5000 });
    s = await page.evaluate(() => ({ tabs: window.__bb.game.ui.rects.has('tab:shop'), hidden: window.__bb.game.settings.dockHidden, shaftX: window.__bb.game.layout.shaftX, play: window.__bb.game.layout.play.w }));
    assert.equal(s.tabs, false, 'with the dock away its controls are gone');
    assert.equal(s.hidden, true, 'and the choice is kept in the settings');
    assert.ok(s.shaftX > shaftBefore, 'the shaft moves to the middle of the wider play area');
    assert.equal((await state()).glError, '', 'the wide view renders without WebGL errors');
    await press('dock:handle');
    await page.waitForFunction(() => window.__bb.game.layout.hidden === 0, null, { timeout: 5000 });
    assert.ok(await has('tab:shop'), 'the handle brings the dock back');
    assert.equal(await page.evaluate(() => window.__bb.game.settings.dockHidden), false);

    // ---- any window size: whole-number scale, canvas fills the window
    step = 'resize';
    for (const [w, h, vw, vh, scale] of [
      [1920, 1080, 640, 360, 3],
      [2560, 1440, 640, 360, 4],
      [3440, 1440, 860, 360, 4],
      [3840, 2160, 640, 360, 6],
      [1280, 800, 640, 400, 2],
      [1366, 768, 683, 384, 2],
      [1920, 1200, 640, 400, 3],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(350);
      s = await state();
      assert.deepEqual(s.view, [vw, vh, scale], `${w}x${h} -> ${vw}x${vh} at ${scale}x`);
      assert.deepEqual(s.canvas, [w, h], `${w}x${h}: the canvas fills the window`);
      assert.equal(s.glError, '', `${w}x${h}: no WebGL error`);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(300);

    // ---- a lost GPU context is rebuilt around the same world
    step = 'context loss';
    const depthBefore = (await state()).depth;
    await page.evaluate(() => {
      const gl = window.__bb.device.gl;
      window.__lose = gl.getExtension('WEBGL_lose_context');
      window.__lose.loseContext();
    });
    await page.waitForTimeout(300);
    assert.equal((await state()).lost, true, 'the context is reported lost');
    await page.evaluate(() => window.__lose.restoreContext());
    await page.waitForTimeout(900);
    s = await state();
    assert.equal(s.lost, false, 'the context came back');
    // (the drill rig keeps boring meanwhile, so the shaft may be a little deeper)
    assert.ok(s.depth >= depthBefore && s.depth <= depthBefore + 3, `the world survived (${depthBefore} -> ${s.depth} m)`);
    assert.equal(s.levels.pickPower, levelBefore, 'and so did the upgrades');
    assert.equal(s.glError, '', 'rendering resumed without errors');

    // ---- milestone 8: at the Core (a debug edit) the Tectonics tab shows what a Shift gives;
    // the tree opens and takes a node with a real click; the Shift is confirmed, the ground
    // heaves, a card is taken with a click, and a new run begins in a new world
    step = 'shift';
    await page.evaluate(() => {
      const g = window.__bb.game;
      for (let i = 0; i < 7; i++) g.jumpDown();
      g.sim.legacy.shards = 3;
    });
    await page.waitForFunction(() => window.__bb.game.sim.shiftOpen, null, { timeout: 5000 });
    await page.waitForTimeout(200);
    await press('tab:tectonics');
    assert.equal((await state()).tab, 'tectonics', 'the Tectonics tab opens at the Core');
    await press('tectonics:tree');
    assert.ok(await page.evaluate(() => window.__bb.game.ui.treeOpen), 'the tree opens');
    await press('tree:faultLine');
    await page.waitForFunction(() => window.__bb.game.sim.legacy.tree.has('faultLine'), null, { timeout: 3000 });
    assert.equal(await page.evaluate(() => window.__bb.game.sim.legacy.shards), 2, 'the node cost its shard');
    await press('tree:close');
    assert.ok(!(await page.evaluate(() => window.__bb.game.ui.treeOpen)), 'and closes');
    const shardsNow = await page.evaluate(() => window.__bb.game.sim.shardsNow);
    assert.ok(shardsNow >= 20, `a Shift at the Core gives at least 8 + 2 a slab (${shardsNow})`);
    await press('tectonics:shift');
    await press('shift:go');
    await page.waitForFunction(() => window.__bb.game.shiftStage === 'cards', null, { timeout: 10000 });
    await page.waitForTimeout(900); // the cards take no click in their first moment
    const seedOld = await page.evaluate(() => window.__bb.game.world.seed);
    const offered = await page.evaluate(() => window.__bb.game.shiftCards[0]);
    await press('card:0');
    await page.waitForFunction(() => window.__bb.game.sim.legacy.shifts === 1, null, { timeout: 5000 });
    s = await state();
    assert.equal(s.depth, 0, 'the new run starts at the surface');
    const shifted = await page.evaluate(() => {
      const g = window.__bb.game;
      const lg = g.sim.legacy;
      return { seed: g.world.seed, cards: [...lg.cards], treeOpen: g.ui.treeOpen, shards: lg.shards, faultLine: lg.tree.has('faultLine'), cash: g.sim.cash };
    });
    assert.notEqual(shifted.seed, seedOld, 'in a new world');
    assert.deepEqual(shifted.cards, [offered], 'with the card that was taken');
    assert.ok(shifted.shards >= 2 + shardsNow, `and the Shift's shards (${shifted.shards})`);
    assert.ok(shifted.faultLine, 'the tree stays');
    assert.equal(shifted.cash, 0, 'the cash does not');
    assert.ok(shifted.treeOpen, 'the tree opens on the new run');
    await press('tree:close');
    assert.equal(s.glError, '', 'the Shift renders without WebGL errors');

    // ---- saving: an unseeded run is written to storage and comes back after a reload
    step = 'save';
    await page.goto(base + '/?q=low', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__bb !== undefined);
    await page.waitForTimeout(400);
    s = await state();
    assert.equal(s.saved, true, 'a normal run is saved');
    assert.equal(s.depth, 0, 'no save yet: a new game');
    // the title screen comes first; with nothing saved it offers no Continue
    assert.equal(await menu(), 'title', 'the title screen comes first');
    assert.equal(await has('title:continue'), false, 'nothing to continue yet');
    ticks = await simTicks();
    await page.waitForTimeout(250);
    assert.equal(await simTicks(), ticks, 'the mine waits under the title');
    await press('title:credits');
    assert.ok(await page.evaluate(() => window.__bb.game.credits !== null), 'the credits roll from the title');
    await page.waitForTimeout(1200); // (they take no key in their first second)
    await key('Escape');
    assert.equal(await menu(), 'title', 'and end back at the title');
    await press('title:new');
    assert.equal(await menu(), null, 'New Game starts at once while no slot holds a game');
    await settle();
    [x, y] = await cell(10, 0);
    await moveTo(x, y);
    await page.waitForTimeout(150);
    const firstHp = await page.evaluate(() => window.__bb.game.world.maxHpAt(10, 0));
    for (let i = 0; i < firstHp; i++) await click();
    assert.equal((await state()).broken, 1);
    await page.evaluate(() => {
      const sim = window.__bb.game.sim;
      sim.cash = 77;
      sim.levels.reach = 2;
      sim.recompute();
    });
    await key('Escape');
    await press('pause:settings');
    await press('settings:light:1');
    await key('Escape');
    await press('pause:save');
    await press('pause:resume');
    const seedBefore = await page.evaluate(() => window.__bb.game.world.seed);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__bb !== undefined);
    await page.waitForTimeout(400);
    assert.equal(await menu(), 'title');
    await press('title:continue');
    assert.equal(await menu(), null, 'Continue goes back to the run');
    s = await state();
    assert.equal(await page.evaluate(() => window.__bb.game.world.seed), seedBefore, 'the same world came back');
    assert.equal(s.broken, 1, 'with the dug tile');
    assert.equal(await page.evaluate(() => window.__bb.game.world.isOpen(10, 0)), true);
    assert.equal(s.cash, 77, 'the cash');
    assert.equal(s.levels.reach, 2, 'the upgrades');
    assert.equal(s.settings.banded, true, 'and the settings');
    assert.equal(s.glError, '');
    // leaving the page saves without being asked
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 123;
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__bb !== undefined);
    await page.waitForTimeout(300);
    assert.equal((await state()).cash, 123, 'closing the page saves');
    // the mine went on selling while the game was closed: two hours later a panel says what it
    // earned, the run waits under it, and Collect closes it
    await page.evaluate(() => {
      const g = window.__bb.game;
      g.sim.incomeRate = 5;
      g.save();
      // (no save on leaving this time: it would write over the clock set back here)
      g.store = null;
      const k = 'bedrock-breakers/slot1';
      const d = JSON.parse(localStorage.getItem(k));
      d.savedAt -= 2 * 3600 * 1000;
      localStorage.setItem(k, JSON.stringify(d));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__bb !== undefined);
    await page.waitForTimeout(300);
    await press('title:continue');
    const away = await page.evaluate(() => {
      const g = window.__bb.game;
      return { welcome: g.welcome !== null, cash: g.sim.cash, ticks: g.sim.ticks };
    });
    assert.ok(away.welcome, 'the welcome-back panel is up');
    assert.ok(Math.abs(away.cash - (123 + 5 * 7200 * 0.5)) < 1, `the time away was paid at half the income rate (${away.cash})`);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__bb.game.sim.ticks), away.ticks, 'the run waits under the panel');
    await press('welcome:collect');
    assert.equal(await page.evaluate(() => window.__bb.game.welcome), null, 'Collect closes it');
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 123;
    });
    // starting over in a slot that holds a game asks first, then erases it
    await key('Escape');
    await press('pause:title');
    assert.equal(await menu(), 'title', 'Exit to title');
    await press('title:new');
    assert.equal(await menu(), 'slots', 'with a game saved, New Game asks for a slot');
    await press('slot:1:play');
    assert.equal((await state()).cash, 123, 'starting over in a full slot asks first');
    await press('confirm:yes');
    s = await state();
    assert.equal(await menu(), null);
    assert.equal(s.cash, 0, 'the slot starts over');
    assert.equal(s.broken, 0);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__bb !== undefined);
    await page.waitForTimeout(300);
    s = await state();
    assert.equal(s.broken, 0, 'the old save is gone');
    assert.equal(s.cash, 0);

    // ---- the shell: a second slot, a file out of it, the file into a third, erasing
    step = 'slots';
    await press('title:new');
    await press('slot:2:play');
    await page.evaluate(() => {
      window.__bb.game.sim.cash = 55;
      window.__bb.game.save();
    });
    assert.equal(await page.evaluate(() => window.__bb.game.slot), 2, 'a new game in slot 2');
    await key('Escape');
    await press('pause:title');
    await press('title:load');
    assert.equal(await menu(), 'slots');
    const [download] = await Promise.all([page.waitForEvent('download'), press('slot:2:export')]);
    const file = await download.path();
    const text = require('node:fs').readFileSync(file, 'utf8');
    assert.equal(JSON.parse(text).cash, 55, 'Export writes the slot to a file');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press('slot:3:import')]);
    await chooser.setFiles({ name: 'slot.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('bedrock-breakers/slot3')).cash), 55, 'Import puts the file into a slot');
    // (slot 3 holds a game now: the import asks first)
    await press('slot:3:import');
    const [bad] = await Promise.all([page.waitForEvent('filechooser'), press('confirm:yes')]);
    await bad.setFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('bedrock-breakers/slot3')).cash), 55, 'a file that is not a save changes nothing');
    await press('slot:3:delete');
    await press('confirm:yes');
    assert.equal(await page.evaluate(() => localStorage.getItem('bedrock-breakers/slot3')), null, 'Erase empties the slot');
    await press('slot:1:play');
    assert.equal(await page.evaluate(() => window.__bb.game.slot), 1, 'Play opens a slot');
    assert.equal((await state()).cash, 0);
    assert.equal((await state()).glError, '', 'the menus render without WebGL errors');

    // ---- debug pages, both route forms
    for (const route of ['/art', '/#/art']) {
      step = `gallery ${route}`;
      await page.goto(base + route, { waitUntil: 'networkidle' });
      await page.waitForSelector('h1');
      const canvases = await page.locator('canvas').count();
      assert.ok(canvases > 40, `${route} shows the gallery (${canvases} canvases)`);
    }
    for (const route of ['/fx?q=low', '/?q=low#/fx']) {
      step = `effects lab ${route}`;
      await page.goto(base + route, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__bb !== undefined);
      await page.waitForSelector('.lab button');
      const buttons = await page.locator('.lab button').count();
      assert.ok(buttons >= 12, `${route} has its effect buttons (${buttons})`);
      await page.locator('.lab button', { hasText: 'Blast' }).first().click();
      await page.waitForTimeout(400);
      assert.equal((await state()).glError, '', 'a blast renders without WebGL errors');
      await page.locator('.lab button', { hasText: 'A slab breaks' }).click();
      await page.locator('.lab button', { hasText: 'Legendary chest' }).click();
      await page.locator('.lab button', { hasText: 'Crystal cluster: magenta' }).click();
      await page.waitForTimeout(400);
      assert.equal((await state()).glError, '', 'slab and find effects render without WebGL errors');
      await page.locator('.lab button', { hasText: 'Hire two moles' }).click();
      await page.locator('.lab button', { hasText: 'Overdrive' }).click();
      await page.locator('.lab button', { hasText: 'Dynamite at the pointer' }).click();
      await page.waitForTimeout(1800);
      assert.equal((await state()).glError, '', 'machines and dynamite render without WebGL errors');
      for (const label of ['A lava pocket bursts', 'The pick overheats', 'Rune stone', 'Relic chest', 'The last rune lock', 'The Bedrock changes its rule', 'Flare', 'Seismic Hammer', 'Every Workshop blueprint']) {
        await page.locator('.lab button', { hasText: label }).first().click();
      }
      await page.waitForTimeout(1200);
      assert.equal((await state()).glError, '', 'the effects of the deep biomes render without WebGL errors');
    }

    // ---- a browser without WebGL2 gets an explanation, not a blank page
    step = 'no webgl2';
    {
      const bare = await browser.newPage({ viewport: { width: 800, height: 600 } });
      await bare.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
          return kind === 'webgl2' ? null : get.call(this, kind, ...rest);
        };
      });
      await bare.goto(base + '/?q=low&seed=7', { waitUntil: 'networkidle' });
      await bare.waitForSelector('.notice h1', { timeout: 5000 });
      assert.match(await bare.locator('.notice').innerText(), /WebGL2/, 'it says what is missing');
      await bare.close();
    }

    // ---- without float render targets (an optional extension) the frame falls back to 8-bit targets
    step = 'no float targets';
    {
      const plain = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      plain.on('pageerror', (e) => errors.push(`[${step}] ${e}`));
      await plain.addInitScript(() => {
        const get = WebGL2RenderingContext.prototype.getExtension;
        WebGL2RenderingContext.prototype.getExtension = function (name) {
          return /color_buffer_(half_)?float/i.test(name) ? null : get.call(this, name);
        };
      });
      await plain.goto(base + '/?q=high&seed=7', { waitUntil: 'networkidle' });
      await plain.waitForFunction(() => window.__bb !== undefined);
      await plain.waitForTimeout(1200);
      const r = await plain.evaluate(() => ({ hdr: window.__bb.game.frame.hdr, err: window.__bb.device.error(), frames: window.__bb.game.ticks }));
      assert.equal(r.hdr, false, 'the frame uses 8-bit targets');
      assert.equal(r.err, '', 'and renders without WebGL errors');
      assert.ok(r.frames > 0, 'and runs');
      await plain.close();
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
    if (useDist) await new Promise((resolve) => server.httpServer.close(resolve));
    else await server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
