import { verify } from "./log";
import type { ChainedEvent, Log } from "./types";

export type ParseResult = { ok: true; log: Log } | { ok: false; index: number; reason: string };

/**
 * The trust boundary for uploaded logs and presets. Takes JSON text or an already parsed value.
 * Never throws. Returns only the known fields of each event, and only if the whole chain verifies.
 */
export function parseLog(input: unknown, expectedHead?: string): ParseResult {
  let data = input;
  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch {
      return { ok: false, index: 0, reason: "not JSON" };
    }
  }
  const v = verify(data, expectedHead);
  if (!v.ok) return v;
  const log = (data as ChainedEvent[]).map((e): ChainedEvent => {
    const c = { ts: e.ts, device: e.device, type: e.type, payload: e.payload, seq: e.seq, id: e.id, prev: e.prev, hash: e.hash };
    return e.nonce === undefined ? c : { ...c, nonce: e.nonce };
  });
  return { ok: true, log };
}

/** JSON text of a log. parseLog(serialize(log)) gives the same log back. */
export const serialize = (log: Log): string => JSON.stringify(log);
