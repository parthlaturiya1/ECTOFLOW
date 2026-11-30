import { verify, type Log } from "@ectoflow/core";
import { AudioEngine } from "./audio";
import { exportPreset, importPreset, provenance, Session, stateAtSeq, stateAtTs, demoScript, DEMO_MS, kernelHook } from "./session";
import { mountKernelBadge } from "./kernelBadge";
import { keyNote, PRESET_NAMES, tuneFor, waveName, type ParamId, type SynthState } from "./synth";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

let session = new Session();
let engine: AudioEngine | null = null;
let mode: "live" | "scrub" | "replay" = "live";
let viewState: SynthState = session.state;
let replayStart = 0;
let demo: { start: number; idx: number; steps: ReturnType<typeof demoScript> } | null = null;
let tampered = false;
let badge = { ok: true, txt: "Chain intact", sub: "" };
let dirty = true, badgeDirty = true;
let lastBadge = 0;

const kernel = mountKernelBadge($("kfoot"), $("kchips"));
kernelHook.call = (fn) => kernel.lit(fn);

const short = (h: string) => (h ? h.slice(0, 10) + "..." + h.slice(-6) : "(empty)");
const msg = (t = "") => { $("msg").textContent = t; };
const caption = (t: string) => { $("caption").textContent = t; };

// ---------- audio unlock (first gesture) ----------
async function ensureAudio(): Promise<boolean> {
  if (!engine) {
    try { engine = new AudioEngine(); } catch { caption("This browser has no WebAudio. Visuals only."); return false; }
  }
  try { await engine.unlock(); } catch { /* stays silent */ }
  engine.apply(session.state);
  return engine.running;
}
// sound state: the pill shows it. userMuted stops other taps from turning sound back on.
let userMuted = false;
function soundUi() {
  const on = !!engine?.running && !userMuted;
  $("wakeTxt").textContent = on ? "Sound on" : userMuted ? "Sound off. Tap to turn on" : "Tap to wake the ghosts";
  $("wakeIcon").textContent = on ? "\u{1F50A}" : "\u{1F507}";
  $("wakeBtn").setAttribute("aria-pressed", String(on)); $("wakeBtn").classList.toggle("on", on);
  // The big ghost is the hero until the first tap or demo. While the silent demo runs it shrinks to a small chip so the pad stays visible.
  $("wakeHero").hidden = on || userMuted;
  $("wakeHero").classList.toggle("mini", !!demo);
}
// touchend and click count as user gestures on iOS Safari; pointerdown does not always
const gesture = (e: Event) => {
  if (userMuted || (e.target as Element | null)?.closest?.("#wakeBtn, #wakeHero")) return; // the pill has its own handler
  void ensureAudio().then(soundUi);
};
for (const ev of ["pointerdown", "touchend", "click", "keydown"]) addEventListener(ev, gesture, { capture: true });

// ---------- session wiring ----------
function bind(s: Session) {
  session = s;
  s.store.subscribe((st) => {
    if (mode === "live") { viewState = st; engine?.apply(st); }
    dirty = badgeDirty = true;
  });
  viewState = s.state; engine?.apply(s.state); dirty = badgeDirty = true;
}
bind(session);

function goLive() {
  if (mode === "live") return;
  mode = "live"; viewState = session.state; engine?.apply(viewState); $("sliderVal").textContent = "live"; dirty = true;
}

// throttled param sends: leading + trailing at 60 ms
const lastSent = new Map<string, number>(), pending = new Map<string, number>();
function sendParam(id: ParamId, v: number) {
  goLive();
  const now = performance.now(), last = lastSent.get(id) ?? -1e9;
  if (now - last >= 60) { lastSent.set(id, now); session.param(id, v); return; }
  if (!pending.has(id)) setTimeout(() => { const p = pending.get(id)!; pending.delete(id); lastSent.set(id, performance.now()); session.param(id, p); }, 60);
  pending.set(id, v);
}

// ---------- knobs ----------
const GROUPS: [string, [ParamId, string][]][] = [
  ["Oscillators", [["wave1", "Wave 1"], ["wave2", "Wave 2"], ["detune", "Detune"]]],
  ["Filter", [["cutoff", "Cutoff"], ["reso", "Resonance"]]],
  ["Envelope", [["attack", "Attack"], ["decay", "Decay"], ["sustain", "Sustain"], ["release", "Release"]]],
  ["Delay", [["delayTime", "Time"], ["delayFb", "Feedback"], ["delayMix", "Mix"]]],
];
const sliders = new Map<ParamId, { input: HTMLInputElement; out: HTMLOutputElement }>();
for (const [title, ps] of GROUPS) {
  const g = document.createElement("div"); g.className = "group";
  g.innerHTML = `<h2>${title}</h2>`;
  for (const [id, label] of ps) {
    const row = document.createElement("div"); row.className = "row";
    row.innerHTML = `<label for="k-${id}">${label}</label><input id="k-${id}" type="range" min="0" max="1" step="0.01" aria-label="${label}"><output for="k-${id}"></output>`;
    const input = row.querySelector("input")!, out = row.querySelector("output")!;
    input.addEventListener("input", () => sendParam(id, +input.value));
    sliders.set(id, { input, out });
    g.append(row);
  }
  $("knobs").append(g);
}
const vol = $<HTMLInputElement>("volume");
vol.addEventListener("input", () => sendParam("volume", +vol.value));

// ---------- presets ----------
const presetBox = $("presets");
for (const name of PRESET_NAMES) {
  const b = document.createElement("button"); b.textContent = name; b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => { goLive(); session.preset(name); caption(`Preset: ${name}`); });
  presetBox.append(b);
}

// ---------- pad ----------
const pad = $("pad"), orb = $("orb");
let padHeld = false, lastPad = 0;
const padXY = (e: PointerEvent) => {
  const r = pad.getBoundingClientRect();
  return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))] as const;
};
pad.addEventListener("pointerdown", (e) => {
  goLive(); padHeld = true; pad.setPointerCapture(e.pointerId);
  const [x, y] = padXY(e); session.pad(x, y, true); lastPad = performance.now();
});
pad.addEventListener("pointermove", (e) => {
  if (!padHeld) return;
  const now = performance.now(); if (now - lastPad < 40) return;
  lastPad = now; const [x, y] = padXY(e); session.pad(x, y, true);
});
const padUp = (e: PointerEvent) => {
  if (!padHeld) return; padHeld = false;
  const [x, y] = padXY(e); session.pad(x, y, false);
};
pad.addEventListener("pointerup", padUp); pad.addEventListener("pointercancel", padUp);
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] };
pad.addEventListener("keydown", (e) => {
  const d = ARROWS[e.key]; if (!d) return;
  e.preventDefault(); goLive();
  const p = session.state.pad, c = (v: number) => Math.min(1, Math.max(0, v));
  session.pad(c(p.x + d[0]), c(p.y + d[1]), true);
});
pad.addEventListener("keyup", (e) => { if (ARROWS[e.key]) { const p = session.state.pad; session.pad(p.x, p.y, false); } });

// ---------- keys ----------
const keysEl = $("keys");
const BLACK = new Set([1, 3, 6, 8, 10]);
const keyEls = new Map<number, HTMLElement>();
// Phone (<=900 px): 9 white keys from A3, so every white key is >= 40 px wide at 390 px and black keys are 40 px wide.
// Desktop: two octaves from C3. shortcut: notes outside the shown range still sound, they just have no key to light.
const narrowMQ = matchMedia("(max-width:900px)");
function buildKeys() {
  keysEl.textContent = ""; keyEls.clear();
  const narrow = narrowMQ.matches, lo = narrow ? 57 : 48, hi = narrow ? 72 : 72;
  let whites = 0; for (let n = lo; n < hi; n++) if (!BLACK.has(n % 12)) whites++;
  let w = 0;
  for (let n = lo; n < hi; n++) {
    const black = BLACK.has(n % 12);
    const b = document.createElement("button"); b.className = "key" + (black ? " black" : ""); b.tabIndex = -1;
    b.setAttribute("aria-label", `Note ${n}`); keyEls.set(n, b);
    if (black) {
      b.style.position = "absolute"; b.style.top = "0";
      if (narrow) { b.style.width = "40px"; b.style.left = `calc(${(w / whites) * 100}% - 20px)`; }
      else { b.style.width = "4.4%"; b.style.left = `calc(${(w / whites) * 100}% - 2.2%)`; }
    } else w++;
    const on = (e: PointerEvent) => { e.preventDefault(); goLive(); session.noteOn(n); b.setPointerCapture(e.pointerId); };
    const off = () => { session.noteOff(n); };
    b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off);
    keysEl.append(b);
  }
  dirty = true;
}
buildKeys();
narrowMQ.addEventListener("change", buildKeys);
const held = new Set<string>();
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = keyNote(e.key); if (n === undefined || held.has(e.key)) return;
  held.add(e.key); goLive(); session.noteOn(n);
});
addEventListener("keyup", (e) => {
  if (!held.delete(e.key)) return;
  const n = keyNote(e.key); if (n !== undefined) session.noteOff(n);
});
addEventListener("blur", () => { for (const k of held) { const n = keyNote(k); if (n !== undefined) session.noteOff(n); } held.clear(); });

// ---------- timeline, replay ----------
const slider = $<HTMLInputElement>("slider");
slider.addEventListener("input", () => {
  mode = "scrub"; demo = null;
  const log = session.store.log(), seq = +slider.value;
  viewState = stateAtSeq(log, seq); engine?.apply(viewState, true);
  $("sliderVal").textContent = `event ${seq + 1} of ${log.length}`; dirty = true;
});
$("live").addEventListener("click", goLive);
$("replay").addEventListener("click", () => {
  void ensureAudio();
  demo = null; mode = "replay"; replayStart = performance.now();
  caption("Replaying the session through the audio, from the log."); msg();
});
function replayTick() {
  const log = session.store.log(), last = log.length ? log[log.length - 1].ts : 0;
  const t = performance.now() - replayStart;
  viewState = stateAtTs(log, t); engine?.apply(viewState);
  const seq = log.filter((e) => e.ts <= t).length;
  slider.value = String(Math.max(0, seq - 1)); $("sliderVal").textContent = `replay ${seq}/${log.length}`; dirty = true;
  if (t > last + 800) { goLive(); caption("Replay finished."); }
}

// ---------- demo ----------
function startDemo(sound: boolean) {
  session = new Session(); bind(session);
  demo = { start: performance.now(), idx: 0, steps: demoScript() };
  soundUi();
  caption(sound ? "Demo: 30 seconds of ghost music, played from scripted events." : "Silent preview. Tap the ghost to hear it.");
}
function demoTick() {
  if (!demo) return;
  const t = performance.now() - demo.start;
  while (demo.idx < demo.steps.length && demo.steps[demo.idx].t <= t) { const s = demo.steps[demo.idx++]; session.send(s.type, s.payload, s.t); }
  if (t > DEMO_MS + 600) { demo = null; engine?.fadeOut(); soundUi(); caption("Demo done. Scrub the session or press Replay."); }
}
$("demo").addEventListener("click", () => { void ensureAudio().then((ok) => startDemo(ok)); });

// ---------- wake pill (never blocks the app; the silent demo starts at once) ----------
const isDemoUrl = new URLSearchParams(location.search).get("demo") === "synth";
let demoWithSound = false, tuneDone = false;
const TUNE_LEAD = 2600; // ms: the wake tune plays first, then the sound demo starts
/** Plays tuneFor(preset) as real noteOn/noteOff events, so it is logged and replayable. */
function playTune() {
  const s = session; // a demo restart swaps the session: then the old tune stops
  for (const n of tuneFor(s.state.preset)) {
    setTimeout(() => { if (session === s) { goLive(); s.noteOn(n.note); } }, n.t);
    setTimeout(() => { s.noteOff(n.note); }, n.t + n.dur);
  }
}
$("wakeHero").addEventListener("pointerdown", (e) => e.stopPropagation()); // do not play the pad underneath
$("wakeHero").addEventListener("click", () => $("wakeBtn").click());
$("wakeBtn").addEventListener("click", async () => {
  if (engine?.running && !userMuted) { userMuted = true; await engine.mute(); soundUi(); return; }
  userMuted = false; const ok = await ensureAudio(); soundUi();
  if (!ok) return;
  const first = !tuneDone; tuneDone = true;
  if (first && (!demo || isDemoUrl)) playTune(); // first wake tap: a short tune that fits the active preset
  if (isDemoUrl && !demoWithSound) { demoWithSound = true; setTimeout(() => startDemo(true), first ? TUNE_LEAD : 0); }
});
if (isDemoUrl) startDemo(false);
soundUi();

// ---------- export / import / tamper ----------
$("export").addEventListener("click", () => {
  const log = session.store.log();
  const url = URL.createObjectURL(new Blob([exportPreset(log)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "halloween-soundscape.preset.json" });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  msg(`Exported ${log.length} events. Head ${short(session.store.head())}`);
});
$<HTMLInputElement>("import").addEventListener("change", async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
  const r = importPreset(await f.text());
  (e.target as HTMLInputElement).value = "";
  if (!r.ok) { badge = { ok: false, txt: "Tampered or invalid: refused", sub: r.reason }; msg("Import refused: " + r.reason); renderBadge(); return; }
  demo = null; tampered = false; goLive(); bind(new Session(r.log));
  badge = { ok: true, txt: "Imported: chain intact", sub: `head ${short(r.head)}` }; msg(`Loaded ${r.log.length} events. Press Replay session to hear it.`);
  badgeDirty = false; renderBadge(); dirty = true;
});
$("tamper").addEventListener("click", () => {
  tampered = !tampered; badgeDirty = true; lastBadge = 0; kernel.lit("verify");
  msg(tampered ? "One event was changed in a copy. The chain now fails." : "Restored.");
});
function currentLog(): unknown {
  const log = session.store.log();
  if (!tampered || log.length === 0) return log;
  const i = Math.floor(log.length / 2);
  return log.map((e, k) => (k === i ? { ...e, payload: { ...e.payload, value: 0.99, x: 0.99, note: 60 } } : e));
}
function refreshBadge() {
  const v = verify(currentLog() as Log);
  kernel.lit("verify"); // a real kernel call, every refresh
  badge = v.ok ? { ok: true, txt: "Chain intact", sub: tampered ? "" : "every event links to the one before" }
    : { ok: false, txt: "TAMPERED", sub: `chain breaks at event ${v.index + 1}: ${v.reason}` };
  renderBadge();
}
function renderBadge() {
  $("badge").className = "badge " + (badge.ok ? "ok" : "bad");
  $("badgeTxt").textContent = badge.txt; $("badgeSub").textContent = badge.sub;
}

// ---------- render ----------
function render() {
  const s = viewState, log = session.store.log();
  for (const [id, { input, out }] of sliders) {
    if (document.activeElement !== input || mode !== "live") input.value = String(s.params[id]);
    out.textContent = id === "wave1" || id === "wave2" ? waveName(s.params[id]) : s.params[id].toFixed(2);
  }
  if (document.activeElement !== vol || mode !== "live") vol.value = String(s.params.volume);
  [...presetBox.children].forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === s.preset)));
  for (const [n, el] of keyEls) el.classList.toggle("on", s.notes.includes(n));
  if (!demo || s.pad.down || reduced) { orb.style.left = s.pad.x * 100 + "%"; orb.style.top = s.pad.y * 100 + "%"; } // the demo ghost cursor moves the orb in frame()
  pad.classList.toggle("down", s.pad.down);
  $("padState").textContent = `x ${s.pad.x.toFixed(2)}  y ${s.pad.y.toFixed(2)}`;
  kernel.footer(log);
  $("head").textContent = short(session.store.head()); $("count").textContent = `${log.length} events`;
  slider.max = String(Math.max(0, log.length - 1));
  if (mode === "live") slider.value = slider.max;
  const tail = log.slice(-18); // chain strip: the newest event pops in; same colours as the notes and presets
  chainEl.innerHTML = tail.map((e, i) => `<i class="ev t-${e.type}${i === tail.length - 1 ? " new" : ""}" title="${e.type} #${e.seq + 1}"></i>`).join("");
  const prov = provenance(log);
  $("prov").innerHTML = prov.length ? prov.slice(-6).map((p) => `<li><b>${p.name}</b> at event ${p.seq + 1}, ${(p.ts / 1000).toFixed(1)} s</li>`).join("") : "<li>No preset chosen yet.</li>";
}

// ---------- visuals ----------
// The scene (moon, gravestones, ghosts, bats) is drawn in canvas. Events from the log drive it, so it moves with sound OFF.
const cv = $<HTMLCanvasElement>("fx"), cx = cv.getContext("2d")!;
interface P { x: number; y: number; vx: number; vy: number; life: number; hue: number }
const parts: P[] = [];
const ripples: { x: number; y: number; life: number; hue: number }[] = [];
let trail: { x: number; y: number; t: number }[] = [];
let level = 0, bands = [0, 0, 0, 0], flash = 0, ghostBoost = 0, seenLen = 0;
const noteX = (n: number) => Math.min(1, Math.max(0, (n - 36) / 48));
const chainEl = $("chain");

/** React to events as they land in the log: key glow, ripples, bursts, preset flash, chain strip. */
function reactEvents(w: number, h: number) {
  const log = session.store.log();
  if (log.length < seenLen) seenLen = 0;
  if (log.length - seenLen > 60) seenLen = log.length - 8; // an import or a big jump: do not replay the bursts
  for (; seenLen < log.length; seenLen++) {
    const e = log[seenLen];
    if (e.type === "noteOn") {
      const n = Number(e.payload.note), x = noteX(n) * w, hue = BLACK.has(n % 12) ? 270 : 170;
      ripples.push({ x, y: h * 0.86, life: 1, hue });
      for (let k = 0; k < 9 && parts.length < 260; k++) parts.push({ x: x + (Math.random() - 0.5) * 24, y: h * 0.84, vx: (Math.random() - 0.5) * 1.6, vy: -0.8 - Math.random() * 2, life: 1, hue: hue + Math.random() * 30 });
      ghostBoost = 1;
      const el = keyEls.get(n); if (el) { el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); }
    } else if (e.type === "preset") {
      flash = 1;
      for (let k = 0; k < 40 && parts.length < 260; k++) parts.push({ x: Math.random() * w, y: h * (0.3 + Math.random() * 0.6), vx: (Math.random() - 0.5) * 2.4, vy: -0.5 - Math.random() * 1.5, life: 1, hue: 150 + Math.random() * 150 });
    } else if (e.type === "param") ghostBoost = Math.max(ghostBoost, 0.4);
  }
}

function drawGhost(x: number, y: number, s: number, a: number, glow: number) {
  cx.save(); cx.translate(x, y); cx.scale(s, s); cx.globalAlpha = a;
  cx.shadowColor = "#a070ff"; cx.shadowBlur = 14 + glow * 22; cx.fillStyle = "#e8e6ff";
  cx.beginPath(); cx.moveTo(-14, 12); cx.lineTo(-14, -4); cx.arc(0, -4, 14, Math.PI, 0); cx.lineTo(14, 12);
  cx.quadraticCurveTo(10.5, 18, 7, 12); cx.quadraticCurveTo(3.5, 6, 0, 12); cx.quadraticCurveTo(-3.5, 18, -7, 12); cx.quadraticCurveTo(-10.5, 6, -14, 12);
  cx.closePath(); cx.fill(); cx.shadowBlur = 0; cx.fillStyle = "#1a1038";
  cx.beginPath(); cx.ellipse(-5, -4, 2.2, 3, 0, 0, 6.3); cx.ellipse(5, -4, 2.2, 3, 0, 0, 6.3); cx.fill();
  cx.beginPath(); cx.ellipse(0, 3, 2, 2.6, 0, 0, 6.3); cx.fill(); cx.restore();
}
function drawBat(x: number, y: number, s: number, flap: number) {
  cx.save(); cx.translate(x, y); cx.scale(s, s); cx.fillStyle = "#07040f"; cx.strokeStyle = "#6a4bd0"; cx.lineWidth = 0.8;
  const up = -10 * flap;
  cx.beginPath(); cx.moveTo(0, 0);
  cx.quadraticCurveTo(-8, up - 8, -18, up + 2); cx.quadraticCurveTo(-12, 2, -9, 5); cx.quadraticCurveTo(-5, 1, 0, 5);
  cx.quadraticCurveTo(5, 1, 9, 5); cx.quadraticCurveTo(12, 2, 18, up + 2); cx.quadraticCurveTo(8, up - 8, 0, 0);
  cx.closePath(); cx.fill(); cx.stroke(); cx.restore();
}
function drawStone(x: number, base: number, w: number, hgt: number, cross: boolean) {
  cx.fillStyle = "#0a0816"; cx.strokeStyle = "#2f2860"; cx.lineWidth = 1;
  cx.beginPath();
  if (cross) { const a = w * 0.18; cx.rect(x - a, base - hgt, a * 2, hgt); cx.rect(x - w * 0.5, base - hgt * 0.72, w, a * 1.6); }
  else { cx.moveTo(x - w / 2, base); cx.lineTo(x - w / 2, base - hgt + w / 2); cx.arc(x, base - hgt + w / 2, w / 2, Math.PI, 0); cx.lineTo(x + w / 2, base); cx.closePath(); }
  cx.fill(); cx.stroke();
}

let running = true, lastMeter = -1;
const meter = $("meterBar");
function frame(t: number) {
  if (document.hidden) { running = false; return; } // paused while the tab is hidden; visibilitychange restarts it
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (mode === "replay") replayTick();
  demoTick();
  reactEvents(w, h);
  if (engine?.running) { const l = engine.levels(); level += (Math.min(1, l.rms * 3) - level) * 0.3; bands = l.bands; }
  else { // sound off: levels come from the events and the state, so the scene still moves
    const s = viewState, want = Math.min(1, s.notes.length * 0.35 + (s.pad.down ? 0.5 : 0) + ghostBoost * 0.3);
    level += (want - level) * 0.15; bands = [want, want * 0.8, want * 0.5, want * 0.3];
  }
  flash *= 0.94; ghostBoost *= 0.95;
  const lv = engine?.running && !userMuted ? level : 0;
  if (lv !== lastMeter) { lastMeter = lv; meter.style.transform = `scaleX(${lv.toFixed(2)})`; }
  const T = reduced ? 4000 : t; // reduced motion: the same scene, held still
  cx.clearRect(0, 0, w, h);
  const g = cx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#0a0620"); g.addColorStop(1, "#06141a"); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
  // moon
  const mr = Math.max(18, Math.min(h * 0.11, 34)), mx = w * 0.86, my = h * 0.2 + Math.sin(T / 3000) * 2;
  cx.save(); cx.shadowColor = "#f3ecc8"; cx.shadowBlur = 30 + flash * 30; cx.fillStyle = "#f3ecc8"; cx.globalAlpha = 0.85;
  cx.beginPath(); cx.arc(mx, my, mr, 0, 6.3); cx.fill(); cx.restore();
  cx.fillStyle = "#b9b08a55"; for (const [dx, dy, r] of [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.16], [-0.1, 0.35, 0.12]]) { cx.beginPath(); cx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, 6.3); cx.fill(); }
  // fog: drifting soft blobs, brighter with sound and preset flashes
  for (let i = 0; i < 5; i++) {
    const ph = T / 9000 + i * 1.7;
    const fx = w * (0.5 + 0.45 * Math.sin(ph)), fy = h * (0.55 + 0.3 * Math.cos(ph * 0.8 + i)), r = Math.max(w, h) * (0.3 + 0.05 * i);
    const rg = cx.createRadialGradient(fx, fy, 0, fx, fy, r);
    rg.addColorStop(0, `hsla(${i % 2 ? 265 : 170},80%,60%,${0.08 + level * 0.14 + flash * 0.12})`); rg.addColorStop(1, "transparent");
    cx.fillStyle = rg; cx.fillRect(0, 0, w, h);
  }
  // gravestones along the bottom
  [[0.07, 0.2, 26, false], [0.22, 0.28, 22, true], [0.41, 0.17, 24, false], [0.6, 0.25, 20, true], [0.77, 0.19, 26, false], [0.93, 0.26, 22, false]]
    .forEach(([fx, fh, sw, cr]) => drawStone(w * (fx as number), h + 2, sw as number, h * (fh as number), cr as boolean));
  // spectrum ghost bars from the bottom
  const bw = w / 4;
  bands.forEach((b, i) => {
    const bh = b * h * 0.7, bg = cx.createLinearGradient(0, h, 0, h - bh);
    bg.addColorStop(0, `hsla(${i % 2 ? 270 : 170},90%,65%,0.35)`); bg.addColorStop(1, "transparent");
    cx.fillStyle = bg; cx.fillRect(i * bw, h - bh, bw, bh);
  });
  // ghosts float and brighten on every note
  for (let i = 0; i < 3; i++) {
    const gx = w * (0.18 + i * 0.3) + Math.sin(T / 1800 + i * 2) * 14, gy = h * (0.38 + 0.08 * i) + Math.sin(T / 1100 + i) * 9;
    drawGhost(gx, gy, 0.9 + i * 0.12 + ghostBoost * 0.15, 0.2 + level * 0.3 + ghostBoost * 0.3, ghostBoost);
  }
  // bats cross the sky
  for (let i = 0; i < 3; i++) {
    const bx = (((T / (7000 + i * 1800)) + i * 0.37) % 1.3 - 0.15) * w, by = h * (0.12 + 0.1 * i) + Math.sin(T / 500 + i) * 8;
    drawBat(bx, by, 0.9 + i * 0.1, reduced ? 0.4 : Math.sin(T / 90 + i * 2));
  }
  // ripples where notes started
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i]; r.life -= 0.02;
    if (r.life <= 0) { ripples.splice(i, 1); continue; }
    cx.strokeStyle = `hsla(${r.hue},90%,70%,${r.life * 0.7})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(r.x, r.y, (1 - r.life) * 60 + 4, 0, 6.3); cx.stroke();
  }
  // pad trail: real pad events while the pad is down; in the silent demo a ghost cursor draws the path before 18 s
  const s = viewState;
  const ghostCursor = !!demo && !s.pad.down && !reduced;
  let ox = s.pad.x * w, oy = s.pad.y * h;
  if (ghostCursor) { const dt = performance.now() - demo!.start; ox = w * (0.5 + 0.38 * Math.sin(dt / 2300)); oy = h * (0.5 + 0.3 * Math.sin(dt / 1700 + 1)); orb.style.left = (ox / w) * 100 + "%"; orb.style.top = (oy / h) * 100 + "%"; }
  if (s.pad.down || ghostCursor) { const l = trail[trail.length - 1]; if (!l || Math.hypot(l.x - ox, l.y - oy) > 1.5) trail.push({ x: ox, y: oy, t }); }
  trail = trail.filter((p) => t - p.t < (reduced ? 1e9 : 1600)).slice(-90);
  if (trail.length > 1) {
    cx.lineCap = "round";
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i], k = reduced ? i / trail.length : 1 - (t - b.t) / 1600;
      cx.strokeStyle = `hsla(${170 + 100 * (i / trail.length)},95%,70%,${Math.max(0, k) * 0.85})`; cx.lineWidth = 1 + 5 * Math.max(0, k);
      cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke();
    }
  }
  // wisps: from the orb while the pad is held, else from the floor; more when notes land
  if (!reduced && level > 0.02) for (let i = 0; i < Math.ceil(level * 4) && parts.length < 260; i++)
    parts.push({ x: s.pad.down ? ox : Math.random() * w, y: s.pad.down ? oy : h, vx: (Math.random() - 0.5) * 0.8, vy: -0.4 - Math.random() * 1.2 - level, life: 1, hue: 160 + Math.random() * 120 });
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.x += p.vx + Math.sin(t / 400 + i) * 0.3; p.y += p.vy; p.life -= 0.012;
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    cx.fillStyle = `hsla(${p.hue},90%,70%,${p.life * 0.7})`; cx.beginPath(); cx.arc(p.x, p.y, 1.5 + p.life * 2.5, 0, 6.3); cx.fill();
  }
  if (reduced) { const rg = cx.createRadialGradient(ox, oy, 0, ox, oy, 40 + level * 80); rg.addColorStop(0, "#54f0d055"); rg.addColorStop(1, "transparent"); cx.fillStyle = rg; cx.fillRect(0, 0, w, h); }
  if (flash > 0.02) { cx.fillStyle = `rgba(160,112,255,${flash * 0.18})`; cx.fillRect(0, 0, w, h); }
  if (dirty) { dirty = false; render(); }
  if (badgeDirty && performance.now() - lastBadge > 600) { badgeDirty = false; lastBadge = performance.now(); refreshBadge(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- no stuck notes: fade out when the tab is hidden, pause the demo clock ----------
let hiddenAt = 0, resumeAudio = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    hiddenAt = performance.now();
    for (const k of held) { const n = keyNote(k); if (n !== undefined) session.noteOff(n); } held.clear();
    if (padHeld) { padHeld = false; const p = session.state.pad; session.pad(p.x, p.y, false); }
    resumeAudio = !!engine?.running && !userMuted;
    if (resumeAudio) void engine!.mute();
  } else {
    if (demo && hiddenAt) demo.start += performance.now() - hiddenAt; // the demo waits while hidden
    if (!running) { running = true; requestAnimationFrame(frame); }
    if (resumeAudio) void ensureAudio().then(soundUi);
  }
});

// test hook for screenshots: ?demo=synth&at=15000 jumps the silent demo to 15 s
const at = Number(new URLSearchParams(location.search).get("at"));
if (at > 0) (demo as { start: number } | null)!.start -= at;
