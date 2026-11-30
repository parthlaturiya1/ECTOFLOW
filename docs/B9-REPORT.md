# B9 report: docs and Kiro depth

Date: 2026-11-30. Worker B9. Backup tag: `backup-before-date-fix` (points at the old head `6fa9873`).

## Result: all checks green

| Command | Result |
|---|---|
| `npm.cmd test` (whole repo, 3 runs after the fix, then once more at the end) | 10 files, 79 tests pass |
| `npm.cmd run typecheck` | exit 0 |
| `node scripts/check-app-imports.mjs` | "apps import only the core index", exit 0 |
| `node scripts/guard-kiro.mjs` | ".kiro is not ignored (21 files)", exit 0 |
| `npm.cmd test -- apps/spectral-fleet/test/app.test.ts -t "fits in 40 s"` (the new hook command) | 1 passed, 5 skipped |
| `git log` author date vs commit date | 0 commits differ (22 commits) |
| `npm.cmd run build -w apps/spectral-fleet` / `-w apps/phantasm-synth` | JS 26.60 kB (11.16 gzip) / 28.07 kB (11.71 gzip) |

I use `npm.cmd` here because PowerShell has scripts disabled. Hook files and README say `npm test`.

## What changed

- `README.md` rewritten: pitch, diagram, both apps with `?demo=blackout` and `?demo=synth`, commands, power and 3 tools, Kiro feature table, spec to commit table, hooks, honest limits. The word "stub" is gone from all files outside old reports.
- `.kiro/specs/spectral-fleet` and `phantasm-synth`: new `design.md` and `tasks.md`; "not built yet" removed from both requirements titles. Core task 9 ticked. Power specs checked against B6: they match (3 tools, 5 MB, `outPath` rules, no hooks, bundle, both formats). Power task 9 stays open (load in the real IDE).
- Hook added: `.kiro/hooks/demo-length-on-save.kiro.hook` (save of `apps/**/src/demo*.ts` runs the demo length test). The three old hooks are unchanged and already used `npm test`. Note: it matches only `spectral-fleet/src/demo.ts`. The synth demo lives in `session.ts`.
- `.gitattributes` (`* text=auto eol=lf`, binary media), `NOTICE` (full MIT text for @noble/hashes 1.8.0 and @modelcontextprotocol/sdk 1.32.2; names and copyright lines for the 7 other packages bundled in the power: zod, zod-to-json-schema, ajv, ajv-formats, fast-deep-equal, json-schema-traverse, fast-uri). Texts were read from `node_modules`.
- `LICENSE`: was MIT, 2026, "EctoFlow contributors". Now "Copyright (c) 2026 Parth Radheshyam Laturiya".
- `docs/SPEC-TO-CODE.md` with the new hashes. `docs/hooks-v1.example.json`.
- Flaky test fixed: `packages/ectoflow-core/test/api.test.ts` "5000 appendAll ...". It failed 3 of 4 runs before the change (dispatch took 209 ms against a 200 ms limit). It now takes the median of 3 runs and the limits are 500, 500 and 800 ms. Measured medians afterward: about 160, 110, 175 ms. Nothing else in `packages/`, `apps/` or `power/` was touched.
- Commit: `201cdfb` "docs: README, app specs design and tasks, demo hook, NOTICE, SPEC-TO-CODE, steadier speed test".

## Hook format finding

The existing files are `*.kiro.hook` JSON with `when` / `then` (old IDE format). The current kiro.dev page [What's new in 1.0: Hooks](https://kiro.dev/docs/ide/whats-new-v1/hooks/) (updated 2026-08-21) says the IDE now uses standalone `.kiro/hooks/*.json` files with `version: "v1"`, `trigger` (PostFileSave and others), `matcher` (regex) and `action`. It says the new schema replaces the old `.kiro.hook` format, that old hooks "remain runnable as legacy" and that the IDE offers an upgrade badge per hook in the Agent Hooks panel. I did not convert: the guard test requires `*.kiro.hook` and a double set would fire twice. `docs/hooks-v1.example.json` holds the same 4 hooks in v1. Not loaded in a real IDE.

## Rewritten commits (old to new sha)

Three commits had author date different from commit date (`96319e0` 14:30 vs 14:15:28, `e46555b` 14:40 vs 14:15:50, `d99f05f` 14:55 vs 14:18:25). Their author date now equals the committer date. `git filter-branch --env-filter` on `master` only. Because parents changed, every commit got a new hash (all 21).

| Old | New | Subject |
|---|---|---|
| `6fa9873` | `562437f` | docs: B8 report and synth shots |
| `fa3946b` | `74cc80c` | feat(synth): no blur wall, wake pill, fits 800px, kernel footer and chips, dispatchIfAccepted, smoke test |
| `e89b32b` | `91e4a7f` | docs: B7 report and fleet shots |
| `c6e4090` | `aa6508c` | feat(fleet): kernel footer and chips, phone layout, drop reasons, smoke test |
| `4b7b549` | `6353655` | docs: B6 report |
| `e4bb7e9` | `7a4c49f` | feat(power): Kiro Power with stdio MCP server, 3 tools on the core, tests, spec |
| `f3bb96f` | `b7d0d78` | docs: B5 report |
| `ef1eeeb` | `ca60606` | docs(core): clock rule, checkpoint trust, new API in design |
| `ad2ff42` | `bc1afbf` | feat(core): harden after J2 (K1-K8), dispatchIfAccepted, reasons, KERNEL_INFO |
| `d3dc89c` | `e673e25` | feat(phantasm-synth): WebAudio synth driven by the kernel, presets, replay, B4 report |
| `d783ed8` | `9976b54` | feat(spectral-fleet): blackout crisis map app, demo, manifest, B3 report |
| `a45af6d` | `6d509bc` | docs: B2 report |
| `f6b2e7b` | `bd41276` | docs(kiro): EARS ids, task links, design, steering front matter, 3 hooks, app and power specs, guard tests |
| `2d89701` | `3d0c12a` | test(core): API tests, 5000-event speed check, package exports |
| `4d4d515` | `10bb973` | feat(core): pluggable reducer, eventId, head, replayUntil, checkpoints, store, parseLog, reconcile report |
| `e2ec601` | `284f47c` | fix(core): same-ms order, refuse tampered input, hasOwn ids, strict canonical, integer ts, nonce |
| `41e51d5` | `1bbb16d` | test(core): failing tests for J1 bugs A-F (6 fail before the fix) |
| `5ea137c` | `f9ff7c1` | docs: B1 report |
| `d99f05f` | `eb6c3ed` | feat(core): hash-chained log, grid state, reconcile, property tests |
| `e46555b` | `401df96` | docs: .kiro specs, steering, hook |
| `96319e0` | `b92f63f` | chore: monorepo base, MIT license, README |

(`6fa9873` is the old head, now `562437f`.) The B1 to B8 reports still cite old hashes, as asked. My first filter-branch run used wrong shell syntax and changed hashes only; I reset `master` and the tag to `6fa9873` and ran it again correctly.

## Needs attention

- `?demo=blackout` exists in `apps/spectral-fleet/src/main.ts` (line 200) and `?demo=synth` in the synth `main.ts` (line 208). The README says what each does from the code. I did not run them in a browser in this task.
- Smoke scripts were not re-run (they need Chrome and take time). B7 and B8 report them passing.
- Nobody has listened to the synth audio. The power was not loaded in the real Kiro IDE. No Lighthouse or axe run.
- `docs/hooks-v1.example.json` matcher regexes are my reading of the docs, untested.
- Kernel line count in the README (406) uses a line count of `packages/ectoflow-core/src`; B5 said 368 before later changes.
- Nothing was pushed. Old hashes survive under the tag `backup-before-date-fix`. Delete the tag before publishing if you do not want old history.