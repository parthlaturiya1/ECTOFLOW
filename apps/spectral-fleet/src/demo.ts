import type { Engine, Device } from "./engine";

export type Step =
  | { t: number; kind: "act"; device: Device; type: string; payload: { [k: string]: number | string }; caption?: string }
  | { t: number; kind: "blackout" | "reconnect" | "tamper" | "restore"; caption: string };

export const DEMO_MS = 40_000;

const spawn = (t: number, id: string, x: number, y: number): Step => ({ t, kind: "act", device: "hq", type: "spawn", payload: { id, x, y, state: "idle" } });
const move = (t: number, device: Device, id: string, x: number, y: number, state = "enroute", caption?: string): Step => ({
  t, kind: "act", device, type: "move", payload: { id, x, y }, caption,
});
const block = (t: number, device: Device, x: number, y: number, caption?: string): Step => ({ t, kind: "act", device, type: "block", payload: { x, y }, caption });

/** The 40 s scripted incident. Times are scenario ms. Sorted by t. */
export const DEMO_SCRIPT: readonly Step[] = [
  spawn(500, "amb-1", 3, 2), spawn(800, "drn-1", 8, 1), spawn(1100, "tri-1", 6, 6), spawn(1400, "rsc-1", 11, 4), spawn(1700, "amb-2", 12, 7 - 1),
  block(2500, "hq", 6, 3, "HQ closes the old bridge road."), block(2800, "hq", 6, 4), block(3100, "hq", 6, 5),
  move(5000, "hq", "amb-1", 4, 2, "enroute", "Both devices online: one shared chain."),
  move(7000, "hq", "tri-1", 7, 6), move(9000, "hq", "drn-1", 9, 2),
  { t: 12000, kind: "blackout", caption: "NO SIGNAL. BLACKOUT. HQ and Field stop talking. Each keeps its own chain." },
  block(14500, "field", 8, 4, "Field: the second bridge collapses. HQ cannot know."),
  move(16000, "hq", "drn-1", 8, 4, "enroute", "HQ sends the drone over that bridge."),
  move(17500, "hq", "tri-1", 10, 6, "enroute", "HQ sends triage to a corner."),
  move(18500, "field", "rsc-1", 10, 6, "enroute", "Field sends rescue to the same corner."),
  move(20500, "field", "amb-2", 13, 6), move(22000, "hq", "amb-1", 3, 1),
  { t: 26000, kind: "reconnect", caption: "RECONNECT. reconcile() merges both chains. Bad orders become dropped orders." },
  { t: 31000, kind: "tamper", caption: "An attacker edits one old event..." },
  { t: 34500, kind: "restore", caption: "Restore it. The chain is green again." },
];

export function applyStep(e: Engine, s: Step): void {
  if (s.kind === "act") e.act(s.device, s.t, s.type, s.payload);
  else if (s.kind === "blackout") e.setBlackout(true);
  else if (s.kind === "reconnect") e.setBlackout(false);
  else if (s.kind === "tamper") e.tamper("hq");
  else e.restore();
}
