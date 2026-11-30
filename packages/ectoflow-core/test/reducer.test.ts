import { describe, it, expect } from "vitest";
// Only the public index. This is the proof that a second app needs no kernel edit.
import { append, reconcile, replay, gridReducer, createGrid, type EventBody, type Log, type Reducer } from "../src/index";

type Synth = { params: { [name: string]: number }; notes: string[] };
const synth: Reducer<Synth> = (s, e) => {
  if (e.type === "param") {
    const { name, value } = e.payload;
    if (typeof name !== "string" || typeof value !== "number" || value < 0 || value > 1) return s;
    return { ...s, params: { ...s.params, [name]: value } };
  }
  if (e.type === "noteOn" && typeof e.payload.note === "string") return { ...s, notes: [...s.notes, e.payload.note] };
  return s;
};
const init: Synth = { params: {}, notes: [] };
const b = (ts: number, type: string, payload: any, device = "a"): EventBody => ({ ts, device, type, payload });
const build = (bs: EventBody[]): Log => bs.reduce<Log>(append, []);

describe("pluggable reducer", () => {
  it("a float-param synth runs on the same kernel", () => {
    const log = build([b(1, "param", { name: "cutoff", value: 0.37 }), b(2, "noteOn", { note: "C4" }), b(3, "param", { name: "cutoff", value: 7 })]);
    expect(replay(log, synth, init)).toEqual({ params: { cutoff: 0.37 }, notes: ["C4"] });
  });

  it("constructor is a fine param name", () => {
    const log = build([b(1, "param", { name: "constructor", value: 0.5 })]);
    expect(Object.getOwnPropertyDescriptor(replay(log, synth, init).params, "constructor")?.value).toBe(0.5);
  });

  it("two devices merge the same way for both reducers", () => {
    const x = build([b(1, "param", { name: "q", value: 0.1 }, "a")]);
    const y = build([b(1, "param", { name: "q", value: 0.9 }, "b")]);
    const m = reconcile(x, y).log
    expect(replay(m, synth, init)).toEqual(replay(reconcile(y, x).log, synth, init));
    expect(replay(m, gridReducer, createGrid(4, 4)).entities).toEqual({});
  });
});
