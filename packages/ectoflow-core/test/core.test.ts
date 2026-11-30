import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { append, verify, reconcile, replay, gridReducer, createGrid, type EventBody, type Log } from "../src/index";

const cfg = { numRuns: 150 };
const W = 8, H = 8;

const body = fc.record({
  ts: fc.integer({ min: 0, max: 20 }),
  device: fc.constantFrom("a", "b", "c"),
  type: fc.constantFrom("spawn", "move", "setState", "remove"),
  payload: fc.record({
    id: fc.constantFrom("g1", "g2", "g3"),
    x: fc.integer({ min: -1, max: W }),
    y: fc.integer({ min: -1, max: H }),
    state: fc.constantFrom("idle", "lit", "dark"),
  }),
}) as fc.Arbitrary<EventBody>;

const bodies = fc.array(body, { maxLength: 15 });
const build = (bs: EventBody[]): Log => bs.reduce<Log>(append, []);

describe("ectoflow-core", () => {
  it("accepts a fresh log", () => {
    fc.assert(fc.property(bodies, (bs) => verify(build(bs)).ok), cfg);
  });

  it("tampering with any event breaks verify", () => {
    fc.assert(
      fc.property(bodies.filter((b) => b.length > 0), fc.nat(), fc.constantFrom("ts", "device", "payload", "hash", "prev"), (bs, n, field) => {
        const log = build(bs);
        const i = n % log.length;
        const copy = log.map((e) => ({ ...e }));
        const e = copy[i] as any;
        if (field === "ts") e.ts += 1;
        else if (field === "device") e.device += "x";
        else if (field === "payload") e.payload = { ...e.payload, id: e.payload.id + "x" };
        else e[field] = "f".repeat(64);
        const r = verify(copy);
        return !r.ok && r.index <= i;
      }),
      cfg,
    );
  });

  it("reconcile(a,b) equals reconcile(b,a)", () => {
    fc.assert(
      fc.property(bodies, bodies, (x, y) => {
        const a = build(x), b = build(y);
        return JSON.stringify(reconcile(a, b).log) === JSON.stringify(reconcile(b, a).log);
      }),
      cfg,
    );
  });

  it("reconcile result verifies, is sorted, and is idempotent", () => {
    fc.assert(
      fc.property(bodies, bodies, (x, y) => {
        const r = reconcile(build(x), build(y)).log;
        const sorted = r.every((e, i) => i === 0 || r[i - 1].ts < e.ts || (r[i - 1].ts === e.ts && r[i - 1].device <= e.device));
        return verify(r).ok && sorted && JSON.stringify(reconcile(r, r).log) === JSON.stringify(r);
      }),
      cfg,
    );
  });

  it("replay is deterministic", () => {
    fc.assert(
      fc.property(bodies, (bs) => {
        const log = build(bs);
        const copy: Log = JSON.parse(JSON.stringify(log));
        return JSON.stringify(replay(log, gridReducer, createGrid(W, H))) === JSON.stringify(replay(copy, gridReducer, createGrid(W, H)));
      }),
      cfg,
    );
  });

  it("replay of merged logs is the same from either side", () => {
    fc.assert(
      fc.property(bodies, bodies, (x, y) => {
        const a = build(x), b = build(y);
        return JSON.stringify(replay(reconcile(a, b).log, gridReducer, createGrid(W, H))) === JSON.stringify(replay(reconcile(b, a).log, gridReducer, createGrid(W, H)));
      }),
      cfg,
    );
  });

  it("core source never uses document, window, AudioContext or node imports", () => {
    const dir = join(__dirname, "../src");
    for (const f of readdirSync(dir)) {
      const text = readFileSync(join(dir, f), "utf8");
      expect(text, f).not.toMatch(/\b(document|window|AudioContext|webkitAudioContext)\b/);
      expect(text, f).not.toMatch(/from\s+["\x27]node:/);
    }
  });
});
