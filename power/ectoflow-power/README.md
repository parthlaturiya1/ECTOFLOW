# ectoflow-power

A Kiro Power with a small stdio MCP server. It gives Kiro three tools that run on the real `@ectoflow/core` kernel.

| Tool | What it does |
|---|---|
| `verify_log(path)` | Checks the hash chain. Returns `ok`, `count`, `head`, or the `index` and `reason` of the first broken event. |
| `reconcile_logs(pathA, pathB, outPath?)` | Merges two verified logs. Returns `count`, `head`, `ignoredIds`. Writes only if `outPath` is given (a new `.json` file). |
| `explain_head(path)` | Event count, devices, head, first and last `ts`, kernel name and version. |

A log is hash-chained, tamper-evident, not signed.

## Safety limits

- Reads only under the workspace root: `ECTOFLOW_WORKSPACE_ROOT` if set, else the nearest folder above the working folder (or the script) that has `.kiro` or `.git`, else the working folder. Kiro starts the server inside `power/ectoflow-power`, so a repo-relative path like `power/ectoflow-power/samples/tampered.json` works. A path relative to the power folder works too. `..`, absolute paths outside it, and symlinks that lead out are refused.
- Max file size 5 MB. Only files, never folders.
- `outPath` must be a new `.json` file in an existing folder. It never overwrites.
- Every failure is an MCP error result with a short message. The server does not exit.

## Install in the Kiro IDE

Needs Node 20 or newer. The server is already bundled in `server/ectoflow-mcp.mjs`, so there is no install step.

**As a Power**
1. Open the Powers panel in Kiro.
2. Choose Add Custom Power, then Import power from a folder.
3. Select `power/ectoflow-power`.
4. Say "verify the ectoflow log samples/device-a.json" in chat.

**As a plain MCP server** (this repo already has it in `.kiro/settings/mcp.json`)
1. Open the repo as the Kiro workspace.
2. Open the MCP Servers view. `ectoflow` should show 3 tools.

## Develop

```
npm.cmd install            # repo root
npm.cmd run build -w @ectoflow/power     # rebuilds server/ectoflow-mcp.mjs
npm.cmd run samples -w @ectoflow/power   # rewrites samples/*.json
npm.cmd test
```

Commit the rebuilt `server/ectoflow-mcp.mjs` whenever `src/` changes.

`samples/device-a.json` and `device-b.json` are good logs that share one event. `samples/tampered.json` has one payload edited, so `verify_log` reports `bad id` at index 1.

## Files

`POWER.md` + `steering/` (Kiro Power format), `plugin.json` + `skills/` (Agent Plugins format, current kiro.dev docs), `mcp.json` (server config), `src/` (server and tools), `test/`.
