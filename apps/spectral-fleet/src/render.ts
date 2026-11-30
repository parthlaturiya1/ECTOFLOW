import { H, HOSPITALS, W, cellKey, type FleetState } from "./fleet";

export interface Frame {
  state: FleetState;
  other: FleetState | null; // the other device's state while blackout: drawn as dashed ghosts
  device: "hq" | "field";
  blackout: boolean;
  selected: string | null;
  t: number; // seconds, animation clock
  reduced: boolean;
}

const GLYPH: Record<string, string> = { amb: "🚑", drn: "🛸", tri: "✚", rsc: "🚒" };
const COLOR: Record<string, string> = { amb: "#ff6b6b", drn: "#a78bfa", tri: "#5cffb0", rsc: "#ffb347" };
const kind = (id: string) => id.slice(0, 3);

// Vehicle tween: each move eases from the old square to the new one in TWEEN seconds.
const TWEEN = 0.25;
const pos = new Map<string, { x: number; y: number; fx: number; fy: number; tx: number; ty: number; t0: number; trail: { x: number; y: number }[] }>();
const fogSeed = [0.1, 0.35, 0.6, 0.85].map((a, i) => ({ a, s: 0.6 + i * 0.25 }));

export function draw(ctx: CanvasRenderingContext2D, w: number, h: number, f: Frame): void {
  const c = w / W;
  ctx.clearRect(0, 0, w, h);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#0c0818"); bg.addColorStop(1, "#050309");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

  // blocks and streets
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    ctx.fillStyle = (x + y) % 2 ? "#0e0a1c" : "#0b0817";
    ctx.fillRect(x * c + 1, y * c + 1, c - 2, c - 2);
  }
  ctx.strokeStyle = "#2b1f55"; ctx.lineWidth = 1;
  ctx.shadowColor = "#6d3df2"; ctx.shadowBlur = 6;
  ctx.beginPath();
  for (let x = 0; x <= W; x++) { ctx.moveTo(x * c, 0); ctx.lineTo(x * c, h); }
  for (let y = 0; y <= H; y++) { ctx.moveTo(0, y * c); ctx.lineTo(w, y * c); }
  ctx.stroke(); ctx.shadowBlur = 0;

  // sector labels on the grid edges: letters along the top, numbers down the left (A1 is top-left)
  ctx.font = `600 ${Math.max(12, c * 0.3)}px system-ui`; ctx.fillStyle = "#b3afdc"; ctx.globalAlpha = 0.75; ctx.textAlign = "left"; ctx.textBaseline = "top";
  for (let x = 0; x < W; x++) ctx.fillText(String.fromCharCode(65 + x), x * c + 3, 1);
  ctx.textBaseline = "bottom";
  for (let y = 0; y < H; y++) ctx.fillText(String(y + 1), 3, (y + 1) * c - 1);
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.globalAlpha = 1;

  // tombstones for flavour (fixed, tiny)
  ctx.font = `${c * 0.4}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.globalAlpha = 0.35;
  for (const [x, y] of [[0, 0], [15, 0], [0, 8], [8, 8], [9, 4], [4, 5], [14, 3]]) ctx.fillText("🪦", (x + 0.5) * c, (y + 0.5) * c);
  ctx.globalAlpha = 1;

  // hospitals
  for (const hs of HOSPITALS) {
    const cx = (hs.x + 0.5) * c, cy = (hs.y + 0.5) * c, pulse = f.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(f.t * 2 + hs.x);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, c * (0.9 + pulse * 0.25));
    g.addColorStop(0, "#5cffb066"); g.addColorStop(1, "#5cffb000");
    ctx.fillStyle = g; ctx.fillRect(cx - c * 1.2, cy - c * 1.2, c * 2.4, c * 2.4);
    ctx.fillStyle = "#07261b"; ctx.strokeStyle = "#5cffb0"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(cx - c * 0.36, cy - c * 0.36, c * 0.72, c * 0.72, c * 0.12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#5cffb0"; ctx.fillRect(cx - c * 0.05, cy - c * 0.22, c * 0.1, c * 0.44); ctx.fillRect(cx - c * 0.22, cy - c * 0.05, c * 0.44, c * 0.1);
  }

  // blocked roads: hazard tape
  const drawBlocked = (s: FleetState, ghost: boolean) => {
    for (const k of Object.keys(s.blocked)) {
      if (ghost && f.state.blocked[k]) continue;
      const [x, y] = k.split(",").map(Number);
      ctx.save(); ctx.beginPath(); ctx.rect(x * c + 2, y * c + 2, c - 4, c - 4); ctx.clip();
      ctx.strokeStyle = ghost ? "#5ce1e6" : "#ff8a1f"; ctx.lineWidth = c * 0.14; ctx.globalAlpha = ghost ? 0.5 : 0.9;
      if (ghost) ctx.setLineDash([c * 0.12, c * 0.12]);
      for (let i = -c; i < c * 2; i += c * 0.34) { ctx.beginPath(); ctx.moveTo(x * c + i, y * c + c); ctx.lineTo(x * c + i + c, y * c); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = ghost ? "#5ce1e6" : "#ff4d00"; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 10;
      ctx.strokeRect(x * c + 2, y * c + 2, c - 4, c - 4); ctx.shadowBlur = 0; ctx.setLineDash([]);
    }
  };
  drawBlocked(f.state, false);
  if (f.other) drawBlocked(f.other, true);

  // ghosts of the other device's vehicle positions
  if (f.other) for (const e of Object.values(f.other.entities)) {
    const mine = f.state.entities[e.id];
    if (mine && mine.x === e.x && mine.y === e.y) continue;
    ctx.strokeStyle = f.device === "hq" ? "#5ce1e6" : "#ffb347"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc((e.x + 0.5) * c, (e.y + 0.5) * c, c * 0.36, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }

  // vehicles
  const ids = new Set(Object.keys(f.state.entities));
  for (const id of [...pos.keys()]) if (!ids.has(id)) pos.delete(id);
  for (const e of Object.values(f.state.entities)) {
    let p = pos.get(e.id);
    if (!p) { p = { x: e.x, y: e.y, fx: e.x, fy: e.y, tx: e.x, ty: e.y, t0: f.t, trail: [] }; pos.set(e.id, p); }
    if (p.tx !== e.x || p.ty !== e.y) { p.fx = p.x; p.fy = p.y; p.tx = e.x; p.ty = e.y; p.t0 = f.t; }
    const u = f.reduced ? 1 : Math.min(1, (f.t - p.t0) / TWEEN), k = 1 - (1 - u) * (1 - u); // ease-out
    p.x = p.fx + (p.tx - p.fx) * k; p.y = p.fy + (p.ty - p.fy) * k;
    if (!f.reduced && Math.hypot(e.x - p.x, e.y - p.y) > 0.05) { p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > 14) p.trail.shift(); }
    else if (p.trail.length) p.trail.shift();
    const col = COLOR[kind(e.id)] ?? "#fff";
    for (let i = 0; i < p.trail.length; i++) {
      ctx.fillStyle = col; ctx.globalAlpha = (i / p.trail.length) * 0.35;
      ctx.beginPath(); ctx.arc((p.trail[i].x + 0.5) * c, (p.trail[i].y + 0.5) * c, c * 0.12, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const cx = (p.x + 0.5) * c, cy = (p.y + 0.5) * c + (f.reduced ? 0 : Math.sin(f.t * 3 + e.x) * c * 0.03);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, c * 0.7);
    g.addColorStop(0, col + "99"); g.addColorStop(1, col + "00");
    ctx.fillStyle = g; ctx.fillRect(cx - c, cy - c, c * 2, c * 2);
    ctx.fillStyle = "#0a0714"; ctx.strokeStyle = col; ctx.lineWidth = e.id === f.selected ? 3 : 1.5;
    ctx.shadowColor = col; ctx.shadowBlur = e.id === f.selected ? 18 : 8;
    ctx.beginPath(); ctx.arc(cx, cy, c * 0.34, 0, 7); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.font = `${c * 0.36}px serif`; ctx.fillStyle = col; ctx.fillText(GLYPH[kind(e.id)] ?? "●", cx, cy + 1);
    ctx.font = `700 ${Math.max(12, c * 0.26)}px system-ui`; ctx.fillStyle = "#ece6d6"; ctx.shadowColor = "#000"; ctx.shadowBlur = 4; ctx.fillText(e.id, cx, cy + c * 0.52); ctx.shadowBlur = 0;
  }

  // fog, ghosts, vignette
  if (!f.reduced) {
    for (const o of fogSeed) {
      const fx = ((o.a + f.t * 0.01 * o.s) % 1.4 - 0.2) * w, fy = h * (0.25 + 0.5 * o.a);
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, w * 0.28);
      g.addColorStop(0, "#9b86ff14"); g.addColorStop(1, "#9b86ff00");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.font = `${c * 0.6}px serif`; ctx.globalAlpha = 0.5;
    ctx.fillText("👻", ((f.t * 0.03) % 1.2 - 0.1) * w, h * 0.12 + Math.sin(f.t) * c * 0.2);
    ctx.fillText("🦇", (1.1 - ((f.t * 0.05) % 1.2)) * w, h * 0.85 + Math.sin(f.t * 4) * c * 0.15);
    ctx.globalAlpha = 1;
  }
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
  v.addColorStop(0, "#0000"); v.addColorStop(1, f.blackout ? "#000000e6" : "#000000a0");
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  if (f.blackout && !f.reduced && Math.sin(f.t * 23) > 0.93) { ctx.fillStyle = "#00000066"; ctx.fillRect(0, 0, w, h); }
}

export function cellAt(x: number, y: number, w: number): { x: number; y: number } {
  const c = w / W;
  return { x: Math.floor(x / c), y: Math.floor(y / c) };
}
export { cellKey };
