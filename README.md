# EctoFlow

One tiny kernel, two very different apps. Built for Kiroween 2026, Skeleton Crew track.

- **What it is:** a zero-DOM TypeScript kernel that keeps app state as a SHA-256 hash-chained event log. Two devices can work offline and merge later into one deterministic log.
- **What it proves:** a blackout crisis map and a WebAudio synth run on the same 406-line kernel. Neither app edits it.
- **What it is not:** the log is **hash-chained and tamper-evident, not signed.** It shows that a log was changed. It does not prove who wrote it.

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
npm install
npm test                      # all tests, whole repo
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

Measured on 2026-11-30: 79 tests in 10 files pass. Build sizes: spectral-fleet JS 26.6 kB (11.2 kB gzip), phantasm-synth JS 28.1 kB (11.7 kB gzip). Power bundle `server/ectoflow-mcp.mjs`: 766 KB (SDK and kernel inside).

## The Kiro Power and its 3 tools

`power/ectoflow-power` is a Kiro Power (`POWER.md`, `plugin.json`, `mcp.json`, steering, one skill) with a stdio MCP server on the official SDK. The tools run on the real kernel, so Kiro can check a log instead of guessing.

| Tool | Input | Returns |
|---|---|---|
| `verify_log` | `path` | `ok`, event count, head hash; or the first broken index and reason |
| `reconcile_logs` | `pathA`, `pathB`, optional `outPath` | merged count, head, ignored ids. Writes a file only if `outPath` is given, and never overwrites. |
| `explain_head` | `path` | count, devices, head, first and last `ts`, kernel version |

Paths stay inside the workspace root. Folders, symlinks out, and files over 5 MB are refused. Sample logs (one good pair, one tampered) are in `power/ectoflow-power/samples/`. This workspace already registers the server in `.kiro/settings/mcp.json`.

## Kiro features used

| Kiro feature | What we used it for | File path |
|---|---|---|
| Specs (EARS requirements, design, tasks) | One spec per part, with ticked tasks that name requirement ids, files and tests | `.kiro/specs/ectoflow-core/`, `.kiro/specs/spectral-fleet/`, `.kiro/specs/phantasm-synth/`, `.kiro/specs/ectoflow-power/` |
| Steering | Rules that always load: product, tech, structure, and "apps never edit the kernel" | `.kiro/steering/product.md`, `tech.md`, `structure.md`, `apps.md` |
| Hooks | 4 hooks on save: core tests, apps import only the core, `.gitignore` must not hide `.kiro`, demo length tests | `.kiro/hooks/*.kiro.hook` (see "Hooks" below) |
| MCP | Workspace server entry with the two read-only tools auto-approved | `.kiro/settings/mcp.json` |
| Power | Ships the MCP server, steering and a skill as one install | `power/ectoflow-power/POWER.md`, `plugin.json`, `mcp.json`, `steering/using-ectoflow-tools.md`, `skills/ectoflow-logs/SKILL.md` |

The full chain from spec to commit to test names is in `docs/SPEC-TO-CODE.md`.

## Spec requirement to commit and test

Short version. Hashes are from `git log` on this repo.

| Spec requirement | Commit | Test |
|---|---|---|
| core R1 to R4 chain, verify, head | `eb6c3ed` | `core.test.ts` "tampering with any event breaks verify" |
| core R5 to R8 reconcile | `eb6c3ed`, `284f47c` | `bugs.test.ts` A, B, F; `core.test.ts` "reconcile(a,b) equals reconcile(b,a)" |
| core R9 to R14 reducer, store, parseLog | `10bb973` | `api.test.ts`, `reducer.test.ts` |
| core R15 to R18 guards | `bd41276` | `guards.test.ts` |
| fleet R1 to R8 | `9976b54`, `aa6508c` | `apps/spectral-fleet/test/app.test.ts` |
| synth R1 to R8 | `e673e25`, `74cc80c` | `apps/phantasm-synth/test/synth.test.ts` |
| power R1 to R11 | `7a4c49f` | `power/ectoflow-power/test/tools.test.ts`, `stdio.test.ts` |

## Hooks

The four hook files in `.kiro/hooks/` use the IDE's `*.kiro.hook` JSON format (`when` / `then`). Current kiro.dev docs describe a newer v1 schema (`trigger` / `matcher` / `action` in `.kiro/hooks/*.json`) and say old hooks stay runnable and the IDE can upgrade them from the Agent Hooks panel. `docs/hooks-v1.example.json` has the same four hooks in v1.

| Hook file | Fires when you save | Runs |
|---|---|---|
| `test-core-on-save.kiro.hook` | `packages/ectoflow-core/src/**/*.ts`, `test/**/*.ts` | `npm test` |
| `apps-import-core-index.kiro.hook` | `apps/**/*.ts`, `*.js`, `*.mjs` | `node scripts/check-app-imports.mjs` |
| `guard-gitignore.kiro.hook` | `.gitignore` | `node scripts/guard-kiro.mjs` |
| `demo-length-on-save.kiro.hook` | `apps/**/src/demo*.ts` | the demo length test: sorted, fits in 40 s |

Hook commands say `npm test`, not `npm.cmd`, so they run on Windows, Mac and Linux.

## Honest limits

- **Not signed.** Anyone can rebuild a whole chain with new hashes. The head hash must be shared another way to catch that. A cut-short log is caught only when you check against the real head.
- **Clock rule.** `reconcile` sorts by `ts`, then device, then the writer's own `seq`. A device with a wrong clock can reorder events. This is written in `.kiro/specs/ectoflow-core/design.md` and pinned by a test.
- **Checkpoint state is trusted.** `replayFrom` checks that the checkpoint matches the log, not that its state is right.
- **Audio unheard.** The synth was never listened to by a person. Tests cover the pure parameter-to-sound map only, not real WebAudio output.
- **Power not loaded in the IDE.** The three tools are tested over stdio. Nobody has installed the Power in the real Kiro IDE yet (task 9 in `.kiro/specs/ectoflow-power/tasks.md`).
- The committed power bundle is built by hand. Rebuild it after any change in `power/ectoflow-power/src`. No test checks that it is current.
- No Lighthouse or axe run on the apps.
- docs/hooks-v1.example.json follows the kiro.dev v1 schema but was not loaded into the IDE.

## Use as a template

1. Copy the folder and run `git init`, or use "Use this template" on GitHub.
2. Keep `packages/ectoflow-core`. Add your app under `apps/<name>` with `"@ectoflow/core": "*"` as a dependency.
3. Write your own reducer `(state, event) => state`. Return the same state object to reject an event. Run it with `replay(log, reducer, initial)` or `createStore(reducer, initial)`. Never edit the kernel. `gridReducer` is an example.
4. Keep `.kiro/` in git. It holds the specs, steering and hooks that guide Kiro.

## License

MIT, Copyright (c) 2026 Parth Radheshyam Laturiya. Third-party notices are in `NOTICE`.
