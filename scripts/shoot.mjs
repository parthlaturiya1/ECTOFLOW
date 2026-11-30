// Screenshots + page audit with ONE headless Chrome over raw CDP. Serves site-dist/ (run `npm run build:site` first).
// node scripts/shoot.mjs cards   -> site/img/fleet.webp, site/img/synth.webp, site/img/og.png
// node scripts/shoot.mjs f2     -> docs/shots/f2-*.png + bar, phone-order and synth-tap checks
// node scripts/shoot.mjs all     -> docs/shots/f1-*.png + audit of the 3 pages at 390x844 (mobile emulation) and 1280x800
// Axe: set AXE_PATH to an axe.min.js (not a dependency of this repo). Without it the axe step is skipped and says so.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "..", "..");
const dist = join(root, "site-dist");
const mode = process.argv[2] ?? "all";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
let ogHtml = "";
const server = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/__og") { res.writeHead(200, { "content-type": "text/html" }).end(ogHtml); return; }
  let p = u.pathname.replace(/\.\./g, ""); if (p.endsWith("/")) p += "index.html";
  const f = join(dist, p);
  if (!existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": types[extname(f)] ?? "application/octet-stream" }).end(readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const chromeExe = [process.env.CHROME_PATH, "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find((p) => existsSync(p));
if (!chromeExe) { console.log("FAIL no Chrome (set CHROME_PATH)"); process.exit(1); }
const port = 9800 + Math.floor(Math.random() * 300);
const chrome = spawn(chromeExe, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "shoot-"))}`, "--no-first-run", "--disable-gpu", "about:blank"], { stdio: "ignore" });
const done = (c) => { try { chrome.kill(); } catch {} server.close(); process.exit(c); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page"); } catch {} if (!target) await sleep(200); }
if (!target) { console.log("FAIL Chrome did not start"); done(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0, errors = []; const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { const [ok, bad] = pending.get(d.id); pending.delete(d.id); d.error ? bad(new Error(d.error.message)) : ok(d.result); return; }
  if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push(d.params.args.map((a) => a.value ?? a.description).join(" "));
  if (d.method === "Log.entryAdded" && d.params.entry.level === "error") errors.push(d.params.entry.text + " " + (d.params.entry.url ?? ""));
};
const send = (method, params = {}) => new Promise((ok, bad) => { const i = ++id; pending.set(i, [ok, bad]); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => { const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "eval failed"); return r.result.value; };
await send("Runtime.enable"); await send("Log.enable"); await send("Page.enable");
const view = (w, h, mobile) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
const go = async (path) => { errors = []; await send("Page.navigate", { url: base + path }); await sleep(900); };
const shot = async (format = "png", quality) => Buffer.from((await send("Page.captureScreenshot", { format, ...(quality ? { quality } : {}) })).data, "base64");

if (mode === "cards") {
  const out = join(root, "site", "img"); mkdirSync(out, { recursive: true });
  await view(1280, 800, false);
  await go("/fleet/?demo=blackout"); await sleep(28_500); // just after the merge: banner, join line, dropped orders
  const fleet = await shot("webp", 72); writeFileSync(join(out, "fleet.webp"), fleet);
  await go("/synth/?demo=synth&at=15000"); await sleep(2500);
  await ev(`document.getElementById("wakeHero").hidden = true`);
  const synth = await shot("webp", 72); writeFileSync(join(out, "synth.webp"), synth);
  console.log("cards", fleet.length, synth.length);
  const b64 = fleet.toString("base64");
  ogHtml = `<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:radial-gradient(ellipse at 50% 0,#2a1456,#07060d 65%);color:#ece6d6;font-family:Georgia,serif;position:relative}
  img{position:absolute;right:-70px;bottom:-60px;width:760px;border:2px solid #ffb347;border-radius:18px;box-shadow:0 0 60px #ffb34755,0 0 120px #8b5cf655;transform:rotate(-2deg)}
  h1{position:absolute;left:56px;top:70px;margin:0;font-size:92px;letter-spacing:.14em;text-shadow:0 0 28px #8b5cf6}
  p{position:absolute;left:58px;margin:0;width:470px}.a{top:210px;font-size:40px;line-height:1.2;color:#ffd27a}.b{top:400px;font-size:26px;color:#b3afdc;font-family:system-ui,sans-serif}</style>
  <h1>ECTOFLOW</h1><p class=a>Cut the network.<br>Keep working.<br>Merge with proof.</p><p class=b>One 413-line kernel. Two apps. Zero servers.</p><img src="data:image/webp;base64,${b64}">`;
  await view(1200, 630, false); await go("/__og"); await sleep(600);
  writeFileSync(join(out, "og.png"), await shot("png")); console.log("og.png written");
  done(0);
}

// ---- f2: red/green bars, phone order, synth tap + tune + meter ----
if (mode === "f2") {
  const shots2 = join(root, "docs", "shots"); mkdirSync(shots2, { recursive: true });
  const res = {};
  const click = async (sel) => { const r = await ev(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: r[0], y: r[1], button: "left", clickCount: 1 }); };
  const sw = () => ev(`document.documentElement.scrollWidth`);
  await view(1280, 800, false); await go("/"); await sleep(600); writeFileSync(join(shots2, "f2-landing-1280.png"), await shot()); res.landing1280 = { sw: await sw(), err: errors.slice(0, 3) };
  await view(390, 844, true); await go("/"); await sleep(600); writeFileSync(join(shots2, "f2-landing-390.png"), await shot()); res.landing390 = { sw: await sw(), err: errors.slice(0, 3) };
  for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
    await view(w, h, mobile); await go("/fleet/?demo=blackout"); await sleep(11_700); // blackout starts at 12 s
    const bar1 = await ev(`(()=>{const b=document.getElementById("sigbar");return b.hidden?null:[b.textContent,b.className,Math.round(b.getBoundingClientRect().width)]})()`);
    writeFileSync(join(shots2, `f2-fleet-${w}-blackout.png`), await shot());
    await sleep(14_300); // reconnect at 26 s
    const bar2 = await ev(`(()=>{const b=document.getElementById("sigbar");return b.hidden?null:[b.textContent,b.className,Math.round(b.getBoundingClientRect().width)]})()`);
    const pos = await ev(`(()=>{const f=(s)=>{const r=document.querySelector(s).getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]};return {merge:f("#merge"),badge:f("#badge"),caption:f("#caption"),ih:innerHeight}})()`);
    writeFileSync(join(shots2, `f2-fleet-${w}-merge.png`), await shot());
    await sleep(2500);
    const gone = await ev(`document.getElementById("sigbar").hidden`);
    res[`fleet${w}`] = { bar1, bar2, barHiddenAfter: gone, pos, caption: await ev(`document.getElementById("caption").textContent`), sw: await sw(), err: errors.slice(0, 3) };
  }
  for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
    await view(w, h, mobile); await go("/synth/?demo=synth"); await sleep(1500);
    writeFileSync(join(shots2, `f2-synth-${w}-before-tap.png`), await shot());
    await click("#wakeHero"); await sleep(1200);
    const mid = await ev(`({pill:document.getElementById("wakeTxt").textContent,meter:document.getElementById("meterBar").style.transform,hero:document.getElementById("wakeHero").className+(document.getElementById("wakeHero").hidden?" hidden":""),events:document.getElementById("count").textContent})`);
    await sleep(6000);
    const late = await ev(`({meter:document.getElementById("meterBar").style.transform,hero:document.getElementById("wakeHero").className+(document.getElementById("wakeHero").hidden?" hidden":""),events:document.getElementById("count").textContent})`);
    writeFileSync(join(shots2, `f2-synth-${w}-demo.png`), await shot());
    res[`synth${w}`] = { mid, late, sw: await sw(), err: errors.slice(0, 3) };
  }
  console.log(JSON.stringify(res, null, 1));
  done(0);
}
// ---- all: shots + audit ----
const shots = join(root, "docs", "shots"); mkdirSync(shots, { recursive: true });
const axeSrc = process.env.AXE_PATH && existsSync(process.env.AXE_PATH) ? readFileSync(process.env.AXE_PATH, "utf8") : null;
if (!axeSrc) console.log("note: AXE_PATH not set, axe step skipped");
const audit = (axe) => `(async () => {
  const out = { sw: document.documentElement.scrollWidth, iw: innerWidth, main: !!document.querySelector("main"), skip: !!document.querySelector("a.skip, a[href='#main']"), lang: document.documentElement.lang, h1: document.querySelectorAll("h1").length,
    ogImage: document.querySelector('meta[property="og:image"]')?.content ?? null, desc: !!document.querySelector('meta[name="description"]'), card: document.querySelector('meta[name="twitter:card"]')?.content ?? null, theme: !!document.querySelector('meta[name="theme-color"]') };
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const small = new Set();
  for (const e of document.body.querySelectorAll("*")) { if (!vis(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 12) small.add(e.tagName.toLowerCase() + "." + e.className + " " + fs); }
  out.smallText = [...small].slice(0, 12);
  out.tap = [...document.querySelectorAll("button, a[href], input, label.filebtn, [role=switch], [role=radio]")].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.textContent.trim().slice(0, 18) || e.tagName, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => h < 40 || w < 40).slice(0, 12);
  ${axe ? `await new Promise((r) => { const s = document.createElement("script"); s.textContent = ${JSON.stringify(axe)}; document.head.append(s); r(); });
  const res = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] });
  out.axe = res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, first: v.nodes[0]?.target?.join(" "), why: (v.nodes[0]?.any?.[0]?.message ?? v.nodes[0]?.failureSummary ?? "").slice(0, 160) }));` : ""}
  return JSON.stringify(out);
})()`;
const report = {};
const pages = [["landing", "/"], ["fleet", "/fleet/?demo=blackout"], ["synth", "/synth/?demo=synth"]];
for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
  await view(w, h, mobile);
  for (const [name, path] of pages) {
    await go(path);
    const t = name === "fleet" ? 16_000 : 3000; await sleep(t);
    if (name === "synth" && !mobile) { /* hero visible on first view: keep it */ }
    if (name === "landing") { await sleep(500); }
    const tag = `${name}-${w}`;
    writeFileSync(join(shots, `f1-${tag}${name === "fleet" ? "-blackout" : name === "synth" ? "-hero" : ""}.png`), await shot());
    const a = JSON.parse(await ev(audit(axeSrc)));
    if (name === "fleet") { await sleep(12_500); writeFileSync(join(shots, `f1-fleet-${w}-merged.png`), await shot()); a.mergeBanner = await ev(`document.getElementById("merge").textContent`); a.ops = await ev(`document.querySelectorAll("#ops > div").length`); }
    if (name === "synth") { await go("/synth/?demo=synth&at=15000"); await sleep(2500); writeFileSync(join(shots, `f1-synth-${w}-demo.png`), await shot()); }
    a.consoleErrors = errors.slice(0, 5); report[tag] = a;
  }
}
writeFileSync(join(root, "docs", "f1-audit.json"), JSON.stringify(report, null, 1));
for (const [k, v] of Object.entries(report)) console.log(k, JSON.stringify({ sw: v.sw, iw: v.iw, main: v.main, skip: v.skip, og: !!v.ogImage, small: v.smallText, tap: v.tap, axe: v.axe, merge: v.mergeBanner, ops: v.ops, err: v.consoleErrors }));
done(0);
