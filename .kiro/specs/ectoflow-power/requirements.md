# Requirements: ectoflow-power (Kiro Power + stdio MCP server)

- **R1** The power shall ship steering that tells Kiro to write reducers in the app and never edit the kernel.
- **R2** The power shall expose exactly three MCP tools over stdio: `verify_log`, `reconcile_logs`, `explain_head`.
- **R3** When `verify_log` gets a log whose chain verifies, it shall return `ok`, the event count and the head hash. When the chain is broken, it shall return `ok:false` with the index and reason.
- **R4** When `reconcile_logs` gets two verified logs, it shall return the merged count, head and ignored ids, and shall write no file unless `outPath` is given.
- **R5** When `outPath` is given, the server shall write only a new `.json` file inside the workspace root and shall not overwrite an existing file.
- **R6** When `explain_head` gets a verified log, it shall return count, sorted devices, head, first and last `ts` (null if empty) and `KERNEL_INFO`.
- **R7** If a path is outside the workspace root (by `..`, absolute path or symlink), is not a file, or the file is over 5 MB, then the server shall return an error result and read nothing.
- **R8** If a tool fails for any reason, the server shall return an MCP error result with a short message and keep running.
- **R9** The power shall describe the log as hash-chained, tamper-evident, not signed.
- **R10** The power shall ship `POWER.md`, `plugin.json`, `mcp.json`, steering, README install steps and sample logs (one good pair, one tampered), and shall define no hooks.
- **R11** Where the user adds an app, the power shall tell Kiro to add a spec under `.kiro/specs/<app>` with EARS requirements.
- **R12** The server shall pick the workspace root as `ECTOFLOW_WORKSPACE_ROOT` if set, else the nearest ancestor of its working folder (then of its own script folder) that holds `.kiro` or `.git`, else its working folder. A relative path shall resolve against that root, then against the power folder. Nothing outside the root is read.
