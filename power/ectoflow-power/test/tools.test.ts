import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { head, parseLog, KERNEL_INFO } from "@ectoflow/core";
import { explainHead, reconcileLogs, ToolError, verifyLog, findRoot, MAX_BYTES } from "../src/tools";

const samples = fileURLToPath(new URL("../samples/", import.meta.url));
let tmp: string;
beforeAll(() => { tmp = mkdtempSync(join(tmpdir(), "ecto-")); });
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const sample = (n: string) => readFileSync(join(samples, n), "utf8");

describe("verify_log", () => {
  it("accepts the good sample and returns its head", () => {
    const r = verifyLog(samples, { path: "device-a.json" });
    const log = parseLog(sample("device-a.json"));
    expect(r).toEqual({ ok: true, count: 3, head: head(log.ok ? log.log : []) });
  });
  it("reports index and reason for the tampered sample", () => {
    expect(verifyLog(samples, { path: "tampered.json" })).toEqual({ ok: false, index: 1, reason: "bad id" });
  });
  it("reports not JSON as a verify failure, not a crash", () => {
    writeFileSync(join(tmp, "x.json"), "{nope");
    expect(verifyLog(tmp, { path: "x.json" })).toEqual({ ok: false, index: 0, reason: "not JSON" });
  });
});

describe("input bounds", () => {
  it.each(["../package.json", "..\\..\\x", "C:\\Windows\\win.ini", "/etc/passwd", "", "a\0b"])("rejects path %j", (p) => {
    expect(() => verifyLog(samples, { path: p })).toThrow(ToolError);
  });
  it("accepts a legal file whose name starts with two dots, still refuses a real parent path", () => {
    writeFileSync(join(tmp, "..notes.json"), sample("device-a.json"));
    expect(verifyLog(tmp, { path: "..notes.json" })).toMatchObject({ ok: true, count: 3 });
    expect(() => verifyLog(tmp, { path: "../x.json" })).toThrow(/outside the workspace root/);
  });
  it("rejects a non-string path", () => {
    expect(() => verifyLog(samples, { path: 5 as unknown as string })).toThrow(ToolError);
  });
  it("rejects a missing file and a folder", () => {
    expect(() => verifyLog(samples, { path: "nope.json" })).toThrow(/not a file/);
    mkdirSync(join(tmp, "dir"));
    expect(() => verifyLog(tmp, { path: "dir" })).toThrow(/not a file/);
  });
  it("rejects a file over 5 MB without reading it as a log", () => {
    writeFileSync(join(tmp, "big.json"), Buffer.alloc(MAX_BYTES + 1, 32));
    expect(() => verifyLog(tmp, { path: "big.json" })).toThrow(/limit/);
  });
});

describe("reconcile_logs", () => {
  it("merges two logs, counts the shared event once, writes nothing without outPath", () => {
    const r = reconcileLogs(samples, { pathA: "device-a.json", pathB: "device-b.json" });
    expect(r).toMatchObject({ ok: true, count: 4, ignoredIds: [], wrote: null });
    expect(r.head).toMatch(/^[0-9a-f]{64}$/);
  });
  it("writes a verifiable log to outPath, and will not overwrite it", () => {
    const r = reconcileLogs(samples.replace(/[\\/]$/, ""), { pathA: "device-a.json", pathB: "device-b.json" });
    const args = { pathA: join(samples, "device-a.json"), pathB: join(samples, "device-b.json"), outPath: join(tmp, "merged.json") };
    expect(() => reconcileLogs(tmp, args)).toThrow(ToolError); // inputs are outside tmp
    writeFileSync(join(tmp, "a.json"), sample("device-a.json"));
    writeFileSync(join(tmp, "b.json"), sample("device-b.json"));
    const w = reconcileLogs(tmp, { pathA: "a.json", pathB: "b.json", outPath: "merged.json" });
    expect(w.head).toBe(r.head);
    expect(verifyLog(tmp, { path: "merged.json" })).toMatchObject({ ok: true, count: 4, head: r.head });
    expect(() => reconcileLogs(tmp, { pathA: "a.json", pathB: "b.json", outPath: "merged.json" })).toThrow(/already exists/);
  });
  it("rejects a bad outPath before reading or writing anything", () => {
    for (const outPath of ["../evil.json", "merged.txt", "nofolder/m.json"]) {
      expect(() => reconcileLogs(samples, { pathA: "device-a.json", pathB: "device-b.json", outPath })).toThrow(ToolError);
    }
    expect(existsSync(join(samples, "..", "evil.json"))).toBe(false);
  });
  it("refuses a tampered input", () => {
    expect(() => reconcileLogs(samples, { pathA: "device-a.json", pathB: "tampered.json" })).toThrow(/bad id/);
  });
});

describe("explain_head", () => {
  it("summarises the merged view of one log", () => {
    expect(explainHead(samples, { path: "device-b.json" })).toMatchObject({
      ok: true, count: 2, devices: ["radio-1", "radio-2"], firstTs: 1000, lastTs: 3000, kernel: KERNEL_INFO,
    });
  });
  it("handles an empty log", () => {
    writeFileSync(join(tmp, "e.json"), "[]");
    expect(explainHead(tmp, { path: "e.json" })).toMatchObject({ count: 0, devices: [], firstTs: null, lastTs: null });
  });
});

describe("workspace root (R12)", () => {
  const power = fileURLToPath(new URL("..", import.meta.url));
  const repo = resolve(power, "..", "..");
  const scriptDir = join(power, "server");

  it("started in the power folder, finds the repo root and takes the repo-relative path from the owner's chat", () => {
    const root = findRoot({}, power, scriptDir);
    expect(root).toBe(repo);
    expect(verifyLog(root, { path: "power/ectoflow-power/samples/tampered.json" }, power)).toEqual({ ok: false, index: 1, reason: "bad id" });
  });
  it("accepts an absolute path inside the repo", () => {
    const root = findRoot({}, power, scriptDir);
    expect(verifyLog(root, { path: join(power, "samples", "device-a.json") }, power)).toMatchObject({ ok: true, count: 3 });
  });
  it("falls back to the power folder for a path relative to it", () => {
    const root = findRoot({}, power, scriptDir);
    expect(verifyLog(root, { path: "samples/device-a.json" }, power)).toMatchObject({ ok: true, count: 3 });
  });
  it("still refuses an escape", () => {
    const root = findRoot({}, power, scriptDir);
    for (const p of ["../../../outside.json", join(tmp, "x.json"), "power/../../x.json"]) {
      expect(() => verifyLog(root, { path: p }, power)).toThrow(/outside the workspace root/);
    }
  });
  it("ECTOFLOW_WORKSPACE_ROOT wins; otherwise the nearest .git or .kiro folder above the cwd", () => {
    expect(findRoot({ ECTOFLOW_WORKSPACE_ROOT: samples }, power, scriptDir)).toBe(resolve(samples));
    mkdirSync(join(tmp, "r", ".git"), { recursive: true });
    mkdirSync(join(tmp, "r", "a", "b"), { recursive: true });
    expect(findRoot({}, join(tmp, "r", "a", "b"), scriptDir)).toBe(join(tmp, "r"));
    // shortcut: the "no marker anywhere, use the cwd" branch is untested, because a home folder with .kiro sits above every temp folder on the dev machine.
  });
});