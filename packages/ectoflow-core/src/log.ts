import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import type { ChainedEvent, EventBody, Json, Log, VerifyResult } from "./types";

export const GENESIS = "0".repeat(64);

/** JSON with sorted keys, so the same data always gives the same text. */
export function canonical(v: Json): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v !== null && typeof v === "object") {
    const keys = Object.keys(v).sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonical(v[k])).join(",") + "}";
  }
  return JSON.stringify(v);
}

export function bodyKey(b: EventBody): string {
  return canonical({ ts: b.ts, device: b.device, type: b.type, payload: b.payload });
}

export function hashEvent(seq: number, prev: string, b: EventBody): string {
  return bytesToHex(sha256(utf8ToBytes(canonical({ seq, prev, body: JSON.parse(bodyKey(b)) }))));
}

/** Returns a new log. The old one is not changed. */
export function append(log: Log, body: EventBody): Log {
  const prev = log.length ? log[log.length - 1].hash : GENESIS;
  const seq = log.length;
  const clean: EventBody = JSON.parse(bodyKey(body));
  return [...log, { ...clean, seq, prev, hash: hashEvent(seq, prev, clean) }];
}

export function verify(log: Log): VerifyResult {
  let prev = GENESIS;
  for (let i = 0; i < log.length; i++) {
    const e: ChainedEvent = log[i];
    if (e.seq !== i) return { ok: false, index: i, reason: "bad seq" };
    if (e.prev !== prev) return { ok: false, index: i, reason: "bad link" };
    if (e.hash !== hashEvent(i, prev, e)) return { ok: false, index: i, reason: "bad hash" };
    prev = e.hash;
  }
  return { ok: true };
}
