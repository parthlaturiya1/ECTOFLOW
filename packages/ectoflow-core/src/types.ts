export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

export type EventType = "spawn" | "move" | "setState" | "remove";

/** What a device writes. Identity of an event is this body. */
export interface EventBody {
  ts: number; // integer milliseconds
  device: string;
  type: EventType;
  payload: { [k: string]: Json };
  /** Optional. Two real events with the same ts, device, type and payload need different nonces. */
  nonce?: string;
}

/** A body plus its place in the hash chain. */
export interface ChainedEvent extends EventBody {
  seq: number;
  prev: string; // hash of previous event, GENESIS for the first
  hash: string;
}

export type Log = readonly ChainedEvent[];

export type VerifyResult = { ok: true } | { ok: false; index: number; reason: string };

export interface Entity {
  id: string;
  x: number;
  y: number;
  state: string;
}

export interface GridState {
  width: number;
  height: number;
  entities: { [id: string]: Entity };
}
