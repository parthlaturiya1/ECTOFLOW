# Using the EctoFlow tools

- Before you read, quote or build on a log file, call `verify_log`. If `ok` is false, say the index and reason, and stop using that log.
- To combine two device logs, call `reconcile_logs` first without `outPath`. Show the count and head. Pass `outPath` (a new `.json` file) only when the user asks to save. It never overwrites.
- `ignoredIds` is empty here: the tool has no app reducer. Rejected events are found by the app's own `reconcile(a, b, { reducer, initial })` call.
- To describe a log (who wrote it, when, how many events), call `explain_head`. Quote the `head` hash and `kernel.version`.
- A log is hash-chained, tamper-evident, **not signed**. A valid chain proves the events were not edited after the fact. It does not prove who wrote them. Never write "signed".
- Never edit a log file by hand and never recompute hashes yourself. App code changes go in an app reducer under `apps/`. Do not edit `packages/ectoflow-core`.
- If a tool returns an error, show the message. Do not retry with a different path unless the user gave one.
