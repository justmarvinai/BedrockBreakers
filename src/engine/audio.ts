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

  /** A large explosion (effects lab now, dynamite later). */
  boom(): void {
    this.burst(220, 0.5, 0.005, 0.7, 1, 'lowpass');
    this.burst(1800, 0.8, 0.002, 0.25, 0.4);
    this.tone(90, 28, 0.6, 0.9);
  }
}
