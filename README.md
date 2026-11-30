# EctoFlow

One tiny kernel, two apps. Built for Kiroween 2026 (Skeleton Crew).

- `packages/ectoflow-core`: zero-DOM TypeScript kernel. A SHA-256 hash-chained event log, a grid state machine, and offline `reconcile(logA, logB)`.
- `apps/spectral-fleet`: blackout crisis map (stub).
- `apps/phantasm-synth`: WebAudio synth (stub).
- `power/ectoflow-power`: Kiro Power (stub).

## Run the tests

    npm.cmd install
    npm.cmd test

## Use as a template

1. Click "Use this template" on GitHub, or copy the folder and run `git init`.
2. Keep `packages/ectoflow-core`. Add your own app under `apps/<name>` with `"@ectoflow/core": "*"` as a dependency.
3. Define your events by extending the event types in `packages/ectoflow-core/src/types.ts` and the `apply` function in `state.ts`.
4. Keep `.kiro/` in git. It holds the specs, steering and hook that guide Kiro.

## License

MIT
