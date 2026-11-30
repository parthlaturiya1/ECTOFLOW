// Synth state, reducer and the pure mapping state -> audio numbers. No DOM, no WebAudio here.
import type { EventBody } from "@ectoflow/core";

export const PARAM_IDS = [
  "wave1", "wave2", "detune", "cutoff", "reso", "attack", "decay", "sustain", "release",
  "delayTime", "delayFb", "delayMix", "volume",
] as const;
export type ParamId = (typeof PARAM_IDS)[number];
export type Params = Record<ParamId, number>;

export interface SynthState {
  readonly params: Params;
  readonly pad: { readonly x: number; readonly y: number; readonly down: boolean };
  readonly notes: readonly number[]; // MIDI notes that are held, sorted
  readonly preset: string;
}

const base: Params = {
  wave1: 0.5, wave2: 0.25, detune: 0.3, cutoff: 0.6, reso: 0.2, attack: 0.15, decay: 0.3, sustain: 0.6,
  release: 0.4, delayTime: 0.4, delayFb: 0.35, delayMix: 0.3, volume: 0.5,
};

/** Spooky sounds. A `preset` event copies one of these over the params (volume is kept). */
export const PRESETS: Record<string, Partial<Params>> = {
  "Crypt Organ": { wave1: 0.0, wave2: 0.3, detune: 0.1, cutoff: 0.55, reso: 0.1, attack: 0.01, decay: 0.2, sustain: 0.85, release: 0.3, delayTime: 0.5, delayFb: 0.3, delayMix: 0.25 },
  "Theremin Ghost": { wave1: 0.0, wave2: 0.0, detune: 0.15, cutoff: 0.7, reso: 0.15, attack: 0.35, decay: 0.3, sustain: 0.8, release: 0.6, delayTime: 0.55, delayFb: 0.5, delayMix: 0.45 },
  "Haunted Bell": { wave1: 0.0, wave2: 0.0, detune: 0.62, cutoff: 0.8, reso: 0.3, attack: 0.0, decay: 0.7, sustain: 0.0, release: 0.8, delayTime: 0.35, delayFb: 0.45, delayMix: 0.4 },
  "Graveyard Pad": { wave1: 0.5, wave2: 0.75, detune: 0.4, cutoff: 0.35, reso: 0.35, attack: 0.7, decay: 0.5, sustain: 0.7, release: 0.85, delayTime: 0.6, delayFb: 0.55, delayMix: 0.5 },
};
export const PRESET_NAMES = Object.keys(PRESETS);

export const initial: SynthState = { params: base, pad: { x: 0.5, y: 0.5, down: false }, notes: [], preset: "Init" };

const isUnit = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
/** Round to 3 decimals so logs stay short; never returns -0. */
export const q = (v: number): number => Math.round(v * 1000) / 1000 || 0;
const isNote = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 24 && (n as number) <= 108;

/** Returns the same object when an event is rejected (kernel rule). */
export function reducer(s: SynthState, e: EventBody): SynthState {
  const p = e.payload;
  switch (e.type) {
    case "param": {
      const id = p.id as ParamId;
      if (typeof id !== "string" || !Object.hasOwn(s.params, id) || !isUnit(p.value)) return s;
      return { ...s, params: { ...s.params, [id]: p.value }, preset: s.preset };
    }
    case "pad":
      if (!isUnit(p.x) || !isUnit(p.y) || (p.down !== 0 && p.down !== 1)) return s;
      return { ...s, pad: { x: p.x, y: p.y, down: p.down === 1 } };
    case "noteOn":
      if (!isNote(p.note) || s.notes.includes(p.note)) return s;
      return { ...s, notes: [...s.notes, p.note].sort((a, b) => a - b) };
    case "noteOff":
      if (!isNote(p.note) || !s.notes.includes(p.note)) return s;
      return { ...s, notes: s.notes.filter((n) => n !== p.note) };
    case "preset": {
      const name = p.name;
      if (typeof name !== "string" || !Object.hasOwn(PRESETS, name)) return s;
      return { ...s, params: { ...s.params, ...PRESETS[name] }, preset: name };
    }
    default:
      return s;
  }
}

// ---- pure audio mapping ----
export const MASTER_CAP = 0.35; // volume 1 gives gain 0.35 at most: no loud surprises
const WAVES: OscillatorType[] = ["sine", "triangle", "sawtooth", "square"];
const wave = (v: number): OscillatorType => WAVES[Math.min(3, Math.floor(v * 4))];
const cutoffHz = (v: number) => 80 * Math.pow(100, v); // 80 Hz .. 8 kHz
export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const PAD_LOW = 48, PAD_HIGH = 84; // pad x runs C3 to C6
export const FB_MAX = 0.7; // delay feedback never goes above this, so repeats always die out
/** The pad is locked to C minor pentatonic (C Eb F G Bb), so every drag sounds spooky and in tune. */
export const SCALE = [0, 3, 5, 7, 10] as const;
export const snapToScale = (midi: number): number => {
  let best = PAD_LOW, d = Infinity;
  for (let n = PAD_LOW; n <= PAD_HIGH; n++) if ((SCALE as readonly number[]).includes(n % 12)) { const k = Math.abs(n - midi); if (k < d) { d = k; best = n; } }
  return best;
};
export const waveName = (v: number): string => wave(v);

export interface Voice { key: string; hz: number }
export interface AudioMap {
  osc1: OscillatorType; osc2: OscillatorType; detuneCents: number;
  cutoff: number; q: number; attack: number; decay: number; sustain: number; release: number;
  delayTime: number; feedback: number; mix: number; master: number; voices: Voice[];
}

export function toAudio(s: SynthState): AudioMap {
  const p = s.params;
  const voices: Voice[] = s.notes.map((n) => ({ key: "n" + n, hz: midiHz(n) }));
  // pad: x is pitch (snapped to the scale), y is the filter (top = open)
  if (s.pad.down) voices.push({ key: "pad", hz: midiHz(snapToScale(PAD_LOW + s.pad.x * (PAD_HIGH - PAD_LOW))) });
  return {
    osc1: wave(p.wave1), osc2: wave(p.wave2), detuneCents: p.detune * 50,
    cutoff: s.pad.down ? cutoffHz(1 - s.pad.y) : cutoffHz(p.cutoff),
    q: 0.5 + p.reso * 14,
    attack: 0.005 + p.attack * 1.5, decay: 0.02 + p.decay * 1.5, sustain: p.sustain, release: 0.03 + p.release * 2.5,
    delayTime: 0.05 + p.delayTime * 0.75, feedback: Math.min(FB_MAX, p.delayFb * FB_MAX), mix: p.delayMix,
    master: p.volume * MASTER_CAP, voices,
  };
}

export interface TuneNote { t: number; note: number; dur: number } // ms from the first tap
/** A short spooky tune per preset, all in C minor pentatonic. Pure: main.ts plays it as real noteOn/noteOff events. */
const TUNES: Record<string, TuneNote[]> = {
  "Crypt Organ": [{ t: 0, note: 48, dur: 700 }, { t: 450, note: 51, dur: 700 }, { t: 900, note: 55, dur: 700 }, { t: 1500, note: 58, dur: 1100 }],
  "Theremin Ghost": [{ t: 0, note: 67, dur: 600 }, { t: 500, note: 70, dur: 600 }, { t: 1000, note: 72, dur: 500 }, { t: 1450, note: 70, dur: 500 }, { t: 1900, note: 67, dur: 1000 }],
  "Haunted Bell": [{ t: 0, note: 72, dur: 400 }, { t: 700, note: 67, dur: 400 }, { t: 1300, note: 70, dur: 400 }, { t: 2100, note: 63, dur: 600 }],
  "Graveyard Pad": [{ t: 0, note: 48, dur: 1600 }, { t: 600, note: 55, dur: 1600 }, { t: 1200, note: 58, dur: 1600 }, { t: 1800, note: 63, dur: 1400 }],
};
export const tuneFor = (preset: string): TuneNote[] => TUNES[preset] ?? TUNES["Crypt Organ"];

/** Keyboard layout: two rows, from C3 (48). Returns a MIDI note or undefined. */
export const KEYS = "zsxdcvgbhnjmq2w3er5t6y7ui";
export const keyNote = (k: string): number | undefined => {
  const i = KEYS.indexOf(k.toLowerCase());
  return i < 0 ? undefined : 48 + i;
};
