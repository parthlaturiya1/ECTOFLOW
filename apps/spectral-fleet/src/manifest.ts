import { head, type ChainedEvent, type Log, type VerifyResult } from "@ectoflow/core";

export interface ManifestInput {
  title?: string;
  generatedAt: string; // passed in so the function stays pure
  log: Log;
  ignored: readonly ChainedEvent[];
  verdict: VerifyResult;
  devices?: { hq: string; field: string }; // heads of both devices, when known
}

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
const payloadText = (e: ChainedEvent) => cell(JSON.stringify(e.payload));

/** Plain function: builds the Crisis Audit Manifest as Markdown. Deterministic for the same input. */
export function buildManifest(i: ManifestInput): string {
  const L: string[] = [];
  L.push(`# ${i.title ?? "Crisis Audit Manifest"}`, "");
  L.push(`Generated: ${i.generatedAt}`, "");
  const v = i.verdict;
  L.push(`Chain verdict: **${v.ok ? "INTACT (tamper-evident, not signed)" : "BROKEN"}**` + (v.ok ? "" : ` at event ${v.index}: ${v.reason}`), "");
  L.push(`Head hash: \`${head(i.log)}\``, `Events: ${i.log.length}`, `Dropped orders (ignored): ${i.ignored.length}`, "");
  if (i.devices) L.push(`Device heads: HQ \`${i.devices.hq}\`, Field \`${i.devices.field}\``, "");
  L.push("This log is hash-chained and tamper-evident. It is not signed.", "");
  L.push("## Events", "", "| seq | ts (ms) | device | type | payload | event id | hash |", "|---|---|---|---|---|---|---|");
  for (const e of i.log) L.push(`| ${e.seq} | ${e.ts} | ${cell(e.device)} | ${cell(e.type)} | ${payloadText(e)} | \`${e.id}\` | \`${e.hash}\` |`);
  L.push("", "## Conflicts: dropped orders", "");
  if (!i.ignored.length) L.push("None.");
  else {
    L.push("| event id | ts (ms) | device | type | payload |", "|---|---|---|---|---|");
    for (const e of i.ignored) L.push(`| \`${e.id}\` | ${e.ts} | ${cell(e.device)} | ${cell(e.type)} | ${payloadText(e)} |`);
  }
  return L.join("\n") + "\n";
}
