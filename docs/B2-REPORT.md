# B2 Report: kernel v2

Date: 2026-11-30. Repo: `ectoflow-monorepo`. No push. No apps built.

## Commands and results

| Command | Result |
|---|---|
| `npm test` (vitest run) | 5 files, 30 tests, all pass |
| `npm run typecheck` (tsc --noEmit) | clean, no output |
| Speed (5000 events, one run) | appendAll 69 ms, 5000 dispatches 85 ms, reconcile of 5000+5000 164 ms |

Tests by file: `core.test.ts` 7 (property tests), `bugs.test.ts` 7 (J1 bugs), `reducer.test.ts` 3 (toy synth reducer), `api.test.ts` 8, `guards.test.ts` 5.
Core size: 319 lines in 8 files, largest 92 lines. Limits: under 700 total, under 250 each.

## Commits (real dates, author = committer)

| Commit | What |
|---|---|
| 41e51d5 | Failing tests for bugs A-F. 6 of 14 tests failed at this commit. |
| e2ec601 | Fixes for A, B, D, E, F and integer checks. |
| 4d4d515 | Pluggable reducer, eventId, head, replayUntil, checkpoint, store, parseLog, reconcile report. |
| 2d89701 | API tests, speed check, package exports. |
| f6b2e7b | .kiro specs, steering, 3 hooks, scripts, guard tests. |

## FINAL frozen API (from `packages/ectoflow-core/src/index.ts`)

```ts
type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
interface EventBody { readonly ts: number; readonly device: string; readonly type: string;
                      readonly payload: { readonly [k: string]: Json }; readonly nonce?: string }
interface ChainedEvent extends EventBody { readonly seq: number; readonly id: string; readonly prev: string; readonly hash: string }
type Log = readonly ChainedEvent[]
type VerifyResult = { ok: true } | { ok: false; index: number; reason: string }
type Reducer<S> = (state: S, event: EventBody) => S      // same object back = rejected

const GENESIS: string
class LogError extends Error
canonical(v: Json): string                                // throws LogError on bad values
eventId(body: EventBody): string                          // throws LogError
append(log: Log, body: EventBody): Log                    // throws LogError; copies array
appendAll(log: Log, bodies: readonly EventBody[]): Log    // one copy; all or nothing
head(log: Log): string
verify(log: unknown, expectedHead?: string): VerifyResult // never throws
reconcile<S>(a: Log, b: Log, opts?: { reducer: Reducer<S>; initial: S;
             accept?: (s: S, e: EventBody) => boolean }): { log: Log; ignored: ChainedEvent[] }  // throws LogError on tampered input
replay<S>(log: Log, reducer: Reducer<S>, initial: S): S
replayUntil<S>(log, reducer, initial, until: { ts: number } | { seq: number }): S   // ts<=t or seq<=n
snapshot<S>(log, reducer, initial): Checkpoint<S>         // { state, head, count }
replayFrom<S>(cp: Checkpoint<S>, log: Log, reducer: Reducer<S>): S  // throws LogError if log does not hold the checkpoint
createStore<S>(reducer, initial, opts?: { log?: Log }): Store<S>
  // Store: dispatch(body): ChainedEvent, getState(): S, subscribe(fn(state, event)): () => void, log(): Log, head(): string
parseLog(input: unknown, expectedHead?: string): { ok: true; log: Log } | { ok: false; index: number; reason: string }  // never throws
serialize(log: Log): string
gridReducer: Reducer<GridState>; createGrid(w: number, h: number): GridState   // example reducer
```

Removed from v1: `apply`, `createState`, `replay(log, w, h)`.

## J1 must-fix list: how each was closed

| J1 item | Closed by |
|---|---|
| Bug A same-ms order | Sort key is (ts, device, source seq, id). Test `A` in `bugs.test.ts`. |
| Bug B tampered input | `reconcile` runs `verify` on both inputs, throws `LogError`. Test `B`. |
| Bug C cut-off log | `head(log)` and `verify(log, expectedHead)`; `parseLog(x, head)`. Tests in `api.test.ts`. |
| Bug D ids like `constructor` | `Object.hasOwn` in `gridReducer`; test with 4 names incl. `__proto__`. Synth test uses `constructor`. |
| Bug E throws on garbage | `canonical` rejects undefined, NaN, Infinity, -0, functions, bigint, symbols, depth over 64. `verify` and `parseLog` catch all and return a failure. Tests `E`. |
| ts/seq integers | `ts` must be a safe integer >= 0 and not -0 on append; `verify` rechecks every field. |
| Bug F dedupe | Rule written in code and design.md: equal bodies are one event. Optional `nonce` keeps two. Test `F`. |
| Bug G speed | Body text built and hashed once per event. `appendAll` and `dispatch` do not copy per event. Reconcile reuses `id` and redoes only the link hash. See numbers above. |
| Reducer pluggable | `replay(log, reducer, initial)`; `gridReducer` kept as example; README step 3 rewritten; toy synth reducer test imports only `index.ts`. |
| head, eventId, replayUntil, snapshot, store, parseLog, serialize, ignored list | All added, each tested in `api.test.ts`. |
| Signing | No keys. Docs, steering and specs say "hash-chained, tamper-evident, not signed". |
| Readonly fields | `EventBody` and `ChainedEvent` fields are `readonly`. |
| package.json | `types` and `exports` added. |
| Commit dates | All commits since 41e51d5 have real dates, author = committer. Old commits were not rewritten. |
| `.kiro` not ignored test | `guards.test.ts` runs `scripts/guard-kiro.mjs` (uses `git check-ignore`). |
| Kiro depth | EARS ids R1-R18 in core spec; tasks link `_Requirements:_`; design.md has data model, errors, test plan, API list; steering has front matter, plus `apps.md` with `fileMatch: apps/**`; 3 hooks; specs for spectral-fleet, phantasm-synth, ectoflow-power. |
| EARS line 7 | Now R15: "The core source shall not reference document, window or AudioContext." |

## Hooks

Files are `.kiro/hooks/*.kiro.hook` as asked: `test-core-on-save` (`npm test`), `guard-gitignore` (`node scripts/guard-kiro.mjs`), `apps-import-core-index` (`node scripts/check-app-imports.mjs`).
Note: Kiro docs for IDE 1.x (https://kiro.dev/docs/ide/whats-new-v1/hooks/) say the new format is `.kiro/hooks/*.json` with `version: "v1"`, and legacy `.kiro.hook` files still run and can be upgraded in the Agent Hooks panel. I did not open the IDE, so I did not see them load.

## Skipped or not checked

- Hooks not loaded in the real Kiro IDE (owner task).
- Real 2026 Devpost rules (category, video length) not checked (owner task).
- No ed25519 head signing, no undo event, no per-entity extras (`kind`, `label`): apps can do these in their reducer.
- Reconcile limit: if two logs disagree on the order of the same events at one (ts, device), the lower seq wins. A per-device counter would fix it.
- `.gitattributes` and a `@noble/hashes` NOTICE line not added.
- Old `core.test.ts` no-DOM test overlaps the new guard test; left as is.
- Speed numbers are one run on a memory-tight machine; the test limits are loose (200 ms, 400 ms for reconcile).
- Risk: the power and app folders are still stubs.
