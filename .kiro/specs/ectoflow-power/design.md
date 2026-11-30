# Design: ectoflow-power

```
Kiro --stdio JSON-RPC--> server.ts (McpServer, zod input schemas, error wrapper)
                              |
                          tools.ts (verifyLog, reconcileLogs, explainHead)
                              |
                          @ectoflow/core (parseLog, verify via parseLog, head, reconcile, serialize, KERNEL_INFO)
```

- **Official SDK** `@modelcontextprotocol/sdk` (registerTool, StdioServerTransport) and zod for schemas.
- **Handlers are plain functions** `(root, args) => result`. They throw `ToolError` for fixable problems. `server.ts` wraps each one: any throw becomes `isError` with a short text. Unknown errors show only the error name, never a stack or file content.
- **Path safety** (`inside`): resolve against the real root, take the nearest existing ancestor, realpath it, require it to stay under the root. Covers `..`, absolute paths, symlinks, and an outPath whose folder is a symlink.
- **Root** (`findRoot`, R12): `ECTOFLOW_WORKSPACE_ROOT`, else the nearest ancestor of the cwd (then of the script folder) with `.kiro` or `.git`, else the cwd. Kiro starts the server in `power/ectoflow-power`, so the repo root is found by walking up. A relative path is tried against the root, then against the power folder; the jail check runs after that.
- **Size**: stat before read, limit 5 MB.
- **Tampered input**: `verify_log` returns it as a result (`ok:false`). `reconcile_logs` and `explain_head` return an error result, because they cannot continue.
- **No reducer**: the tools have no app reducer, so `reconcile_logs` rejects nothing and `ignoredIds` is `[]`.
- **Bundle**: esbuild writes one file, `server/ectoflow-mcp.mjs` (committed), so the Power runs without `npm install`.
- **Formats**: `POWER.md` + `steering/` (Power format), `plugin.json` + `skills/` (Agent Plugins format in current kiro.dev docs), `mcp.json`.
- **No hooks** in the power.
- shortcut: reads whole file into memory (max 5 MB). Upgrade to streaming only if the limit is raised.
