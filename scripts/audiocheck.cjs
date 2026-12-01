#!/usr/bin/env node
/**
 * Audio level check: renders the game's sound offline in headless Chromium
 * (an OfflineAudioContext standing in for the real one, through the game's
 * own mix: buses, master gain, limiter) and reports peak and loudness.
 *
 *   node scripts/audiocheck.cjs
 *
 * It renders every biome's music, quiet and busy, and a pile of effects
 * fired at once (the worst case for clipping). A peak at or above 0 dBFS
 * fails the check. It says nothing about how it sounds: that is for ears.
 *
 * Playwright is resolved from the global install (NODE_PATH), like shot.cjs.
 */

async function main() {
  const { chromium } = require('playwright');
  const { createServer } = await import('vite');
  const server = await createServer({ logLevel: 'error', server: { port: 5198, strictPort: false, host: '127.0.0.1' } });
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(base + '/?q=low&seed=1&fresh', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__bb !== undefined);
    const report = await page.evaluate(async () => {
      const { Audio } = await import('/src/engine/audio.ts');
      const { MOODS } = await import('/src/engine/music.ts');
      const RATE = 44100;
      /** A fresh Audio whose context is an offline one of `seconds`. */
      const offline = (seconds) => {
        const ctx = new OfflineAudioContext(2, RATE * seconds, RATE);
        const saved = window.AudioContext;
        window.AudioContext = function () {
          return ctx;
        };
        const audio = new Audio();
        audio.unlock();
        window.AudioContext = saved;
        return { ctx, audio };
      };
      /** Calls `fn(time)` every `step` seconds of the render. */
      const every = (ctx, seconds, step, fn) => {
        for (let t = step; t < seconds - step; t += step) {
          ctx.suspend(t).then(() => {
            fn(t);
            ctx.resume();
          });
        }
      };
      const levels = (buf) => {
        let peak = 0;
        let sum = 0;
        let n = 0;
        for (let ch = 0; ch < buf.numberOfChannels; ch++) {
          const d = buf.getChannelData(ch);
          for (let i = 0; i < d.length; i++) {
            const v = Math.abs(d[i]);
            if (v > peak) peak = v;
            sum += d[i] * d[i];
            n++;
          }
        }
        const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
        return { peak: Number(db(peak).toFixed(1)), rms: Number(db(Math.sqrt(sum / n)).toFixed(1)) };
      };
      const out = [];
      for (let mood = 0; mood < MOODS.length; mood++) {
        for (const activity of [0.1, 1]) {
          const seconds = 14;
          const { ctx, audio } = offline(seconds);
          every(ctx, seconds, 0.05, () => audio.musicTick(mood, activity));
          out.push({ what: `music mood ${mood}, activity ${activity}`, ...levels(await ctx.startRendering()) });
        }
      }
      // the worst case: a big cave-in, a slab breaking, a sale, a flag and twenty crumbles in the same instant
      {
        const seconds = 3;
        const { ctx, audio } = offline(seconds);
        ctx.suspend(0.1).then(() => {
          for (let i = 0; i < 20; i++) audio.crumble(1);
          audio.crash(1);
          audio.rumble(1);
          audio.slabBreak();
          audio.sale();
          audio.flag();
          audio.quake();
          audio.build();
          ctx.resume();
        });
        out.push({ what: 'effects pile-up', ...levels(await ctx.startRendering()) });
      }
      return out;
    });
    let failed = false;
    for (const r of report) {
      const bad = r.peak >= 0;
      if (bad) failed = true;
      console.log(`${bad ? 'CLIP' : 'ok  '}  ${r.what.padEnd(28)} peak ${String(r.peak).padStart(6)} dBFS   rms ${String(r.rms).padStart(6)} dBFS`);
    }
    if (failed) {
      console.error('audio check FAILED: something reaches full scale');
      process.exitCode = 1;
    } else console.log('audio check passed');
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
