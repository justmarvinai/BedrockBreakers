import type { ProfileName } from './player';
import { MARKS, SOURCES, type Breaker, type RunResult } from './record';
import type { CampaignResult } from './runs';

/** The targets of docs/BALANCE.md that the report checks, for people (the `player` profile). */
export const TARGETS = {
  firstSale: 1,
  firstBuy: 2,
  firstCaveIn: 3,
  firstLevel: 4,
  slab1: [10, 12],
  core: [90, 150],
  /** Minutes in each biome on a first run. */
  biomes: [11, 14, 17, 20, 24, 28],
  secondRun: 45,
  shifts: [4, 6],
  credits: [6, 8],
  idle: 0.4,
  /** Machines alone: a cave-in every 1-2 minutes by mid-game. */
  idleCaveIns: [0.5, 1],
  /** At most this long without anything to buy or choose. */
  gap: 60,
  /** Hours until everything (museum, tree, trophies). */
  everything: [10, 14],
} as const;

const f1 = (v: number | null | undefined): string => (v === null || v === undefined || !Number.isFinite(v) ? '-' : v.toFixed(1));
const pct = (v: number): string => `${Math.round(v * 100)} %`;

function mean(values: readonly (number | null | undefined)[]): number | null {
  const ok = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  return ok.length === 0 ? null : ok.reduce((a, b) => a + b, 0) / ok.length;
}

function table(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

/** Minutes spent in each biome (between two slab marks) of a run. */
function biomeTimes(r: RunResult): (number | null)[] {
  const at = [0, ...[100, 200, 300, 400, 500, 600].map((m) => r.marks[m] ?? null)];
  return [1, 2, 3, 4, 5, 6].map((k) => (at[k] !== null && at[k - 1] !== null ? (at[k] as number) - (at[k - 1] as number) : null));
}

function firstRuns(results: readonly CampaignResult[]): string {
  const runs = results.map((c) => c.runs[0]).filter((r): r is RunResult => r !== undefined);
  const head = ['Seed', ...MARKS.map((m) => `${m} m`), 'sale', 'buy', 'cave-in', 'level'];
  const rows = runs.map((r) => [String(r.seed), ...MARKS.map((m) => f1(r.marks[m])), f1(r.firsts.sale), f1(r.firsts.buy), f1(r.firsts.caveIn), f1(r.firsts.level)]);
  rows.push(['**mean**', ...MARKS.map((m) => f1(mean(runs.map((r) => r.marks[m])))), f1(mean(runs.map((r) => r.firsts.sale))), f1(mean(runs.map((r) => r.firsts.buy))), f1(mean(runs.map((r) => r.firsts.caveIn))), f1(mean(runs.map((r) => r.firsts.level)))]);
  rows.push(['target', '', '', `${TARGETS.slab1[0]}-${TARGETS.slab1[1]}`, '', '', '', '', `${TARGETS.core[0]}-${TARGETS.core[1]}`, '', `< ${TARGETS.firstSale}`, `< ${TARGETS.firstBuy}`, `< ${TARGETS.firstCaveIn}`, `~ ${TARGETS.firstLevel}`]);
  const biomes = runs.map(biomeTimes);
  const biomeMeans = [0, 1, 2, 3, 4, 5].map((k) => mean(biomes.map((b) => b[k])));
  const share = <K extends string>(get: (r: RunResult) => Record<K, number>, keys: readonly K[]): string => {
    const totals = keys.map((k) => runs.reduce((sum, r) => sum + get(r)[k], 0));
    const all = totals.reduce((a, b) => a + b, 0) || 1;
    return keys.map((k, i) => `${k} ${pct(totals[i] / all)}`).join(', ');
  };
  const minutes = runs.reduce((s, r) => s + r.minutes, 0) || 1;
  return [
    'Minutes to each depth, and to the first sale, purchase, cave-in and level:',
    '',
    table(head, rows),
    '',
    `Minutes in each biome (mean): ${biomeMeans.map(f1).join(' / ')}; target ${TARGETS.biomes.join(' / ')}.`,
    `Cave-ins (6 tiles or more): ${f1(runs.reduce((s, r) => s + r.caveIns, 0) / minutes)} a minute; the biggest ${Math.max(0, ...runs.map((r) => r.biggestCaveIn))} tiles.`,
    `Cash by source: ${share((r) => r.income, SOURCES)}.`,
    `Ore broken, by its worth: ${share((r) => r.ore, ['pick', 'falls', 'machines'] as readonly Breaker[])}.`,
    `Purchases: ${f1(runs.reduce((s, r) => s + r.purchases, 0) / minutes)} a minute; up to the Core (slab fights not counted: they are something to do) the longest wait ${f1(Math.max(0, ...runs.map((r) => r.longestGap)))} s, ${f1(mean(runs.map((r) => r.longestGap)))} s on average (target under ${TARGETS.gap}), ${pct(mean(runs.map((r) => r.deadShare)) ?? 0)} of the time in waits over a minute.`,
    `Perk level at the end of the run: ${f1(mean(runs.map((r) => r.perkLevel)))}; shards at the Shift: ${f1(mean(runs.map((r) => r.shards)))}.`,
  ].join('\n');
}

function slabs(results: readonly CampaignResult[]): string {
  const runs = results.map((c) => c.runs[0]).filter((r): r is RunResult => r !== undefined);
  const depths = [100, 200, 300, 400, 500, 600];
  const at = (d: number, get: (s: RunResult['snapshots'][number]) => number): string => {
    const v = mean(runs.map((r) => r.snapshots.find((s) => s.depth === d)).map((s) => (s ? get(s) : null)));
    return v === null ? '-' : v >= 1e4 ? v.toExponential(1) : f1(v);
  };
  const fights = depths.map((_, b) => mean(runs.map((r) => {
    const f = r.slabs.find((s) => s.biome === b);
    return f && f.broke !== null ? (f.broke - f.met) * 60 : null;
  })));
  return table(
    ['At', 'cash', 'earned', 'pick power', 'tier', 'level', 'shop levels', 'cores', 'slab fight (s)'],
    depths.map((d, i) => [`${d} m`, at(d, (s) => s.cash), at(d, (s) => s.earned), at(d, (s) => s.pickPower), at(d, (s) => s.pickTier), at(d, (s) => s.level), at(d, (s) => s.levels), at(d, (s) => s.cores), f1(fights[i])]),
  );
}

function campaigns(results: readonly CampaignResult[]): string {
  const most = Math.max(0, ...results.map((c) => c.runs.length));
  const cols = Math.min(most, 10);
  const head = ['Seed', ...Array.from({ length: cols }, (_, i) => `run ${i + 1}`), 'Shifts', 'credits (h)', 'played (h)'];
  const core = (r: RunResult | undefined): string => (r ? (r.core !== null ? f1(r.core) : `(${f1(r.minutes)})`) : '');
  const rows = results.map((c) => [
    String(c.seed),
    ...Array.from({ length: cols }, (_, i) => core(c.runs[i])),
    String(c.runs.length - 1),
    c.credits !== null ? f1(c.credits) : '-',
    f1(c.hours),
  ]);
  rows.push(['**mean**', ...Array.from({ length: cols }, (_, i) => f1(mean(results.map((c) => c.runs[i]?.core)))), f1(mean(results.map((c) => c.runs.length - 1))), f1(mean(results.map((c) => c.credits))), f1(mean(results.map((c) => c.hours)))]);
  rows.push(['target', `${TARGETS.core[0]}-${TARGETS.core[1]}`, `~ ${TARGETS.secondRun}`, ...Array.from({ length: Math.max(0, cols - 2) }, () => ''), `${TARGETS.shifts[0]}-${TARGETS.shifts[1]}`, `${TARGETS.credits[0]}-${TARGETS.credits[1]}`, '']);
  const heart = results.flatMap((c) => c.runs.map((r) => r.heart).filter((h): h is NonNullable<RunResult['heart']> => h !== null));
  // Shifts until the Heart broke: the runs before the one it broke in
  const shifts = (c: CampaignResult): number | null => {
    const k = c.runs.findIndex((r) => r.heart !== null && r.heart.broke !== null);
    return k < 0 ? null : k;
  };
  rows.forEach((row, i) => {
    if (i < results.length) row[cols + 1] = shifts(results[i]) === null ? '-' : String(shifts(results[i]));
  });
  rows[results.length][cols + 1] = f1(mean(results.map(shifts)));
  // run lengths up to the Heart (the run that breaks it goes on into the Abyss)
  const lengths = Array.from({ length: cols }, (_, i) => f1(mean(results.map((c) => (i < (shifts(c) ?? c.runs.length) ? c.runs[i]?.minutes : null)))));
  const lines = [
    'Minutes to the Core in each run (in brackets: a run that ended before it), Shifts until the Heart broke, hours to the credits:',
    '',
    table(head, rows),
    '',
    `Minutes from Shift to Shift before the Heart broke (mean, by run): ${lengths.join(' / ')}.`,
    `Heart fights: ${heart.length}; broken in ${heart.filter((h) => h.broke !== null).length}; mean pool dealt per fight ${f1(mean(heart.map((h) => h.dealt)))}, healed ${f1(mean(heart.map((h) => h.healed)))}.`,
    `Shards at each Shift (mean over the seeds, by run): ${Array.from({ length: cols }, (_, i) => f1(mean(results.map((c) => c.runs[i]?.shards)))).join(' / ')}.`,
  ];
  if (results.some((c) => c.done)) {
    const h = (get: (c: CampaignResult) => number | null): string => {
      const got = results.map(get).filter((v): v is number => v !== null);
      return got.length === 0 ? 'not within the hours' : `${f1(mean(got))} h (${got.length} of ${results.length} seeds)`;
    };
    const missing = new Map<string, number>();
    for (const c of results) for (const id of c.missing ?? []) missing.set(id, (missing.get(id) ?? 0) + 1);
    const most = [...missing].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => `${id} (${n})`);
    lines.push(
      `Everything (target ${TARGETS.everything[0]}-${TARGETS.everything[1]} h): the whole tree ${h((c) => c.done?.tree ?? null)}, every trophy ${h((c) => c.done?.trophies ?? null)}, the museum full ${h((c) => c.done?.museum ?? null)}.`,
      `At the end: ${f1(mean(results.map((c) => c.nodes)))} tree nodes, ${f1(mean(results.map((c) => c.trophies)))} trophies, ${f1(mean(results.map((c) => c.pieces)))} museum pieces (means). Trophies most often missing: ${most.join(', ') || 'none'}.`,
    );
  }
  return lines.join('\n');
}

function idle(results: readonly CampaignResult[]): string {
  const all = results.flatMap((c) => c.idle);
  if (all.length === 0) return '';
  const depths = [...new Set(all.map((r) => Math.round(r.depth / 100) * 100))].sort((a, b) => a - b);
  const rows = depths.map((d) => {
    const at = all.filter((r) => Math.round(r.depth / 100) * 100 === d);
    const meters = mean(at.map((r) => (r.activeMeters > 0 ? r.idleMeters / r.activeMeters : null)));
    const cash = mean(at.map((r) => (r.activeEarned > 0 ? r.idleEarned / r.activeEarned : null)));
    const caveIns = (get: (r: (typeof at)[number]) => number): string => f1(mean(at.map((r) => get(r) / r.minutes)));
    const afk = mean(at.map((r) => (r.activeMeters > 0 && r.afkMeters !== undefined ? r.afkMeters / r.activeMeters : null)));
    return [
      `${d} m`,
      String(at.length),
      meters === null ? '-' : pct(meters),
      cash === null ? '-' : pct(cash),
      afk === null ? '-' : pct(afk),
      f1(mean(at.map((r) => r.activeMeters))),
      f1(mean(at.map((r) => r.idleMeters))),
      f1(mean(at.map((r) => r.afkMeters))),
      caveIns((r) => r.activeCaveIns ?? 0),
      caveIns((r) => r.idleCaveIns ?? 0),
    ];
  });
  return [
    `What the machines alone do, against the same player's hands, over ${all[0].minutes} minutes from the same moment (target about ${pct(TARGETS.idle)} by mid-game, and a cave-in every 1-2 minutes from the machines alone). "Hands-free" has the Workshop's Automation blueprints built, looks in every 10-15 minutes only and lets the automation do the rest:`,
    '',
    table(['From', 'seeds', 'depth (idle / active)', 'cash (idle / active)', 'depth (hands-free / active)', 'm active', 'm idle', 'm hands-free', 'cave-ins a minute (active)', 'cave-ins a minute (idle)'], rows),
  ].join('\n');
}

/** The profiles side by side: minutes to each depth on the first run (a strategy that beats the whole game is a dominant one). */
function strategies(results: readonly CampaignResult[], profiles: readonly ProfileName[]): string {
  const depths = [100, 200, 300, 400, 500, 600];
  const rows = profiles.map((p) => {
    const runs = results.filter((c) => c.profile === p).map((c) => c.runs[0]).filter((r): r is RunResult => r !== undefined);
    const minutes = runs.reduce((s, r) => s + r.minutes, 0) || 1;
    const share = (k: Breaker): string => {
      const all = runs.reduce((s, r) => s + r.ore.pick + r.ore.falls + r.ore.machines, 0) || 1;
      return pct(runs.reduce((s, r) => s + r.ore[k], 0) / all);
    };
    return [
      p,
      ...depths.map((d) => f1(mean(runs.map((r) => r.marks[d])))),
      `${runs.filter((r) => r.core !== null).length} of ${runs.length}`,
      f1(runs.reduce((s, r) => s + r.caveIns, 0) / minutes),
      share('pick'),
      share('falls'),
      share('machines'),
    ];
  });
  return table(['Profile', ...depths.map((d) => `${d} m`), 'reached the Core', 'cave-ins a minute', 'ore by pick', 'by falls', 'by machines'], rows);
}

/** The whole report, in Markdown. */
export function format(results: readonly CampaignResult[], note: string): string {
  const out = ['# Simulation report', '', note, ''];
  const profiles = [...new Set(results.map((r) => r.profile))] as ProfileName[];
  if (profiles.length > 1) out.push('## Strategies (first run, means)', '', strategies(results, profiles), '');
  for (const p of profiles) {
    const mine = results.filter((r) => r.profile === p).sort((a, b) => a.seed - b.seed);
    out.push(`## Profile: ${p}`, '', '### First run', '', firstRuns(mine), '', '### At each slab (first run, means)', '', slabs(mine), '');
    if (mine.some((c) => c.runs.length > 1)) out.push('### Runs after a Shift', '', campaigns(mine), '');
    const i = idle(mine);
    if (i) out.push('### Idle share', '', i, '');
  }
  return out.join('\n');
}
