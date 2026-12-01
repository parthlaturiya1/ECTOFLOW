# EctoFlow

[![ci](https://github.com/parthlaturiya1/ECTOFLOW/actions/workflows/ci.yml/badge.svg)](https://github.com/parthlaturiya1/ECTOFLOW/actions/workflows/ci.yml)

![Spectral Fleet after a merge: banner, ops log, dropped orders](docs/shots/f1-fleet-1280-merged.png)
![Phantasm Synth with the wake prompt](docs/shots/f1-synth-1280-hero.png)

**The blackout story.** A storm cuts the power. HQ and a field crew can no longer talk. Each keeps sending trucks and writing orders. When the line comes back, the two records disagree. Who is right? EctoFlow keeps both as hash-chained logs, merges them into one order that is the same on both sides, and shows every order it had to refuse, with the reason.

**One kernel, two apps.** The same 413-line kernel (`packages/ectoflow-core`, no DOM, no Node) runs a blackout crisis map (`apps/spectral-fleet`) and a WebAudio ghost synth (`apps/phantasm-synth`). Neither app edits the kernel; a guard fails the build if they do (`scripts/check-app-imports.mjs`, a Kiro hook, and CI).

**Why this is not git or a CRDT.**
- Each app brings a typed reducer `(state, event) => state`. The kernel never learns what a truck or a knob is.
- Orders a reducer refuses are not lost silently: they come back with a reason ("Dropped orders" in the map).
- Every event is chained by SHA-256, so any edit shows up in `verify`. This is **tamper-evident, not signed**: it shows a log was changed, not who wrote it.
- The clock rule: merge order is by `ts`, then device, then `seq`. A device with a wrong clock can reorder its own events. This is written down and tested, not hidden.

## Why it matters / who pays

- **Before:** when a storm cuts the network, most dispatch tools stop or lose orders.
- **After:** every device keeps working offline, then merges with proof of who did what. One 413-line kernel, no server, MIT.
- **Who would pay:** emergency services, utilities and field-service companies, shipping, humanitarian groups, event crews. An audit trail of who did what is a compliance need for all of them.
- **Next steps (not built):** signed events, a real street map for the Fleet grid, a pilot with one field team.
- **What it is not:** not a CRDT library, not a map product, not for real dispatch. The Fleet grid is a training grid.
- **One measured number:** the Fleet demo merges two logs (17 events, 2 orders dropped) in 1.7 to 20 ms (typically about 6) in Chrome on one laptop (`performance.now()`, shown in the merge banner).

## Live demo

| App | Link |
|---|---|
| Spectral Fleet (blackout map) | https://parthlaturiya1.github.io/ECTOFLOW/fleet/?demo=blackout |
| Phantasm Synth (ghost synth) | https://parthlaturiya1.github.io/ECTOFLOW/synth/?demo=synth |
## The track pitch: one kernel, two apps

```
 apps/spectral-fleet              apps/phantasm-synth
 blackout crisis map              WebAudio ghost synth
 own reducer: fleetReducer        own reducer: synth reducer
          \                              /
           \     import "@ectoflow/core" (index only)
            v                          v
        +------------------------------------------+
        | packages/ectoflow-core  (no DOM, no node)|
        | append  verify  head  replay  replayUntil|
        | reconcile  createStore  parseLog         |
        +------------------------------------------+
                          ^
        power/ectoflow-power (Kiro Power, stdio MCP)
        verify_log | reconcile_logs | explain_head
```

The apps bring their own reducer `(state, event) => state`. The kernel never learns what a vehicle or a knob is. A guard script and a Kiro hook fail the build if an app imports anything but the kernel index.

## The two apps

| App | What you see | Demo link (Vite prints the address, usually port 5173) |
|---|---|---|
| `apps/spectral-fleet` | Two devices (HQ and Field) move vehicles on a map. BLACKOUT cuts them apart, each keeps its own chain. RECONNECT calls `reconcile`. Orders the reducer refuses show as "Dropped orders" with a reason. A time slider uses `replayUntil`. Tamper turns verify red. A proof manifest can be downloaded. | `/?demo=blackout` (40 s scripted story) |
| `apps/phantasm-synth` | Knobs, a pad and keys play a ghost synth. Every touch is a logged event. Presets are saved with their head hash and refused on load if the chain fails. A scrub bar replays the session. | `/?demo=synth` (30 s, silent until you press the wake pill) |

Both pages show a footer with the kernel version and chips that light up when a kernel call runs.

## Run and test

Needs Node 20 or newer. The same commands work on Windows, Mac and Linux. (On Windows PowerShell with scripts disabled, write `npm.cmd` instead of `npm`.)

```
npm ci
npm test                      # all tests, whole repo
npm run smoke                 # builds both apps, drives installed Chrome (set CHROME_PATH if not found)
npm run typecheck             # tsc --noEmit
node scripts/check-app-imports.mjs   # apps import only the core index
node scripts/guard-kiro.mjs          # .gitignore must not hide .kiro
npm run dev -w apps/spectral-fleet   # then open /?demo=blackout
npm run dev -w apps/phantasm-synth   # then open /?demo=synth
npm run build -w apps/spectral-fleet
npm run build -w apps/phantasm-synth
npm run build -w @ectoflow/power     # rebuilds power/ectoflow-power/server/ectoflow-mcp.mjs
```

Browser smoke scripts (build the app, serve it and drive an installed Chrome; see `docs/B7-REPORT.md` and `docs/B8-REPORT.md`): `npm run smoke -w apps/spectral-fleet`, `npm run smoke -w apps/phantasm-synth`.

Measured on 2026-11-30: 95 tests in 11 files pass. Build sizes: spectral-fleet JS 30.3 kB (12.5 kB gzip), phantasm-synth JS 34.5 kB (14.0 kB gzip). Power bundle `server/ectoflow-mcp.mjs`: 767 KB (SDK and kernel inside).

## The Kiro Power and its 3 tools

`power/ectoflow-power` is a Kiro Power (`POWER.md`, `plugin.json`, `mcp.json`, steering, one skill) with a stdio MCP server on the official SDK. The tools run on the real kernel, so Kiro can check a log instead of guessing.

| Tool | Input | Returns |
|---|---|---|
| `verify_log` | `path` | `ok`, event count, head hash; or the first broken index and reason |
| `reconcile_logs` | `pathA`, `pathB`, optional `outPath` | merged count, head, ignored ids. Writes a file only if `outPath` is given, and never overwrites. |
| `explain_head` | `path` | count, devices, head, first and last `ts`, kernel version |

Paths stay inside the workspace root (the repo folder, found by its `.kiro` or `.git`; override with `ECTOFLOW_WORKSPACE_ROOT`). Folders, symlinks out, and files over 5 MB are refused. Sample logs (one good pair, one tampered) are in `power/ectoflow-power/samples/`. This workspace already registers the server in `.kiro/settings/mcp.json`.

## Kiro features used

| Kiro feature | What we used it for | File path |
|---|---|---|
| Specs (EARS requirements, design, tasks) | One spec per part, with ticked tasks that name requirement ids, files and tests | `.kiro/specs/ectoflow-core/`, `.kiro/specs/spectral-fleet/`, `.kiro/specs/phantasm-synth/`, `.kiro/specs/ectoflow-power/` |
| Steering | Rules that always load: product, tech, structure, and "apps never edit the kernel" | `.kiro/steering/product.md`, `tech.md`, `structure.md`, `apps.md` |
| Hooks | 4 hooks that run when Kiro's agent saves a file: core tests, apps import only the core, `.gitignore` must not hide `.kiro`, demo length tests | `.kiro/hooks/*.json` (see "Hooks" below) |
| MCP | Workspace server entry with the two read-only tools auto-approved | `.kiro/settings/mcp.json` |
| Power | Ships the MCP server, steering and a skill as one install | `power/ectoflow-power/POWER.md`, `plugin.json`, `mcp.json`, `steering/using-ectoflow-tools.md`, `skills/ectoflow-logs/SKILL.md` |

The full chain from spec to commit to test names is in `docs/SPEC-TO-CODE.md`.

## Kiro Crew: what really happened

Kiro Crew sessions built and reviewed this project. A lead session dispatched worker sessions one at a time (core, Fleet, Synth, Power, hardening, CI, Pages, this polish round). Each worker started from a brief and reported back, and the lead re-ran the checks before accepting. Review panels scored the work: R0, J1 to J4 (J4 was the Board M gate, 7.6) and the three harsher panels P1 (7.7), P2 (6.4) and P3 (6.8). The panel notes are kept outside this repo (in a `review` folder next to it), so they are described here and not linked. `docs/F1-REPORT.md` and `docs/F2-REPORT.md` map each panel finding to a fix. Panel scores were given by AI reviewers, not outside judges.

## Spec requirement to commit and test

Short version. Hashes are from `git log` on this repo.

| Spec requirement | Commit | Test |
|---|---|---|
| core R1 to R4 chain, verify, head | `8f1f1ca` | `core.test.ts` "tampering with any event breaks verify" |
| core R5 to R8 reconcile | `8f1f1ca`, `dc1c742` | `bugs.test.ts` A, B, F; `core.test.ts` "reconcile(a,b) equals reconcile(b,a)" |
| core R9 to R14 reducer, store, parseLog | `3f4418d` | `api.test.ts`, `reducer.test.ts` |
| core R15 to R18 guards | `0df3324` | `guards.test.ts` |
| fleet R1 to R8 | `7392710`, `8db79f0` | `apps/spectral-fleet/test/app.test.ts` |
| synth R1 to R8 | `586c2a1`, `c817a67` | `apps/phantasm-synth/test/synth.test.ts` |
| power R1 to R11 | `d01b6c5` | `power/ectoflow-power/test/tools.test.ts`, `stdio.test.ts` |

## Hooks

The four hook files in `.kiro/hooks/` use the Kiro v1 JSON format (`version`, `hooks[]` with `name`, `trigger` `PostFileSave`, `matcher` regex, `action`). Schema: [kiro.dev hooks docs](https://kiro.dev/docs/hooks/).

| Hook file | Fires when Kiro's agent saves | Runs |
|---|---|---|
| `test-core-on-save.json` | `packages/ectoflow-core/src/**/*.ts`, `test/**/*.ts` | `npm test` |
| `apps-import-core-index.json` | `apps/**/*.ts`, `*.js`, `*.mjs` | `node scripts/check-app-imports.mjs` |
| `guard-gitignore.json` | `.gitignore` | `node scripts/guard-kiro.mjs` |
| `demo-length-on-save.json` | `apps/**/src/demo*.ts` | the demo length test: sorted, fits in 40 s |

A `PostFileSave` hook fires when Kiro's agent saves or modifies a file, not on a manual save in the editor ([source](https://kiro.dev/docs/ide/whats-new-v1/hooks/)). To see a hook fire, ask Kiro to edit a file under the matching path.

Hook commands say `npm test`, not `npm.cmd`, so they run on Windows, Mac and Linux.

## Honest limits

- **Not signed.** Anyone can rebuild a whole chain with new hashes. The head hash must be shared another way to catch that. A cut-short log is caught only when you check against the real head.
- **Clock rule.** `reconcile` sorts by `ts`, then device, then the writer's own `seq`. A device with a wrong clock can reorder events. This is written in `.kiro/specs/ectoflow-core/design.md` and pinned by a test.
- **Lying clock.** Order uses a claimed `ts` and a device name. A device with no signature can win a conflict by claiming an earlier time, or by naming itself `a` to win ties. Signing events would fix it; it is not built.
- **`verify` ignores unknown fields.** A bare `verify()` does not check extra keys on an event (they are not in the hash). `parseLog` strips them, so the apps are safe. Code that calls `verify` directly should parse first.
- **Checkpoint state is trusted.** `replayFrom` checks that the checkpoint matches the log, not that its state is right.
- **Audio unheard.** The synth was never listened to by a person. Tests cover the pure parameter-to-sound map only, not real WebAudio output.
- **Power checked in the IDE once.** The three tools are tested over stdio. On 2026-11-30 the owner installed the Power in the real Kiro IDE; `verify_log` on `samples/tampered.json` answered "broken at index 1". The first try failed on a path, which led to the workspace-root fix (R12).
- The committed power bundle is built by hand (`npm run build -w @ectoflow/power`). The CI workflow rebuilds it and fails if it differs. That workflow has not yet run on GitHub.
- No Lighthouse run. axe-core (wcag2a, wcag2aa, wcag21aa, best-practice) found 0 violations on the landing, Fleet and Synth pages at 390x844 and 1280x800 (`scripts/shoot.mjs`, `docs/F1-REPORT.md`).
- The Power sample path works from the power folder. It has not been tried in the real IDE with the workspace elsewhere.

## Use as a template

1. Copy the folder and run `git init`, or use "Use this template" on GitHub.
2. Keep `packages/ectoflow-core`. Add your app under `apps/<name>` with `"@ectoflow/core": "*"` as a dependency.
3. Write your own reducer `(state, event) => state`. Return the same state object to reject an event. Run it with `replay(log, reducer, initial)` or `createStore(reducer, initial)`. Never edit the kernel. `gridReducer` is an example.
4. Keep `.kiro/` in git. It holds the specs, steering and hooks that guide Kiro.

## License

MIT, Copyright (c) 2026 Parth Radheshyam Laturiya. Third-party notices are in `NOTICE`.
