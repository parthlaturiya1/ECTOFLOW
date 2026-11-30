# B14 report

## What changed
- Committed the B13 deploy work (`b53ccbd`).
- Checked the 4 hooks the owner migrated in the IDE against [kiro.dev/docs/hooks](https://kiro.dev/docs/hooks/): `version: "v1"`, `hooks[]` with `name`, `trigger: PostFileSave`, regex `matcher`, `action {type: command, command}`. Each matches its legacy file (same command, same paths). Nothing lost, so I left the JSON as is.
- `git rm` of the 4 `*.kiro.hook` files and of `docs/hooks-v1.example.json` (now redundant).
- `guards.test.ts` now expects `*.json` v1 hooks: version v1, hooks array, name, trigger, action, valid matcher regex, no `npm.cmd`. `guard-kiro.mjs` needed no change.
- README hooks table and limits list updated. No other doc named `.kiro.hook` outside old B*-REPORTs.
- `apps/*/vite.config.ts`: comment "also offline from disk" reworded to "Serve dist with any static server (file:// fails in Chrome)". Comment only.

## Final hooks (`.kiro/hooks/`)
| File | Trigger | Matcher | Command |
|---|---|---|---|
| test-core-on-save.json | PostFileSave | core src/test .ts | `npm test` |
| apps-import-core-index.json | PostFileSave | apps .ts/.js/.mjs | `node scripts/check-app-imports.mjs` |
| guard-gitignore.json | PostFileSave | `.gitignore` | `node scripts/guard-kiro.mjs` |
| demo-length-on-save.json | PostFileSave | `apps/.*src/demo*.ts` | `npm test -- apps/spectral-fleet/test/app.test.ts -t "fits in 40 s"` |

## Checks (all green)
| Command | Result |
|---|---|
| `npm test` run 1 | 11 files, 83 tests passed |
| `npm test` run 2 | 11 files, 83 tests passed |
| `npm run typecheck` | exit 0 |
| `node scripts/check-app-imports.mjs` | ok |
| `node scripts/guard-kiro.mjs` | ok, 21 files |
| `npm run build:site` | site-dist built, exit 0 |

(Ran as `npm.cmd` in this PowerShell because scripts are disabled; the hooks say `npm test`.) Speed test passed both times, no tolerance change.

## Git log
- `b53ccbd` B13: GitHub Pages deploy, build-site script, drop per-app vercel.json
- `10746fa` hooks: switch to Kiro v1 JSON, drop legacy .kiro.hook, update guard test, docs, vite comments
- B14 report commit (this file), next.

## Left
- Matchers use `/`; on Windows the IDE may pass `\` paths. Not tested in the IDE.
- Not pushed. Branch `master`.
