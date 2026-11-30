import { existsSync, realpathSync, statSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, basename, isAbsolute, join, relative, resolve } from "node:path";
import { head, parseLog, reconcile, serialize, KERNEL_INFO } from "@ectoflow/core";
import type { Log } from "@ectoflow/core";

export const MAX_BYTES = 5 * 1024 * 1024;

/** A problem the caller can fix. The server turns it into an MCP error result. */
export class ToolError extends Error {}

/** Resolve `p` against the workspace root. Rejects anything that ends up outside it, symlinks included. */
function inside(root: string, p: unknown): string {
  if (typeof p !== "string" || p.length === 0 || p.length > 1024 || p.includes("\0")) throw new ToolError("path must be a non-empty string");
  const realRoot = realpathSync(root);
  const full = resolve(realRoot, p);
  // Check the nearest existing ancestor too, so a symlinked folder cannot lead out of the root.
  let probe = full;
  while (!existsSync(probe)) probe = dirname(probe);
  const rel = relative(realRoot, realpathSync(probe));
  if (rel.startsWith("..") || isAbsolute(rel)) throw new ToolError(`path is outside the workspace root: ${p}`);
  return join(realpathSync(probe), relative(probe, full));
}

function loadLog(root: string, p: unknown): Log {
  const file = inside(root, p);
  if (!existsSync(file) || !statSync(file).isFile()) throw new ToolError(`not a file: ${String(p)}`);
  const size = statSync(file).size;
  if (size > MAX_BYTES) throw new ToolError(`file is ${size} bytes, the limit is ${MAX_BYTES}`);
  const r = parseLog(readFileSync(file, "utf8"));
  if (!r.ok) throw new TamperedLog(String(p), r.index, r.reason);
  return r.log;
}

class TamperedLog extends ToolError {
  constructor(readonly file: string, readonly index: number, readonly reason: string) {
    super(`${file} failed verification at event ${index}: ${reason}`);
  }
}

export function verifyLog(root: string, args: { path: string }) {
  try {
    const log = loadLog(root, args.path);
    return { ok: true as const, count: log.length, head: head(log) };
  } catch (e) {
    if (e instanceof TamperedLog) return { ok: false as const, index: e.index, reason: e.reason };
    throw e;
  }
}

export function reconcileLogs(root: string, args: { pathA: string; pathB: string; outPath?: string }) {
  const out = args.outPath === undefined ? undefined : inside(root, args.outPath);
  if (out !== undefined) {
    if (!out.endsWith(".json")) throw new ToolError("outPath must end with .json");
    if (existsSync(out)) throw new ToolError(`outPath already exists, not overwriting: ${args.outPath}`);
    if (!existsSync(dirname(out))) throw new ToolError(`folder for outPath does not exist: ${basename(dirname(out))}`);
  }
  const a = loadLog(root, args.pathA);
  const b = loadLog(root, args.pathB);
  // No reducer here, so nothing is rejected. Apps pass their own reducer to get `ignored`.
  const { log, ignored } = reconcile(a, b);
  if (out !== undefined) writeFileSync(out, serialize(log), { flag: "wx" });
  return { ok: true as const, count: log.length, head: head(log), ignoredIds: ignored.map((e) => e.id), wrote: out !== undefined ? args.outPath! : null };
}

export function explainHead(root: string, args: { path: string }) {
  const log = loadLog(root, args.path);
  return {
    ok: true as const,
    count: log.length,
    devices: [...new Set(log.map((e) => e.device))].sort(),
    head: head(log),
    firstTs: log.length ? Math.min(...log.map((e) => e.ts)) : null,
    lastTs: log.length ? Math.max(...log.map((e) => e.ts)) : null,
    kernel: KERNEL_INFO,
  };
}
