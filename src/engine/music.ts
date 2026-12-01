/**
 * Music made in code, like the sound effects: no files. Each biome has a
 * mood (a key, a scale, a tempo, four chords and its own timbres); three
 * layers play over it and come in as the mine gets busy:
 *
 *   pad    always: a soft chord, a new one every two bars
 *   pluck  from a little activity: a wandering melody on the scale, with an echo
 *   pulse  when it is loud (a boss, a quake, a run of cave-ins): a low beat
 *
 * Notes are scheduled a little ahead on the audio clock, so the game's
 * frame rate never makes the music stumble. Moving to another biome
 * changes the mood at the next bar; the pad's long release covers the seam.
 */

export interface Mood {
  /** Frequency of the scale's first degree (the pad plays an octave lower). */
  root: number;
  /** Semitones of the scale above the root. */
  scale: readonly number[];
  bpm: number;
  /** Four chords as scale degrees (0 = root), two bars each. */
  chords: readonly (readonly number[])[];
  pad: OscillatorType;
  pluck: OscillatorType;
  /** Low-pass over the pad: darker biomes are muffled. */
  cutoff: number;
  /** How often the melody plays a note on an eighth (at full activity). */
  density: number;
}

const MAJOR_PENTA = [0, 2, 4, 7, 9];
const MINOR_PENTA = [0, 3, 5, 7, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const WHOLE = [0, 2, 4, 6, 8, 10];

/** One mood per biome (Topsoil ... Core), then the Abyss. */
export const MOODS: readonly Mood[] = [
  { root: 261.6, scale: MAJOR_PENTA, bpm: 84, chords: [[0, 2, 4], [3, 0, 2], [4, 1, 3], [2, 4, 1]], pad: 'triangle', pluck: 'triangle', cutoff: 1400, density: 0.55 },
  { root: 220.0, scale: AEOLIAN, bpm: 72, chords: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], pad: 'triangle', pluck: 'sine', cutoff: 900, density: 0.4 },
  { root: 293.7, scale: DORIAN, bpm: 78, chords: [[0, 2, 4], [3, 5, 0], [1, 3, 5], [4, 6, 1]], pad: 'sawtooth', pluck: 'triangle', cutoff: 700, density: 0.45 },
  { root: 329.6, scale: LYDIAN, bpm: 66, chords: [[0, 2, 4], [1, 3, 5], [4, 6, 1], [3, 5, 0]], pad: 'sine', pluck: 'sine', cutoff: 2200, density: 0.35 },
  { root: 174.6, scale: PHRYGIAN, bpm: 92, chords: [[0, 2, 4], [1, 3, 5], [0, 2, 4], [6, 1, 3]], pad: 'sawtooth', pluck: 'square', cutoff: 600, density: 0.5 },
  { root: 196.0, scale: MINOR_PENTA, bpm: 70, chords: [[0, 2, 4], [3, 0, 2], [1, 3, 0], [4, 1, 3]], pad: 'triangle', pluck: 'triangle', cutoff: 1000, density: 0.4 },
  { root: 246.9, scale: WHOLE, bpm: 60, chords: [[0, 2, 4], [1, 3, 5], [2, 4, 0], [3, 5, 1]], pad: 'sawtooth', pluck: 'sine', cutoff: 800, density: 0.3 },
  { root: 207.7, scale: LYDIAN, bpm: 54, chords: [[0, 4, 2], [5, 2, 0], [3, 0, 5], [1, 5, 3]], pad: 'sine', pluck: 'sine', cutoff: 1600, density: 0.25 },
];

/** How far ahead of the audio clock notes are scheduled, and how often the music checks. */
const LOOKAHEAD = 0.25;
/** Activity above which the melody and the pulse join. */
const PLUCK_FROM = 0.2;
const PULSE_FROM = 0.7;

export class Music {
  private mood = 0;
  private nextMood = 0;
  /** The next eighth note on the audio clock, and its number. */
  private next = 0;
  private eighth = 0;
  /** The melody's place on the scale (steps, may go above one octave). */
  private step = 0;
  private activity = 0;
  private readonly echo: DelayNode;
  private readonly echoGain: GainNode;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
  ) {
    // a soft echo for the melody: it fills the space without notes
    this.echo = ctx.createDelay(1);
    this.echoGain = ctx.createGain();
    this.echoGain.gain.value = 0.32;
    this.echo.connect(this.echoGain).connect(this.echo);
    this.echoGain.connect(out);
  }

  /** Call every tick. `mood`: the biome in view (7 = the Abyss); `activity`: 0 (quiet) to 1 (a quake, a boss). */
  update(mood: number, activity: number): void {
    this.nextMood = Math.max(0, Math.min(MOODS.length - 1, mood));
    this.activity = Math.max(0, Math.min(1, activity));
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + LOOKAHEAD) {
      this.play(this.next);
      this.next += 30 / MOODS[this.mood].bpm;
      this.eighth++;
    }
  }

  private freq(m: Mood, degree: number, octave = 0): number {
    const n = m.scale.length;
    const o = Math.floor(degree / n);
    const d = ((degree % n) + n) % n;
    return m.root * Math.pow(2, o + octave + m.scale[d] / 12);
  }

  /** Everything that starts on the eighth note at time `t`. */
  private play(t: number): void {
    const bar = Math.floor(this.eighth / 8);
    const inBar = this.eighth % 8;
    // the mood changes on a bar line
    if (inBar === 0 && this.nextMood !== this.mood) this.mood = this.nextMood;
    const m = MOODS[this.mood];
    const beat = 60 / m.bpm;
    if (inBar === 0 && bar % 2 === 0) {
      const chord = m.chords[(bar / 2) % m.chords.length];
      for (const deg of chord) this.pad(m, this.freq(m, deg, -1), t, beat * 8.5);
      this.pad(m, this.freq(m, chord[0], -2), t, beat * 8.5, 0.7);
    }
    const a = this.activity;
    if (a >= PLUCK_FROM && Math.random() < m.density * Math.min(1, (a - PLUCK_FROM) / 0.4 + 0.3)) {
      // a random walk on the scale, pulled back toward the middle
      this.step += Math.random() < 0.5 ? -1 : 1;
      if (Math.random() < 0.2) this.step += Math.random() < 0.5 ? -2 : 2;
      const span = m.scale.length * 2;
      if (this.step < 0) this.step = 1;
      if (this.step > span) this.step = span - 1;
      this.pluck(m, this.freq(m, this.step), t, beat * (inBar % 2 === 0 ? 0.9 : 0.5));
    }
    if (a >= PULSE_FROM && inBar % 4 === 0) this.pulse(this.freq(m, 0, -2), t, beat * 0.6, (a - PULSE_FROM) / (1 - PULSE_FROM));
  }

  private pad(m: Mood, f: number, t: number, length: number, level = 1): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = m.pad;
    osc.frequency.value = f;
    // a slow detune drift keeps the chord alive
    osc.detune.setValueAtTime(-4 + Math.random() * 8, t);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = m.cutoff;
    const g = ctx.createGain();
    const peak = 0.05 * level;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 1.4);
    g.gain.setValueAtTime(peak, t + length - 1.2);
    g.gain.linearRampToValueAtTime(0, t + length + 0.6);
    osc.connect(filter).connect(g).connect(this.out);
    osc.start(t);
    osc.stop(t + length + 0.7);
  }

  private pluck(m: Mood, f: number, t: number, length: number): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = m.pluck;
    osc.frequency.value = f;
    const g = ctx.createGain();
    const peak = m.pluck === 'square' ? 0.025 : 0.055;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + length);
    osc.connect(g);
    g.connect(this.out);
    g.connect(this.echo);
    this.echo.delayTime.setValueAtTime(60 / m.bpm * 0.75, t);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  private pulse(f: number, t: number, length: number, level: number): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * 1.5, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.11 * (0.5 + level * 0.5), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + length);
    osc.connect(g).connect(this.out);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
}
