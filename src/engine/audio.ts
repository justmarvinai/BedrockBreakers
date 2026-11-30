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

  /** A large explosion (effects lab now, dynamite later). */
  boom(): void {
    this.burst(220, 0.5, 0.005, 0.7, 1, 'lowpass');
    this.burst(1800, 0.8, 0.002, 0.25, 0.4);
    this.tone(90, 28, 0.6, 0.9);
  }
}
