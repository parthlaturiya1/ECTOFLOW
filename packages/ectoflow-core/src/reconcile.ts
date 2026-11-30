import { GENESIS, link, LogError, verify } from "./log";
import { replayWith } from "./replay";
import type { ChainedEvent, EventBody, Log, Reducer } from "./types";

export interface ReconcileOptions<S> {
  reducer: Reducer<S>;
  initial: S;
  /** Optional. Return false to reject an event. Default: the reducer rejects by returning the same state. */
  accept?: (state: S, event: EventBody) => boolean;
}

/**
 * Merge two logs from two devices.
 * Order: earlier ts first, then device id, then the writer's own order (seq in its source log), then event id.
 * Equal bodies (same ts, device, type, payload, nonce) have one id and count once. Give an event a nonce to keep two equal ones.
 * Both inputs are verified first. A tampered input throws LogError.
 * With options, `ignored` lists events the reducer rejected. They stay in the log as history.
 * shortcut: if two logs disagree on the order of the same events at one (ts, device), the lower seq wins; upgrade to a per-device counter if that matters.
 */
export function reconcile<S = never>(a: Log, b: Log, opts?: ReconcileOptions<S>): { log: Log; ignored: ChainedEvent[] } {
  for (const l of [a, b]) {
    const v = verify(l);
    if (!v.ok) throw new LogError(`input log rejected at ${v.index}: ${v.reason}`);
  }
  const seen = new Map<string, ChainedEvent>();
  for (const l of [a, b]) {
    for (const e of l) {
      const old = seen.get(e.id);
      if (!old || e.seq < old.seq) seen.set(e.id, e);
    }
  }
  const sorted = [...seen.values()].sort(
    (x, y) => x.ts - y.ts || cmp(x.device, y.device) || x.seq - y.seq || cmp(x.id, y.id),
  );
  // Same ids, new chain. The body hash is already known, so only the cheap link hash is redone.
  const log: ChainedEvent[] = [];
  let prev = GENESIS;
  for (const e of sorted) {
    const hash = link(log.length, prev, e.id);
    log.push({ ...e, seq: log.length, prev, hash });
    prev = hash;
  }
  const ignored: ChainedEvent[] = [];
  if (opts) replayWith(log, opts.reducer, opts.initial, (e, rejected) => rejected && ignored.push(e), opts.accept);
  return { log, ignored };
}

const cmp = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
