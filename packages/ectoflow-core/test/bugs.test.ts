import { describe, it, expect } from "vitest";
import { append, verify, reconcile, replay, gridReducer, createGrid, canonical, type EventBody, type Log } from "../src/index";

const ev = (ts: number, device: string, type: string, payload: any, nonce?: string): EventBody =>
  ({ ts, device, type, payload, ...(nonce ? { nonce } : {}) }) as EventBody;
const build = (bs: EventBody[]): Log => bs.reduce<Log>(append, []);

describe("J1 bugs", () => {
  it("A: same device, same ms keeps the writer's order", () => {
    const l = build([ev(5, "a", "spawn", { id: "g", x: 5, y: 5 }), ev(5, "a", "move", { id: "g", x: 2, y: 2 })]);
    const m = reconcile(l, []).log;
    expect(m.map((e) => e.type)).toEqual(["spawn", "move"]);
    expect(replay(m, gridReducer, createGrid(8, 8)).entities.g).toMatchObject({ x: 2, y: 2 });
  });

  it("B: reconcile refuses a tampered input", () => {
    const l = build([ev(1, "a", "spawn", { id: "g", x: 1, y: 1 }), ev(2, "a", "move", { id: "g", x: 2, y: 2 })]);
    const bad = l.map((e) => ({ ...e }));
    (bad[1] as any).payload = { id: "g", x: 7, y: 7 };
    expect(() => reconcile(bad, [])).toThrow();
    expect(() => reconcile([], bad)).toThrow();
  });

  it("D: ids like constructor, toString, __proto__ work", () => {
    for (const id of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
      const l = build([ev(1, "a", "spawn", { id, x: 1, y: 1 }), ev(2, "a", "move", { id, x: 3, y: 3 })]);
      const s = replay(l, gridReducer, createGrid(8, 8));
      expect(Object.keys(s.entities)).toEqual([id]);
      expect(Object.getOwnPropertyDescriptor(s.entities, id)?.value).toMatchObject({ x: 3, y: 3 });
    }
  });

  it("E: canonical and append reject undefined, NaN, Infinity, functions", () => {
    for (const bad of [undefined, NaN, Infinity, () => 1, 10n, Symbol("x")]) {
      expect(() => canonical({ x: bad } as any)).toThrow();
      expect(() => append([], ev(1, "a", "spawn", { id: "g", x: bad }))).toThrow();
    }
  });

  it("E: verify never throws on garbage", () => {
    const junk: unknown[] = [null, undefined, 5, "x", {}, [null], [{}], [{ seq: 0, prev: 1, hash: 2, payload: { x: undefined } }], [{ seq: 0, ts: 1, device: "a", type: "t", payload: null, prev: "0", hash: "0" }]];
    for (const j of junk) {
      expect(() => verify(j as any)).not.toThrow();
      expect(verify(j as any).ok).toBe(false);
    }
  });

  it("E: ts must be a safe integer, not a float or -0", () => {
    for (const ts of [1.5, -0, NaN, Infinity, 2 ** 60, -1]) {
      expect(() => append([], ev(ts, "a", "spawn", { id: "g", x: 1, y: 1 }))).toThrow();
    }
    const l = build([ev(1, "a", "spawn", { id: "g", x: 1, y: 1 })]);
    expect(verify([{ ...l[0], seq: 0.5 }]).ok).toBe(false);
    expect(verify([{ ...l[0], ts: 1.5 }]).ok).toBe(false);
  });

  it("F: equal bodies collapse; a nonce keeps two real equal events", () => {
    const x = ev(1, "a", "setState", { id: "g", state: "lit" });
    expect(reconcile(build([x]), build([x])).log.length).toBe(1);
    const n1 = ev(1, "a", "setState", { id: "g", state: "lit" }, "n1");
    const n2 = ev(1, "a", "setState", { id: "g", state: "lit" }, "n2");
    expect(reconcile(build([n1, n2]), []).log.length).toBe(2);
  });
});
