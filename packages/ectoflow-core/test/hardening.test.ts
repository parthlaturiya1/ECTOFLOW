import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  append, appendAll, canonical, reconcile, replay, replayUntil, replayFrom, snapshot, createStore, LogError, KERNEL_INFO,
  type EventBody, type Log,
} from "../src/index";

const ev = (ts: number, device: string, type: string, payload: any = {}): EventBody => ({ ts, device, type, payload }) as EventBody;
const count = (s: number, e: EventBody) => (e.type === "inc" ? s + 1 : s);
const names = (l: Log) => l.map((e) => e.type);

describe("B5 hardening (J2)", () => {
  it("K2: array holes throw LogError, not SyntaxError", () => {
    // eslint-disable-next-line no-sparse-arrays
    const holes = [1, , 3] as any;
    expect(() => canonical(holes)).toThrow(LogError);
    expect(() => append([], ev(1, "a", "t", { x: holes }))).toThrow(LogError);
  });

  it("K3: non-plain objects are rejected", () => {
    class P { x = 1; }
    for (const bad of [new Date(0), new Map(), new Set(), new P(), /x/]) {
      expect(() => append([], ev(1, "a", "t", { bad }))).toThrow(LogError);
    }
    expect(() => append([], ev(1, "a", "t", { ok: Object.create(null) }))).not.toThrow();
  });

  it("K6: events from append, appendAll, dispatch and reconcile are deeply frozen", () => {
    const l = append([], ev(1, "a", "t", { n: { deep: [1] } }));
    const all = appendAll([], [ev(1, "a", "t", { n: { deep: [1] } })]);
    const st = createStore(count, 0);
    const d = st.dispatch(ev(1, "a", "t", { n: { deep: [1] } }));
    const r = reconcile(l, []).log;
    for (const e of [l[0], all[0], d, r[0]]) {
      expect(Object.isFrozen(e)).toBe(true);
      expect(Object.isFrozen((e.payload as any).n.deep)).toBe(true);
      expect(() => { (e.payload as any).n.deep.push(2); }).toThrow(TypeError);
    }
  });

  it("K4: a throwing reducer logs nothing and rethrows", () => {
    const st = createStore<number>((s, e) => { if (e.type === "boom") throw new Error("boom"); return s + 1; }, 0);
    st.dispatch(ev(1, "a", "ok"));
    expect(() => st.dispatch(ev(2, "a", "boom"))).toThrow("boom");
    expect(st.log()).toHaveLength(1);
    expect(st.getState()).toBe(1);
    expect(st.dispatch(ev(3, "a", "ok")).seq).toBe(1);
  });

  it("K5: a throwing subscriber does not stop the others or undo the event", () => {
    const st = createStore(count, 0);
    const seen: number[] = [];
    st.subscribe(() => { throw new Error("bad sub"); });
    st.subscribe((s) => seen.push(s));
    expect(() => st.dispatch(ev(1, "a", "inc"))).toThrow("bad sub");
    expect(seen).toEqual([1]);
    expect(st.log()).toHaveLength(1);
    expect(st.getState()).toBe(1);
  });

  it("K5: onError collects subscriber errors instead of throwing", () => {
    const errs: unknown[] = [];
    const st = createStore(count, 0, { onError: (e) => errs.push(e) });
    st.subscribe(() => { throw new Error("bad sub"); });
    expect(() => st.dispatch(ev(1, "a", "inc"))).not.toThrow();
    expect(errs).toHaveLength(1);
  });

  it("K8: replayUntil rejects NaN and non-integers", () => {
    const l = append([], ev(1, "a", "inc"));
    for (const u of [{ ts: NaN }, { ts: 1.5 }, { seq: NaN }, { seq: Infinity }, { seq: 0.1 }]) {
      expect(() => replayUntil(l, count, 0, u)).toThrow(LogError);
    }
    expect(replayUntil(l, count, 0, { ts: 1 })).toBe(1);
  });

  it("K7: a checkpoint's state is trusted (pinned)", () => {
    const l = append([], ev(1, "a", "inc"));
    const cp = { ...snapshot(l, count, 0), state: 999 };
    expect(replayFrom(cp, l, count)).toBe(999);
  });

  it("K1: order is (ts, device, seq); a device whose clock goes backwards is reordered (pinned)", () => {
    const l = appendAll([], [ev(10, "phone", "first"), ev(5, "phone", "second")]);
    expect(names(reconcile(l, []).log)).toEqual(["second", "first"]);
    expect(names(reconcile(l, []).log)).toEqual(names(reconcile([], l).log));
  });

  it("dispatchIfAccepted: null and no log entry when the reducer rejects", () => {
    const st = createStore<number>((s, e) => (e.type === "inc" ? s + 1 : s), 0);
    expect(st.dispatchIfAccepted(ev(1, "a", "nope"))).toBeNull();
    expect(st.log()).toHaveLength(0);
    const e = st.dispatchIfAccepted(ev(2, "a", "inc"));
    expect(e?.seq).toBe(0);
    expect(st.getState()).toBe(1);
    expect(st.dispatch(ev(3, "a", "nope")).seq).toBe(1); // dispatch still logs rejected events
  });

  it("dispatchIfAccepted: subscribers run on accept only", () => {
    const st = createStore<number>((s, e) => (e.type === "inc" ? s + 1 : s), 0);
    let n = 0;
    st.subscribe(() => n++);
    st.dispatchIfAccepted(ev(1, "a", "nope"));
    st.dispatchIfAccepted(ev(2, "a", "inc"));
    expect(n).toBe(1);
  });

  it("reconcile: reasons from explain; ignored stays an array of events", () => {
    const l = appendAll([], [ev(1, "a", "inc"), ev(2, "a", "nope")]);
    const reducer = (s: number, e: EventBody) => (e.type === "inc" ? s + 1 : s);
    const withWhy = reconcile(l, [], { reducer, initial: 0, explain: (_s, e) => `no rule for ${e.type}` });
    expect(withWhy.ignored.map((e) => e.type)).toEqual(["nope"]);
    expect(withWhy.reasons).toEqual({ [withWhy.ignored[0].id]: "no rule for nope" });
    expect(reconcile(l, [], { reducer, initial: 0 }).reasons).toEqual({});
    expect(reconcile(l, []).reasons).toEqual({});
  });

  it("KERNEL_INFO matches package.json", () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, "../package.json"), "utf8"));
    expect(KERNEL_INFO).toEqual({ name: pkg.name, version: pkg.version });
  });
});
