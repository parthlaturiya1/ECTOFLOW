# B8: Phantasm Synth fixes after J2

Date: 2026-11-30 (IST). Scope: `apps/phantasm-synth`, `docs/shots/synth-*`, this file. No change in `packages/`, `power/` or `apps/spectral-fleet`. Not pushed.

Commit: `fa3946b feat(synth): no blur wall, wake pill, fits 800px, kernel footer and chips, dispatchIfAccepted, smoke test` (real date, author = committer).

## Commands and results

| Command (repo root) | Result |
|---|---|
| `npm.cmd run smoke -w apps/phantasm-synth -- --shots` | `SMOKE OK`, 0 FAIL lines (3 runs, last one 15:08 IST) |
| `npm.cmd test` | 79 of 79 passed (15:07, and again at 15:12 after this report was written). See "Flaky core timing test" below. |
| `npx.cmd vitest run packages/ectoflow-core/test/api.test.ts` | 8 of 8 passed (75 / 62 / 138 ms) |
| `npx.cmd tsc --noEmit -p apps/phantasm-synth` | exit 0 |
| `npm.cmd run build -w apps/phantasm-synth` | ok (tsc + vite, about 200 ms) |
| `node scripts/check-app-imports.mjs` | `apps import only the core index` |

Smoke output, last run (abridged, every check printed `ok`):

```
ok   vite build
ok   390x844: no sideways scroll (scrollWidth 390 <= 390)
ok   390x844: footer "powered by @ectoflow/core v0.1.0 · head ad2a178f…8a0023 · 7 events"
ok   390x844: kernel chips / canvas not blank / no full-screen overlay / wake pill / no lone "verified" / no console errors
ok   1280x800: no sideways scroll (scrollWidth 1280 <= 1280)
ok   1280x800: fits without vertical scroll (800 <= 800)
ok   1280x800: footer, chips, canvas, no overlay, pill, wording, no console errors
ok   1280x720: no sideways scroll (scrollWidth 1265 <= 1280)
info 1280x720: page height 778, window 720
SMOKE OK
```

### Flaky core timing test (not in my scope)

`packages/ectoflow-core/test/api.test.ts > speed (G)` asserts 5000 appends, 5000 dispatches and a 5000 reconcile each finish under 200 ms. While another process loaded the host (a `python` process with over 7000 CPU seconds; full suite took 8 to 10 s instead of 1.2 s), it measured 310 / 735 / 1037 ms and failed. Run alone it passes (75 / 62 / 138 ms). The full suite passed 79 / 79 twice when the host was quieter. This test does not touch synth code. Owner: core (`packages/` is out of my scope). Suggestion for the core owner: loosen the bound or skip it under CI load.

## What changed vs the J2 list

| J2 item | Done |
|---|---|
| J4 must-fix 2 / J5 must-fix 2 / ranked 4: blur wall | Full-screen dialog removed. `?demo=synth` starts the silent demo at once (pad orb, wisps, lit keys in the 2 s shot). A glowing "Tap to wake the ghosts" pill sits in the header. It shows the sound state: "Tap to wake the ghosts" / "Sound on" / "Sound off. Tap to turn on", with `aria-pressed`. Second tap fades out and suspends audio. Smoke checks no fixed element covers more than 80% x 50% of the screen. |
| J4 must-fix 3: 1280x800 scroll | Pad, keys, gaps, side panel tightened; actions in 2 columns. 1280x800: page 800 px, no scroll (smoke check). 1280x720: page 778 px, 58 px scroll (reported, not failed). 390x844: one column, scrolls down only, no sideways scroll. |
| J5 must-fix 1 / ranked 2: kernel footer + chips | `src/kernelBadge.ts` is a copy of Fleet's file (no cross-app import). Same classes `kernel-footer`, `kernel-chips`, same wording `powered by @ectoflow/core v0.1.0 · head xxxxxxxx…xxxxxx · N events`, live per render. Footer sits at the page bottom, chips under the action buttons. |
| Chip use | `verify`: on import and on Tamper test. `parseLog`: on import. `replayUntil`: on scrub, Replay, export (via `stateAtSeq`/`stateAtTs` in `session.ts`). `reconcile`: **never lit**. The synth has no merge; a "Merge two takes" action was not cheap enough inside this budget, so only the used chips light. |
| J2 Judge 2 must-fix 2: `dispatchIfAccepted` | `Session.send` now calls `store.dispatchIfAccepted(body)`; the extra reducer call is gone. New test: rejected `noteOff`/double `noteOn` do not enter the log. Frozen events: the app never edits an event; tamper test copies with spread. No change needed. |
| J6: wording | "Imported: verified" is now "Imported: chain intact". Badge says "Chain intact". UI and export note say "tamper-evident, not signed". Smoke fails if a lone "verified" shows in the page text. The tagline "verifiable event" stays (it is not the word "verified"). |
| J4 nice: favicon, contrast | Favicon is the ghost emoji SVG data URL (same as Fleet). Axis labels changed from half-transparent `#9a96c488` to `#b3afdc`. WCAG ratios computed with a node one-liner from the hex values (not axe): axis on `#0a0818` 9.50:1, subtitle `#9a96c4` on `#07060f` 7.23:1, dim text on panel `#110e22` 6.79:1, footer `#a79fc0` 8.03:1. All above 4.5:1. |
| Audio safety | Master gain: `Math.min(map.master, MASTER_CAP)` in `audio.ts` as a hard cap on top of `toAudio`, plus the existing compressor. Notes already release with a linear ramp (min 30 ms) before `stop`; mute fades master over about 150 ms before `suspend`. New test: for every preset at volume 0, 0.5, 1, master <= cap, release >= 30 ms, attack >= 5 ms, and no preset sets volume. Wake works on touch: gesture listeners now include `touchend` and `click` (iOS Safari unlock rule). |
| J2 ranked 9: smoke test | `apps/phantasm-synth/scripts/smoke.mjs` (copied from Fleet, adapted), `npm.cmd run smoke -w apps/phantasm-synth`. Builds, serves `dist`, real CDP `Emulation.setDeviceMetricsOverride` (390x844 dpr 2 `mobile: true`, 1280x800, 1280x720). Fails on console errors, exceptions, sideways scroll, missing/odd footer, chips, blank canvas, full-screen overlay, wrong pill text, lone "verified", 1280x800 vertical scroll. `--shots` writes the screenshots. |
| Reduced motion | Kept: canvas skips particles and drift, CSS turns off the pill pulse. |

## Screenshots (looked at all four)

- `docs/shots/synth-1280-2s.png`: pad glowing, orb, wisps, lit key, pill in header, footer at the bottom, no overlay.
- `docs/shots/synth-1280-12s.png`: Haunted Bell preset active, 49 events, provenance shows 2 presets, whole page fits 800 px.
- `docs/shots/synth-390-2s.png` and `synth-390-12s.png`: pill on its own row, presets wrap, pad big, knobs one column.

Old shots `synth-laptop-1280.png` and `synth-phone-390.png` are left as they were.

## Not verified

- **Sound.** Nobody can hear it here. Clicks, loudness, the 4 presets and the demo with sound are not checked by ear. The gain cap is checked only as numbers.
- Real phone and iPhone Safari audio unlock (touchend path is code, not tested on a device).
- Audio actually starting in Chrome after the pill tap (headless smoke does not tap).
- axe, Lighthouse, fps.
- 1280x720 still scrolls 58 px.
- `reconcile` chip never lights in this app.
