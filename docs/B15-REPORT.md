# B15 report: pre-push fixes

Date: 2026-11-30. Old head `4d39678` (34 commits, gmail and example.com authors). New head: see the last line of `git log` (the report commit itself comes after the checks below, so its hash is not written here). Backup of the old repo (with the old history and the `backup-before-date-fix` tag): `ectoflow-monorepo-backup` next to this folder (copied without node_modules, dist, site-dist).

## Changes

| # | Change | Commit subject |
|---|---|---|
| 1 | MCP root bug fixed. Root = `ECTOFLOW_WORKSPACE_ROOT`, else nearest ancestor of the cwd (then of the script folder) with `.kiro` or `.git`, else the cwd. Relative paths resolve against the root, then the power folder. Jail kept (`..`, absolute outside, symlinks, 5 MB, never throws). New spec R12. Bundle `server/ectoflow-mcp.mjs` rebuilt with `npm run build -w @ectoflow/power` (767,362 bytes); rebuilding again gives no diff. Tests added: owner's exact path `power/ectoflow-power/samples/tampered.json` with cwd = power folder (unit and real stdio e2e), absolute in-repo path, power-relative path, escape still refused, env override, `.git` marker. Docs: POWER.md, power README, README, spec requirements R12, design, tasks. | fix(power): find workspace root from .kiro/.git ... (R12) |
| 2 | Timing: `api.test.ts` speed (G) limits 3x (1500/1500/2400 ms), timing asserts skipped when `CI` is set, median of 3 kept. Note in `.kiro/specs/ectoflow-core/design.md`: speed is measured by hand. Board M named `guards.test.ts` too, but its 250/700 limits are line counts, not time, so I left them. Its import-guard test starts node 3 times with the 5 s default timeout, so I set 30 s. | test(core): loosen speed limits 3x ... |
| 3 | README numbers re-measured: 89 tests in 11 files, Fleet 26.90 kB (11.28 gzip), Synth 33.03 kB (13.50 gzip), power bundle 767 KB, kernel 413 lines (unchanged, 9 files). No other stale numbers found in README, SPEC-TO-CODE, specs. NOTICE re-saved as UTF-8, quote marks fixed. | docs: README measured numbers ..., docs: fix NOTICE quote marks |
| 4 | Fleet: NO SIGNAL strip bigger (18 px desktop 17, 14 px at 390 so it stays on one line), light text on a red box with border. Badge says "Both chains intact" in blackout, "Chain intact" when connected. Import of a shorter log says "Log imported (shorter than before)." New screenshots viewed at 390 and 1280: `docs/shots/fleet-390-*.png`, `fleet-1280-*.png`. No test pinned the old wording; no test added for the new wording (untested, smoke does not read it). | feat(spectral-fleet): bigger NO SIGNAL strip ... |
| 5 | History rewrite: all 39 commits (then) now have author and committer `Parth Radheshyam Laturiya <358900993+parthlaturiya1@users.noreply.github.com>`, same dates, committer date = author date. `git filter-branch --env-filter`, no git config change. Tag `backup-before-date-fix` deleted, `refs/original` deleted, reflog expired, `git gc --prune=now`. | (history) |
| 6 | Commit hashes in README and docs/SPEC-TO-CODE.md regenerated from the new log (old to new by position). Older `docs/B*-REPORT.md` still show old hashes on purpose (they are history). | docs: commit hashes in README and SPEC-TO-CODE after the author rewrite |
| 7 | Hooks wording (asked after the rewrite, so done as a normal commit after it): PostFileSave fires when Kiro's agent saves or modifies a file, not on a manual editor save (source: https://kiro.dev/docs/ide/whats-new-v1/hooks/). Reworded the 4 hook `description` and 2 `name` fields, README (table heading, summary row), SPEC-TO-CODE note; README line added: "To see a hook fire, ask Kiro to edit a file under the matching path." Specs had no "on save" claim. Hook file names (`*-on-save.json`) unchanged. | docs: hooks fire when Kiro's agent saves a file ... |

## Checks (after the rewrite, head a33a59a)

| Check | Result |
|---|---|
| `npm test` run 1 and 2 | 89 passed, 11 files, both runs |
| `npm run typecheck` | clean |
| `node scripts/check-app-imports.mjs` | apps import only the core index |
| `node scripts/guard-kiro.mjs` | .kiro is not ignored (21 files) |
| `npm run build:site` | site-dist ready |
| `npm run smoke` | SMOKE OK (Fleet and Synth) |
| Real stdio, cwd = power folder, no env | repo-relative `tampered.json` gives ok:false index 1 "bad id"; absolute in-repo path works; `../../../x.json` refused |
| `git log --format="%an <%ae> | %cn <%ce>"` | one line only: the noreply address |
| Author date = committer date | 0 mismatches |
| `git log --all -p` for gmail or example.com | no email. One hit: `https://example.com/auth` inside bundled SDK code (a URL, not an address) |
| `git tag`, `git for-each-ref` | no tags, only `refs/heads/master` |

## Could not verify

- Power in the real Kiro IDE (owner). Hooks firing in the real IDE (owner).
- Clean-clone `npm test` (Windows Application Control blocks new folders, per Board M).
- First CI run and Pages deploy on GitHub. Branch is still `master`; Pages workflow runs on `main` (push `master:main`).
- Something outside this work appended `.kiro` to `.gitignore` twice (once after the rewrite) and once added trailing blanks to `packages/ectoflow-core/src/index.ts`. I reverted both with `git checkout`. Likely the Kiro IDE or a hook on this folder. The guard would fail if it were committed. Check `git diff` before pushing.
- Not pushed.