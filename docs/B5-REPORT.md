# B5 Report: core hardening after J2

Date: 2026-11-30. Repo: `ectoflow-monorepo`. No push. Only `packages/ectoflow-core`, its spec design, and this file changed.

## Commands and results

| Command | Result |
|---|---|
| `npm.cmd test` (vitest run, whole repo) | 8 files, 57 tests, all pass (44 old + 13 new). App tests (14) pass, unchanged. |
| `npm.cmd run typecheck` (tsc --noEmit) | clean, no output |
| Speed (5000 events, one run) | appendAll 91 ms, 5000 dispatches 92 ms, reconcile 117 ms |

Each fix got its test first. Before the fix, 11 of 13 failed; K1 and K7 pin existing behaviour.

## What changed

| Item | Fix | Where |
|---|---|---|
| K2 | array holes throw `LogError` | `canonical` |
| K3 | non-plain objects (Date, Map, Set, class, RegExp) throw `LogError`; `Object.create(null)` is fine | `canonical` |
| K6 | events deep-frozen from `append`, `appendAll`, `dispatch`, `reconcile` | `deepFreeze` in `log.ts` |
| K4 | reducer runs before logging; a throw logs nothing and rethrows | `store.ts` |
| K5 | every subscriber runs; first error rethrown after, or all sent to `onError` | `store.ts` |
| K7 | doc line: checkpoint state is trusted; test pins it | design.md, `replay.ts` |
| K8 | `replayUntil` throws `LogError` for NaN, Infinity, non-integers | `replay.ts` |
| K1 | sort rule NOT changed. Documented as "Clock rule" in design.md; test pins it | design.md |

## API additions

```ts
store.dispatchIfAccepted(body: EventBody): ChainedEvent | null   // null = reducer rejected, nothing logged
createStore(reducer, initial, opts?: { log?: Log; onError?: (err: unknown) => void })
ReconcileOptions.explain?: (state: S, event: EventBody) => string
reconcile(a, b, opts?): { log: Log; ignored: ChainedEvent[]; reasons: Record<string, string> }  // reasons keyed by event id; {} without explain
const KERNEL_INFO: { name: "@ectoflow/core"; version: "0.1.0" }  // test checks it equals package.json
```

`ignored` is unchanged (`ChainedEvent[]`). Apps needed no edits.

## Size

Core `src`: 368 lines in 9 files (largest `log.ts`, 97). Limits: under 700 total, under 250 per file. Guard test passes. No DOM, audio or node imports in `src`.

## Skipped / risks

- Behaviour change: events are now frozen. An app that edits an event payload in place would throw. App tests pass, so none does today.
- `dispatch` with a throwing subscriber still throws (after all subscribers ran). Pass `onError` to avoid that.
- `parseLog` output is not frozen (J2 asked only for append, dispatch, reconcile).
- K9 (same device, same ts, logs disagree) stays the known `shortcut` in `reconcile.ts`.
- `KERNEL_INFO.version` is a copied const; bump it with package.json (the test fails if not).
- Nothing pushed. Not checked: apps in a browser.
