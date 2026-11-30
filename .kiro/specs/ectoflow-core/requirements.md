# Requirements: ectoflow-core

Words follow EARS: Ubiquitous, Event-driven (When), State-driven (While), Unwanted (If/then), Optional (Where).

- **R1** When a body is appended, the core shall link the new event to the previous one by SHA-256 and give it `seq = index`.
- **R2** When `verify` is called, the core shall return ok only if every `seq`, `id`, `prev` and `hash` is intact, and, if `expectedHead` is given, only if the last hash equals it.
- **R3** If any field of any event is changed, then `verify` shall report the first broken index.
- **R4** If a log is cut short, then `verify(log, expectedHead)` shall report `head mismatch`.
- **R5** When two logs are reconciled, the core shall order events by `ts`, then `device`, then the writer's own `seq`, then `id`.
- **R6** When `reconcile(a, b)` and `reconcile(b, a)` run on the same inputs, the core shall return the same log.
- **R7** If an input log fails `verify`, then `reconcile` shall throw `LogError` and return nothing.
- **R8** When two events have the same `ts`, `device`, `type`, `payload` and `nonce`, the core shall count them once in `reconcile`.
- **R9** When `replay(log, reducer, initial)` runs, the core shall return the same state for the same log.
- **R10** Where a reducer returns the same state object for an event, the core shall list that event in `ignored` of `reconcile`.
- **R11** If a body has a non-integer `ts`, `undefined`, `NaN`, `Infinity`, a function or a bigint, then `append` and `dispatch` shall throw `LogError`.
- **R12** If `verify` or `parseLog` receives malformed input, then they shall return a failure and shall not throw.
- **R13** When `dispatch` is called on a store, the store shall append the event, apply the reducer and call each subscriber once.
- **R14** When `replayFrom` gets a checkpoint that does not match the log, the core shall throw `LogError`.
- **R15** The core source shall not reference `document`, `window`, `AudioContext` or `node:` modules.
- **R16** The core shall be at most 700 lines, and each file at most 250 lines.
- **R17** The core shall describe the log as hash-chained and tamper-evident, and shall not claim it is signed.
- **R18** The `.kiro` folder shall not be matched by `.gitignore`.
- **R19** If a string (value or key) holds a lone surrogate, or `device` is empty, then `append`, `canonical` and `dispatch` shall throw `LogError` and `verify` and `parseLog` shall fail. Test: `test/strings.test.ts`.
