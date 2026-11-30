import { head, nextEvent, GENESIS, LogError, verify } from "./log";
import { replay } from "./replay";
import type { ChainedEvent, EventBody, Log, Reducer } from "./types";

export interface Store<S> {
  /** Append an event and apply the reducer. O(1) per call. Throws LogError on a bad body. */
  dispatch(body: EventBody): ChainedEvent;
  getState(): S;
  /** Called after each dispatch. Returns an unsubscribe function. */
  subscribe(fn: (state: S, event: ChainedEvent) => void): () => void;
  /** A copy of the log so far. */
  log(): Log;
  head(): string;
}

/** Start from `opts.log` to continue a loaded session. It is verified first. */
export function createStore<S>(reducer: Reducer<S>, initial: S, opts?: { log?: Log }): Store<S> {
  const events: ChainedEvent[] = [];
  let state = initial;
  if (opts?.log) {
    const v = verify(opts.log);
    if (!v.ok) throw new LogError(`log rejected at ${v.index}: ${v.reason}`);
    events.push(...opts.log);
    state = replay(opts.log, reducer, initial);
  }
  const subs = new Set<(s: S, e: ChainedEvent) => void>();
  return {
    dispatch(body) {
      const e = nextEvent(events.length, events.length ? events[events.length - 1].hash : GENESIS, body);
      events.push(e);
      state = reducer(state, e);
      for (const fn of [...subs]) fn(state, e);
      return e;
    },
    getState: () => state,
    subscribe(fn) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
    log: () => events.slice(),
    head: () => head(events),
  };
}
