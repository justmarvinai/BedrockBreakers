import { Music } from './music';

/** The three mixes the player sets apart: sound effects, music, ambience. */
export type Bus = 'effects' | 'music' | 'ambience';

/** Sounds playing at once; more are dropped (a crowd of them is only noise, and costs). */
const MAX_VOICES = 40;

/** Below this level the soft clipper passes sound untouched; above it a tanh knee bends it toward the ceiling. */
const KNEE = 0.6;

/**
 * The soft clipper's curve over inputs of -2..2 (the shaper is fed half the
 * signal, so +6 dBFS still lands on the curve): unity up to KNEE, then a
 * tanh knee that never quite reaches full scale.
 */
function softClip(): Float32Array<ArrayBuffer> {
  const n = 2049;
  const curve = new Float32Array(n);
  const room = 0.99 - KNEE;
  for (let i = 0; i < n; i++) {
    const v = ((i / (n - 1)) * 2 - 1) * 2;
    const a = Math.abs(v);
    curve[i] = Math.sign(v) * (a <= KNEE ? a : KNEE + room * Math.tanh((a - KNEE) / room));
  }
  return curve;
}

/**
 * Sound effects synthesised in code with WebAudio: no audio files.
 * Each sound is a short recipe of noise and tones through a filter and an
 * envelope, with a little random variation so repeats do not sound robotic.
 * The context is created on the first user gesture (a browser requirement).
 *
 * The mix: effects, music and ambience each have a bus with its own level;
 * the buses meet in the master gain, which feeds a soft limiter, so a pile
 * of sounds at once is squeezed rather than clipped.
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buses: Record<Bus, GainNode> | null = null;
  private music: Music | null = null;
  private noise: AudioBuffer | null = null;
  private voices = 0;
  muted = false;
  /** The master gain at 100 %: the mix was balanced at this level. */
  static readonly FULL = 0.6;
  volume = Audio.FULL;
  /** Each bus's level, 0..1 (from the settings). */
  readonly levels: Record<Bus, number> = { effects: 1, music: 0.5, ambience: 0.75 };

  /** Call from a user gesture (first click or key). Safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 6;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.25;
    // what is faster than the limiter is rounded off, never cut (measured: a pile-up of effects reached full scale without it)
    const half = ctx.createGain();
    half.gain.value = 0.5;
    const clip = ctx.createWaveShaper();
    clip.curve = softClip();
    limiter.connect(half).connect(clip).connect(ctx.destination);
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;
    master.connect(limiter);
    this.master = master;
    const bus = (b: Bus): GainNode => {
      const g = ctx.createGain();
      g.gain.value = this.levels[b];
      g.connect(master);
      return g;
    };
    this.buses = { effects: bus('effects'), music: bus('music'), ambience: bus('ambience') };
    this.music = new Music(ctx, this.buses.music);
    // one second of white noise, reused by every percussive sound
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  /**
   * Silences everything while the page is hidden. The game stops updating
   * then, and a running sound (the drill) would otherwise keep going.
   */
  pause(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : this.volume;
  }

  /** The master level, 0..1 of full. */
  setMaster(level: number): void {
    this.volume = Audio.FULL * level;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }

  /** Sets one bus's level (0..1), smoothly. */
  setLevel(bus: Bus, level: number): void {
    this.levels[bus] = level;
    if (this.buses && this.ctx) this.buses[bus].gain.setTargetAtTime(level, this.ctx.currentTime, 0.05);
  }

  /** The music, every tick: the mood (the biome in view; 7 is the Abyss) and how busy the mine is (0..1). */
  musicTick(mood: number, activity: number): void {
    // (while the context is suspended its clock stands still, so nothing piles up)
    if (!this.music || this.muted || this.levels.music <= 0) return;
    this.music.update(mood, activity);
  }

  /** Room for one more sound? Counts it if so. */
  private voice(node: AudioScheduledSourceNode): boolean {
    if (this.voices >= MAX_VOICES) return false;
    this.voices++;
    node.onended = () => this.voices--;
    return true;
  }

  private burst(freq: number, q: number, attack: number, decay: number, gain: number, type: BiquadFilterType = 'bandpass', bus: Bus = 'effects'): void {
    const ctx = this.ctx;
    if (!ctx || !this.buses || !this.noise || this.muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    if (!this.voice(src)) return;
    src.connect(filter).connect(g).connect(this.buses[bus]);
    src.start(t, Math.random() * 0.5, attack + decay + 0.05);
  }

  private tone(freq: number, toFreq: number, decay: number, gain: number, type: OscillatorType = 'sine', bus: Bus = 'effects'): void {
    const ctx = this.ctx;
    if (!ctx || !this.buses || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t + decay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    if (!this.voice(osc)) return;
    osc.connect(g).connect(this.buses[bus]);
    osc.start(t);
    osc.stop(t + decay + 0.02);
  }

  /** Pick strikes rock or soil. `hard` 0 = soft earth, 1 = stone. */
  dig(hard: number): void {
    const v = 0.9 + Math.random() * 0.2;
    this.burst(900 + hard * 1800, 1.2 + hard * 3, 0.002, 0.05 + hard * 0.03, 0.5);
    this.tone((150 - hard * 30) * v, 70, 0.07, 0.35);
    if (hard > 0.5) this.tone(2200 * v, 1500, 0.04, 0.08, 'triangle');
  }

  /** A tile crumbles. */
  crumble(hard: number): void {
    this.burst(500 + hard * 700, 0.7, 0.004, 0.2, 0.6, 'lowpass');
    this.burst(2600, 1.5, 0.002, 0.09, 0.2);
    this.tone(110, 45, 0.16, 0.5);
  }

  /** Interface click. */
  click(): void {
    this.tone(880, 660, 0.04, 0.12, 'square');
  }

  /** A gem drops into the cage. Quick pickups climb a scale, which is most of the fun. */
  pickup(streak: number): void {
    // major pentatonic, two octaves, then it stays at the top
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const semis = steps[Math.min(steps.length - 1, streak)];
    const f = 660 * Math.pow(2, semis / 12);
    this.tone(f, f * 1.01, 0.09, 0.16, 'triangle');
    this.tone(f * 2, f * 2, 0.05, 0.05, 'sine');
  }

  /** The cage sells its load. */
  sale(): void {
    this.tone(988, 988, 0.08, 0.16, 'square');
    setTimeout(() => this.tone(1319, 1319, 0.22, 0.16, 'square'), 70);
  }

  /** The cage leaves or lands. */
  clunk(): void {
    this.burst(260, 2, 0.002, 0.09, 0.5, 'lowpass');
    this.tone(120, 70, 0.1, 0.4);
  }

  /** An upgrade is bought. */
  buy(): void {
    this.tone(523, 523, 0.06, 0.14, 'triangle');
    setTimeout(() => this.tone(784, 784, 0.1, 0.14, 'triangle'), 55);
    setTimeout(() => this.tone(1047, 1047, 0.16, 0.12, 'triangle'), 110);
  }

  /** Not enough cash. */
  deny(): void {
    this.tone(180, 140, 0.09, 0.18, 'sawtooth');
  }

  /** A depth flag is reached. */
  flag(): void {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.2, 0.15, 'square'), i * 90));
  }

  /** Rock that has lost its support groans before it goes. `size` 0..1. */
  rumble(size: number): void {
    this.burst(90 + size * 30, 0.7, 0.25, 0.45, 0.35 + size * 0.45, 'lowpass');
    this.tone(55, 42, 0.6, 0.12 + size * 0.2, 'triangle');
  }

  /** A mass of rock comes down. `size` 0 = a few tiles, 1 = a huge cave-in. */
  crash(size: number): void {
    this.burst(160 + size * 80, 0.5, 0.004, 0.45 + size * 0.7, 0.6 + size * 0.4, 'lowpass');
    this.burst(1400, 0.7, 0.002, 0.2 + size * 0.2, 0.25 + size * 0.2);
    this.tone(95 - size * 25, 26, 0.4 + size * 0.5, 0.5 + size * 0.45);
    // loose stones still trickling after the big hit
    for (let i = 1; i <= 2 + Math.round(size * 4); i++) {
      setTimeout(() => this.burst(700 + Math.random() * 900, 2, 0.002, 0.06, 0.16), 120 + i * 70 + Math.random() * 60);
    }
  }

  /** A single piece lands (small falls, rubble settling). */
  thud(): void {
    this.burst(240, 1.2, 0.002, 0.09, 0.3, 'lowpass');
  }

  /** One more cave-in inside the chain window: a tone that climbs with every link. */
  chain(link: number): void {
    const f = 392 * Math.pow(2, Math.min(link, 12) / 6);
    this.tone(f, f, 0.18, 0.2, 'square');
    setTimeout(() => this.tone(f * 1.5, f * 1.5, 0.22, 0.16, 'square'), 80);
  }

  /** The seismograph tips over: the whole mine starts to shake. */
  quake(): void {
    this.burst(70, 0.6, 0.4, 2.2, 1, 'lowpass');
    this.tone(48, 30, 2.4, 0.5, 'sawtooth');
    [330, 311, 294, 277].forEach((f, i) => setTimeout(() => this.tone(f, f * 0.97, 0.28, 0.14, 'square'), i * 160));
  }

  /** A critical hit: a bright metallic ping. */
  crit(big: boolean): void {
    this.burst(4200, 2, 0.001, 0.05, 0.35);
    this.tone(big ? 2093 : 1760, big ? 1568 : 1318, 0.14, 0.18, 'triangle');
  }

  /** A lucky find: a quick sparkle up the scale. */
  lucky(): void {
    [1568, 1976, 2349].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.12, 0.1, 'triangle'), i * 50));
  }

  /** A splinter or a spark: a short, high crack. */
  splinter(): void {
    this.burst(2600, 3, 0.001, 0.04, 0.25);
  }

  /** A shop milestone: a fanfare. */
  milestone(): void {
    [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.18, 0.13, 'square'), i * 70));
    setTimeout(() => {
      this.tone(1047, 1047, 0.5, 0.1, 'triangle');
      this.tone(1319, 1319, 0.5, 0.08, 'triangle');
    }, 380);
  }

  /** A new shop line opens. */
  chime(): void {
    this.tone(880, 880, 0.22, 0.09, 'sine');
    setTimeout(() => this.tone(1320, 1320, 0.3, 0.08, 'sine'), 90);
  }

  /** A dynamite charge is ready. */
  ding(): void {
    this.tone(1320, 1320, 0.25, 0.11, 'triangle');
  }

  /** Something is thrown. */
  whoosh(): void {
    this.burst(700, 0.7, 0.02, 0.18, 0.22);
  }

  /** A burning fuse. */
  hiss(seconds: number): void {
    this.burst(5200, 0.8, 0.02, seconds, 0.1, 'highpass');
  }

  /** A mole's charge pops. */
  pop(): void {
    this.burst(1300, 1, 0.001, 0.12, 0.6, 'lowpass');
    this.tone(220, 60, 0.16, 0.45);
  }

  /** A mole sets a charge: two little ticks. */
  tick(): void {
    this.tone(1250, 1250, 0.03, 0.07, 'square');
    setTimeout(() => this.tone(1250, 1250, 0.03, 0.07, 'square'), 90);
  }

  /** Claws on rock, very quiet. */
  scratch(): void {
    this.burst(1900 + Math.random() * 600, 2.5, 0.002, 0.04, 0.07);
  }

  /** A mole is knocked over. */
  boing(): void {
    this.tone(420, 900, 0.22, 0.12, 'sine');
  }

  /** Deep Magnet pulls rubble apart. */
  zap(): void {
    this.tone(700, 1800, 0.1, 0.07, 'sawtooth');
  }

  /** Overdrive starts (on) or ends. */
  overdrive(on: boolean): void {
    if (on) {
      this.tone(110, 520, 0.6, 0.3, 'sawtooth');
      this.burst(900, 0.8, 0.05, 0.4, 0.3);
    } else {
      this.tone(420, 90, 0.5, 0.18, 'sawtooth');
    }
  }

  private drillNodes: { gain: GainNode; osc: OscillatorNode; noise: GainNode } | null = null;
  private drillLevel = 0;

  /**
   * The drill's grind, a sound that keeps running: `level` 0 is silent, 1 is
   * Overdrive. Changes are smoothed, so calling it every tick is fine.
   */
  drill(level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.buses || !this.noise) return;
    if (Math.abs(level - this.drillLevel) < 0.01) return;
    this.drillLevel = level;
    if (!this.drillNodes) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.buses.effects);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 340;
      osc.connect(low).connect(gain);
      osc.start();
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      band.Q.value = 1.4;
      const noise = ctx.createGain();
      noise.gain.value = 0.5;
      src.connect(band).connect(noise).connect(gain);
      src.start();
      this.drillNodes = { gain, osc, noise };
    }
    const t = ctx.currentTime;
    const n = this.drillNodes;
    n.gain.gain.setTargetAtTime(level * 0.16, t, 0.08);
    n.osc.frequency.setTargetAtTime(level > 0.75 ? 96 : 52, t, 0.15);
    n.noise.gain.setTargetAtTime(level > 0.75 ? 0.9 : 0.5, t, 0.15);
  }

  /** A hit on a slab: a deep, dull blow (heavier for falling rock and blasts). */
  slabHit(heavy: boolean): void {
    this.burst(heavy ? 160 : 240, 1.2, 0.002, heavy ? 0.28 : 0.12, heavy ? 0.7 : 0.35, 'lowpass');
    this.tone(heavy ? 70 : 95, heavy ? 45 : 70, heavy ? 0.3 : 0.14, heavy ? 0.4 : 0.22);
  }

  /** A hit the slab's rule turned away: a short ring of metal, or a cold glassy ping. */
  deflect(unlit: boolean): void {
    if (unlit) this.tone(2600, 2400, 0.25, 0.06, 'sine');
    else this.tone(900, 840, 0.12, 0.08, 'triangle');
  }

  /** A slab is uncovered: a low horn and a rumble. */
  slabMet(): void {
    this.tone(110, 104, 1.1, 0.22, 'sawtooth');
    this.tone(165, 156, 1.1, 0.12, 'sawtooth');
    this.burst(90, 0.8, 0.2, 1.2, 0.35, 'lowpass');
  }

  /** A slab breaks: the loudest moment of a biome. */
  slabBreak(): void {
    this.burst(120, 0.7, 0.001, 1.4, 1.2, 'lowpass');
    this.burst(1400, 0.6, 0.001, 0.6, 0.5);
    this.tone(60, 28, 1.2, 0.6);
    [392, 523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.6, 0.12, 'square'), 380 + i * 90));
    setTimeout(() => {
      this.tone(1047, 1047, 1.2, 0.1, 'triangle');
      this.tone(784, 784, 1.2, 0.09, 'triangle');
    }, 760);
  }

  /** A chest opens: a creak, then a jingle that grows with its rarity. */
  chest(rarity: number): void {
    this.tone(220, 330, 0.18, 0.08, 'sawtooth');
    const notes = [659, 784, 988, 1319, 1568].slice(0, 2 + rarity);
    notes.forEach((f, i) => setTimeout(() => this.tone(f, f, 0.25 + rarity * 0.08, 0.1, 'triangle'), 120 + i * 70));
    if (rarity >= 3) setTimeout(() => this.tone(2093, 2093, 1, 0.08, 'sine'), 120 + notes.length * 70);
  }

  /** A geode cracks: stone, then crystal. */
  geode(rarity: number): void {
    this.burst(700, 1, 0.001, 0.12, 0.5, 'lowpass');
    [1760, 2217, 2637].forEach((f, i) => setTimeout(() => this.tone(f, f * 1.01, 0.4, 0.05, 'sine'), 60 + i * 45));
    if (rarity > 0) this.chest(rarity);
  }

  /** A crystal cluster shatters. */
  crystal(): void {
    this.burst(4200, 1.5, 0.001, 0.25, 0.3, 'highpass');
    [2349, 2793, 3136].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.5, 0.04, 'sine'), i * 35));
  }

  /** A fossil is found: a soft, warm discovery. */
  fossil(found: boolean): void {
    if (!found) {
      this.burst(500, 0.8, 0.01, 0.3, 0.25, 'lowpass');
      return;
    }
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.7, 0.09, 'sine'), i * 110));
  }

  /** Plate Cores: a deep shimmer. */
  cores(): void {
    this.tone(330, 660, 0.5, 0.1, 'sine');
    setTimeout(() => this.tone(495, 990, 0.6, 0.08, 'sine'), 90);
  }

  /** A blueprint is built: hammer on anvil. */
  anvil(): void {
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        this.burst(3000, 3, 0.001, 0.05, 0.3);
        this.tone(1480, 1460, 0.5, 0.12, 'triangle');
        this.tone(2220, 2200, 0.35, 0.05, 'sine');
      }, i * 160);
    }
  }

  /** The Smelter pours an ingot: a hot hiss and a bright metal clink. */
  ingot(): void {
    this.burst(5200, 2, 0.002, 0.08, 0.07, 'highpass');
    this.tone(1760, 1740, 0.25, 0.07, 'triangle');
    setTimeout(() => this.tone(2637, 2600, 0.2, 0.04, 'sine'), 40);
  }

  /** A floor of the factory goes up: rivets hammered in, then a rising chord. */
  build(): void {
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        this.burst(2400, 4, 0.001, 0.04, 0.22);
        this.tone(900, 860, 0.08, 0.08, 'square');
      }, i * 90);
    }
    [392, 494, 587, 784].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.35, 0.1, 'triangle'), 380 + i * 80));
  }

  /** A drone's bit on rock: a thin, quick buzz. */
  droneHit(): void {
    this.burst(3600, 6, 0.001, 0.03, 0.06);
    this.tone(740, 620, 0.04, 0.03, 'square');
  }

  /** A Sapper's chisel in a keystone: a dry, lower click than a Miner's buzz. */
  sapperHit(): void {
    this.burst(2200, 5, 0.001, 0.035, 0.07);
    this.tone(520, 380, 0.06, 0.04, 'triangle');
  }

  /** A Breaker's ram on a slab: a muffled thud. */
  ram(): void {
    this.burst(900, 2, 0.002, 0.07, 0.08, 'lowpass');
    this.tone(150, 95, 0.12, 0.06, 'sine');
  }

  /** A Hauler sends gems off: a soft two-note pluck. */
  haul(): void {
    this.tone(880, 880, 0.08, 0.03, 'sine');
    setTimeout(() => this.tone(1320, 1320, 0.1, 0.025, 'sine'), 45);
  }

  /** The Forge's hammer lands, heard from the surface: a dull clank. */
  forgeClank(): void {
    this.burst(1800, 3, 0.001, 0.06, 0.07);
    this.tone(330, 300, 0.12, 0.05, 'triangle');
  }

  /** A new biome: a short sting in its own key. */
  sting(biome: number): void {
    const root = [262, 220, 247, 294, 196, 233, 277][biome % 7];
    [1, 1.26, 1.5, 2].forEach((m, i) => setTimeout(() => this.tone(root * m, root * m, 0.9 - i * 0.1, 0.1, 'triangle'), i * 140));
  }

  private bed: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private bedBiome = -1;

  /**
   * The air of the biome the view is in, called every tick: a quiet bed of
   * filtered noise and now and then a sound of the place (birds near the
   * surface, drips in Stone, a gust of dry wind in the Fossil Beds, a
   * chime of crystal in the Caves).
   */
  ambience(biome: number, depthM: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.buses || !this.noise || this.muted) return;
    if (!this.bed) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.buses.ambience);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      src.connect(filter).connect(gain);
      src.start();
      this.bed = { gain, filter };
    }
    const t = ctx.currentTime;
    if (biome !== this.bedBiome) {
      this.bedBiome = biome;
      const [freq, q, level] = [
        [500, 0.4, 0.035],
        [260, 0.7, 0.03],
        [900, 0.5, 0.025],
        [180, 1.2, 0.04],
        [140, 0.6, 0.05],
        [320, 0.6, 0.03],
        [110, 1.5, 0.05],
      ][biome % 7];
      this.bed.filter.frequency.setTargetAtTime(freq, t, 0.8);
      this.bed.filter.Q.setTargetAtTime(q, t, 0.8);
      this.bed.gain.gain.setTargetAtTime(level, t, 1.5);
    }
    const roll = Math.random();
    if (biome === 0 && depthM < 12 && roll < 1 / 160) {
      const f = 2600 + Math.random() * 900;
      this.tone(f, f * 1.25, 0.06, 0.03, 'sine', 'ambience');
      setTimeout(() => this.tone(f * 1.1, f * 0.9, 0.08, 0.03, 'sine', 'ambience'), 90);
    } else if (biome === 1 && roll < 1 / 100) {
      const f = 1700 + Math.random() * 900;
      this.tone(f, f * 1.4, 0.09, 0.05, 'sine', 'ambience');
    } else if (biome === 2 && roll < 1 / 260) {
      this.burst(600, 0.4, 0.6, 1.6, 0.12, 'lowpass', 'ambience');
    } else if (biome === 3 && roll < 1 / 120) {
      const f = [1175, 1319, 1568, 1760, 2093][Math.floor(Math.random() * 5)];
      this.tone(f, f, 1.6, 0.025, 'sine', 'ambience');
    } else if (biome === 4 && roll < 1 / 90) {
      // the Magma: a bubble pops somewhere, or the ground groans with heat
      if (Math.random() < 0.7) this.tone(180 + Math.random() * 120, 60, 0.12, 0.05, 'sine', 'ambience');
      else this.burst(70, 0.7, 0.4, 1.2, 0.12, 'lowpass', 'ambience');
    } else if (biome === 5 && roll < 1 / 200) {
      // the Ruins: wind through old halls, a far echo of stone
      this.burst(700 + Math.random() * 300, 2.5, 0.5, 1.8, 0.05, 'bandpass', 'ambience');
      if (Math.random() < 0.4) setTimeout(() => this.tone(330, 320, 0.8, 0.02, 'triangle', 'ambience'), 300);
    }
  }

  /** Lava pours out of a broken pocket: a heavy gush and bubbles. */
  lava(): void {
    this.burst(220, 0.8, 0.01, 0.5, 0.6, 'lowpass');
    this.burst(900, 1.2, 0.02, 0.35, 0.18);
    for (let i = 0; i < 4; i++) setTimeout(() => this.tone(160 + Math.random() * 140, 70, 0.1, 0.12, 'sine'), 80 + i * 70);
  }

  /** Steam: lava cooling, a stone dropped into it, an overheated pick. */
  steam(level = 1): void {
    this.burst(5200, 0.7, 0.01, 0.35 * level + 0.1, 0.22 * level, 'highpass');
  }

  /** The pick overheats: a sizzle, and a falling whistle. */
  overheat(): void {
    this.burst(4800, 0.8, 0.005, 0.6, 0.35, 'highpass');
    this.tone(1400, 520, 0.45, 0.08, 'square');
  }

  /** The pick is cool enough to strike again: a short bright ping. */
  cooled(): void {
    this.tone(1320, 1760, 0.12, 0.08, 'triangle');
  }

  /** A strike asked of an overheated pick: a little hiss. */
  sizzle(): void {
    this.burst(6000, 1, 0.003, 0.12, 0.18, 'highpass');
  }

  /** A keystone gives: a crack, then the arch's stones coming down. */
  arch(): void {
    this.burst(1600, 1.4, 0.001, 0.08, 0.5);
    this.tone(140, 60, 0.4, 0.4);
    for (let i = 0; i < 5; i++) setTimeout(() => this.burst(400 + Math.random() * 300, 1, 0.002, 0.12, 0.3, 'lowpass'), 90 + i * 70);
  }

  /** A rune stone opens: a cool, old chime. */
  rune(): void {
    [440, 523, 659, 880].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.8, 0.08, 'triangle'), i * 90));
    setTimeout(() => this.tone(1760, 1740, 1.2, 0.03, 'sine'), 380);
  }

  /** A relic chest: a royal fanfare. */
  relic(): void {
    this.tone(220, 330, 0.18, 0.08, 'sawtooth');
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.35, 0.12, 'square'), 120 + i * 100));
    setTimeout(() => {
      this.tone(1047, 1047, 1.1, 0.1, 'triangle');
      this.tone(1319, 1319, 1.1, 0.08, 'triangle');
      this.tone(1568, 1568, 1.1, 0.06, 'triangle');
    }, 560);
  }

  /** A rune lock breaks; the last one rings longer. */
  lockBreak(last: boolean): void {
    this.burst(900, 1.2, 0.001, 0.15, 0.6, 'lowpass');
    this.tone(784, 392, 0.5, 0.1, 'triangle');
    if (last) [392, 523, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.9, 0.1, 'triangle'), 200 + i * 110));
  }

  /** Core rock grows back: a soft, wet crunch. */
  regrow(): void {
    this.burst(300, 1.6, 0.05, 0.25, 0.12, 'lowpass');
  }

  /** The Bedrock changes its rule: a short low horn. */
  phase(): void {
    this.tone(98, 92, 0.8, 0.2, 'sawtooth');
    this.tone(147, 139, 0.8, 0.1, 'sawtooth');
    this.burst(80, 0.8, 0.1, 0.8, 0.3, 'lowpass');
  }

  /** The heart of the world, far below: two low thumps. */
  heartbeat(level: number): void {
    if (level <= 0) return;
    this.tone(62, 40, 0.18, 0.35 * level);
    setTimeout(() => this.tone(58, 38, 0.16, 0.25 * level), 230);
  }

  /** A blow on the Heart: a deep, wet thump, and a note the Heart gives back. */
  heartHit(heavy: boolean): void {
    this.tone(70, 44, 0.22, heavy ? 0.6 : 0.35);
    this.burst(260, 1.4, 0.003, heavy ? 0.22 : 0.12, heavy ? 0.5 : 0.25, 'lowpass');
    this.tone(330, 310, 0.3, heavy ? 0.06 : 0.03, 'triangle');
  }

  /** The Heart's chamber opens: a low horn, then the beat, close now. */
  heartMet(): void {
    this.tone(73, 69, 1.4, 0.25, 'sawtooth');
    this.tone(110, 104, 1.4, 0.12, 'sawtooth');
    this.burst(70, 0.8, 0.2, 1.4, 0.35, 'lowpass');
    setTimeout(() => this.heartbeat(1), 900);
  }

  /** The Heart breaks: a crack through the world, a long fall, and a chord rising out of it. */
  heartBreak(): void {
    this.burst(120, 0.5, 0.002, 2.4, 1.6, 'lowpass');
    this.burst(2400, 0.8, 0.001, 0.6, 0.5);
    this.tone(80, 20, 2.6, 1);
    [262, 330, 392, 523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, f, 2.6 - i * 0.2, 0.09, 'triangle'), 900 + i * 180));
  }

  /** The ground heaves before a Tectonic Shift: a long rumble that swells. */
  shiftRumble(): void {
    this.burst(60, 0.6, 1.1, 0.8, 1.1, 'lowpass');
    this.tone(41, 30, 1.9, 0.7);
    this.tone(55, 40, 1.9, 0.3, 'sawtooth');
  }

  /** The Shift: a sweep up through the noise into a wide, bright chord. */
  shift(): void {
    this.burst(400, 0.6, 0.01, 1.2, 0.6, 'lowpass');
    this.tone(110, 880, 0.9, 0.12, 'sawtooth');
    [220, 277, 330, 440, 554, 659].forEach((f, i) => setTimeout(() => this.tone(f, f, 2.2, 0.08, 'triangle'), 500 + i * 60));
  }

  /** A Shift card is taken: stone sliding on stone, and a chime. */
  card(): void {
    this.burst(900, 1.2, 0.01, 0.25, 0.25, 'lowpass');
    setTimeout(() => this.tone(784, 784, 0.6, 0.1, 'triangle'), 120);
    setTimeout(() => this.tone(1175, 1175, 0.7, 0.08, 'triangle'), 220);
  }

  /** A node of the tree lights up; a keystone rings a chord. */
  node(keystone: boolean): void {
    this.tone(880, 1320, 0.18, 0.1, 'triangle');
    if (keystone) [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, f, 1.2, 0.08, 'triangle'), 80 + i * 90));
  }

  /** Welcome back: coins, and a warm chord. */
  welcome(): void {
    for (let i = 0; i < 6; i++) setTimeout(() => this.tone(1400 + i * 120, 1600 + i * 120, 0.08, 0.06, 'square'), i * 60);
    [392, 494, 587].forEach((f, i) => setTimeout(() => this.tone(f, f, 1.2, 0.08, 'triangle'), 380 + i * 40));
  }

  /** The credits: a slow progression of soft chords. */
  credits(): void {
    const chords = [
      [196, 247, 294],
      [175, 220, 262],
      [165, 208, 247],
      [196, 247, 294, 392],
    ];
    chords.forEach((ch, i) => setTimeout(() => ch.forEach((f) => this.tone(f, f, 3.4, 0.06, 'triangle')), i * 2800));
  }

  /** A flare is struck: a hiss that catches. */
  flare(): void {
    this.burst(2600, 0.7, 0.04, 0.5, 0.3);
    this.tone(300, 900, 0.2, 0.05, 'sawtooth');
  }

  /** A pillar charge: a sharp, close blast. */
  pillar(): void {
    this.burst(600, 0.8, 0.002, 0.3, 0.8, 'lowpass');
    this.tone(120, 40, 0.35, 0.6);
  }

  /** The Seismic Hammer: one enormous blow and the ground ringing after it. */
  hammer(): void {
    this.burst(90, 0.6, 0.002, 1.6, 1.3, 'lowpass');
    this.tone(55, 22, 1.4, 0.9);
    this.tone(220, 200, 1.2, 0.06, 'triangle');
  }

  /** The Auto-Mortar fires: a hollow thunk. */
  mortar(): void {
    this.tone(180, 90, 0.18, 0.4);
    this.burst(800, 1, 0.002, 0.1, 0.25, 'lowpass');
  }

  /** The Rubble Chute takes a tile: a rattle down a tin chute. */
  chute(): void {
    for (let i = 0; i < 3; i++) setTimeout(() => this.burst(1800 + Math.random() * 800, 3, 0.001, 0.04, 0.12), i * 40);
  }

  // ---- milestone 7

  /** A level-up: a bright rising run and a held chord. */
  levelUp(): void {
    [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.16, 0.1, 'square'), i * 55));
    setTimeout(() => {
      this.tone(784, 784, 0.8, 0.08, 'triangle');
      this.tone(1047, 1047, 0.8, 0.08, 'triangle');
      this.tone(1568, 1568, 0.9, 0.04, 'sine');
    }, 300);
  }

  /** A perk is taken: a card snaps down; the rarer, the more notes after it. */
  perk(rarity: number): void {
    this.burst(2400, 2, 0.001, 0.05, 0.3);
    this.tone(660, 990, 0.12, 0.08, 'triangle');
    [1047, 1319, 1568, 2093].slice(0, 1 + rarity).forEach((f, i) => setTimeout(() => this.tone(f, f, 0.3, 0.07, 'sine'), 80 + i * 60));
  }

  /** A museum piece: a small bell and a sparkle. */
  piece(): void {
    [988, 1319, 1976].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.5, 0.08, 'triangle'), i * 80));
    setTimeout(() => this.burst(5000, 2, 0.01, 0.3, 0.08, 'highpass'), 200);
  }

  /** A museum set is whole: a fanfare that lands on a long chord. */
  setComplete(): void {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.2, 0.11, 'square'), i * 85));
    setTimeout(() => {
      for (const f of [523, 659, 784, 1047]) this.tone(f, f, 1.4, 0.06, 'triangle');
      this.burst(6000, 1.5, 0.05, 0.8, 0.06, 'highpass');
    }, 620);
  }

  /** A new contract is posted: a quiet tick of paper. */
  contractNew(): void {
    this.burst(3200, 2, 0.002, 0.03, 0.12);
    this.tone(1175, 1175, 0.15, 0.04, 'sine');
  }

  /** A contract pays: a stamp, then the till. */
  contractDone(): void {
    this.burst(400, 1, 0.001, 0.08, 0.5, 'lowpass');
    setTimeout(() => {
      this.tone(1319, 1319, 0.12, 0.09, 'square');
      this.tone(1760, 1760, 0.35, 0.08, 'triangle');
    }, 90);
    setTimeout(() => this.sale(), 160);
  }

  /** A buff starts (a rising sweep), or runs out (a falling one). */
  buff(on: boolean): void {
    if (on) {
      this.tone(330, 1320, 0.45, 0.09, 'sawtooth');
      setTimeout(() => this.tone(1320, 1320, 0.5, 0.06, 'triangle'), 380);
    } else this.tone(660, 220, 0.35, 0.05, 'triangle');
  }

  /** An achievement: two bright bells. */
  achievement(): void {
    this.tone(1568, 1568, 0.5, 0.09, 'triangle');
    setTimeout(() => this.tone(2093, 2093, 0.7, 0.08, 'triangle'), 110);
  }

  /** A random event begins: each has its own call. */
  event(kind: string): void {
    switch (kind) {
      case 'goldenVein':
        [1319, 1568, 1976, 2637, 3136].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.6, 0.05, 'sine'), i * 60));
        this.burst(5000, 1.5, 0.1, 0.8, 0.06, 'highpass');
        break;
      case 'gemRain':
        for (let i = 0; i < 9; i++) setTimeout(() => this.tone(1800 + Math.random() * 1600, 2400, 0.2, 0.04, 'sine'), i * 70);
        break;
      case 'lostCart':
        this.tone(440, 380, 0.25, 0.06, 'square');
        setTimeout(() => this.tone(523, 440, 0.3, 0.06, 'square'), 180);
        break;
      case 'tremor':
        this.burst(70, 0.6, 0.2, 1.4, 0.9, 'lowpass');
        this.tone(48, 30, 1.2, 0.5);
        break;
    }
  }

  /** A golden tile breaks in time: a chime and coins. */
  goldenHit(): void {
    this.tone(1976, 1976, 0.4, 0.09, 'triangle');
    setTimeout(() => this.tone(2637, 2637, 0.5, 0.07, 'triangle'), 60);
    for (let i = 0; i < 4; i++) setTimeout(() => this.burst(4000 + Math.random() * 2000, 4, 0.001, 0.05, 0.12), 80 + i * 45);
  }

  /** The lost cart rattles over the floor. */
  cartClack(): void {
    this.burst(1100 + Math.random() * 300, 4, 0.001, 0.03, 0.18);
    setTimeout(() => this.burst(900 + Math.random() * 200, 4, 0.001, 0.03, 0.14), 70);
  }

  /** The lost cart is caught: wood and iron burst. */
  cartHit(): void {
    this.burst(900, 1, 0.001, 0.2, 0.7, 'lowpass');
    this.burst(2600, 2, 0.001, 0.08, 0.3);
    this.tone(180, 70, 0.3, 0.4);
  }

  /** The lost cart got away: its rattle fades down the tunnel. */
  cartGone(): void {
    for (let i = 0; i < 4; i++) setTimeout(() => this.burst(1000, 4, 0.001, 0.03, 0.12 - i * 0.025), i * 90);
  }

  /** A large explosion (effects lab now, dynamite later). */
  boom(): void {
    this.burst(220, 0.5, 0.005, 0.7, 1, 'lowpass');
    this.burst(1800, 0.8, 0.002, 0.25, 0.4);
    this.tone(90, 28, 0.6, 0.9);
  }
}
