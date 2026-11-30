import { append, bodyKey } from "./log";
import type { EventBody, Log } from "./types";

/**
 * Merge two logs from two devices.
 * Rule: earlier timestamp first, tie by device id, then by body text.
 * Equal bodies count once. The result is a fresh chain, so verify passes.
 * shortcut: events are re-chained from genesis, so old hashes are not kept; upgrade to a DAG if you need them.
 */
export function reconcile(a: Log, b: Log): Log {
  const seen = new Map<string, EventBody>();
  for (const e of [...a, ...b]) seen.set(bodyKey(e), e);
  const bodies = [...seen.entries()]
    .sort(([ka, x], [kb, y]) => x.ts - y.ts || cmp(x.device, y.device) || cmp(ka, kb))
    .map(([, e]) => e);
  return bodies.reduce<Log>((log, e) => append(log, e), []);
}

const cmp = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
