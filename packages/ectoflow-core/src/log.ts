import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import type { ChainedEvent, EventBody, Json, Log, VerifyResult } from "./types";

export const GENESIS = "0".repeat(64);

/** Thrown by append, dispatch and reconcile on bad input. verify and parseLog never throw. */
export class LogError extends Error {}

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && !Object.is(n, -0);
const isHash = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
/** A high or low surrogate with no partner. Such a string cannot be written as UTF-8, so two different strings could hash the same. */
const LONE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const text = (s: string): string => {
  if (LONE.test(s)) throw new LogError("lone surrogate in string");
  return JSON.stringify(s);
};
const hex = (text: string) => bytesToHex(sha256(utf8ToBytes(text)));

/** JSON with sorted keys. Throws LogError on undefined, NaN, Infinity, -0, functions, bigint, symbols, cycles, array holes, and non-plain objects (Date, Map, class instances). */
export function canonical(v: Json, depth = 0): string {
  if (depth > 64) throw new LogError("too deep");
  if (Array.isArray(v)) {
    const parts: string[] = [];
    for (let i = 0; i < v.length; i++) {
      if (!(i in v)) throw new LogError("array hole");
      parts.push(canonical(v[i], depth + 1));
    }
    return "[" + parts.join(",") + "]";
  }
  if (v !== null && typeof v === "object") {
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) throw new LogError("not a plain object");
    const o = v as { [k: string]: Json };
    return "{" + Object.keys(o).sort().map((k) => text(k) + ":" + canonical(o[k], depth + 1)).join(",") + "}";
  }
  if (typeof v === "number" && (!Number.isFinite(v) || Object.is(v, -0))) throw new LogError("bad number");
  if (typeof v === "string") return text(v);
  if (v === null || typeof v === "boolean" || typeof v === "number") return JSON.stringify(v);
  throw new LogError("not JSON: " + typeof v);
}

/** Canonical text of a body. Validates the body first. Throws LogError. */
function bodyKey(b: EventBody): string {
  if (!b || typeof b !== "object") throw new LogError("body is not an object");
  if (!isInt(b.ts) || b.ts < 0) throw new LogError("ts must be a non-negative integer");
  if (typeof b.device !== "string" || !b.device || typeof b.type !== "string") throw new LogError("device must be a non-empty string and type a string");
  if (b.nonce !== undefined && typeof b.nonce !== "string") throw new LogError("nonce must be a string");
  if (!b.payload || typeof b.payload !== "object" || Array.isArray(b.payload)) throw new LogError("payload must be an object");
  const k: { [k: string]: Json } = { ts: b.ts, device: b.device, type: b.type, payload: b.payload as { [k: string]: Json } };
  if (b.nonce !== undefined) k.nonce = b.nonce;
  return canonical(k);
}

/** SHA-256 of the body alone (ts, device, type, payload, nonce). Same id before and after reconcile. Throws LogError. */
export function eventId(body: EventBody): string {
  return hex(bodyKey(body));
}

export const link = (seq: number, prev: string, id: string) => hex(`${seq}|${prev}|${id}`);

/** Internal: build the next event. The body text is built and hashed once. */
export function nextEvent(seq: number, prev: string, body: EventBody): ChainedEvent {
  const key = bodyKey(body);
  const id = hex(key);
  return deepFreeze({ ...JSON.parse(key), seq, id, prev, hash: link(seq, prev, id) });
}

/** Freeze an event and everything inside it. Events are history: nobody edits them. */
export function deepFreeze<T>(v: T): T {
  if (v !== null && typeof v === "object" && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const x of Object.values(v)) deepFreeze(x);
  }
  return v;
}

/** Last hash of the log. GENESIS for an empty log. Publish it to prove "this is the whole log". */
export const head = (log: Log): string => (log.length ? log[log.length - 1].hash : GENESIS);

/** Returns a new log. The old one is not changed. Copies the array: for many events use appendAll. */
export function append(log: Log, body: EventBody): Log {
  return [...log, nextEvent(log.length, head(log), body)];
}

/** Append many bodies with one array copy. All or nothing: a bad body throws and nothing is returned. */
export function appendAll(log: Log, bodies: readonly EventBody[]): Log {
  const out = log.slice();
  let prev = head(log);
  for (const b of bodies) {
    const e = nextEvent(out.length, prev, b);
    out.push(e);
    prev = e.hash;
  }
  return out;
}

/** Never throws, whatever you pass in. With expectedHead it also catches a log that was cut short. */
export function verify(log: unknown, expectedHead?: string): VerifyResult {
  try {
    if (!Array.isArray(log)) return { ok: false, index: 0, reason: "not an array" };
    let prev = GENESIS;
    for (let i = 0; i < log.length; i++) {
      const e = log[i] as ChainedEvent;
      if (!e || typeof e !== "object") return { ok: false, index: i, reason: "not an object" };
      if (e.seq !== i) return { ok: false, index: i, reason: "bad seq" };
      if (!isHash(e.prev) || e.prev !== prev) return { ok: false, index: i, reason: "bad link" };
      if (!isHash(e.id) || e.id !== eventId(e)) return { ok: false, index: i, reason: "bad id" };
      if (!isHash(e.hash) || e.hash !== link(i, prev, e.id)) return { ok: false, index: i, reason: "bad hash" };
      prev = e.hash;
    }
    if (expectedHead !== undefined && prev !== expectedHead) return { ok: false, index: log.length, reason: "head mismatch" };
    return { ok: true };
  } catch {
    return { ok: false, index: -1, reason: "malformed event" };
  }
}
