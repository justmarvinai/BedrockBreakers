#!/usr/bin/env node
/**
 * `npm run sim`: plays the game headless with scripted players and reports
 * the pacing (docs/BALANCE.md, "Tuning method"). The game logic is the real
 * one (src/game), loaded through Vite so the TypeScript runs as it is; one
 * worker process per CPU plays the seeds side by side.
 *
 *   npm run sim                                   first runs and Shift campaigns, seeds 1-8, player and bot
 *   npm run sim -- --seeds 1-4 --profiles player  fewer seeds, one profile
 *   npm run sim -- --first                        first runs only (no Shifts)
 *   npm run sim -- --hours 12 --idle 200,300,400 --idle-minutes 10
 *   npm run sim -- --beyond --hours 16            go on after the Heart (the Abyss, more Shifts)
 *
 * Options
 *   --seeds a-b | a,b,c    seeds to play (default 1-8)
 *   --profiles list        bot, player, idle, digger, hands, afk (default player,bot)
 *   --first                stop after the first run
 *   --beyond               after the Heart, keep playing (into the Abyss, Shift after Shift) until the hours run out
 *   --hours n              at most n hours of play per seed (default 16)
 *   --idle list            depths (m) of the first run where the idle share is measured (default 200,300,400)
 *   --idle-minutes n       minutes each idle-share copy plays (default 8)
 *   --workers n            processes (default: the number of CPUs, at most 8)
 *   --out dir              where the report goes (default artifacts/sim)
 *
 * The report is printed and written to <out>/report.md (and the raw numbers
 * to report.json). Game time is simulated, not waited for: a 16-hour
 * campaign takes a few minutes. Seeds are deterministic: the same code and
 * options give the same report.
 */
const { fork } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

async function loader() {
  const req = createRequire(path.join(ROOT, 'package.json'));
  const { createServer } = await import(pathToFileURL(req.resolve('vite')).href);
  const server = await createServer({
    root: ROOT,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  return { load: (file) => server.ssrLoadModule(file), close: () => server.close() };
}

function parseArgs(argv) {
  const args = { seeds: '1-8', profiles: 'player,bot', first: false, beyond: false, hours: 16, idle: '200,300,400', idleMinutes: 8, workers: Math.min(8, os.cpus().length), out: 'artifacts/sim' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (key === 'first' || key === 'beyond') args[key] = true;
    else args[key] = argv[++i];
  }
  const seeds = [];
  for (const part of String(args.seeds).split(',')) {
    const [a, b] = part.split('-').map(Number);
    if (b === undefined || Number.isNaN(b)) seeds.push(a);
    else for (let s = a; s <= b; s++) seeds.push(s);
  }
  return {
    seeds,
    profiles: String(args.profiles).split(',').filter(Boolean),
    shifts: !args.first,
    beyond: args.beyond,
    hours: Number(args.hours),
    idleAt: String(args.idle).split(',').filter(Boolean).map(Number),
    idleMinutes: Number(args.idleMinutes),
    workers: Math.max(1, Number(args.workers)),
    out: path.resolve(ROOT, args.out),
  };
}

/** A worker: plays the jobs it is sent, one at a time. */
async function worker() {
  const vite = await loader();
  const runs = await vite.load('/scripts/sim/runs.ts');
  process.on('message', (msg) => {
    if (msg.type === 'job') {
      const started = Date.now();
      const result = runs.campaign(msg.job, (run) => process.send({ type: 'run', job: msg.job, run: { run: run.run, core: run.core, minutes: run.minutes, depth: run.depth, heart: run.heart } }));
      process.send({ type: 'done', id: msg.id, result, seconds: (Date.now() - started) / 1000 });
    } else if (msg.type === 'stop') {
      vite.close().then(() => process.exit(0));
    }
  });
  process.send({ type: 'ready' });
}

function line(r, seconds) {
  const cores = r.runs.map((x) => (x.core !== null ? x.core.toFixed(0) : `(${x.minutes.toFixed(0)})`)).join(' ');
  const credits = r.credits !== null ? `, credits at ${r.credits.toFixed(1)} h` : '';
  return `${r.profile.padEnd(6)} seed ${String(r.seed).padStart(3)}: Core at ${cores} min${credits} [${seconds.toFixed(0)} s]`;
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const jobs = [];
  for (const profile of o.profiles) for (const seed of o.seeds) jobs.push({ seed, profile, shifts: o.shifts, beyond: o.beyond, hours: o.hours, idleAt: o.idleAt, idleMinutes: o.idleMinutes });
  const count = Math.min(o.workers, jobs.length);
  console.log(`sim: ${jobs.length} games (${o.profiles.join(', ')} on seeds ${o.seeds.join(', ')}), ${count} workers${o.shifts ? `, up to ${o.hours} h each` : ', first runs only'}`);
  const started = Date.now();
  const results = [];
  let next = 0;
  let failed = null;
  await new Promise((resolve) => {
    let alive = count;
    for (let w = 0; w < count; w++) {
      const child = fork(__filename, ['--worker'], { stdio: 'inherit' });
      const send = () => {
        if (failed || next >= jobs.length) {
          child.send({ type: 'stop' });
          return;
        }
        const id = next++;
        child.send({ type: 'job', id, job: jobs[id] });
      };
      child.on('message', (msg) => {
        if (msg.type === 'ready') send();
        else if (msg.type === 'run') {
          const r = msg.run;
          const heart = r.heart ? `, Heart ${r.heart.broke !== null ? 'BROKEN' : `at ${Math.round(r.heart.lowest * 100)} %`}` : '';
          console.log(`  ${msg.job.profile} seed ${msg.job.seed} run ${r.run}: ${r.core !== null ? `Core at ${r.core.toFixed(1)} min` : 'no Core'}, ${r.depth} m after ${r.minutes.toFixed(1)} min${heart}`);
        }
        else if (msg.type === 'done') {
          results.push(msg.result);
          console.log(line(msg.result, msg.seconds));
          send();
        }
      });
      child.on('exit', (code) => {
        if (code !== 0 && !failed) failed = `a worker stopped with code ${code}`;
        if (--alive === 0) resolve();
      });
    }
  });
  if (failed) {
    console.error(`sim FAILED: ${failed}`);
    process.exit(1);
  }
  const minutes = ((Date.now() - started) / 60000).toFixed(1);
  const played = results.reduce((s, r) => s + r.hours, 0).toFixed(1);
  const campaigns = o.beyond ? `Shift campaigns of ${o.hours} h, on past the Heart` : `Shift campaigns of up to ${o.hours} h`;
  const note = `Seeds ${o.seeds.join(', ')}; ${o.shifts ? campaigns : 'first runs only'}; idle share at ${o.idleAt.join(', ') || 'no depth'} m over ${o.idleMinutes} minutes. ${played} hours of play simulated in ${minutes} minutes.`;
  const vite = await loader();
  const report = await vite.load('/scripts/sim/report.ts');
  const text = report.format(results, note);
  await vite.close();
  fs.mkdirSync(o.out, { recursive: true });
  fs.writeFileSync(path.join(o.out, 'report.md'), text + '\n');
  fs.writeFileSync(path.join(o.out, 'report.json'), JSON.stringify(results, null, 1));
  console.log('\n' + text);
  console.log(`\nwritten to ${path.relative(ROOT, path.join(o.out, 'report.md'))}`);
}

if (process.argv.includes('--worker')) {
  worker().catch((e) => {
    console.error(e);
    process.exit(1);
  });
} else {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
