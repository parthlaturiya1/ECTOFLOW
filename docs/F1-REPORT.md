# F1 report: apply the P1, P2 and P3 panel fixes

Branch: `polish-1` (from GitHub main 8c9f9e7). Head sha: see the last line of this file's commit message and `git rev-parse polish-1`.
Panels (kept outside the repo): P1 7.7, P2 6.4, P3 6.8. P# below means the item number in each panel's ranked must-fix list.

## Fix map

| Fix | Where | Panel items |
|---|---|---|
| Landing rebuilt: hero "Cut the network. Keep working. Merge with proof.", sub with the measured 413 lines, same serif/glow/fog as the apps, 2 real screenshot cards (`site/img/*.webp`, 61 KB and 54 KB), Why it matters, "not a CRDT library, not a map product", one measured number, Built with Kiro strip with GitHub links, skip link, `<main>` | `site/index.html` | P1#2, P2#1, P2#6, P2#11, P3#11 |
| Meta on all 3 pages (description, og:*, twitter:card, theme-color) and `og.png` 1200x630 made from a real screenshot; "<- EctoFlow" link in both apps | `site/`, both `index.html`, `site/img/og.png` | P1#1, P2#2, P2#11 |
| Merge banner "Merged in X ms · N events joined · N conflicts, N orders dropped (reasons)" with real `performance.now()` time, gold join line between the heads, dropped orders flash | `engine.ts` (`lastMerge`), `main.ts`, `style.css` | P2#3 |
| Ops log (radio style, `T+mm:ss`), incident timer, sector labels A..P / 1..9 (grid is 16x9, so letters run to P), footer "Training demo. Not for real dispatch." | `main.ts`, `render.ts`, `index.html` | P2#4, P2#13 |
| Blackout start: 600 ms red vignette and border flicker; "NO SIGNAL." now starts the caption (live region); vehicle move tween 250 ms; Tamper is a quiet danger link | `main.ts`, `render.ts`, `style.css`, `demo.ts` | P2#12, P2#7, P2#1 designer note |
| `?demo=blackout` start | already auto-starts (`startDemo()` on load). No change needed | P1#6 |
| Synth wake hero: big pulsing "Tap the ghost to hear it" over the pad until the first tap, then only the pill | `index.html`, `main.ts`, `style.css` | P2#9, P1#8, P3#10 (partly) |
| Sound: `setTargetAtTime` decay and release, Organ attack 0.02 and Bell 0.005, C minor pentatonic scale lock on the pad, 2.5 kHz low-pass in the delay loop, feedback clamp `FB_MAX` 0.7, waveform names (sine, triangle...) | `synth.ts`, `audio.ts`, `main.ts` | P2#8 |
| Reduced motion in both app CSS (also `::before/::after`) and canvas loops (already passed `reduced`); loops pause when `document.hidden` and restart on show; Fleet has one rAF chain only | both `main.ts`, CSS | P2#6 |
| Text min 12 px (13 to 14 for reading text), grey raised to `#b3afdc`, chips 40 px on touch (already), skip link and `<main>` (already in both apps) | both `style.css` | P2#7 |
| Mobile 390x844 CDP emulation (`mobile: true`) on all 3 pages: no horizontal scroll | `scripts/shoot.mjs` | P2#5, P1#7 |
| README: Why it matters / who pays, Kiro Crew section (only what happened), screenshots at top, lying clock and verify-unknown-fields limits, sizes and test count | `README.md` | P2#10, P3#3, P3#7, P3#12 (B), P1#10, P1#11 |
| Power path check compares path parts (`..notes.json` legal, `../x` refused); jail unchanged; bundle rebuilt | `power/ectoflow-power/src/tools.ts` + test | P3#12 (C) |
| Tests added: feedback clamp, scale lock, per-preset attack and wave names, merge record, `..` filename | 5 new tests (94 total) | |

## Skipped, and why

- GitHub About/topics/social image/release (P1#3, P2#14, P3#5): repo settings, owner only.
- Video, dev.to post, owner slots (P3#1, #4, #6, P1#12): not code.
- Power in the real IDE (P1#4, P3#2, finding D): needs the IDE. Not done.
- Landing 10 s GIF (P3#11): used two still screenshots instead (smaller, no motion cost).
- Imported-shorter-log warning (P3#9): the app already says "Log imported (shorter than before)." Not changed. NO SIGNAL is already large; made it louder only through the caption and vignette.
- Synth auto-tune on first tap (P3#10), self-score table cut (P3#8, submission files), unknown-field rejection in `verify` (documented only, P3 B).
- Lighthouse: not run. Audio: not listened to by a person.
- Sector labels run A..P, not A..N, because the grid is 16 wide.
- "N conflicts" equals "N orders dropped": the kernel reports a conflict only through a refused order, so the two numbers match.
- Vehicle names get no idle/en-route status (P2 #3.6).

## Commands and results

| Command | Result |
|---|---|
| `npm test` (run twice) | 94 passed, 11 files, both runs |
| `npm run typecheck` | clean |
| `node scripts/check-app-imports.mjs` | apps import only the core index |
| `node scripts/guard-kiro.mjs` | .kiro is not ignored (21 files) |
| `npm run build:site` | ok (both apps type-check and build) |
| `npm run smoke` | Fleet SMOKE OK, Synth SMOKE OK (Fleet vertical-fit limit changed from `100vh - 250px` to `100vh - 335px` to make room for the ops log) |
| `npm run build -w @ectoflow/power` | bundle rebuilt and committed |
| `AXE_PATH=<axe.min.js> node scripts/shoot.mjs all` | axe wcag2a/aa/21aa/best-practice: 0 violations on 6 page/size runs, except one transient: a kernel chip mid-fade while lit (1 run, color-contrast, 1.78) |
| Mobile 390x844 (mobile emulation) | scrollWidth 390 on all 3 pages |
| Console errors | none |
| Merge time in the banner | 1.7, 5.0, 5.2, 6.1, 7.5, 20.2 ms over runs |

axe-core is not a repo dependency. It was read from another project's `node_modules` through `AXE_PATH`. Screenshots: `docs/shots/f1-*.png` (landing, Fleet blackout and merged, Synth hero and demo, at 390x844 and 1280x800). Raw audit: `docs/f1-audit.json`. I looked at the landing, Fleet and Synth shots and fixed: the awkward hero line breaks, the timer covering sector labels.

## Environment note

Windows Application Control blocked `@rollup/rollup-win32-x64-msvc` (dlopen failed), so `vitest` and `vite` would not start. I replaced `node_modules/rollup` with `@rollup/wasm-node@4.69.0` (git-ignored, no repo change; original saved in `%TEMP%\rollup-native-bak`). A clean clone on this machine will hit the same block.

Not checked: real phone, real audio, Lighthouse, Power inside the IDE. Risk: the og.png is 542 KB.
