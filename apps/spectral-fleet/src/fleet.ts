import { createGrid, gridReducer, type EventBody, type GridState, type Reducer } from "@ectoflow/core";

/** The map state: the core's example grid plus blocked road cells. Own reducer, core stays generic. */
export interface FleetState extends GridState {
  blocked: { [cell: string]: true };
}

export const W = 16;
export const H = 9;
export const HOSPITALS = [
  { id: "St. Mourn", x: 2, y: 1 },
  { id: "Mercy Crypt", x: 13, y: 7 },
] as const;

export const cellKey = (x: number, y: number) => `${x},${y}`;
export const createFleet = (): FleetState => ({ ...createGrid(W, H), blocked: {} });

/** Same state object back = event rejected (becomes a "dropped order" after a merge). */
export const fleetReducer: Reducer<FleetState> = (s, e: EventBody) => {
  const p = e.payload;
  if (e.type === "block" || e.type === "unblock") {
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y)) return s;
    const k = cellKey(p.x as number, p.y as number);
    if (e.type === "block") return s.blocked[k] ? s : { ...s, blocked: { ...s.blocked, [k]: true } };
    if (!s.blocked[k]) return s;
    const blocked = { ...s.blocked };
    delete blocked[k];
    return { ...s, blocked };
  }
  if (e.type === "move" || e.type === "spawn") {
    const k = cellKey(p.x as number, p.y as number);
    if (s.blocked[k]) return s; // road is closed
    if (Object.values(s.entities).some((v) => v.id !== p.id && v.x === p.x && v.y === p.y)) return s; // cell taken
  }
  const next = gridReducer(s, e);
  return next === s ? s : (next as FleetState);
};

export const vehicleKind = (id: string) =>
  id.startsWith("amb") ? "Ambulance" : id.startsWith("drn") ? "Supply drone" : id.startsWith("tri") ? "Triage unit" : id.startsWith("rsc") ? "Rescue crew" : "Hearse-medic";

/** Why fleetReducer refused an event, in plain words. Used by reconcile for the Dropped orders cards. */
export const explainFleet = (s: FleetState, e: EventBody): string => {
  const x = e.payload.x, y = e.payload.y;
  if (Number.isInteger(x) && Number.isInteger(y) && s.blocked[cellKey(x as number, y as number)]) return "road closed";
  if (e.type === "move" || e.type === "spawn") return "square taken";
  return "not allowed";
};
