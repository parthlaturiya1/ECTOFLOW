# Tasks: phantasm-synth

- [x] 1. Imports only `@ectoflow/core`, own reducer. _R1_ `apps/phantasm-synth/src/synth.ts`, checked by `scripts/check-app-imports.mjs` and the hook `apps-import-core-index`
- [x] 2. Knob moves dispatch a `param` event, audio follows state. _R2_ `session.ts`, `audio.ts`. Test "caps master gain and maps pad to pitch and filter"
- [x] 3. Out-of-range param returns the same state. _R3_ `synth.ts`. Test "accepts a param in range and rejects the rest with the same object"
- [x] 4. `noteOn` with a nonce. _R4_ `session.ts`. Test "tracks notes and pad, rejects double on and stray off"
- [x] 5. Save a preset with `serialize(log)` and `head(log)`. _R5_ `session.ts` (`exportPreset`). Test "export then import gives the same log, head and settings"
- [x] 6. Load a preset through `parseLog(text, head)`. _R6_ `session.ts` (`importPreset`). Tests "detects a changed event, a cut log, a wrong head and junk", "a loaded session continues the same chain"
- [x] 7. Play-back steps `replayUntil` over `seq`. _R7_ `session.ts` (`stateAtSeq`), `main.ts`. Test "demo is sorted, 30 s, and replayUntil by seq matches the live state"
- [x] 8. `AudioContext` only in the app. _R8_ `audio.ts`; the core guard test forbids it in the core
- [x] 9. Presets by name, only accepted events logged. Tests "applies every preset by name only", "logs only accepted events and the chain verifies", "only accepted events enter the log (dispatchIfAccepted)"
- [x] 10. Wake pill, silent demo at `?demo=synth`, kernel footer and chips, smoke script. `apps/phantasm-synth/scripts/smoke.mjs` (see docs/B8-REPORT.md)
- [ ] 11. Listen to the sound on real speakers. Not done: nobody has heard it.
