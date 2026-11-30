import type { EventBody, GridState, Log } from "./types";

export function createState(width: number, height: number): GridState {
  return { width, height, entities: {} };
}

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);

function inside(s: GridState, x: unknown, y: unknown): boolean {
  return isInt(x) && isInt(y) && x >= 0 && y >= 0 && x < s.width && y < s.height;
}

/** Returns a new state. Invalid events change nothing, so replay never throws. */
export function apply(s: GridState, e: EventBody): GridState {
  const p = e.payload;
  const id = p.id;
  if (typeof id !== "string") return s;
  const cur = Object.hasOwn(s.entities, id) ? s.entities[id] : undefined;
  const next = (en: GridState["entities"]): GridState => ({ ...s, entities: en });
  switch (e.type) {
    case "spawn": {
      if (cur || !inside(s, p.x, p.y)) return s;
      const state = typeof p.state === "string" ? p.state : "idle";
      return next({ ...s.entities, [id]: { id, x: p.x as number, y: p.y as number, state } });
    }
    case "move":
      if (!cur || !inside(s, p.x, p.y)) return s;
      return next({ ...s.entities, [id]: { ...cur, x: p.x as number, y: p.y as number } });
    case "setState":
      if (!cur || typeof p.state !== "string") return s;
      return next({ ...s.entities, [id]: { ...cur, state: p.state } });
    case "remove": {
      if (!cur) return s;
      const rest = { ...s.entities };
      delete rest[id];
      return next(rest);
    }
    default:
      return s;
  }
}

export function replay(log: Log, width: number, height: number): GridState {
  return log.reduce<GridState>(apply, createState(width, height));
}
