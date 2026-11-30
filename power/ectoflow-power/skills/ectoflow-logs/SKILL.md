---
name: ectoflow-logs
description: Verify, merge and explain EctoFlow event logs with the ectoflow MCP tools.
---

# EctoFlow logs

1. Call `verify_log` with the log path. Stop if `ok` is false and report `index` and `reason`.
2. To merge two logs, call `reconcile_logs` with `pathA` and `pathB`. Add `outPath` only when asked to save.
3. To describe a log, call `explain_head`.

A log is hash-chained, tamper-evident, not signed. Full rules: `steering/using-ectoflow-tools.md`.
