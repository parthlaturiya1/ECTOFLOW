import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import type { ChainedEvent, EventBody, Json, Log, VerifyResult } from "./types";

export const GENESIS = "0".repeat(64);

/** Thrown by append and reconcile on bad input. verify and parse never throw. */
export class LogError extends Error {}

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && !Object.is(n, -0);
const isHash = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);

/** JSON with sorted keys. Throws LogError on undefined, NaN, Infinity, -0, functions, bigint, symbols, cycles. */
export function canonical(v: Json, depth = 0): string {
  if (depth > 64) throw new LogError("too deep");
  if (Array.isArray(v)) return "[" + v.map((x) => canonical(x, depth + 1)).join(",") + "]";
  if (v !== null && typeof v === "object") {
    const o = v as { [k: string]: Json };
    return "{" + Object.keys(o).sort().map((k) => JSON.stringify(k) + ":" + canonical(o[k], depth + 1)).join(",") + "}";
  }
  if (typeof v === "number" && (!Number.isFinite(v) || Object.is(v, -0))) throw new LogError("bad number");
  if (v === null || typeof v === "boolean" || typeof v === "number" || typeof v === "string") return JSON.stringify(v);
  throw new LogError("not JSON: " + typeof v);
}

/** Throws LogError unless b is a valid body. */
export function checkBody(b: EventBody): void {
  if (!b || typeof b !== "object") throw new LogError("body is not an object");
  if (!isInt(b.ts) || b.ts < 0) throw new LogError("ts must be a non-negative integer");
  if (typeof b.device !== "string" || typeof b.type !== "string") throw new LogError("device and type must be strings");
  if (b.nonce !== undefined && typeof b.nonce !== "string") throw new LogError("nonce must be a string");
  if (!b.payload || typeof b.payload !== "object" || Array.isArray(b.payload)) throw new LogError("payload must be an object");
}

export function bodyKey(b: EventBody): string {
  checkBody(b);
  const k: { [k: string]: Json } = { ts: b.ts, device: b.device, type: b.type, payload: b.payload };
  if (b.nonce !== undefined) k.nonce = b.nonce;
  return canonical(k);
}

export function hashEvent(seq: number, prev: string, b: EventBody): string {
  return bytesToHex(sha256(utf8ToBytes(`${seq}|${prev}|${bodyKey(b)}`)));
}

/** Returns a new log. The old one is not changed. */
export function append(log: Log, body: EventBody): Log {
  const prev = log.length ? log[log.length - 1].hash : GENESIS;
  const seq = log.length;
  const clean: EventBody = JSON.parse(bodyKey(body));
  return [...log, { ...clean, seq, prev, hash: hashEvent(seq, prev, clean) }];
}

/** Never throws, whatever you pass in. */
export function verify(log: unknown): VerifyResult {
  try {
    if (!Array.isArray(log)) return { ok: false, index: 0, reason: "not an array" };
    let prev = GENESIS;
    for (let i = 0; i < log.length; i++) {
      const e = log[i] as ChainedEvent;
      if (!e || typeof e !== "object") return { ok: false, index: i, reason: "not an object" };
      if (e.seq !== i) return { ok: false, index: i, reason: "bad seq" };
      if (!isHash(e.prev) || e.prev !== prev) return { ok: false, index: i, reason: "bad link" };
      if (!isHash(e.hash) || e.hash !== hashEvent(i, prev, e)) return { ok: false, index: i, reason: "bad hash" };
      prev = e.hash;
    }
    return { ok: true };
  } catch {
    return { ok: false, index: -1, reason: "malformed event" };
  }
}
