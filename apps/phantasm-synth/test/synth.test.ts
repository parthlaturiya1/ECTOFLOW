import { describe, expect, it } from "vitest";
import { head, verify, replay, type EventBody } from "@ectoflow/core";
import { initial, reducer, toAudio, MASTER_CAP, PRESET_NAMES, midiHz, PRESETS, FB_MAX, SCALE, snapToScale, waveName, tuneFor } from "../src/synth";
import { Session, demoScript, DEMO_MS, exportPreset, importPreset, provenance, runDemo, stateAtSeq } from "../src/session";

const ev = (type: string, payload: Record<string, number | string>, ts = 1): EventBody => ({ ts, device: "t", type, payload });

describe("reducer", () => {
  it("accepts a param in range and rejects the rest with the same object", () => {
    const ok = reducer(initial, ev("param", { id: "cutoff", value: 0.9 }));
    expect(ok.params.cutoff).toBe(0.9);
    for (const bad of [{ id: "cutoff", value: 1.5 }, { id: "cutoff", value: -0.1 }, { id: "cutoff", value: "x" }, { id: "constructor", value: 0.5 }, { id: "__proto__", value: 0.5 }])
      expect(reducer(initial, ev("param", bad))).toBe(initial);
  });
  it("tracks notes and pad, rejects double on and stray off", () => {
    let s = reducer(initial, ev("noteOn", { note: 60 }));
    expect(s.notes).toEqual([60]);
    expect(reducer(s, ev("noteOn", { note: 60 }))).toBe(s);
    expect(reducer(s, ev("noteOff", { note: 61 }))).toBe(s);
    expect(reducer(s, ev("noteOn", { note: 5 }))).toBe(s);
    s = reducer(reducer(s, ev("noteOn", { note: 55 })), ev("noteOff", { note: 60 }));
    expect(s.notes).toEqual([55]);
    expect(reducer(s, ev("pad", { x: 0.2, y: 0.3, down: 1 })).pad).toEqual({ x: 0.2, y: 0.3, down: true });
    expect(reducer(s, ev("pad", { x: 2, y: 0.3, down: 1 }))).toBe(s);
  });
  it("applies every preset by name only", () => {
    for (const n of PRESET_NAMES) expect(reducer(initial, ev("preset", { name: n })).preset).toBe(n);
    expect(reducer(initial, ev("preset", { name: "toString" }))).toBe(initial);
  });
});

describe("audio mapping (pure)", () => {
  it("caps master gain and maps pad to pitch and filter", () => {
    const loud = reducer(initial, ev("param", { id: "volume", value: 1 }));
    expect(toAudio(loud).master).toBeLessThanOrEqual(MASTER_CAP);
    const left = toAudio({ ...initial, pad: { x: 0, y: 0.5, down: true } });
    const right = toAudio({ ...initial, pad: { x: 1, y: 0.5, down: true } });
    expect(left.voices[0].hz).toBeCloseTo(midiHz(48));
    expect(right.voices[0].hz).toBeCloseTo(midiHz(84));
    const top = toAudio({ ...initial, pad: { x: 0.5, y: 0, down: true } }).cutoff;
    const bottom = toAudio({ ...initial, pad: { x: 0.5, y: 1, down: true } }).cutoff;
    expect(top).toBeGreaterThan(bottom);
    expect(toAudio(initial).voices).toEqual([]);
  });
});

describe("sound design", () => {
  it("clamps delay feedback at 0.7 for every preset and every raw value", () => {
    for (const v of [0, 0.5, 1]) expect(toAudio(reducer(initial, ev("param", { id: "delayFb", value: v }))).feedback).toBeLessThanOrEqual(FB_MAX);
    for (const n of PRESET_NAMES) expect(toAudio(reducer(initial, ev("preset", { name: n }))).feedback).toBeLessThanOrEqual(0.7);
    expect(FB_MAX).toBe(0.7);
  });
  it("locks the pad to C minor pentatonic across the whole pad", () => {
    for (let i = 0; i <= 200; i++) {
      const hz = toAudio({ ...initial, pad: { x: i / 200, y: 0.5, down: true } }).voices[0].hz;
      const midi = Math.round(69 + 12 * Math.log2(hz / 440));
      expect(SCALE).toContain(midi % 12);
      expect(midiHz(midi)).toBeCloseTo(hz, 6);
    }
    expect(snapToScale(49)).toBe(48); // C#3 snaps to C3
  });
  it("gives each preset its own attack and names waveforms", () => {
    const att = (n: string) => toAudio(reducer(initial, ev("preset", { name: n }))).attack;
    expect(att("Haunted Bell")).toBeCloseTo(0.005, 3);
    expect(att("Crypt Organ")).toBeCloseTo(0.02, 2);
    expect(att("Theremin Ghost")).toBeGreaterThan(0.3);
    expect([0, 0.3, 0.6, 0.9].map(waveName)).toEqual(["sine", "triangle", "sawtooth", "square"]);
  });
});

describe("session, replay, presets", () => {
  it("logs only accepted events and the chain verifies", () => {
    const s = new Session();
    expect(s.param("cutoff", 2)).toBe(false);
    expect(s.param("cutoff", 0.7)).toBe(true);
    expect(s.noteOn(60)).toBe(true);
    expect(s.noteOn(60)).toBe(false);
    expect(s.store.log().length).toBe(2);
    expect(verify(s.store.log()).ok).toBe(true);
  });
  it("demo is sorted, 30 s, and replayUntil by seq matches the live state", () => {
    const steps = demoScript();
    expect(steps.every((st, i) => i === 0 || steps[i - 1].t <= st.t)).toBe(true);
    expect(steps[steps.length - 1].t).toBeLessThanOrEqual(DEMO_MS);
    const s = new Session(); runDemo(s);
    const log = s.store.log();
    expect(log.length).toBeGreaterThan(150);
    expect(verify(log).ok).toBe(true);
    expect(stateAtSeq(log, log.length - 1)).toEqual(s.state);
    expect(replay(log, reducer, initial)).toEqual(s.state);
    expect(stateAtSeq(log, -1)).toEqual(initial);
    expect(s.state.notes).toEqual([]); // every note ends
    expect(provenance(log).map((p) => p.name)).toEqual(["Crypt Organ", "Haunted Bell", "Theremin Ghost", "Graveyard Pad"]);
  });
  it("export then import gives the same log, head and settings", () => {
    const s = new Session(); runDemo(s, 12000);
    const text = exportPreset(s.store.log());
    const r = importPreset(text);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.head).toBe(s.store.head()); expect(r.log).toEqual(s.store.log()); expect(r.settings).toEqual(s.state.params); }
    expect(text).toContain("not signed");
  });
  it("detects a changed event, a cut log, a wrong head and junk", () => {
    const s = new Session(); runDemo(s, 12000);
    const f = JSON.parse(exportPreset(s.store.log()));
    const edit = structuredClone(f); edit.log[3].payload.note = 99;
    const cut = structuredClone(f); cut.log.pop();
    const badHead = structuredClone(f); badHead.head = head([]);
    const reorder = structuredClone(f); [reorder.log[2], reorder.log[3]] = [reorder.log[3], reorder.log[2]];
    for (const x of [edit, cut, badHead, reorder]) expect(importPreset(JSON.stringify(x)).ok).toBe(false);
    for (const junk of ["", "{", "null", "[]", '{"format":"nope"}']) expect(importPreset(junk).ok).toBe(false);
  });
  it("a loaded session continues the same chain", () => {
    const s = new Session(); runDemo(s, 3000);
    const r = importPreset(exportPreset(s.store.log()));
    if (!r.ok) throw new Error("import");
    const s2 = new Session(r.log);
    s2.param("cutoff", 0.2);
    expect(verify(s2.store.log()).ok).toBe(true);
    expect(s2.store.log().length).toBe(r.log.length + 1);
  });
});

describe("audio safety (cannot be heard here, so it is checked as numbers)", () => {
  it("master gain never exceeds the cap for any preset at any volume, and notes release without a click", () => {
    for (const name of PRESET_NAMES) {
      expect(Object.keys(PRESETS[name])).not.toContain("volume");
      for (const vol of [0, 0.5, 1]) {
        let s = reducer(initial, ev("preset", { name }));
        s = reducer(s, ev("param", { id: "volume", value: vol }));
        const m = toAudio(s);
        expect(m.master).toBeLessThanOrEqual(MASTER_CAP);
        expect(m.release).toBeGreaterThanOrEqual(0.03); // a ramp of 30 ms or more
        expect(m.attack).toBeGreaterThanOrEqual(0.005);
      }
    }
  });
  it("only accepted events enter the log (dispatchIfAccepted)", () => {
    const s = new Session();
    expect(s.noteOff(60)).toBe(false);
    expect(s.noteOn(60)).toBe(true);
    expect(s.noteOn(60)).toBe(false);
    expect(s.store.log().length).toBe(1);
  });
});

describe("tuneFor", () => {
  it("gives a short in-scale tune for every preset and falls back for unknown ones", () => {
    for (const name of [...PRESET_NAMES, "Init", "nope"]) {
      const tune = tuneFor(name);
      expect(tune.length).toBeGreaterThanOrEqual(3);
      let last = -1;
      for (const n of tune) {
        expect((SCALE as readonly number[]).includes(n.note % 12)).toBe(true);
        expect(n.note).toBeGreaterThanOrEqual(24); expect(n.note).toBeLessThanOrEqual(108);
        expect(n.t).toBeGreaterThan(last); last = n.t;
        expect(n.dur).toBeGreaterThan(0);
      }
      expect(last + tune[tune.length - 1].dur).toBeLessThanOrEqual(3500);
    }
    expect(tuneFor("Haunted Bell")).not.toEqual(tuneFor("Graveyard Pad"));
  });
});
