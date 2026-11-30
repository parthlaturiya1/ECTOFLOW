import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

const pkg = fileURLToPath(new URL("..", import.meta.url));
let tmp: string;
let proc: ChildProcessWithoutNullStreams;
let proc2: ChildProcessWithoutNullStreams;
const pending = new Map<number, (m: any) => void>();
let buf = "";

const call = (id: number, method: string, params: object = {}) =>
  new Promise<any>((res, rej) => {
    const t = setTimeout(() => rej(new Error(`timeout: ${method}`)), 15000);
    pending.set(id, (m) => { clearTimeout(t); res(m); });
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), "ecto-e2e-"));
  const outfile = join(tmp, "server.mjs");
  buildSync({ entryPoints: [join(pkg, "src/server.ts")], bundle: true, platform: "node", format: "esm", outfile, logLevel: "silent" });
  proc = spawn(process.execPath, [outfile], { env: { ...process.env, ECTOFLOW_WORKSPACE_ROOT: join(pkg, "samples") } });
  proc.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      if (line.trim()) { const m = JSON.parse(line); pending.get(m.id)?.(m); }
    }
  });
});
afterAll(() => { proc?.kill(); proc2?.kill(); rmSync(tmp, { recursive: true, force: true }); });

describe("stdio MCP server", () => {
  it("initialize, tools/list shows exactly 3 tools, tools/call verifies a log", async () => {
    const init = await call(1, "initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "0" } });
    expect(init.result.serverInfo.name).toBe("ectoflow");
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

    const list = await call(2, "tools/list");
    expect(list.result.tools.map((t: { name: string }) => t.name).sort()).toEqual(["explain_head", "reconcile_logs", "verify_log"]);

    const ok = await call(3, "tools/call", { name: "verify_log", arguments: { path: "device-a.json" } });
    expect(JSON.parse(ok.result.content[0].text)).toMatchObject({ ok: true, count: 3 });

    const bad = await call(4, "tools/call", { name: "verify_log", arguments: { path: "../package.json" } });
    expect(bad.result.isError).toBe(true);
    expect(bad.result.content[0].text).toMatch(/outside the workspace root/);

    const again = await call(5, "tools/call", { name: "explain_head", arguments: { path: "tampered.json" } });
    expect(again.result.isError).toBe(true); // still alive after an error
  }, 30000);
});

describe("stdio MCP server started like Kiro does (cwd = power folder, no env)", () => {
  it("verifies a repo-relative path and refuses an escape", async () => {
    const bundle = join(tmp, "server.mjs");
    proc2 = spawn(process.execPath, [bundle], { cwd: pkg, env: { ...process.env, ECTOFLOW_WORKSPACE_ROOT: "" } });
    let out = "";
    const ask = (id: number, method: string, params: object) => new Promise<any>((res, rej) => {
      const t = setTimeout(() => rej(new Error("timeout " + method)), 15000);
      const on = (d: Buffer) => { out += d; for (const l of out.split("\n")) { if (!l.trim()) continue; try { const m = JSON.parse(l); if (m.id === id) { clearTimeout(t); proc2.stdout.off("data", on); out = ""; res(m); } } catch { /* partial line */ } } };
      proc2.stdout.on("data", on);
      proc2.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
    await ask(1, "initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "0" } });
    proc2.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
    const r = await ask(2, "tools/call", { name: "verify_log", arguments: { path: "power/ectoflow-power/samples/tampered.json" } });
    expect(JSON.parse(r.result.content[0].text)).toEqual({ ok: false, index: 1, reason: "bad id" });
    const bad = await ask(3, "tools/call", { name: "verify_log", arguments: { path: "../../../x.json" } });
    expect(bad.result.isError).toBe(true);
  }, 30000);
});