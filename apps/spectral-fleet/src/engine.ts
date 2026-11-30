import {
  append, head, parseLog, reconcile, replay, replayUntil, serialize, verify, LogError,
  type ChainedEvent, type EventBody, type Json, type Log, type VerifyResult,
} from "@ectoflow/core";
import { createFleet, explainFleet, fleetReducer, type FleetState } from "./fleet";

export type Device = "hq" | "field";
/** The UI sets this to light the kernel chips. Module level so a fresh Engine keeps it. */
export const kernelHook: { call: (fn: "reconcile" | "verify" | "replayUntil" | "parseLog") => void } = { call: () => {} };

export type Until = { ts: number } | { seq: number } | null;

/** Two devices, two hash-chained logs. Online they get every event; in a blackout each keeps its own. No DOM here. */
export class Engine {
  logs: Record<Device, Log> = { hq: [], field: [] };
  blackout = false;
  ignored: ChainedEvent[] = [];
  reasons: Record<string, string> = {}; // event id -> why it was dropped
  merged = false; // true after a reconnect that merged two diverged logs
  /** Set by a reconnect: real time spent in reconcile() (performance.now), events joined, dropped orders. Null otherwise. */
  lastMerge: { ms: number; joined: number; dropped: number; reasons: string[] } | null = null;
  private backup: Log | null = null;
  tampered: Device | null = null;

  act(device: Device, ts: number, type: string, payload: { [k: string]: Json }): boolean {
    if (this.tampered) return false;
    const body: EventBody = { ts: Math.max(ts, this.lastTs()), device, type, payload };
    const targets: Device[] = this.blackout ? [device] : ["hq", "field"];
    for (const d of targets) this.logs[d] = append(this.logs[d], body);
    return true;
  }

  private lastTs() {
    return Math.max(this.maxTs("hq"), this.maxTs("field"));
  }

  setBlackout(on: boolean): { error?: string } {
    if (on === this.blackout) return {};
    if (on) { this.blackout = true; this.merged = false; this.lastMerge = null; this.ignored = []; this.reasons = {}; return {}; }
    try {
      kernelHook.call("reconcile");
      const t0 = performance.now();
      const r = reconcile(this.logs.hq, this.logs.field, { reducer: fleetReducer, initial: createFleet(), explain: explainFleet });
      this.logs = { hq: r.log, field: r.log };
      this.ignored = r.ignored; this.reasons = r.reasons;
      this.lastMerge = { ms: performance.now() - t0, joined: r.log.length, dropped: r.ignored.length, reasons: [...new Set(r.ignored.map((e) => r.reasons[e.id] ?? "not allowed"))] };
      this.merged = true;
      this.blackout = false;
      return {};
    } catch (e) {
      return { error: e instanceof LogError ? e.message : String(e) };
    }
  }

  state(device: Device, until: Until = null): FleetState {
    const log = this.logs[device];
    if (until) kernelHook.call("replayUntil");
    return until ? replayUntil(log, fleetReducer, createFleet(), until) : replay(log, fleetReducer, createFleet());
  }

  verify(device: Device): VerifyResult { kernelHook.call("verify"); return verify(this.logs[device]); }
  head(device: Device): string { return head(this.logs[device]); }
  diverged(): boolean { return this.head("hq") !== this.head("field"); }
  maxTs(device: Device): number { const l = this.logs[device]; return l.length ? l[l.length - 1].ts : 0; }

  /** Edit one old event's payload on a device, as an attacker with disk access would. */
  tamper(device: Device): boolean {
    const log = this.logs[device];
    if (!log.length || this.tampered) return false;
    const i = Math.floor(log.length / 2);
    this.backup = log;
    const copy = log.map((e) => ({ ...e })) as unknown as { payload: { [k: string]: Json } }[];
    copy[i].payload = { ...copy[i].payload, x: 0, y: 0, forged: true };
    this.logs[device] = copy as unknown as Log;
    this.tampered = device;
    return true;
  }

  restore(): void {
    if (this.tampered && this.backup) this.logs[this.tampered] = this.backup;
    this.tampered = null; this.backup = null;
  }

  exportLog(device: Device): string { return serialize(this.logs[device]); }

  /** Import a log. Refused with the reason when parseLog fails (R5). */
  importLog(device: Device, text: string): { error?: string } {
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return { error: "not JSON" }; }
    kernelHook.call("parseLog");
    const r = parseLog(raw);
    if (!r.ok) return { error: `refused at event ${r.index}: ${r.reason}` };
    this.logs[device] = r.log;
    return {};
  }
}
