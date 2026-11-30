// Session: a kernel store with the synth reducer, preset export/import, and the scripted demo. No DOM.
import { createStore, head, parseLog, replayUntil, serialize, verify, type EventBody, type Log, type Store } from "@ectoflow/core";
import { initial, reducer, q, type SynthState } from "./synth";

export const DEVICE = "phantasm";
/** The UI sets call to light a kernel chip whenever a kernel function runs here. */
export const kernelHook: { call: (fn: "verify" | "replayUntil" | "parseLog") => void } = { call: () => {} };
export const PRESET_FORMAT = "ectoflow-halloween-soundscape/1";

export class Session {
  store: Store<SynthState>;
  private t0 = performance.now();
  private nonce = 0;
  constructor(log?: Log) {
    this.store = createStore(reducer, initial, log ? { log } : undefined);
    // a loaded session continues after its last timestamp
    const last = log?.length ? log[log.length - 1].ts : 0;
    this.t0 = performance.now() - last;
  }
  get state() { return this.store.getState(); }
  now() { return Math.round(performance.now() - this.t0); }

  /** Only events the reducer accepts enter the log (kernel dispatchIfAccepted). */
  send(type: string, payload: { [k: string]: number | string }, ts = this.now()): boolean {
    const body: EventBody = { ts, device: DEVICE, type, payload, ...(type.startsWith("note") ? { nonce: String(this.nonce++) } : {}) };
    return this.store.dispatchIfAccepted(body) !== null;
  }
  param(id: string, v: number) { return this.send("param", { id, value: q(v) }); }
  pad(x: number, y: number, down: boolean) { return this.send("pad", { x: q(x), y: q(y), down: down ? 1 : 0 }); }
  noteOn(n: number) { return this.send("noteOn", { note: n }); }
  noteOff(n: number) { return this.send("noteOff", { note: n }); }
  preset(name: string) { return this.send("preset", { name }); }
}

/** State after the first `seq + 1` events (seq -1 = empty). Uses the kernel's replayUntil. */
export const stateAtSeq = (log: Log, seq: number): SynthState => (kernelHook.call("replayUntil"), replayUntil(log, reducer, initial, { seq }));
export const stateAtTs = (log: Log, ts: number): SynthState => (kernelHook.call("replayUntil"), replayUntil(log, reducer, initial, { ts }));

/** Preset provenance: every preset event in order, with the seq where it happened. */
export const provenance = (log: Log) =>
  log.filter((e) => e.type === "preset").map((e) => ({ seq: e.seq, ts: e.ts, name: String(e.payload.name) }));

export interface PresetFile {
  format: typeof PRESET_FORMAT; title: string; note: string; head: string; settings: SynthState["params"]; log: Log;
}

export function exportPreset(log: Log): string {
  const settings = stateAtSeq(log, log.length - 1).params;
  const file = {
    format: PRESET_FORMAT, title: "Halloween Soundscape Preset",
    note: "Hash-chained and tamper-evident, not signed (chain intact is not proof of who made it). Anyone can build a new valid chain.",
    head: head(log), settings, log: JSON.parse(serialize(log)),
  };
  return JSON.stringify(file, null, 1);
}

export type ImportResult =
  | { ok: true; log: Log; head: string; settings: SynthState["params"] }
  | { ok: false; reason: string };

/** Trust boundary. The log must verify and match the head written in the file. */
export function importPreset(text: string): ImportResult {
  let f: any;
  try { f = JSON.parse(text); } catch { return { ok: false, reason: "not JSON" }; }
  if (!f || typeof f !== "object" || f.format !== PRESET_FORMAT) return { ok: false, reason: "not a Halloween Soundscape Preset" };
  if (typeof f.head !== "string") return { ok: false, reason: "no head hash in file" };
  kernelHook.call("parseLog");
  const r = parseLog(f.log, f.head);
  if (!r.ok) return { ok: false, reason: `event ${r.index}: ${r.reason}` };
  kernelHook.call("verify");
  const v = verify(r.log, f.head);
  if (!v.ok) return { ok: false, reason: `event ${v.index}: ${v.reason}` };
  return { ok: true, log: r.log, head: f.head, settings: stateAtSeq(r.log, r.log.length - 1).params };
}

// ---- scripted 30 s melody (a minor, spooky). t in ms. ----
export type Step = { t: number; type: string; payload: { [k: string]: number | string } };
export const DEMO_MS = 30000;

export function demoScript(): Step[] {
  const s: Step[] = [];
  const on = (t: number, n: number, len: number) => {
    s.push({ t, type: "noteOn", payload: { note: n } }, { t: t + len, type: "noteOff", payload: { note: n } });
  };
  s.push({ t: 0, type: "preset", payload: { name: "Crypt Organ" } });
  // organ phrase, 0-10 s: A minor arpeggio and a slow theme
  const theme = [57, 60, 64, 60, 57, 60, 63, 59, 57, 60, 64, 67, 64, 60, 59, 57];
  theme.forEach((n, i) => on(500 + i * 600, n, 520));
  for (const [t, n] of [[500, 45], [3500, 43], [6500, 41], [8300, 40]] as const) on(t, n, 2800);
  // bell, 10-18 s
  s.push({ t: 10000, type: "preset", payload: { name: "Haunted Bell" } });
  [81, 76, 72, 76, 79, 72, 74, 69, 76, 72, 69, 64].forEach((n, i) => on(10200 + i * 650, n, 400));
  // theremin ghost on the pad, 18-26 s: x slides, y opens the filter
  s.push({ t: 18000, type: "preset", payload: { name: "Theremin Ghost" } });
  for (let i = 0; i <= 80; i++) {
    const u = i / 80, tt = 18400 + i * 90;
    const x = 0.35 + 0.3 * Math.sin(u * Math.PI * 2.5) + 0.2 * u;
    s.push({ t: tt, type: "pad", payload: { x: q(x), y: q(0.25 + 0.5 * Math.abs(Math.sin(u * Math.PI * 3))), down: 1 } });
  }
  s.push({ t: 25800, type: "pad", payload: { x: 0.55, y: 0.5, down: 0 } });
  // pad chord finale, 26-30 s
  s.push({ t: 26000, type: "preset", payload: { name: "Graveyard Pad" } });
  [45, 57, 60, 64].forEach((n) => on(26200, n, 3300));
  return s.sort((a, b) => a.t - b.t);
}

/** Run the whole script into a session instantly (used by tests and the silent preview). */
export function runDemo(session: Session, until = Infinity) {
  for (const st of demoScript()) if (st.t <= until) session.send(st.type, st.payload, st.t);
}
