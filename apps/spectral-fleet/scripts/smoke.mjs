// Smoke test: build, serve dist, load ?demo=blackout in installed headless Chrome (raw CDP over Node's WebSocket).
// Fails on console errors, sideways scroll, a missing kernel footer, or the NO SIGNAL banner touching the map.
// Usage: node scripts/smoke.mjs [--shots]   (--shots also writes docs/shots/fleet-*.png)
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "..", "..");
const shotsDir = resolve(root, "..", "..", "docs", "shots");
const shots = process.argv.includes("--shots");
const fail = [];
const check = (ok, msg) => { console.log((ok ? "ok   " : "FAIL ") + msg); if (!ok) fail.push(msg); };

// 1. build (vite directly: tsc is run by `npm run build` and by the root typecheck)
const vite = resolve(root, "..", "..", "node_modules", "vite", "bin", "vite.js");
const b = spawnSync(process.execPath, [vite, "build"], { cwd: root, encoding: "utf8" });
check(b.status === 0, "vite build");
if (b.status !== 0) { console.log(b.stdout, b.stderr); process.exit(1); }

// 2. serve dist
const dist = join(root, "dist");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
const server = createServer((req, res) => {
  const p = new URL(req.url, "http://x").pathname;
  const f = join(dist, p === "/" ? "index.html" : p.replace(/\.\./g, ""));
  if (!existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": types[extname(f)] ?? "application/octet-stream" }).end(readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

// 3. Chrome
const chromePaths = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);
const chromeExe = chromePaths.find((p) => existsSync(p));
if (!chromeExe) { console.log("FAIL no Chrome found (set CHROME_PATH)"); process.exit(1); }
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "fleet-smoke-"));
const chrome = spawn(chromeExe, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--disable-gpu", "about:blank"], { stdio: "ignore" });
const done = (code) => { try { chrome.kill(); } catch {} server.close(); process.exit(code); };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page"); } catch {}
  if (!target) await sleep(200);
}
if (!target) { console.log("FAIL Chrome did not start"); done(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map(); let errors = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { const [ok, bad] = pending.get(d.id); pending.delete(d.id); d.error ? bad(new Error(d.error.message)) : ok(d.result); return; }
  if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push(d.params.args.map((a) => a.value ?? a.description).join(" "));
  if (d.method === "Log.entryAdded" && d.params.entry.level === "error") errors.push(d.params.entry.text + " " + (d.params.entry.url ?? ""));
};
const send = (method, params = {}) => new Promise((ok, bad) => { const i = ++id; pending.set(i, [ok, bad]); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true })).result.value;
await send("Runtime.enable"); await send("Log.enable"); await send("Page.enable");

if (shots) mkdirSync(shotsDir, { recursive: true });
const sizes = [[390, 844, 2, true], [768, 1024, 1, true], [1280, 800, 1, false], [1366, 768, 1, false], [1920, 1080, 1, false]];
for (const [w, h, dpr, mobile] of sizes) {
  errors = [];
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await send("Page.navigate", { url: base + "?demo=blackout" });
  await sleep(shots && (w === 390 || w === 1280) ? 12_500 : 6_000);
  const m = JSON.parse(await evaluate(`JSON.stringify({
    sw: document.documentElement.scrollWidth, iw: innerWidth,
    footer: document.querySelector(".kernel-footer")?.textContent ?? "",
    chips: [...document.querySelectorAll(".kernel-chips code")].map(c => c.textContent),
    stageBottom: document.getElementById("stage").getBoundingClientRect().bottom,
    nosigTop: document.getElementById("nosig").getBoundingClientRect().top,
    headerH: document.querySelector("header.top").getBoundingClientRect().height,
    demoBtn: document.getElementById("demo").textContent,
    mapW: document.getElementById("map").getBoundingClientRect().width,
    sh: document.documentElement.scrollHeight, ih: innerHeight,
    exportBottom: document.getElementById("exportLog").getBoundingClientRect().bottom,
    importBottom: document.querySelector(".filebtn").getBoundingClientRect().bottom,
    small: [...document.querySelectorAll("button, .filebtn, input[type=range]")].map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className || e.tagName, Math.round(r.width), Math.round(r.height)]; }).filter(([, a, b]) => a < 40 || b < 40),
  })`));
  const tag = `${w}x${h}`;
  check(m.sw <= m.iw, `${tag}: no sideways scroll (scrollWidth ${m.sw} <= ${m.iw})`);
  check(/^powered by @ectoflow\/core v\d+\.\d+\.\d+ · head [0-9a-f]{8}…[0-9a-f]{6} · \d+ events$/.test(m.footer), `${tag}: footer "${m.footer}"`);
  check(m.chips.join(",") === "reconcile,verify,replayUntil,parseLog", `${tag}: kernel chips`);
  check(m.nosigTop >= m.stageBottom, `${tag}: NO SIGNAL banner is below the map`);
  if (w <= 900) check(m.small.length === 0, `${tag}: every control is at least 40x40 ${JSON.stringify(m.small)}`);
  else { check(m.sh <= m.ih, `${tag}: no vertical scroll (page ${m.sh} px <= ${m.ih})`); check(m.exportBottom <= m.ih && m.importBottom <= m.ih, `${tag}: Export and Import above the fold (${Math.round(m.exportBottom)}, ${Math.round(m.importBottom)} <= ${m.ih})`); }
  check(w > 600 || m.headerH < 150, `${tag}: header height ${Math.round(m.headerH)} px (2 rows at most)`);
  if (shots && (w === 390 || w === 1280)) {
    const png = (await send("Page.captureScreenshot", { format: "png" })).data;
    writeFileSync(join(shotsDir, `fleet-${w}-blackout.png`), Buffer.from(png, "base64"));
    await sleep(17_500); // ~30 s: after reconnect: dropped orders with reasons
    const png2 = (await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true })).data;
    writeFileSync(join(shotsDir, `fleet-${w}-merged.png`), Buffer.from(png2, "base64"));
    if (w > 900) { const late = JSON.parse(await evaluate(`JSON.stringify({sh: document.documentElement.scrollHeight, ih: innerHeight})`)); check(late.sh <= late.ih, `${tag}: merged state, no vertical scroll (page ${late.sh} px <= ${late.ih})`); }
    const why = await evaluate(`[...document.querySelectorAll(".dropped .why")].map(e => e.textContent).join(" | ")`);
    check(/Why: (road closed|square taken)/.test(why), `${tag}: dropped order reasons: ${why}`);
  }
  check(errors.length === 0, `${tag}: no console errors${errors.length ? " " + JSON.stringify(errors) : ""}`);
}
console.log(fail.length ? `\nSMOKE FAILED (${fail.length})` : "\nSMOKE OK");
done(fail.length ? 1 : 0);
