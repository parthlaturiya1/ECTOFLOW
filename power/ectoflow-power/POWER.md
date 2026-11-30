---
name: "ectoflow"
displayName: "EctoFlow"
description: "Check, merge and explain EctoFlow event logs. Three MCP tools run on the real @ectoflow/core kernel: verify_log, reconcile_logs, explain_head."
keywords: ["ectoflow", "event log", "hash chain", "tamper", "reconcile", "merge logs", "offline-first", "replay"]
author: "EctoFlow"
---

# EctoFlow Power

EctoFlow keeps app state as a **hash-chained, tamper-evident, not signed** event log. Two devices can work offline and merge later into one deterministic log. This Power gives Kiro three tools that run on the real kernel (`@ectoflow/core`), so it can check logs instead of guessing.

## Tools (MCP server `ectoflow`)

| Tool | Input | Returns |
|---|---|---|
| `verify_log` | `path` | `{ok:true,count,head}` or `{ok:false,index,reason}` |
| `reconcile_logs` | `pathA`, `pathB`, optional `outPath` | `{ok,count,head,ignoredIds,wrote}`. Writes only if `outPath` is given. |
| `explain_head` | `path` | `{count,devices,head,firstTs,lastTs,kernel}` |

The workspace root is `ECTOFLOW_WORKSPACE_ROOT` if set, else the nearest folder above the server (or its working folder) that holds `.kiro` or `.git`, else the working folder. Paths are relative to that root (a path relative to the power folder works too), or absolute inside it. Files outside it, folders, and files over 5 MB are refused with a plain error.

## Rules for Kiro

See `steering/using-ectoflow-tools.md`. In short: verify before you trust a log, never edit a log by hand, never say "signed".

## Setup

See `README.md`. The server is one bundled file, `server/ectoflow-mcp.mjs`. It needs Node 20 or newer and no install step.
