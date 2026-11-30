import { existsSync, realpathSync, statSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import { head, parseLog, reconcile, serialize, KERNEL_INFO } from "@ectoflow/core";
import type { Log } from "@ectoflow/core";

export const MAX_BYTES = 5 * 1024 * 1024;

/** A problem the caller can fix. The server turns it into an MCP error result. */
export class ToolError extends Error {}

/** Nearest folder at or above `from` that holds `.kiro` or `.git`, or null. */
function markerAbove(from: string): string | null {
  for (let d = resolve(from); ; d = dirname(d)) {
    if (existsSync(join(d, ".kiro")) || existsSync(join(d, ".git"))) return d;
    if (dirname(d) === d) return null;
  }
}

/** R12: the workspace root is ECTOFLOW_WORKSPACE_ROOT, else the nearest `.kiro`/`.git` folder above the cwd or the script, else the cwd. */
export function findRoot(env: { ECTOFLOW_WORKSPACE_ROOT?: string }, cwd: string, scriptDir: string): string {
  if (env.ECTOFLOW_WORKSPACE_ROOT) return resolve(cwd, env.ECTOFLOW_WORKSPACE_ROOT);
  return markerAbove(cwd) ?? markerAbove(scriptDir) ?? resolve(cwd);
}

/** Resolve `p` against the workspace root, then against `alt` (the power folder). Rejects anything that ends up outside the root, symlinks included. */
function inside(root: string, p: unknown, alt?: string): string {
  if (typeof p !== "string" || p.length === 0 || p.length > 1024 || p.includes("\0")) throw new ToolError("path must be a non-empty string");
  const realRoot = realpathSync(root);
  let full = resolve(realRoot, p);
  if (alt !== undefined && !isAbsolute(p) && !existsSync(full)) {
    const second = resolve(alt, p);
    if (existsSync(second)) full = second;
  }
  // Check the nearest existing ancestor too, so a symlinked folder cannot lead out of the root.
  let probe = full;
  while (!existsSync(probe)) probe = dirname(probe);
  const rel = relative(realRoot, realpathSync(probe));
  // Compare path parts: a file named "..notes.json" is legal, "../x" is not.
  if (rel.split(sep)[0] === ".." || isAbsolute(rel)) throw new ToolError(`path is outside the workspace root: ${p}`);
  return join(realpathSync(probe), relative(probe, full));
}
function loadLog(root: string, p: unknown, alt?: string): Log {
  const file = inside(root, p, alt);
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

export function verifyLog(root: string, args: { path: string }, alt?: string) {
  try {
    const log = loadLog(root, args.path, alt);
    return { ok: true as const, count: log.length, head: head(log) };
  } catch (e) {
    if (e instanceof TamperedLog) return { ok: false as const, index: e.index, reason: e.reason };
    throw e;
  }
}

export function reconcileLogs(root: string, args: { pathA: string; pathB: string; outPath?: string }, alt?: string) {
  const out = args.outPath === undefined ? undefined : inside(root, args.outPath, alt);
  if (out !== undefined) {
    if (!out.endsWith(".json")) throw new ToolError("outPath must end with .json");
    if (existsSync(out)) throw new ToolError(`outPath already exists, not overwriting: ${args.outPath}`);
    if (!existsSync(dirname(out))) throw new ToolError(`folder for outPath does not exist: ${basename(dirname(out))}`);
  }
  const a = loadLog(root, args.pathA, alt);
  const b = loadLog(root, args.pathB, alt);
  // No reducer here, so nothing is rejected. Apps pass their own reducer to get `ignored`.
  const { log, ignored } = reconcile(a, b);
  if (out !== undefined) writeFileSync(out, serialize(log), { flag: "wx" });
  return { ok: true as const, count: log.length, head: head(log), ignoredIds: ignored.map((e) => e.id), wrote: out !== undefined ? args.outPath! : null };
}

export function explainHead(root: string, args: { path: string }, alt?: string) {
  const log = loadLog(root, args.path, alt);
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
