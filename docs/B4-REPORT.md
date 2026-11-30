# B4 Report: Phantasm Synth app

Date: 2026-11-30. Repo: `ectoflow-monorepo`. No push. `packages/ectoflow-core` and `apps/spectral-fleet` not touched. Memory-light: npm.cmd, no parallel jobs.

## What was built (`apps/phantasm-synth`)

Static Vite + TypeScript, no backend, no runtime network calls. Imports only `@ectoflow/core` (`node scripts/check-app-imports.mjs`: "apps import only the core index"). Shares no file with Fleet.

| File | Job |
|---|---|
| `src/synth.ts` | Own reducer (13 float params 0..1, pad x/y/down, held notes, preset name), 4 presets (Crypt Organ, Theremin Ghost, Haunted Bell, Graveyard Pad), and the pure map `toAudio(state)`. No DOM, no WebAudio. Master gain capped at 0.35. |
| `src/session.ts` | `Session` over `createStore`; only accepted events are logged. `stateAtSeq`/`stateAtTs` (kernel `replayUntil`), `provenance`, `exportPreset`/`importPreset` (`parseLog(x, head)`), the 30 s demo script. |
| `src/audio.ts` | The only `AudioContext`. Makes voices from `toAudio(state)`: 2 oscillators, lowpass filter, ADSR, feedback delay, compressor as a safety net, `AnalyserNode`. |
| `src/main.ts`, `style.css`, `index.html` | UI: wake overlay, XY seance pad (x pitch, y filter), 2-octave keyboard (mouse, touch, computer keys Z..I), sliders, scrub, replay, export/import, tamper test, provenance list, fog/particle canvas driven by the analyser. |

Events: `param {id,value}`, `pad {x,y,down}`, `noteOn/noteOff {note}` (with `nonce`), `preset {name}`. Pad moves are throttled to 40 ms, slider drags to 60 ms, values rounded to 3 decimals.

Features: Scrub slider = `replayUntil({seq})`, notes muted while scrubbing. "Replay session" = `replayUntil({ts})` stepped in real time through the audio. Preset provenance = list of `preset` events with seq and time. Export `halloween-soundscape.preset.json` holds format tag, head, settings, full log, and the line "tamper-evident, not signed". Import runs `parseLog(log, head)` plus a format check, shows "Imported: verified" or a red "Tampered or invalid: refused" with the reason. "Tamper test" flips one event in a copy and the badge turns red at that event. Deep link `/?demo=synth`: silent visual preview at once (visuals follow state, no audio), restarts with sound when the user taps "Tap to wake the ghosts". Plays once, 30 s.

Accessibility: skip link, labelled sliders and pad, keyboard play (letters for notes, arrow keys on the focused pad), volume slider, `prefers-reduced-motion` stops fog drift and particles, dialog overlay with a "look around without sound" option, focus outlines.

## How to run

```
npm.cmd install                            (repo root, once)
npm.cmd run dev -w apps/phantasm-synth     (dev server)
npm.cmd run build -w apps/phantasm-synth   (dist/, base "./")
npm.cmd test                               (inside apps/phantasm-synth)
```
Open `/?demo=synth`, tap the button. Screenshot helper: `&at=21000&shot=1` jumps the silent demo to 21 s and hides the overlay.

## Results

| Check | Result |
|---|---|
| `npm.cmd test` in `apps/phantasm-synth` | 1 file, 9 tests pass: reducer accept/reject (incl. `constructor`, `__proto__`), notes/pad, presets, audio map (volume cap, pad pitch, filter direction), only accepted events logged, demo sorted and within 30 s with `replayUntil` equal to live state, export/import round trip, tamper detection (edited event, cut log, wrong head, reordered events, junk input), loaded session continues the chain |
| `tsc --noEmit` | clean |
| `npm.cmd run build -w apps/phantasm-synth` | ok, about 170 ms. JS 26.0 kB (10.9 kB gzip), CSS 6.0 kB (2.2 kB gzip), HTML 3.6 kB |
| `node scripts/check-app-imports.mjs` | passes |
| Screenshots | `docs/shots/synth-laptop-1280.png` (demo at 21 s, Theremin Ghost, 130 events, verified, provenance of 3 presets). `docs/shots/synth-phone-390.png` (demo at 12 s). Headless Chrome already installed. |

## Kernel API gaps found (not fixed, by rule)

1. `store.dispatch` logs an event even when the reducer rejects it. The app checks `reducer(state, body) === state` first. A `dispatchIfAccepted` in the core would remove that duplicate.
2. No time-based timeline helper: the app re-folds the log with `replayUntil({ts})` on every frame during replay. Fine for a few hundred events; O(n) per frame for large logs. `snapshot`/`replayFrom` would help.
3. `parseLog` takes only a log. The preset wrapper (format, settings, head) is app code, so the head in the file is only checked against the log in the same file. An attacker who edits the whole file can rebuild a valid chain and head. That is why we say "not signed".
4. `ts` must be an integer, so the app rounds its clock itself.

## What I skipped or did not check

- I could not listen to the audio. WebAudio is not exercised by tests (no real `AudioContext`); only the pure `toAudio` map is. Sound quality, click-free note stops, and loudness are unchecked by ear. Volume is capped by code (gain 0.35 x volume, default 0.5) and a compressor.
- Phone screenshot is not a faithful 390 px view: headless Chrome here has a minimum window width, so the shot is a 390 px crop of a wider layout and the right edge looks cut. Responsive CSS (`min-width:0`, single column under 900 px) was added but not verified on a real phone.
- No real-browser test of touch, keyboard, import/export file dialogs, or Safari audio unlock. No Lighthouse or axe run.
- Pad keyboard play sets the pad down while an arrow key is held; no latching mode.
- Replay and scrub use a simple per-event state fold; long sessions (thousands of events) not timed.
- Risk: audio is created on the first pointer or key gesture anywhere on the page; some browsers may still keep it suspended until the wake button.
