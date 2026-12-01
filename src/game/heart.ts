import { BIOME_COUNT, TICK_DT } from '../config';
import {
  HEART_BEAT_SECONDS,
  HEART_HEAL,
  HEART_IDLE_HEAL,
  HEART_IDLE_SECONDS,
  HEART_POOL_MULT,
  SLAB_BLAST_MULT,
  SLAB_IMPACT_MULT,
  slabPool,
} from './balance';
import type { SlabCause } from './slabs';
import { Tile } from './tiles';
import type { World } from './world';
import { HEART_CELLS, HEART_CHAMBER_TOP, slabTopRow } from './worldgen';

const BEAT_TICKS = Math.round(HEART_BEAT_SECONDS / TICK_DT);
const IDLE_TICKS = Math.round(HEART_IDLE_SECONDS / TICK_DT);

/**
 * The Heart: under The Bedrock, alone in a chamber, the last boss. Its tiles
 * share one pool, like a slab's (falling rock x3, dynamite x2), and it heals
 * with every beat, much more once nothing has hit it for a few seconds: a
 * miner who cannot outpace the beat cannot break it, which is the point of
 * several Tectonic Shifts. Its tiles are anchors (game/support.ts): it never
 * falls, and it holds what rests on it. While it is whole, nothing below its
 * chamber can be dug. Breaking it opens the Abyss.
 */
export class Heart {
  readonly max: number;
  hp: number;
  /** The Heart lies in this world and is whole (worlds made after it broke have none). */
  alive: boolean;
  /** Its chamber has been opened: the call-out has played. */
  met = false;
  /** Ticks since it was last hit, and into the current beat. */
  idle = 0;
  beatTick = 0;

  constructor(world: World) {
    this.max = slabPool(slabTopRow(BIOME_COUNT - 1)) * HEART_POOL_MULT;
    this.hp = this.max;
    this.alive = HEART_CELLS.some(([c, r]) => world.tileAt(c, r) === Tile.Heart);
  }

  /** 0..1 through the current beat (0: the beat itself). The view's heartbeat follows it. */
  get phase(): number {
    return this.beatTick / BEAT_TICKS;
  }

  /** Share of the pool already gone, 0..1. */
  get lost(): number {
    return this.max > 0 ? 1 - this.hp / this.max : 0;
  }

  /**
   * A blow on the Heart: what its pool took. Falling rock and dynamite count
   * more, as on a slab. An endless blow (the ones meant for keystones) is
   * never the Heart's, so it does nothing.
   */
  hit(damage: number, cause: SlabCause): number {
    if (!this.alive || !(damage > 0) || !Number.isFinite(damage)) return 0;
    const mult = cause === 'impact' ? SLAB_IMPACT_MULT : cause === 'blast' ? SLAB_BLAST_MULT : 1;
    const d = Math.min(this.hp, damage * mult);
    this.hp -= d;
    this.idle = 0;
    return d;
  }

  /** Has the last hit emptied the pool? (The simulation then breaks it.) */
  get spent(): boolean {
    return this.alive && this.hp <= 1e-9;
  }

  /** Is its chamber open to the mine (the ceiling dug through)? */
  opened(world: World): boolean {
    return world.deepestDug >= HEART_CHAMBER_TOP - 1;
  }

  /** One tick: the beat. Returns what a beat this tick healed (-1: no beat this tick). */
  update(): number {
    if (!this.alive) return -1;
    this.idle++;
    if (++this.beatTick < BEAT_TICKS) return -1;
    this.beatTick = 0;
    const share = this.idle >= IDLE_TICKS ? HEART_IDLE_HEAL : HEART_HEAL;
    const heal = Math.min(this.max - this.hp, this.max * share);
    this.hp += heal;
    return heal;
  }
}
