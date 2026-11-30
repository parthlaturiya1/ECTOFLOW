# B12 report: J3 must-fixes 5, 7, 9

Date: 2026-11-30. Node v26.13.1, Windows. Commits are small and have real dates.

## Changes vs the J3 list

| J3 # | Change | Where |
|---|---|---|
| 7 | `canonical` (values and keys), `append`, `appendAll`, `parseLog` (through `verify`) refuse a lone surrogate. Empty `device` refused. Both throw `LogError`. Test written first and seen failing (2 of 3 failed), then fixed. | `packages/ectoflow-core/src/log.ts`, `test/strings.test.ts`, spec R19 and design note |
| 5 | `.github/workflows/ci.yml`: push and pull_request, Node 20 and 22, `npm ci`, typecheck, `npm test`, both app builds, both guards, power bundle rebuild plus `git diff --exit-code`. Browser smoke on Node 22 with `CHROME_PATH=/usr/bin/google-chrome`, set `continue-on-error` because it has never run on GitHub. `"engines": {"node": ">=20"}` in root `package.json`. `package-lock.json` is tracked. | `.github/workflows/ci.yml`, `package.json` |
| 9 | README top: blackout story, one kernel and two apps with the proof line, why not git or a CRDT, live demo table with `LIVE_FLEET_URL` and `LIVE_SYNTH_URL`, CI badge for `parthlaturiya1/ECTOFLOW`. Honest limits kept. | `README.md` |
| extra | `vercel.json` for both apps (J3 deploy plan, unchanged). | `apps/*/vercel.json` |
| extra | Power bundle rebuilt, because it contains the core. It is byte-reproducible: a second build gave no diff. | `power/ectoflow-power/server/ectoflow-mcp.mjs` |

Core size now: 413 lines in 9 files (largest `log.ts`, 117). Limits: under 700 total, under 250 each. README says 413. Test count: 83 in 11 files (was 79 in 10; README updated; the full run also counts power tests).

No script a judge runs is Windows-only (smoke looks for `CHROME_PATH`, Mac and Linux paths; hooks say `npm test`).

## Commands and results

Clean clone of the local repo into `%TEMP%\b12clone` (HEAD at the README commit):

| Command | Result |
|---|---|
| `npm ci` | exit 0 (esbuild install-script warning only) |
| `npm run typecheck` | exit 0 |
| `npm test` | 83 passed, 11 files. First run in the fresh clone exited 1 and I did not capture why. Five later runs in the same clone all exited 0. See limits. |
| `npm run build -w apps/spectral-fleet` | exit 0 |
| `npm run build -w apps/phantasm-synth` | exit 0 |
| `node scripts/check-app-imports.mjs` | exit 0 |
| `node scripts/guard-kiro.mjs` | exit 0 |
| `npm run build -w @ectoflow/power` then `git diff --exit-code` on the bundle | no diff |

Real repo: `npm run smoke` at root: `SMOKE OK`, exit 0 (both apps, Chrome on Windows). Power tests: 19 passed.

## What I could not verify

- **CI never ran on GitHub.** Only the commands were run by hand. YAML was not linted by GitHub.
- **Smoke on ubuntu-latest.** The script finds `/usr/bin/google-chrome`, but it runs Chrome without `--no-sandbox`. On ubuntu 24.04 runners that may fail. The step is non-blocking for that reason.
- **Bundle check on Linux.** The bundle was byte-identical on Windows. If esbuild output differs on Linux, the CI step fails and the fix is to rebuild there.
- **One unexplained first-run test failure** in the fresh clone (cold start, probably the timing test `speed (G)`, which has a 500 ms limit). Not reproduced in 5 reruns.
- Node 20 was not run locally (only Node 26).
- Not done by me: push, commit author change, deleting tag `backup-before-date-fix`. Commit author is already the owner's name and email.

Skipped: no new test for `__proto__` payload keys (J3 said not a hole).
