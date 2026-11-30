import { append, bodyKey, LogError, verify } from "./log";
import type { EventBody, Log } from "./types";

/**
 * Merge two logs from two devices.
 * Order: earlier ts first, then device id, then the writer's own order (seq in its source log), then body text.
 * Equal bodies (same ts, device, type, payload, nonce) count once. Give an event a nonce to keep two equal ones.
 * Both inputs are verified first. A tampered input throws LogError.
 * shortcut: if two logs disagree on the order of the same events at one (ts, device), the lower seq wins; upgrade to a per-device counter if that matters.
 */
export function reconcile(a: Log, b: Log): Log {
  for (const l of [a, b]) {
    const v = verify(l);
    if (!v.ok) throw new LogError(`input log rejected at ${v.index}: ${v.reason}`);
  }
  const seen = new Map<string, { e: EventBody; seq: number }>();
  for (const l of [a, b]) {
    for (const e of l) {
      const k = bodyKey(e);
      const old = seen.get(k);
      if (!old || e.seq < old.seq) seen.set(k, { e, seq: e.seq });
    }
  }
  const items = [...seen.entries()].sort(
    ([ka, x], [kb, y]) => x.e.ts - y.e.ts || cmp(x.e.device, y.e.device) || x.seq - y.seq || cmp(ka, kb),
  );
  return items.reduce<Log>((log, [, { e }]) => append(log, e), []);
}

const cmp = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
