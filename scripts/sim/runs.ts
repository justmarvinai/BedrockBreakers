import { TICK_HZ } from '../../src/config';
import { ACHIEVEMENTS } from '../../src/game/achievements';
import { PIECE_IDS } from '../../src/game/finds';
import { piecesOwned } from '../../src/game/museum';
import { Legacy } from '../../src/game/prestige';
import { restore, serialize } from '../../src/game/save';
import { tectonicShift, shiftOffer } from '../../src/game/shift';
import { Sim } from '../../src/game/sim';
import { TREE } from '../../src/game/tree';
import { PROFILES, Player, type ProfileName } from './player';
import { Recorder, type RunResult } from './record';

/** What a job asks for. */
export interface CampaignOptions {
  seed: number;
  profile: ProfileName;
  /** Go on after the first run, Shift after Shift, until the Heart breaks (or `hours` run out). */
  shifts: boolean;
  /** After the Heart, keep playing (into the Abyss, Shift after Shift) until `hours` run out. */
  beyond?: boolean;
  /** At most this much play in all, in hours. */
  hours: number;
  /** Depths (m) of the first run at which the idle share is measured (an idle and an active copy, `idleMinutes` each). */
  idleAt: readonly number[];
  idleMinutes: number;
}

/** Told about every run as it ends (the launcher prints a line). */
export type RunListener = (run: RunResult) => void;

export interface IdleResult {
  seed: number;
  depth: number;
  minutes: number;
  /** Meters dug and cash earned in the same minutes by the active player and by the machines alone. */
  activeMeters: number;
  idleMeters: number;
  activeEarned: number;
  idleEarned: number;
  /** Cave-ins of 6 tiles or more in those minutes. */
  activeCaveIns: number;
  idleCaveIns: number;
  /** The same minutes nearly hands-free (`afk`: a look every 10-15 minutes, the automation set up). */
  afkMeters?: number;
  afkEarned?: number;
}

export interface CampaignResult {
  seed: number;
  profile: ProfileName;
  runs: RunResult[];
  /** Hours from the first tick to the Heart's break (null: not within the hours given). */
  credits: number | null;
  hours: number;
  idle: IdleResult[];
  /** The Shift cards taken, and the tree nodes bought, in order. */
  cards: string[];
  nodes: number;
  /** Hours until the whole tree was bought, every trophy was won and the museum was full (null: not within the hours). */
  done: { tree: number | null; trophies: number | null; museum: number | null };
  /** At the end: trophies won and the ones missing, museum pieces owned. */
  trophies: number;
  missing: string[];
  pieces: number;
}

const MINUTE = 60 * TICK_HZ;
/** After the Core, a run ends when nothing has moved for this long (no new depth, no slab or Heart damage). */
const STALL_MINUTES = 5;
/** A run before the Core that has not moved for this long is stuck. */
const STUCK_MINUTES = 30;
/**
 * After the credits a person Shifts for the tree and the trophies rather
 * than dig the Abyss for ever: a run then ends at the latest this long
 * after the Heart broke (or after it started, in a later run).
 */
const AFTER_HEART_MINUTES = 60;

/** Copies a run through its save (as a reload would), for a fork that does not touch the original. */
function fork(sim: Sim): Sim | null {
  return restore(JSON.parse(JSON.stringify(serialize(sim, undefined, 0))));
}

/** The idle share at the moment `sim` stands: the same minutes with the hands on, and with the machines alone. */
function idleShare(sim: Sim, profile: ProfileName, seed: number, minutes: number): IdleResult | null {
  const active = fork(sim);
  const idle = fork(sim);
  const afk = fork(sim);
  if (!active || !idle || !afk) return null;
  // the hands-free copy is a player who set the automation up: the four Automation blueprints (9 Plate Cores) are built
  for (const id of ['autoBuyer', 'perkPicker', 'pickSmith', 'foreman'] as const) afk.blueprints.add(id);
  afk.recompute();
  const result: IdleResult = { seed, depth: sim.depth, minutes, activeMeters: 0, idleMeters: 0, activeEarned: 0, idleEarned: 0, activeCaveIns: 0, idleCaveIns: 0, afkMeters: 0, afkEarned: 0 };
  for (const [copy, name] of [[active, profile], [idle, 'idle'], [afk, 'afk']] as const) {
    const player = new Player(PROFILES[name], seed + 17);
    const d0 = copy.depth;
    const e0 = copy.earned;
    let caveIns = 0;
    for (let t = 0; t < minutes * MINUTE; t++) {
      copy.step(player.input(copy, t));
      for (const e of copy.events) if (e.type === 'cavein' && e.tiles >= 6) caveIns++;
    }
    if (name === 'afk') {
      result.afkMeters = copy.depth - d0;
      result.afkEarned = copy.earned - e0;
    } else if (name === 'idle') {
      result.idleMeters = copy.depth - d0;
      result.idleEarned = copy.earned - e0;
      result.idleCaveIns = caveIns;
    } else {
      result.activeMeters = copy.depth - d0;
      result.activeEarned = copy.earned - e0;
      result.activeCaveIns = caveIns;
    }
  }
  return result;
}

/**
 * One player's game on one seed: the first run, and (with `shifts`) run
 * after run, Shifting once a run stalls past the Core, until the Heart
 * breaks (with `beyond`: on into the Abyss) or the hours are spent.
 */
export function campaign(o: CampaignOptions, onRun: RunListener = () => {}): CampaignResult {
  const legacy = new Legacy();
  let sim = new Sim(o.seed, undefined, legacy);
  const player = new Player(PROFILES[o.profile], o.seed);
  const out: CampaignResult = {
    seed: o.seed,
    profile: o.profile,
    runs: [],
    credits: null,
    hours: 0,
    idle: [],
    cards: [],
    nodes: 0,
    done: { tree: null, trophies: null, museum: null },
    trophies: 0,
    missing: [],
    pieces: 0,
  };
  const cap = o.hours * 60 * MINUTE;
  let total = 0;
  const done = out.done;
  const check = (): void => {
    const hours = total / (60 * MINUTE);
    if (done.tree === null && legacy.tree.size === TREE.length) done.tree = hours;
    if (done.trophies === null && legacy.achievements.size >= ACHIEVEMENTS.length) done.trophies = hours;
    if (done.museum === null && piecesOwned(legacy.collection) >= PIECE_IDS.length) done.museum = hours;
  };
  for (let run = 1; ; run++) {
    const rec = new Recorder(sim, o.seed, o.profile, run);
    const idleLeft = run === 1 ? [...o.idleAt] : [];
    let lastMove = 0;
    let depth = sim.depth;
    // a boss's pool counts as progress only when it is lower than it has ever been (a healing pool goes up and down)
    let slab = sim.slabs.current;
    let slabLow = slab >= 0 ? sim.slabs.hp[slab] : 0;
    let heartLow = sim.heart.hp;
    let broke = false;
    // past the credits (this run or an earlier one), from when the run's hour counts
    let after: number | null = legacy.heartBroken ? 0 : null;
    for (let t = 0; total < cap; t++, total++) {
      sim.step(player.input(sim, t));
      rec.tick();
      for (const e of sim.events) if (e.type === 'heartBreak') broke = true;
      if (broke && out.credits === null) out.credits = (total + 1) / (60 * MINUTE);
      if (broke && !o.beyond) break;
      if (broke && after === null) after = t;
      if (t % MINUTE === 0) check();
      const b = sim.slabs.current;
      if (b !== slab) {
        slab = b;
        slabLow = b >= 0 ? sim.slabs.hp[b] : 0;
      }
      const hp = b >= 0 ? sim.slabs.hp[b] : 0;
      const slabMoved = b >= 0 && hp < slabLow - 0.01 * sim.slabs.max[b];
      const heartMoved = sim.heart.hp < heartLow - 0.01 * sim.heart.max;
      if (sim.depth > depth || slabMoved || heartMoved) {
        lastMove = t;
        depth = sim.depth;
        if (slabMoved) slabLow = hp;
        if (heartMoved) heartLow = sim.heart.hp;
      }
      while (idleLeft.length > 0 && sim.depth >= idleLeft[0]) {
        const r = idleShare(sim, o.profile, o.seed, o.idleMinutes);
        if (r) out.idle.push(r);
        idleLeft.shift();
      }
      const still = (t - lastMove) / MINUTE;
      if (sim.shiftOpen ? still >= STALL_MINUTES : still >= STUCK_MINUTES) break;
      if (sim.shiftOpen && after !== null && t - after >= AFTER_HEART_MINUTES * MINUTE) break;
    }
    out.runs.push(rec.result());
    onRun(out.runs[out.runs.length - 1]);
    check();
    if (broke && !o.beyond) break;
    if (!o.shifts || !sim.shiftOpen || total >= cap) break;
    const offer = shiftOffer(sim);
    const card = offer[player.pick(offer.length)] ?? null;
    const next = tectonicShift(sim, card, o.seed * 1000 + run);
    if (!next) break;
    if (card) out.cards.push(card);
    sim = next;
    player.newRun();
  }
  out.hours = total / (60 * MINUTE);
  out.nodes = legacy.tree.size;
  out.trophies = legacy.achievements.size;
  out.missing = ACHIEVEMENTS.filter((a) => !legacy.achievements.has(a.id)).map((a) => a.id);
  out.pieces = piecesOwned(legacy.collection);
  return out;
}
