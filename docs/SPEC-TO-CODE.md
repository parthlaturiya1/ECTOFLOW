# Spec to code

Each row links a spec to the commits that built it and the tests that check it. Hashes are the real `git log` hashes of this repo after the author dates were fixed (see `docs/B9-REPORT.md` for old to new). Requirement ids are in `.kiro/specs/<name>/requirements.md`.

| Spec | Requirements | Commit | Subject | Tests that check it |
|---|---|---|---|---|
| ectoflow-core | R1 to R5, R9 | `8f1f1ca` | feat(core): hash-chained log, grid state, reconcile, property tests | `core.test.ts`: "accepts a fresh log", "tampering with any event breaks verify", "reconcile(a,b) equals reconcile(b,a)", "replay is deterministic" |
| ectoflow-core | bugs A to F | `e9df978` | test(core): failing tests for J1 bugs A-F (6 fail before the fix) | `bugs.test.ts` (7 tests, written first) |
| ectoflow-core | R5, R7, R8, R11, R12 | `dc1c742` | fix(core): same-ms order, refuse tampered input, ... | `bugs.test.ts` A, B, D, E, F |
| ectoflow-core | R9 to R14 | `3f4418d` | feat(core): pluggable reducer, eventId, head, replayUntil, checkpoints, store, parseLog, reconcile report | `api.test.ts`, `reducer.test.ts` |
| ectoflow-core | R1 to R14 | `08501b0` | test(core): API tests, 5000-event speed check, package exports | `api.test.ts` "5000 appendAll ... (median of 3)" |
| ectoflow-core | R15 to R18, tasks 7 to 9 | `0df3324` | docs(kiro): EARS ids, task links, design, steering front matter, 3 hooks, app and power specs, guard tests | `guards.test.ts`: R15, R16, R18, hook file format, apps import check |
| ectoflow-core | K1 to K8 | `2b1d1e7` | feat(core): harden after J2 (K1-K8), dispatchIfAccepted, reasons, KERNEL_INFO | `hardening.test.ts` (13 tests: K1 to K8, dispatchIfAccepted, reasons, KERNEL_INFO) |
| ectoflow-core | design | `b04f0af` | docs(core): clock rule, checkpoint trust, new API in design | `hardening.test.ts` K1 and K7 pin the documented behaviour |
| spectral-fleet | R1 to R8 | `7392710` | feat(spectral-fleet): blackout crisis map app, demo, manifest, B3 report | `apps/spectral-fleet/test/app.test.ts`: "is sorted, fits in 40 s", "diverges in blackout, merges on reconnect with 2 dropped orders", "tamper turns verify red, restore turns it green", "lists head, every event id and hash, and ignored events", "is deterministic and says BROKEN for a failed verdict" |
| spectral-fleet | R4, R7, phone layout | `8db79f0` | feat(fleet): kernel footer and chips, phone layout, drop reasons, smoke test | `app.test.ts` "every dropped order says why"; `apps/spectral-fleet/scripts/smoke.mjs` |
| phantasm-synth | R1 to R8 | `586c2a1` | feat(phantasm-synth): WebAudio synth driven by the kernel, presets, replay, B4 report | `apps/phantasm-synth/test/synth.test.ts` (9 tests: reducer accept and reject, notes and pad, presets, audio map, demo replay, export and import, tamper, loaded session) |
| phantasm-synth | R2, R4, wake pill | `c817a67` | feat(synth): no blur wall, wake pill, fits 800px, kernel footer and chips, dispatchIfAccepted, smoke test | `synth.test.ts` "only accepted events enter the log (dispatchIfAccepted)", "master gain never exceeds the cap ..."; `apps/phantasm-synth/scripts/smoke.mjs` |
| ectoflow-power | R1 to R11 | `d01b6c5` | feat(power): Kiro Power with stdio MCP server, 3 tools on the core, tests, spec | `power/ectoflow-power/test/tools.test.ts` (11 tests), `stdio.test.ts` ("initialize, tools/list shows exactly 3 tools, tools/call verifies a log") |
| steering and hooks | product, tech, structure, apps | `ee71069`, `0df3324` | docs: .kiro specs, steering, hook; docs(kiro): ... 3 hooks | `guards.test.ts` hook format test |

Not covered by a test: spectral-fleet R5 (import refusal, only the smoke script touches it), phantasm-synth audio output (nobody listened), power task 9 (load in the real IDE).

Note on hooks: the 4 hooks in .kiro/hooks/ (PostFileSave) fire when Kiro's agent saves a file, not on a manual save in the editor. To see one fire, ask Kiro to edit a file under its path.
