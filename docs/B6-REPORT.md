# B6 Report: Kiro Power and stdio MCP server

Date: 2026-11-30. Repo: `ectoflow-monorepo`. No push. Changed: `power/ectoflow-power/*`, `.kiro/specs/ectoflow-power/*`, `.kiro/settings/mcp.json` (new), root `package.json` (workspace `power/*`), `package-lock.json`, `tsconfig.json` (include `power/*`). Not touched: `packages/ectoflow-core`, `apps/`.

## Commands and results

| Command | Result |
|---|---|
| `node scripts/check-app-imports.mjs` | `apps import only the core index` |
| `npm.cmd test` (whole repo) | 10 files, 76 tests, all pass (57 old + 18 handler tests + 1 stdio test) |
| `npm.cmd run typecheck` | clean, no output |
| `npm.cmd run build -w @ectoflow/power` | writes `server/ectoflow-mcp.mjs` (766 KB, SDK and core bundled) |

## Tools (real output from the handlers on `samples/`)

`verify_log {path:"device-a.json"}`
```
{"ok":true,"count":3,"head":"8e866eb1cac94f0e617bcda6b0dea5492f655b5d2e1b7f807a514880e49bd068"}
```
`verify_log {path:"tampered.json"}` (one payload edited)
```
{"ok":false,"index":1,"reason":"bad id"}
```
`reconcile_logs {pathA:"device-a.json", pathB:"device-b.json"}` (shared event counted once; nothing written)
```
{"ok":true,"count":4,"head":"64815b344ec724776b955b94ee0fcc377d9455009bdf258da070e69e53a96a1c","ignoredIds":[],"wrote":null}
```
`explain_head {path:"device-a.json"}`
```
{"ok":true,"count":3,"devices":["radio-1"],"head":"8e866eb1...d068","firstTs":1000,"lastTs":4000,"kernel":{"name":"@ectoflow/core","version":"0.1.0"}}
```
`verify_log {path:"../package.json"}` returns an MCP error result (`isError:true`): `path is outside the workspace root: ../package.json`.

`ignoredIds` is always `[]` here: the tools have no app reducer. This is stated in the steering file.

## Bounds

Root from `ECTOFLOW_WORKSPACE_ROOT`, else the start folder. Real-path check on the nearest existing ancestor (blocks `..`, absolute paths, symlinks out). Files only, max 5 MB (stat before read). `outPath`: new `.json` file, existing folder, never overwrites. Tools throw `ToolError`; `server.ts` turns every throw into an error result and the process stays up (the stdio test calls a failing tool, then checks the server still answers). Tests: traversal (`..`, absolute Windows and Unix paths, NUL, empty, non-string), missing file, folder, 5 MB + 1 byte, bad outPath, overwrite, tampered input, empty log.

## Files

`POWER.md` (front matter + steering), `steering/using-ectoflow-tools.md`, `plugin.json` + `skills/ectoflow-logs/SKILL.md`, `mcp.json`, `README.md` (IDE install steps), `src/server.ts`, `src/tools.ts`, `samples/` (`device-a`, `device-b`, `tampered`), `scripts/make-samples.ts`. Workspace entry: `.kiro/settings/mcp.json`. Spec: `.kiro/specs/ectoflow-power/{requirements,design,tasks}.md` (R1 to R11, tasks ticked with ids). No hooks. No `.kiro/steering/power-usage.md`: it would repeat the power's steering.

## Doc URLs used

- Create powers: https://kiro.dev/docs/powers/create/ (page updated Oct 8, 2026)
- Powers overview: https://kiro.dev/docs/powers/
- MCP configuration: https://kiro.dev/docs/mcp/configuration/
- POWER.md front matter (older Power format, still shown in guides): https://builder.aws.com/content/39DLiJ3W2dTp53IqbWNxsJYgcHB/a-guide-for-migrating-claude-code-skills-to-kiro-powers

The current Create powers page describes `plugin.json` + `skills/` + `mcp.json`, not `POWER.md`. The brief asked for `POWER.md`, so the Power ships both formats. `POWER.md` front matter fields come from the migration guide, not from the current kiro.dev page.

## Not verified

- Loading in the real Kiro IDE (Import power from a folder, tools showing in the MCP view). Task 9 in tasks.md stays unticked.
- That Kiro starts the Power server with the Power folder as working directory (`mcp.json` uses `server/ectoflow-mcp.mjs`). If not, use the workspace entry in `.kiro/settings/mcp.json`, which uses a path from the repo root.
- Which of `POWER.md` or `plugin.json` the user's Kiro version reads.
- The bundle is committed and was built here; rebuild after any `src/` change (README says so). No test checks it is current.
