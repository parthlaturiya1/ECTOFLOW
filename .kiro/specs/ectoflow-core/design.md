# Design: ectoflow-core

## Files (each under 250 lines, core under 700)

`types.ts` (types), `log.ts` (canonical JSON, eventId, append, verify, head), `replay.ts` (replay, replayUntil, snapshot, replayFrom), `reconcile.ts`, `store.ts`, `parse.ts`, `grid.ts` (example reducer), `index.ts` (the only public entry).

## Data model

- Body: `ts` (integer ms, >= 0), `device`, `type` (free text), `payload` (JSON object), optional `nonce`.
- `id = SHA-256(canonical(body))`. It does not change when logs are merged. R5, R8.
- Event = body + `seq`, `id`, `prev`, `hash`. `hash = SHA-256(seq|prev|id)`. The first `prev` is GENESIS (64 zeros).
- The body text is built and hashed once per event. Merging reuses `id` and only redoes the short link hash. R1.
- The log is hash-chained and tamper-evident. It is not signed: someone who edits an event can rebuild a full chain. Publish `head(log)` elsewhere to catch that. R2, R4, R17.
- Reducer: `(state, event) => state`. Returning the same object means "rejected". The kernel never looks into state.

## Reconcile rule

Union by `id`, sort by (`ts`, `device`, source `seq`, `id`), re-chain. Equal bodies are one event; use `nonce` to keep two. Limit: if two logs disagree on the order of the same events at one (ts, device), the lower `seq` wins.

**Clock rule (K1).** Order is by (`ts`, `device`, `seq`, `id`). `ts` comes first on purpose. A device whose clock goes backwards (writes ts 10, then ts 5) is reordered: the ts 5 event moves before the ts 10 event. The kernel does not trust per-device order over time, because then one rule could not give the same result in any merge order (commutative, idempotent). Fix a bad clock in the app: write a `ts` that is never lower than your last one. Same-ms events from one device keep their order via `seq`. Test: `test/hardening.test.ts` ("K1").

**Checkpoints (K7).** `replayFrom` checks the head hash only. The checkpoint `state` is trusted: a forged state with the right head is accepted. Only load checkpoints you made.

**Events are frozen (K6).** Events returned by `append`, `appendAll`, `dispatch` and `reconcile` are deeply frozen. Copy a payload before you edit it.

**Rejecting events.** `dispatch` always logs. `dispatchIfAccepted` logs only if the reducer changed the state, else returns `null`. If the reducer throws, nothing is logged and the error is rethrown (K4). A throwing subscriber does not stop the others and does not undo the event (K5): the first error is rethrown after all ran, or all go to `createStore(..., { onError })`.

## Errors

| Call | Bad input |
|---|---|
| `append`, `appendAll`, `dispatch`, `eventId` | throws `LogError` |
| `reconcile`, `createStore({log})`, `replayFrom` | throws `LogError` |
| `verify`, `parseLog` | never throw; return `{ok:false, index, reason}` |
| reducer | must not throw; reject by returning the same state. If it throws in `dispatch`, nothing is logged |
| payload with a hole, `Date`, `Map` or class instance | `LogError` |
| `replayUntil` with NaN or a non-integer | `LogError` |

## API list

`append`, `appendAll`, `verify`, `head`, `eventId`, `canonical`, `reconcile`, `replay`, `replayUntil`, `snapshot`, `replayFrom`, `createStore`, `parseLog`, `serialize`, `gridReducer`, `createGrid`, `GENESIS`, `LogError`, `KERNEL_INFO`. Added in B5: `store.dispatchIfAccepted(body)`, `reconcile(...).reasons`, `ReconcileOptions.explain`, `createStore(..., { onError })`. Signatures are in `docs/B2-REPORT.md` and `docs/B5-REPORT.md`.

## Test plan

- Property tests (fast-check): verify, tamper, reconcile commutative and idempotent, replay deterministic. R3, R6, R9.
- Bug tests A-F in `test/bugs.test.ts`. R5, R7, R8, R11, R12.
- API tests in `test/api.test.ts`: head, eventId, replayUntil, checkpoint, store, parseLog, ignored list, 5000-event speed. R2, R4, R10, R13, R14.
- B5 tests in `test/hardening.test.ts` (K1-K8, `dispatchIfAccepted`, `reasons`, `KERNEL_INFO`).
- Toy synth reducer in `test/reducer.test.ts`, imports only `index.ts`.
- Guards in `test/guards.test.ts`: R15, R16, R18, hook files.

**Strings (J3).** A lone surrogate (half of an emoji) cannot be written as UTF-8, so two different strings would hash the same. `canonical` refuses it, in values and keys. An empty `device` is refused in the body check. Both throw `LogError`; `verify` and `parseLog` therefore fail on such a log. Test: `test/strings.test.ts`.
- Speed is measured by hand (the target is 5000 events in about half a second). The speed test (G) uses limits 3x looser than that and skips its timing asserts when `CI` is set. It still runs the functionality.
