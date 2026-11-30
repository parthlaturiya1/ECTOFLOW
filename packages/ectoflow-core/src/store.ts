import { head, nextEvent, GENESIS, LogError, verify } from "./log";
import { replay } from "./replay";
import type { ChainedEvent, EventBody, Log, Reducer } from "./types";

export interface Store<S> {
  /** Append an event and apply the reducer. O(1) per call. Throws LogError on a bad body. */
  dispatch(body: EventBody): ChainedEvent;
  /** Like dispatch, but if the reducer rejects the event (same state) nothing is logged and it returns null. */
  dispatchIfAccepted(body: EventBody): ChainedEvent | null;
  getState(): S;
  /** Called after each accepted dispatch. A throwing subscriber does not stop the others or undo the event. Returns an unsubscribe function. */
  subscribe(fn: (state: S, event: ChainedEvent) => void): () => void;
  /** A copy of the log so far. */
  log(): Log;
  head(): string;
}

/** Start from `opts.log` to continue a loaded session. It is verified first. */
export function createStore<S>(reducer: Reducer<S>, initial: S, opts?: { log?: Log; onError?: (err: unknown) => void }): Store<S> {
  const events: ChainedEvent[] = [];
  let state = initial;
  if (opts?.log) {
    const v = verify(opts.log);
    if (!v.ok) throw new LogError(`log rejected at ${v.index}: ${v.reason}`);
    events.push(...opts.log);
    state = replay(opts.log, reducer, initial);
  }
  const subs = new Set<(s: S, e: ChainedEvent) => void>();
  // The reducer runs first: if it throws, nothing is logged. Subscriber errors go to onError, or the first is rethrown after all ran.
  const commit = (body: EventBody, onlyIfAccepted: boolean): ChainedEvent | null => {
    const e = nextEvent(events.length, events.length ? events[events.length - 1].hash : GENESIS, body);
    const next = reducer(state, e);
    if (onlyIfAccepted && next === state) return null;
    events.push(e);
    state = next;
    const errs: unknown[] = [];
    for (const fn of [...subs]) {
      try {
        fn(state, e);
      } catch (err) {
        errs.push(err);
      }
    }
    if (opts?.onError) errs.forEach((err) => opts.onError!(err));
    else if (errs.length) throw errs[0];
    return e;
  };
  return {
    dispatch: (body) => commit(body, false)!,
    dispatchIfAccepted: (body) => commit(body, true),
    getState: () => state,
    subscribe(fn) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
    log: () => events.slice(),
    head: () => head(events),
  };
}
