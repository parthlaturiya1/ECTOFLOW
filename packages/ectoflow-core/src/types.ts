export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/** What a device writes. Identity of an event is this body. `type` is free text: the app's reducer decides what it means. */
export interface EventBody {
  readonly ts: number; // integer milliseconds, >= 0
  readonly device: string;
  readonly type: string;
  readonly payload: { readonly [k: string]: Json };
  /** Optional. Two real events with the same ts, device, type and payload need different nonces. */
  readonly nonce?: string;
}

/** A body plus its place in the hash chain. Hash-chained and tamper-evident. Not signed. */
export interface ChainedEvent extends EventBody {
  readonly seq: number;
  readonly id: string; // eventId(body). Stable across reconcile.
  readonly prev: string; // hash of previous event, GENESIS for the first
  readonly hash: string;
}

export type Log = readonly ChainedEvent[];

export type VerifyResult = { ok: true } | { ok: false; index: number; reason: string };

/**
 * An app reducer. Pure. To reject an event, return the SAME state object (===).
 * It must not throw on odd payloads: replay does not catch.
 */
export type Reducer<S> = (state: S, event: EventBody) => S;
