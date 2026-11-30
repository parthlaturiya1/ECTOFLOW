import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { explainHead, findRoot, reconcileLogs, ToolError, verifyLog } from "./tools";

// Files are read only under this folder: ECTOFLOW_WORKSPACE_ROOT, else the nearest .kiro/.git folder above the cwd or this script, else the cwd (R12).
// Kiro starts the server inside the power folder, so a path relative to that folder also works.
const here = dirname(fileURLToPath(import.meta.url));
const root = findRoot(process.env, process.cwd(), here);
const alt = resolve(here, "..");

type Handler<A> = (root: string, args: A, alt?: string) => object;
const wrap = <A>(fn: Handler<A>) => async (args: A) => {
  try {
    return { content: [{ type: "text" as const, text: JSON.stringify(fn(root, args, alt)) }] };
  } catch (e) {
    // Never throw out of the server: every failure becomes an error result with a short message.
    const msg = e instanceof ToolError ? e.message : `internal error: ${e instanceof Error ? e.name : "unknown"}`;
    return { isError: true, content: [{ type: "text" as const, text: msg }] };
  }
};

const server = new McpServer({ name: "ectoflow", version: "0.1.0" });
const path = z.string().min(1).max(1024);

server.registerTool(
  "verify_log",
  { description: "Check that an EctoFlow event log (JSON file) is an intact hash chain. Returns ok, event count and head hash, or the index and reason of the first broken event.", inputSchema: { path } },
  wrap(verifyLog),
);
server.registerTool(
  "reconcile_logs",
  { description: "Merge two verified event logs from two devices into one deterministic log. Returns count, head and ignored ids. Writes a file only if outPath is given (new .json file under the workspace root).", inputSchema: { pathA: path, pathB: path, outPath: path.optional() } },
  wrap(reconcileLogs),
);
server.registerTool(
  "explain_head",
  { description: "Summarise a verified event log: event count, devices, head hash, first and last timestamp, and the kernel name and version.", inputSchema: { path } },
  wrap(explainHead),
);

process.on("uncaughtException", (e) => console.error("ectoflow-mcp:", e.message));
process.on("unhandledRejection", (e) => console.error("ectoflow-mcp:", e instanceof Error ? e.message : "rejection"));
await server.connect(new StdioServerTransport());
