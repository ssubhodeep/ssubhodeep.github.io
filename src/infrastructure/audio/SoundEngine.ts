/**
 * Fully procedural audio (no sound files): an ambient pad, a motor hum that
 * follows the player's speed, and short UI/event sounds.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private humGain!: GainNode;
  private humFilter!: BiquadFilterNode;
  private humOsc!: OscillatorNode;
  private enabled = false;

  /** Must be called from a user gesture. */
  start(): void {
    if (this.ctx) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);

    // Ambient pad: detuned sines through a slowly breathing low-pass.
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 600;
    padFilter.Q.value = 0.7;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.09;
    padFilter.connect(padGain).connect(this.master);
    for (const [f, d] of [[55, 0], [82.4, 4], [110, -6], [164.8, 7]] as const) {
      const o = ctx.createOscillator();
      o.type = f > 100 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = d;
      o.connect(padFilter);
      o.start();
    }
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(padFilter.frequency);
    lfo.start();

    // Motor hum.
    this.humOsc = ctx.createOscillator();
    this.humOsc.type = 'sawtooth';
    this.humOsc.frequency.value = 70;
    this.humFilter = ctx.createBiquadFilter();
    this.humFilter.type = 'lowpass';
    this.humFilter.frequency.value = 200;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.humOsc.connect(this.humFilter).connect(this.humGain).connect(this.master);
    this.humOsc.start();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (on) this.start();
    if (!this.ctx) return;
    if (on) void this.ctx.resume();
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(on ? 0.8 : 0, now, 0.25);
  }

  /** speed is roughly 0..1 */
  setSpeed(speed: number): void {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, Math.max(0, speed));
    this.humGain.gain.setTargetAtTime(s * 0.06, now, 0.1);
    this.humOsc.frequency.setTargetAtTime(60 + s * 90, now, 0.1);
    this.humFilter.frequency.setTargetAtTime(160 + s * 900, now, 0.1);
  }

  blip(freq = 880, duration = 0.18, type: OscillatorType = 'sine', volume = 0.12): void {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + duration + 0.05);
  }

  /** Two-note chime for entering a zone. */
  chime(): void {
    this.blip(660, 0.22, 'sine', 0.1);
    setTimeout(() => this.blip(990, 0.3, 'sine', 0.08), 90);
  }

  jump(): void {
    this.blip(300, 0.2, 'triangle', 0.1);
  }

  /** Filtered noise sweep, used for the dive into the screen and fast travel. */
  whoosh(duration = 1.6): void {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(200, t);
    f.frequency.exponentialRampToValueAtTime(4000, t + duration * 0.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + duration * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }
}
