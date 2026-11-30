# Design: phantasm-synth

A WebAudio synth. Every knob, key and pad touch is an event in a hash-chained log. The sound is a pure function of the state the log replays to.

## Parts

| File | Job | Kernel calls |
|---|---|---|
| `apps/phantasm-synth/src/synth.ts` | state, `reducer` (param 0 to 1, notes, pad, presets), `toAudio` map, `MASTER_CAP` 0.35 | reducer only |
| `apps/phantasm-synth/src/session.ts` | `Session` (store, nonce for note events, `dispatchIfAccepted`), `exportPreset`, `importPreset`, `stateAtSeq`, `stateAtTs`, `demoScript` (30 s) | `createStore`, `dispatchIfAccepted`, `head`, `serialize`, `parseLog`, `verify`, `replayUntil` |
| `apps/phantasm-synth/src/audio.ts` | the only file with an `AudioContext` (R8). Reads `toAudio(state)`, holds no app logic | none |
| `apps/phantasm-synth/src/main.ts`, `style.css`, `index.html` | knobs, pad, keys, scrub, replay, wake pill, demo | through `session.ts` |
| `apps/phantasm-synth/src/kernelBadge.ts` | footer and chips that light when a kernel call runs | `KERNEL_INFO`, `head` |

## Flow

    knob / key / pad -> Session.send -> store.dispatchIfAccepted(reducer)
        accepted -> logged -> toAudio(state) -> AudioEngine
        refused (param outside 0..1, double noteOn) -> same state, nothing logged
    save preset -> serialize(log) + head(log) in one JSON file
    load preset -> parseLog(text, head) -> refuse on failure, else replace the session
    play back   -> replayUntil(log, reducer, initial, { seq }) step by step

## Decisions

- Only accepted events enter the log, so a replay always matches the live state (test "demo is sorted, 30 s, and replayUntil by seq matches the live state").
- Two note events in one millisecond get a `nonce` so the kernel does not count them as one.
- Master gain is capped in code, not by ear (test "master gain never exceeds the cap ...").
- Honest limit: nobody has listened to the audio. Tests cover the pure `toAudio` map only.
- The demo link is `?demo=synth` (`main.ts`). It starts silent; the wake pill turns sound on.
