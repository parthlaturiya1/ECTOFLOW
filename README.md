# EctoFlow

One tiny kernel, two apps. Built for Kiroween 2026 (Skeleton Crew).

- `packages/ectoflow-core`: zero-DOM TypeScript kernel. A SHA-256 hash-chained, tamper-evident event log (not signed), pluggable reducers, a store, and offline `reconcile(logA, logB)`.
- `apps/spectral-fleet`: blackout crisis map (stub).
- `apps/phantasm-synth`: WebAudio synth (stub).
- `power/ectoflow-power`: Kiro Power (stub).

## Run the tests

    npm.cmd install
    npm.cmd test

## Use as a template

1. Click "Use this template" on GitHub, or copy the folder and run `git init`.
2. Keep `packages/ectoflow-core`. Add your own app under `apps/<name>` with `"@ectoflow/core": "*"` as a dependency.
3. Write your own reducer in your app: `(state, event) => state`. Return the same state object to reject an event. Run it with `replay(log, reducer, initial)` or `createStore(reducer, initial)`. You never edit the kernel. `gridReducer` is an example.
4. Keep `.kiro/` in git. It holds the specs, steering and hook that guide Kiro.

## License

MIT
