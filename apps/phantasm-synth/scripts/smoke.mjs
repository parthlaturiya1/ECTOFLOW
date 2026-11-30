// Smoke test: build, serve dist, load ?demo=synth in installed headless Chrome (raw CDP over Node's WebSocket).
// Fails on console errors, sideways scroll, a missing kernel footer, a blank canvas, or a full-screen overlay.
// Usage: node scripts/smoke.mjs [--shots]   (--shots also writes docs/shots/synth-*.png)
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
const profile = mkdtempSync(join(tmpdir(), "synth-smoke-"));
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
const sizes = [[390, 844, 2, true], [1280, 800, 1, false], [1280, 720, 1, false]];
for (const [w, h, dpr, mobile] of sizes) {
  errors = [];
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await send("Page.navigate", { url: base + "?demo=synth" });
  await sleep(shots ? 2_000 : 3_000);
  const tag = `${w}x${h}`;
  const shot = async (name) => writeFileSync(join(shotsDir, `synth-${w}-${name}.png`), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
  if (shots && w !== 1280 || shots && h === 800) await shot("2s");
  const m = JSON.parse(await evaluate(`(() => {
    const c = document.getElementById("fx"), x = c.getContext("2d"), d = x.getImageData(0, 0, c.width, c.height).data;
    let lit = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] > 30 || d[i + 1] > 30 || d[i + 2] > 40) lit++;
    const pill = document.getElementById("wakeBtn").getBoundingClientRect();
    const fixedBig = [...document.querySelectorAll("body *")].some(e => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.position === "fixed" && r.width > innerWidth * 0.8 && r.height > innerHeight * 0.5; });
    return JSON.stringify({ sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight, lit,
      footer: document.querySelector(".kernel-footer")?.textContent ?? "",
      chips: [...document.querySelectorAll(".kernel-chips code")].map(c => c.textContent),
      pill: document.getElementById("wakeTxt").textContent, pillVisible: pill.width > 0 && pill.bottom <= innerHeight + 200, fixedBig,
      text: document.body.innerText });
  })()`));
  // alive: sample the canvas twice, 1 s apart, during the silent demo
  const sampleJs = `(() => { const c = document.getElementById("fx"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; const o = []; for (let i = 0; i < d.length; i += 4 * 211) o.push(d[i], d[i + 1], d[i + 2]); return JSON.stringify(o); })()`;
  const sa = JSON.parse(await evaluate(sampleJs)); await sleep(1000); const sb = JSON.parse(await evaluate(sampleJs));
  const changed = sa.filter((v, i) => Math.abs(v - sb[i]) > 6).length;
  check(changed > sa.length * 0.02, `${tag}: canvas changes between two frames 1 s apart (${changed}/${sa.length} samples differ)`);
  if (w === 390) {
    const small = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll("button, input:not([type=file]), .filebtn, .key, a")].map(e => { const r = e.getBoundingClientRect(); return { n: (e.id || e.className || e.tagName) + ":" + (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 18), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, off: r.right <= 0 || r.bottom <= 0 || r.width === 0 }; }).filter(x => !x.off && (x.w < 40 || x.h < 40)))`));
    check(small.length === 0, `${tag}: every control is at least 40x40${small.length ? " " + JSON.stringify(small) : ""}`);
  }
  check(m.sw <= m.iw, `${tag}: no sideways scroll (scrollWidth ${m.sw} <= ${m.iw})`);
  check(/^powered by @ectoflow\/core v\d+\.\d+\.\d+ \u00b7 head [0-9a-f]{8}\u2026[0-9a-f]{6} \u00b7 \d+ events$/.test(m.footer), `${tag}: footer "${m.footer}"`);
  check(m.chips.join(",") === "reconcile,verify,replayUntil,parseLog", `${tag}: kernel chips`);
  check(m.lit > 50, `${tag}: canvas not blank (${m.lit} lit samples)`);
  check(!m.fixedBig, `${tag}: no full-screen overlay`);
  check(m.pill === "Tap to wake the ghosts", `${tag}: wake pill says "${m.pill}"`);
  check(!/\bverified\b/i.test(m.text.replace(/tamper-evident/gi, "")), `${tag}: no lone "verified" in the UI text`);
  if (w === 1280 && h === 800) check(m.sh <= m.ih, `${tag}: fits without vertical scroll (${m.sh} <= ${m.ih})`);
  else console.log(`info ${tag}: page height ${m.sh}, window ${m.ih}`);
  if (shots && (w !== 1280 || h === 800)) { await sleep(9_000); await shot("12s"); await sleep(12_000); await shot("25s"); }
  check(errors.length === 0, `${tag}: no console errors${errors.length ? " " + JSON.stringify(errors) : ""}`);
}
console.log(fail.length ? `\nSMOKE FAILED (${fail.length})` : "\nSMOKE OK");
done(fail.length ? 1 : 0);