import { describe, expect, it } from 'vitest';
import { PROFILES, Player } from '../scripts/sim/player';
import { format } from '../scripts/sim/report';
import { campaign } from '../scripts/sim/runs';
import { Sim } from '../src/game/sim';

// `npm run sim` plays whole games; these check its parts on a few minutes of play.
describe('the headless simulator', () => {
  it('a bot digs, sells and buys in its first minutes, and records them', () => {
    const r = campaign({ seed: 3, profile: 'bot', shifts: false, hours: 3 / 60, idleAt: [], idleMinutes: 1 });
    const run = r.runs[0];
    expect(run.depth).toBeGreaterThan(25);
    expect(run.marks[25]).toBeGreaterThan(0);
    expect(run.firsts.sale).not.toBeNull();
    expect(run.firsts.buy).not.toBeNull();
    expect(run.purchases).toBeGreaterThan(5);
    expect(run.income.sales).toBeGreaterThan(0);
    // every dollar earned is put down to a source
    const sources = Object.values(run.income).reduce((a, b) => a + b, 0);
    expect(sources).toBeCloseTo(run.earned, 3);
    expect(run.trace.length).toBe(3);
  }, 60_000);

  it('a person digs in stretches and is slower than the bot', () => {
    const bot = campaign({ seed: 5, profile: 'bot', shifts: false, hours: 4 / 60, idleAt: [], idleMinutes: 1 }).runs[0];
    const person = campaign({ seed: 5, profile: 'player', shifts: false, hours: 4 / 60, idleAt: [], idleMinutes: 1 }).runs[0];
    expect(person.marks[25]).toBeGreaterThan(0);
    expect(person.marks[25]).toBeGreaterThan(bot.marks[25]);
  }, 60_000);

  it('plays the same game twice from the same seed', () => {
    const a = campaign({ seed: 9, profile: 'player', shifts: false, hours: 2 / 60, idleAt: [], idleMinutes: 1 }).runs[0];
    const b = campaign({ seed: 9, profile: 'player', shifts: false, hours: 2 / 60, idleAt: [], idleMinutes: 1 }).runs[0];
    expect(b.depth).toBe(a.depth);
    expect(b.purchases).toBe(a.purchases);
    expect(b.income.sales).toBe(a.income.sales);
  }, 60_000);

  it('an idle player never swings the pick', () => {
    const sim = new Sim(4);
    // a minute of play first, so the shop has opened its lines
    const bot = new Player(PROFILES.bot, 4);
    for (let t = 0; t < 3600; t++) sim.step(bot.input(sim, t));
    const bought = Object.values(sim.levels).reduce((a, b) => a + b, 0);
    sim.cash = 1e6;
    const swings = sim.sinceSwing;
    const idle = new Player(PROFILES.idle, 4);
    for (let t = 0; t < 600; t++) {
      const input = idle.input(sim, t);
      expect(input.down).toBe(false);
      expect(input.pointer).toBeNull();
      expect(input.throwAt ?? null).toBeNull();
      sim.step(input);
    }
    // it shops (the pick's lines too: they drive the machines), but the pick rests
    expect(Object.values(sim.levels).reduce((a, b) => a + b, 0)).toBeGreaterThan(bought);
    expect(sim.sinceSwing).toBeGreaterThan(swings);
  });

  it('the variants that look for a dominant strategy keep to their rule', () => {
    const run = (profile: 'digger' | 'hands') => {
      const sim = new Sim(6);
      sim.cash = 1e5;
      const p = new Player(PROFILES[profile], 6);
      for (let t = 0; t < 3600; t++) sim.step(p.input(sim, t));
      return sim;
    };
    const hands = run('hands');
    expect(hands.levels.drillPower + hands.levels.headcount + hands.levels.powder).toBe(0);
    expect(hands.levels.pickPower).toBeGreaterThan(0);
    expect(PROFILES.digger.caver).toBe(false);
  }, 60_000);

  it('reports in Markdown with the targets beside the numbers', () => {
    const r = campaign({ seed: 3, profile: 'bot', shifts: false, hours: 2 / 60, idleAt: [], idleMinutes: 1 });
    const text = format([r], 'test');
    expect(text).toContain('## Profile: bot');
    expect(text).toContain('| target |');
    expect(text).toContain('Cash by source');
  }, 60_000);
});
