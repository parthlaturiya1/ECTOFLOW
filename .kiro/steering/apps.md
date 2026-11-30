---
inclusion: fileMatch
fileMatchPattern: "apps/**"
---
# Rules for app code

- Import from `@ectoflow/core` only. No deep paths like `@ectoflow/core/src/log`, no `../packages/...`.
- Write your own reducer `(state, event) => state`. Reject an event by returning the same state object.
- Never edit `packages/ectoflow-core`. If the kernel is missing something, write it down in `docs/` and ask.
- Keep `document`, `window` and `AudioContext` in the app, never in the core.
- Wall-clock `ts` is the device's guess. Use `nonce` for two equal events in one millisecond.
