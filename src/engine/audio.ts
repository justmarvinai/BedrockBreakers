/**
 * Sound effects synthesised in code with WebAudio: no audio files.
 * Each sound is a short recipe of noise and tones through a filter and an
 * envelope, with a little random variation so repeats do not sound robotic.
 * The context is created on the first user gesture (a browser requirement).
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;
  volume = 0.6;

  /** Call from a user gesture (first click or key). Safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);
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

  private burst(freq: number, q: number, attack: number, decay: number, gain: number, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || this.muted) return;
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
    src.connect(filter).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5, attack + decay + 0.05);
  }

  private tone(freq: number, toFreq: number, decay: number, gain: number, type: OscillatorType = 'sine'): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t + decay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g).connect(this.master);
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
    if (!ctx || !this.master || !this.noise) return;
    if (Math.abs(level - this.drillLevel) < 0.01) return;
    this.drillLevel = level;
    if (!this.drillNodes) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.master);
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
    if (!ctx || !this.master || !this.noise || this.muted) return;
    if (!this.bed) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.master);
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
      this.tone(f, f * 1.25, 0.06, 0.03, 'sine');
      setTimeout(() => this.tone(f * 1.1, f * 0.9, 0.08, 0.03, 'sine'), 90);
    } else if (biome === 1 && roll < 1 / 100) {
      const f = 1700 + Math.random() * 900;
      this.tone(f, f * 1.4, 0.09, 0.05, 'sine');
    } else if (biome === 2 && roll < 1 / 260) {
      this.burst(600, 0.4, 0.6, 1.6, 0.12, 'lowpass');
    } else if (biome === 3 && roll < 1 / 120) {
      const f = [1175, 1319, 1568, 1760, 2093][Math.floor(Math.random() * 5)];
      this.tone(f, f, 1.6, 0.025, 'sine');
    }
  }

  /** A large explosion (effects lab now, dynamite later). */
  boom(): void {
    this.burst(220, 0.5, 0.005, 0.7, 1, 'lowpass');
    this.burst(1800, 0.8, 0.002, 0.25, 0.4);
    this.tone(90, 28, 0.6, 0.9);
  }
}
