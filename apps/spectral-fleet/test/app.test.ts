import { describe, expect, it } from "vitest";
import { head, verify } from "@ectoflow/core";
import { Engine } from "../src/engine";
import { applyStep, DEMO_MS, DEMO_SCRIPT } from "../src/demo";
import { buildManifest } from "../src/manifest";

function run(until = Infinity): Engine {
  const e = new Engine();
  for (const s of DEMO_SCRIPT) if (s.t <= until) applyStep(e, s);
  return e;
}

describe("dropped order reasons", () => {
  it("every dropped order says why", () => {
    const r = run(26000);
    expect(r.ignored.map((x) => r.reasons[x.id])).toEqual(r.ignored.map((x) => expect.stringMatching(/road closed|square taken/)));
    expect(r.ignored.length).toBe(2);
  });
});

describe("merge moment", () => {
  it("records real time, joined events, dropped orders and reasons on reconnect, and clears on the next blackout", () => {
    const e = run(12000);
    expect(e.lastMerge).toBeNull();
    const r = run(26000);
    expect(r.lastMerge).toMatchObject({ dropped: 2, joined: r.logs.hq.length });
    expect(r.lastMerge!.ms).toBeGreaterThanOrEqual(0);
    expect(r.lastMerge!.ms).toBeLessThan(2000);
    expect(r.lastMerge!.reasons.sort()).toEqual(["road closed", "square taken"]);
    r.setBlackout(true);
    expect(r.lastMerge).toBeNull();
  });
});

describe("demo script", () => {
  it("is sorted, fits in 40 s", () => {
    const ts = DEMO_SCRIPT.map((s) => s.t);
    expect([...ts].sort((a, b) => a - b)).toEqual(ts);
    expect(ts[ts.length - 1]).toBeLessThan(DEMO_MS);
  });

  it("diverges in blackout, merges on reconnect with 2 dropped orders", () => {
    const e = run(25000);
    expect(e.blackout).toBe(true);
    expect(e.diverged()).toBe(true);
    const r = run(26000);
    expect(r.blackout).toBe(false);
    expect(r.diverged()).toBe(false);
    expect(r.ignored.map((x) => x.payload.id)).toEqual(["drn-1", "rsc-1"]);
    expect(Object.keys(r.state("hq").entities)).toHaveLength(5);
  });

  it("heads match at blackout start, differ once both wrote while cut off, match after reconcile", () => {
    const start = run(12000);
    expect(start.blackout).toBe(true);
    expect(start.head("hq")).toBe(start.head("field"));
    const mid = run(18500); // HQ and Field have each written
    expect(mid.logs.hq.length).toBeGreaterThan(start.logs.hq.length);
    expect(mid.logs.field.length).toBeGreaterThan(start.logs.field.length);
    expect(mid.head("hq")).not.toBe(mid.head("field"));
    const merged = run(26000);
    expect(merged.head("hq")).toBe(merged.head("field"));
  });

  it("tamper turns verify red, restore turns it green", () => {
    const t = run(31500);
    expect(t.verify("hq").ok).toBe(false);
    const done = run();
    expect(done.verify("hq").ok).toBe(true);
    expect(done.verify("field").ok).toBe(true);
  });
});

describe("buildManifest", () => {
  const e = run();
  const log = e.logs.hq;
  const md = buildManifest({ generatedAt: "2026-11-30T00:00:00Z", log, ignored: e.ignored, verdict: verify(log) });

  it("lists head, every event id and hash, and ignored events", () => {
    expect(md).toContain(head(log));
    for (const ev of log) { expect(md).toContain(ev.id); expect(md).toContain(ev.hash); }
    expect(md).toContain("INTACT");
    expect(md).toContain("Dropped orders (ignored): 2");
    expect(md).toContain("drn-1");
  });

  it("is deterministic and says BROKEN for a failed verdict", () => {
    expect(buildManifest({ generatedAt: "x", log, ignored: [], verdict: verify(log) }))
      .toBe(buildManifest({ generatedAt: "x", log, ignored: [], verdict: verify(log) }));
    const bad = buildManifest({ generatedAt: "x", log, ignored: [], verdict: { ok: false, index: 3, reason: "hash" } });
    expect(bad).toContain("BROKEN** at event 3: hash");
    expect(bad).toContain("None.");
  });
});
