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

## Errors

| Call | Bad input |
|---|---|
| `append`, `appendAll`, `dispatch`, `eventId` | throws `LogError` |
| `reconcile`, `createStore({log})`, `replayFrom` | throws `LogError` |
| `verify`, `parseLog` | never throw; return `{ok:false, index, reason}` |
| reducer | must not throw; reject by returning the same state |

## API list

`append`, `appendAll`, `verify`, `head`, `eventId`, `canonical`, `reconcile`, `replay`, `replayUntil`, `snapshot`, `replayFrom`, `createStore`, `parseLog`, `serialize`, `gridReducer`, `createGrid`, `GENESIS`, `LogError`. Signatures are in `docs/B2-REPORT.md`.

## Test plan

- Property tests (fast-check): verify, tamper, reconcile commutative and idempotent, replay deterministic. R3, R6, R9.
- Bug tests A-F in `test/bugs.test.ts`. R5, R7, R8, R11, R12.
- API tests in `test/api.test.ts`: head, eventId, replayUntil, checkpoint, store, parseLog, ignored list, 5000-event speed. R2, R4, R10, R13, R14.
- Toy synth reducer in `test/reducer.test.ts`, imports only `index.ts`.
- Guards in `test/guards.test.ts`: R15, R16, R18, hook files.
