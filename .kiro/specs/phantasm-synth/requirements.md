# Requirements: phantasm-synth (WebAudio synth, not built yet)

- **R1** The app shall import only `@ectoflow/core` and bring its own reducer of float params and notes.
- **R2** When a knob moves, the app shall `dispatch` a `param` event with a value from 0 to 1 and update the audio node from the new state.
- **R3** If a `param` value is outside 0 to 1, then the reducer shall return the same state.
- **R4** When the user plays a note, the app shall `dispatch` a `noteOn` event, with a `nonce` if two fall in one millisecond.
- **R5** When the user saves a preset, the app shall write `serialize(log)` and `head(log)`.
- **R6** When the user loads a preset, the app shall run `parseLog(text, head)` and refuse a log that fails.
- **R7** When the user presses play-back, the app shall step `replayUntil` over `seq`.
- **R8** The `AudioContext` shall live in the app only, never in the core.
