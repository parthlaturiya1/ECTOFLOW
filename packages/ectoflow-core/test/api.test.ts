import { describe, it, expect } from "vitest";
import {
  append, appendAll, verify, head, eventId, reconcile, replay, replayUntil, snapshot, replayFrom,
  createStore, parseLog, serialize, gridReducer, createGrid, GENESIS, LogError, type EventBody, type Log,
} from "../src/index";

const b = (ts: number, type: string, payload: any, device = "a"): EventBody => ({ ts, device, type, payload });
const grid = () => createGrid(8, 8);
const sample = (): Log => appendAll([], [b(1, "spawn", { id: "g", x: 1, y: 1 }), b(2, "move", { id: "g", x: 2, y: 2 }), b(3, "move", { id: "g", x: 3, y: 3 })]);

describe("head and verify", () => {
  it("head of empty log is GENESIS, and a cut-off log fails verify against the real head", () => {
    expect(head([])).toBe(GENESIS);
    const l = sample();
    expect(verify(l, head(l)).ok).toBe(true);
    const r = verify(l.slice(0, 2), head(l));
    expect(r).toMatchObject({ ok: false, reason: "head mismatch" });
  });
});

describe("eventId", () => {
  it("is the same before and after reconcile, and differs by nonce", () => {
    const x = append([], b(5, "t", { k: 1 }));
    const y = append([], b(1, "t", { k: 2 }, "z"));
    const m = reconcile(x, y).log;
    expect(m.map((e) => e.id)).toContain(eventId(b(5, "t", { k: 1 })));
    expect(m.map((e) => e.hash)).not.toContain(x[0].hash);
    expect(eventId({ ...b(5, "t", {}), nonce: "1" })).not.toBe(eventId(b(5, "t", {})));
  });
});

describe("replayUntil, snapshot", () => {
  it("replayUntil by seq and by ts", () => {
    const l = sample();
    expect(replayUntil(l, gridReducer, grid(), { seq: 1 }).entities.g).toMatchObject({ x: 2 });
    expect(replayUntil(l, gridReducer, grid(), { ts: 1 }).entities.g).toMatchObject({ x: 1 });
  });
  it("replay from a checkpoint equals a full replay, and a foreign log is refused", () => {
    const l = sample();
    const cp = snapshot(l.slice(0, 2), gridReducer, grid());
    expect(replayFrom(cp, l, gridReducer)).toEqual(replay(l, gridReducer, grid()));
    const other = appendAll([], [b(9, "spawn", { id: "z", x: 0, y: 0 }), b(9, "move", { id: "z", x: 1, y: 1 }), b(9, "move", { id: "z", x: 2, y: 2 })]);
    expect(() => replayFrom(cp, other, gridReducer)).toThrow(LogError);
  });
});

describe("store", () => {
  it("dispatch, subscribe, unsubscribe, log", () => {
    const st = createStore(gridReducer, grid());
    const seen: number[] = [];
    const off = st.subscribe((s, e) => seen.push(e.seq));
    st.dispatch(b(1, "spawn", { id: "g", x: 1, y: 1 }));
    off();
    st.dispatch(b(2, "move", { id: "g", x: 4, y: 4 }));
    expect(seen).toEqual([0]);
    expect(st.getState().entities.g).toMatchObject({ x: 4 });
    expect(verify(st.log(), st.head()).ok).toBe(true);
    expect(() => st.dispatch({ ts: 1.5 } as any)).toThrow(LogError);
    expect(createStore(gridReducer, grid(), { log: st.log() }).getState()).toEqual(st.getState());
  });
});

describe("parseLog and serialize", () => {
  it("round trips, strips extra fields, and never throws on junk", () => {
    const l = sample();
    const r = parseLog(serialize(l), head(l));
    expect(r.ok && r.log).toEqual(l);
    const extra = JSON.parse(serialize(l));
    extra[0].evil = 1;
    const p = parseLog(extra);
    expect(p.ok && "evil" in p.log[0]).toBe(false);
    for (const j of ["{", "null", "[1]", 5, undefined, "[]x"]) expect(() => parseLog(j)).not.toThrow();
    expect(parseLog("{").ok).toBe(false);
    expect(parseLog(serialize(l.slice(1))).ok).toBe(false);
    expect(parseLog(serialize(l.slice(0, 2)), head(l)).ok).toBe(false);
  });
});

describe("reconcile report", () => {
  it("lists events the reducer rejected, and accept can reject more", () => {
    const x = appendAll([], [b(1, "spawn", { id: "g", x: 1, y: 1 }), b(2, "move", { id: "g", x: 99, y: 1 })]);
    const r = reconcile(x, [], { reducer: gridReducer, initial: grid() });
    expect(r.ignored.map((e) => e.type)).toEqual(["move"]);
    expect(r.log.length).toBe(2);
    const r2 = reconcile(x, [], { reducer: gridReducer, initial: grid(), accept: (_s, e) => e.type !== "spawn" });
    expect(r2.ignored.map((e) => e.type)).toEqual(["spawn", "move"]);
    expect(reconcile(x, []).ignored).toEqual([]);
  });
});

describe("speed (G)", () => {
  it("5000 appendAll, 5000 dispatches, and reconcile of 5000 each stay under a loose limit (median of 3, 3x the 0.5 s target, skipped on CI)", () => {
    const bodies = Array.from({ length: 5000 }, (_, i) => b(i, "move", { id: "g", x: i % 8, y: 1 }));
    // Median of 3 runs, so one slow run under load does not fail the test.
    const median = (f: () => void) => {
      const r: number[] = [];
      for (let k = 0; k < 3; k++) {
        const t = performance.now();
        f();
        r.push(performance.now() - t);
      }
      return r.sort((x, y) => x - y)[1];
    };
    const l = appendAll([], bodies);
    const tAppend = median(() => appendAll([], bodies));
    const tStore = median(() => {
      const st = createStore(gridReducer, grid());
      for (const x of bodies) st.dispatch(x);
    });
    const tRec = median(() => reconcile(l, l));
    console.log("ms appendAll/dispatch/reconcile", tAppend.toFixed(0), tStore.toFixed(0), tRec.toFixed(0));
    // Timing asserts are skipped on CI (shared runners are slow and noisy). Speed is measured by hand, see design.md.
    if (process.env.CI) return;
    expect(tAppend).toBeLessThan(1500);
    expect(tStore).toBeLessThan(1500);
    expect(tRec).toBeLessThan(2400);
  });
});
