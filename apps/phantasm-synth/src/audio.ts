// WebAudio engine. The only file with an AudioContext. It makes sound from toAudio(state); it holds no app logic.
import { toAudio, MASTER_CAP, type SynthState } from "./synth";

interface Live { o1: OscillatorNode; o2: OscillatorNode; g: GainNode; hz: number; released: boolean }

export class AudioEngine {
  private ctx: AudioContext;
  private filter: BiquadFilterNode;
  private delay: DelayNode;
  private fb: GainNode;
  private damp: BiquadFilterNode;
  private wet: GainNode;
  private dry: GainNode;
  private master: GainNode;
  readonly analyser: AnalyserNode;
  private live = new Map<string, Live>();
  private data: Uint8Array<ArrayBuffer>;

  constructor() {
    const ctx = (this.ctx = new AudioContext());
    this.filter = ctx.createBiquadFilter(); this.filter.type = "lowpass";
    this.delay = ctx.createDelay(1); this.fb = ctx.createGain(); this.damp = ctx.createBiquadFilter(); this.damp.type = "lowpass"; this.damp.frequency.value = 2500; /* repeats fade into fog */ this.wet = ctx.createGain(); this.dry = ctx.createGain();
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor(); // a safety net on top of the volume cap
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 256; this.analyser.smoothingTimeConstant = 0.8;
    this.data = new Uint8Array(this.analyser.frequencyBinCount);
    this.filter.connect(this.dry).connect(this.master);
    this.filter.connect(this.delay); this.delay.connect(this.damp).connect(this.fb).connect(this.delay); this.delay.connect(this.wet).connect(this.master);
    this.master.connect(limiter).connect(this.analyser); limiter.connect(ctx.destination);
  }

  get running() { return this.ctx.state === "running"; }
  async unlock() { if (this.ctx.state !== "running") await this.ctx.resume(); }
  /** Fade the master to 0 first so the stop does not click, then suspend the context. */
  async mute() {
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    await new Promise((r) => setTimeout(r, 150));
    await this.ctx.suspend();
  }

  /** Short fade to silence and release every voice (demo end). The next apply() brings the master back. */
  fadeOut() {
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0, t, 0.1);
    for (const [k, v] of this.live) if (!v.released) this.release(k, v, 0.3);
  }

  /** Make the sound match the state. Safe to call often. `mute` silences notes (used while scrubbing). */
  apply(s: SynthState, mute = false) {
    const m = toAudio(s), t = this.ctx.currentTime;
    this.filter.frequency.setTargetAtTime(m.cutoff, t, 0.03);
    this.filter.Q.setTargetAtTime(m.q, t, 0.03);
    this.delay.delayTime.setTargetAtTime(m.delayTime, t, 0.05);
    this.fb.gain.setTargetAtTime(m.feedback, t, 0.05);
    this.wet.gain.setTargetAtTime(m.mix, t, 0.05);
    this.dry.gain.setTargetAtTime(1 - m.mix * 0.5, t, 0.05);
    this.master.gain.setTargetAtTime(Math.min(m.master, MASTER_CAP), t, 0.03); // hard cap, even if the map changes
    const want = new Map(mute ? [] : m.voices.map((v) => [v.key, v.hz] as const));
    for (const [k, v] of this.live) if (!want.has(k) && !v.released) this.release(k, v, m.release);
    for (const [k, hz] of want) {
      const v = this.live.get(k);
      if (v && !v.released) { // pad voice glides; note voices keep their pitch
        if (k === "pad") { v.o1.frequency.setTargetAtTime(hz, t, 0.03); v.o2.frequency.setTargetAtTime(hz, t, 0.03); }
        v.o2.detune.setTargetAtTime(m.detuneCents, t, 0.05);
        continue;
      }
      this.start(k, hz, m, t);
    }
  }

  private start(key: string, hz: number, m: ReturnType<typeof toAudio>, t: number) {
    const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), g = this.ctx.createGain();
    o1.type = m.osc1; o2.type = m.osc2; o1.frequency.value = hz; o2.frequency.value = hz; o2.detune.value = m.detuneCents;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + m.attack);
    g.gain.setTargetAtTime(0.5 * m.sustain, t + m.attack, m.decay / 4); // exponential decay: the ear hears it as smooth
    o1.connect(g); o2.connect(g); g.connect(this.filter);
    o1.start(t); o2.start(t);
    this.live.set(key, { o1, o2, g, hz, released: false });
  }

  private release(key: string, v: Live, rel: number) {
    const t = this.ctx.currentTime;
    v.released = true;
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setValueAtTime(v.g.gain.value, t);
    v.g.gain.setTargetAtTime(0, t, rel / 5); // exponential release, ~99% gone by `rel`
    v.o1.stop(t + rel + 0.05); v.o2.stop(t + rel + 0.05);
    v.o1.onended = () => { if (this.live.get(key) === v) this.live.delete(key); };
  }

  /** 0..1 loudness and a few band levels for the visuals. */
  levels(): { rms: number; bands: number[] } {
    this.analyser.getByteFrequencyData(this.data);
    const n = this.data.length, bands = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) bands[Math.min(3, Math.floor((i / n) * 4))] += this.data[i] / 255 / (n / 4);
    return { rms: bands.reduce((a, b) => a + b, 0) / 4, bands };
  }
}
