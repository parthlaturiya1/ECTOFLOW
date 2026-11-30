import { Engine, kernelHook, type Device, type Until } from "./engine";
import { mountKernelBadge } from "./kernelBadge";
import { applyStep, DEMO_MS, DEMO_SCRIPT } from "./demo";
import { buildManifest } from "./manifest";
import { vehicleKind, H, W } from "./fleet";
import type { ChainedEvent } from "@ectoflow/core";
import { cellAt, draw } from "./render";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const eng = new Engine();
const kernel = mountKernelBadge(document.querySelector(".mapcol") as HTMLElement, $("kchips"));
kernelHook.call = (fn) => kernel.lit(fn);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

let running = true; // is the animation loop scheduled?
let device: Device = "hq";
let selected: string | null = null;
let scrubTs: number | null = null; // null = live
let demoStart: number | null = null;
let demoIdx = 0;
const t0 = performance.now();

const canvas = $<HTMLCanvasElement>("map");
const ctx = canvas.getContext("2d")!;
let cw = 0, ch = 0;

function resize() {
  const w = canvas.parentElement!.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2);
  if (w === cw || w === 0) return;
  cw = w; ch = (w / W) * H;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  canvas.style.height = ch + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(resize).observe(canvas.parentElement!);
resize();

const now = () => (demoStart !== null ? performance.now() - demoStart : performance.now() - t0 + DEMO_MS);
const until = (): Until => (scrubTs === null ? null : { ts: scrubTs });
const msg = (t = "") => { $("msg").textContent = t; };
const caption = (t: string) => { $("caption").textContent = t; };
const short = (h: string) => (h ? h.slice(0, 10) + "…" + h.slice(-6) : "(empty)");

function act(type: string, payload: { [k: string]: number | string }) {
  if (demoStart !== null) return;
  if (scrubTs !== null) { msg("Press Live before giving orders."); return; }
  if (!eng.act(device, now(), type, payload)) msg("Restore the tampered event first.");
  else msg();
  refresh();
}

function moveSel(dx: number, dy: number) {
  if (!selected) { msg("Choose a vehicle first."); return; }
  const e = eng.state(device).entities[selected];
  if (e) act("move", { id: selected, x: e.x + dx, y: e.y + dy });
}

function refresh() {
  const log = eng.logs[device];
  const v = eng.verify(device);
  const badge = $("badge");
  badge.className = "badge " + (v.ok ? "ok" : "bad");
  // During a blackout each device has its own chain, so say "both" instead of one lone green line.
  const both = eng.blackout && eng.verify("hq").ok && eng.verify("field").ok;
  $("badgeTxt").textContent = v.ok ? (both ? "Both chains intact" : "Chain intact") : "CHAIN BROKEN";
  $("badgeSub").textContent = v.ok ? (both ? `HQ ${eng.logs.hq.length} and Field ${eng.logs.field.length} events, each chain checks out. Tamper-evident, not signed.` : `${log.length} events, every link checks out. Tamper-evident, not signed.`) : `event ${v.index}: ${v.reason}`;
  kernel.footer(log);
  $("headHq").textContent = short(eng.head("hq")); $("headHq").title = eng.head("hq");
  $("headFd").textContent = short(eng.head("field")); $("headFd").title = eng.head("field");
  $("cntHq").textContent = `${eng.logs.hq.length} ev`; $("cntFd").textContent = `${eng.logs.field.length} ev`;
  $("sync").textContent = eng.blackout ? (eng.diverged() ? "Blackout: the two heads now differ. Each device wrote on its own." : "Blackout: no new events yet, so both heads still match.") : eng.diverged() ? "Chains differ." : "Same head on both devices: same log.";
  document.body.classList.toggle("dark", eng.blackout);
  if (eng.blackout && !wasBlackout) showBar("red", "NO SIGNAL");
  if (eng.blackout && !wasBlackout && !reduced) { const st = $("stage"); st.classList.remove("cut"); void st.offsetWidth; st.classList.add("cut"); }
  wasBlackout = eng.blackout;
  $("blackout").setAttribute("aria-checked", String(eng.blackout));
  $("devHq").setAttribute("aria-checked", String(device === "hq"));
  $("devField").setAttribute("aria-checked", String(device === "field"));
  renderMerge(); renderOps();
  ($("tamper") as HTMLButtonElement).textContent = eng.tampered ? "↺ Restore the event" : "☠ Tamper with an event";
  ($("demo") as HTMLButtonElement).textContent = demoStart !== null ? "■ Stop demo" : "▶ Play demo";

  // dropped orders
  const ul = $("dropped"); ul.replaceChildren();
  $("dropCount").textContent = String(eng.ignored.length);
  if (!eng.ignored.length) { const li = document.createElement("li"); li.className = "empty"; li.textContent = "None yet. Merge after a blackout."; ul.append(li); }
  for (const e of eng.ignored) {
    const li = document.createElement("li");
    if (flashDrops) li.className = "flash";
    const em = document.createElement("em"); em.textContent = `${e.device.toUpperCase()} ${e.type}`;
    li.append(em, ` ${String(e.payload.id ?? `${e.payload.x},${e.payload.y}`)} → (${String(e.payload.x)},${String(e.payload.y)}) dropped at ${(e.ts / 1000).toFixed(1)} s`);
    const why = document.createElement("small"); why.className = "why"; why.textContent = `Why: ${eng.reasons[e.id] ?? "not allowed"}`;
    li.append(why);
    ul.append(li);
  }

  // fleet
  const st = eng.state(device, until());
  const fl = $("fleet"); fl.replaceChildren();
  const ents = Object.values(st.entities);
  if (!ents.length) { const li = document.createElement("li"); li.className = "empty"; li.textContent = "No vehicles yet."; fl.append(li); }
  for (const e of ents) {
    const li = document.createElement("li"), b = document.createElement("button");
    b.setAttribute("aria-pressed", String(e.id === selected));
    b.setAttribute("aria-label", `${vehicleKind(e.id)} ${e.id} at ${e.x}, ${e.y}`);
    b.textContent = `${e.id} · ${vehicleKind(e.id)}`;
    const s = document.createElement("small"); s.textContent = `${e.x},${e.y}`; b.append(s);
    b.onclick = () => { selected = e.id; refresh(); canvas.focus(); };
    li.append(b); fl.append(li);
  }

  // slider
  const max = eng.maxTs(device), sl = $<HTMLInputElement>("slider");
  sl.max = String(max);
  if (scrubTs === null) sl.value = String(max);
  $("sliderVal").textContent = scrubTs === null ? "live" : `${(scrubTs / 1000).toFixed(1)} s`;
  $("scrubTag").hidden = scrubTs === null;
}

// ---------- merge moment, ops log, incident timer ----------
/** Full-width bar for ~2 s: red NO SIGNAL at blackout start, green MERGED on reconnect. It is a live region, so screen readers hear it. No flashing. */
let barTimer = 0;
function showBar(kind: "red" | "green", text: string) {
  const bar = $("sigbar");
  bar.className = "sigbar " + kind; bar.textContent = text; bar.hidden = false;
  clearTimeout(barTimer); barTimer = window.setTimeout(() => { bar.hidden = true; }, 2000);
}
const col = (x: number) => String.fromCharCode(65 + x);
const sector = (x: unknown, y: unknown) => (Number.isInteger(x) && Number.isInteger(y) ? `${col(x as number)}${(y as number) + 1}` : "?");
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `T+${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
let shownMerge: unknown = null, flashDrops = false, wasBlackout = false, lastTimer = "";
function renderMerge() {
  const m = eng.lastMerge, el = $("merge");
  if (m === shownMerge) return;
  shownMerge = m;
  if (!m) { el.hidden = true; return; }
  const ms = m.ms < 0.1 ? "under 0.1 ms" : `${m.ms.toFixed(1)} ms`;
  el.textContent = `Merged in ${ms} · ${m.joined} events joined · ${m.dropped} conflict${m.dropped === 1 ? "" : "s"}, ${m.dropped} order${m.dropped === 1 ? "" : "s"} dropped${m.dropped ? ` (${m.reasons.join(", ")})` : ""}`;
  el.hidden = false;
  showBar("green", `MERGED in ${ms}`);
  caption(`Merged in ${ms}. ${$("caption").textContent}`);
  if (reduced) return;
  flashDrops = true; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
  const heads = document.querySelector(".heads") as HTMLElement; heads.classList.remove("join"); void heads.offsetWidth; heads.classList.add("join");
  setTimeout(() => { flashDrops = false; heads.classList.remove("join"); }, 1800);
}
/** Radio-style log of both devices, newest last. Rebuilt only when the list changes. */
let opsKey = "";
function renderOps() {
  const seen = new Set<string>(), rows: { e: ChainedEvent; d: string }[] = [];
  for (const d of ["hq", "field"] as const) for (const e of eng.logs[d]) if (!seen.has(e.id)) { seen.add(e.id); rows.push({ e, d }); }
  rows.sort((a, b) => a.e.ts - b.e.ts || a.e.seq - b.e.seq);
  const key = rows.map((r) => r.e.id).join() + "|" + eng.ignored.length;
  if (key === opsKey) return;
  opsKey = key;
  const ul = $("ops"); ul.replaceChildren();
  for (const { e } of rows.slice(-40)) {
    const p = e.payload, who = e.device.toUpperCase();
    const what = e.type === "spawn" ? `${p.id} online at ${sector(p.x, p.y)}` : e.type === "move" ? `${p.id} -> ${sector(p.x, p.y)}` : e.type === "block" ? `road closed at ${sector(p.x, p.y)}` : e.type;
    const li = document.createElement("div"), why = eng.ignored.some((x) => x.id === e.id) ? eng.reasons[e.id] ?? "not allowed" : "";
    li.textContent = `${clock(e.ts)} ${who} ${what}${why ? ` (dropped: ${why})` : ""}`;
    if (why) li.className = "bad";
    ul.append(li);
  }
  ul.scrollTop = ul.scrollHeight;
}
function renderTimer(ms: number) { const s = clock(ms); if (s !== lastTimer) { lastTimer = s; $("timer").textContent = s; } }

function frame(ts: number) {
  if (document.hidden) { running = false; return; } // paused: visibilitychange restarts the loop
  if (demoStart !== null) {
    const el = performance.now() - demoStart;
    while (demoIdx < DEMO_SCRIPT.length && DEMO_SCRIPT[demoIdx].t <= el) {
      const s = DEMO_SCRIPT[demoIdx++];
      applyStep(eng, s);
      if (s.kind === "act" && s.device !== device && eng.blackout) device = s.device;
      if (s.kind === "reconnect") device = "hq";
      if (s.caption) caption(s.caption);
      refresh();
    }
    if (el > DEMO_MS) stopDemo("Demo finished. Drag the timeline, tamper, or export the manifest.");
  }
  const st = eng.state(device, until());
  const other = eng.blackout ? eng.state(device === "hq" ? "field" : "hq", until()) : null;
  draw(ctx, cw, ch, { state: st, other, device, blackout: eng.blackout, selected, t: ts / 1000, reduced });
  renderTimer(demoStart !== null ? performance.now() - demoStart : eng.maxTs("hq"));
  requestAnimationFrame(frame);
}

function startDemo() {
  Object.assign(eng, new Engine()); // fresh logs
  eng.logs = { hq: [], field: [] };
  device = "hq"; selected = null; scrubTs = null; demoIdx = 0; demoStart = performance.now();
  caption("Incident starts. Five vehicles wake up."); msg(); refresh();
}
function stopDemo(text?: string) { demoStart = null; if (text) caption(text); refresh(); }

$("demo").onclick = () => (demoStart === null ? startDemo() : stopDemo("Demo stopped."));
$("devHq").onclick = () => { device = "hq"; refresh(); };
$("devField").onclick = () => { device = "field"; refresh(); };
$("blackout").onclick = () => {
  if (demoStart !== null) return;
  const r = eng.setBlackout(!eng.blackout);
  if (r.error) msg("Merge refused: " + r.error);
  else caption(eng.blackout ? "NO SIGNAL. Each device keeps its own chain." : `Reconnected. ${eng.ignored.length} dropped order(s).`);
  refresh();
};
$("tamper").onclick = () => {
  if (eng.tampered) eng.restore(); else if (!eng.tamper(device)) msg("Nothing to tamper with yet.");
  refresh();
};
$("slider").oninput = (ev) => {
  const v = Number((ev.target as HTMLInputElement).value);
  scrubTs = v >= eng.maxTs(device) ? null : v; refresh();
};
$("live").onclick = () => { scrubTs = null; refresh(); };

function download(name: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$("manifest").onclick = () => {
  const log = eng.logs[device];
  const md = buildManifest({
    generatedAt: new Date().toISOString(), log, ignored: eng.ignored, verdict: eng.verify(device),
    devices: { hq: eng.head("hq"), field: eng.head("field") },
  });
  download("crisis-audit-manifest.md", md, "text/markdown");
  msg("Manifest saved.");
};
$("exportLog").onclick = () => download(`spectral-fleet-${device}.log.json`, eng.exportLog(device), "application/json");
$("importLog").onchange = async (ev) => {
  const f = (ev.target as HTMLInputElement).files?.[0];
  if (!f) return;
  const before = eng.logs[device].length;
  const r = eng.importLog(device, await f.text());
  msg(r.error ? "Import " + r.error : eng.logs[device].length < before ? "Log imported (shorter than before)." : "Log imported."); refresh();
};

canvas.onclick = (ev) => {
  const r = canvas.getBoundingClientRect();
  const c = cellAt(ev.clientX - r.left, ev.clientY - r.top, r.width);
  if (!selected) { msg("Choose a vehicle in the Fleet list first."); return; }
  act("move", { id: selected, x: c.x, y: c.y });
};
canvas.onkeydown = (ev) => {
  const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (d[ev.key]) { ev.preventDefault(); moveSel(...d[ev.key]); }
  if (ev.key === "Tab") return;
  if (ev.key === "b" || ev.key === "B") { const p = selected && eng.state(device).entities[selected]; if (p) act("block", { x: p.x, y: p.y }); }
};

// A fresh visitor sees a city, not an empty board.
function seed() {
  for (const s of DEMO_SCRIPT.filter((x) => x.t <= 3100)) applyStep(eng, s);
  selected = "amb-1";
}
seed();
refresh();
if (new URLSearchParams(location.search).get("demo") === "blackout") startDemo();
requestAnimationFrame(frame); // the only animation loop; frame() reschedules itself
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = performance.now(); return; }
  if (demoStart !== null && hiddenAt) demoStart += performance.now() - hiddenAt; // the demo clock waits while hidden
  if (!running) { running = true; requestAnimationFrame(frame); }
});
