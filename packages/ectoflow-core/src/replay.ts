import { GENESIS, LogError } from "./log";
import type { EventBody, Log, Reducer } from "./types";

/** Fold the log through an app reducer. The kernel knows nothing about your state. */
export function replay<S>(log: Log, reducer: Reducer<S>, initial: S): S {
  return replayWith(log, reducer, initial);
}

/** Internal. `seen` is told, per event, if it was rejected, and the state before it. A rejected event does not change state. */
export function replayWith<S>(
  log: Log,
  reducer: Reducer<S>,
  initial: S,
  seen?: (e: Log[number], rejected: boolean, before: S) => unknown,
  accept?: (s: S, e: EventBody) => boolean,
): S {
  let s = initial;
  for (const e of log) {
    const next = accept && !accept(s, e) ? s : reducer(s, e);
    seen?.(e, next === s, s);
    s = next;
  }
  return s;
}

/** Replay only the events up to a point: `{ seq: n }` keeps seq <= n, `{ ts: t }` keeps ts <= t (in log order). */
export function replayUntil<S>(log: Log, reducer: Reducer<S>, initial: S, until: { ts: number } | { seq: number }): S {
  if (!Number.isInteger("ts" in until ? until.ts : until.seq)) throw new LogError("replayUntil needs an integer");
  const keep = "ts" in until ? (e: Log[number]) => e.ts <= until.ts : (e: Log[number]) => e.seq <= until.seq;
  return replay(log.filter(keep), reducer, initial);
}

/** A saved state at a point in the log. `head` is the log hash at that point. */
export interface Checkpoint<S> {
  readonly state: S;
  readonly head: string;
  readonly count: number;
}

export function snapshot<S>(log: Log, reducer: Reducer<S>, initial: S): Checkpoint<S> {
  return { state: replay(log, reducer, initial), head: log.length ? log[log.length - 1].hash : GENESIS, count: log.length };
}

/** Continue from a checkpoint. The checkpoint state is TRUSTED, not checked: only its head is. Throws LogError if the log does not contain the checkpoint's history. */
export function replayFrom<S>(cp: Checkpoint<S>, log: Log, reducer: Reducer<S>): S {
  const at = cp.count ? log[cp.count - 1]?.hash : GENESIS;
  if (cp.count > log.length || at !== cp.head) throw new LogError("checkpoint does not match this log");
  return replay(log.slice(cp.count), reducer, cp.state);
}
