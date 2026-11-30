# F2 report: apply the P4 top-5 fixes and the leftover items

Branch: `polish-2` (from origin/main 634b470). Head sha: `git rev-parse polish-2` (the last commit message names it too).
P4 = `review/P4-final-100.md` (kept outside the repo), section 4.

## Fix map

| # | P4 item | What changed | Where |
|---|---|---|---|
| 1 | Landing value line | Under the hero: "For crews that lose signal: a flood team, a field clinic, a relief convoy. No real deployment yet. This is a working demo." No invented users or numbers. | `site/index.html` |
| 2 | Synth silent at first view | First tap on the wake ghost or pill plays a short tune for the active preset (4 tunes, C minor pentatonic, played as real noteOn/noteOff events, so it is logged). With `?demo=synth` the tune plays first, then the sound demo starts 2.6 s later. Level meter (from the existing AnalyserNode) next to the wake pill. The big ghost card shrinks to a small chip at the top of the pad while a demo runs and hides once sound is on. Master cap and its test unchanged. New pure `tuneFor()` plus one test. | `synth.ts`, `main.ts`, `style.css`, `index.html`, `test/synth.test.ts` |
| 3 | Fleet on phone | At 600 px or less, the merge banner and chain badge sit right under the map (CSS `display:contents` plus `order`). At 390x844 at the merge moment: banner 399-467 px, badge 479-577 px, caption 593-637 px. All inside 844 px. | `spectral-fleet/src/style.css` |
| 4 | Louder blackout | Full-width fixed bar for 2 s: red "NO SIGNAL" at blackout start, green "MERGED in X ms" on merge. No blinking. Reduced motion: no slide, same static text. The bar is a live region, and the merge also prefixes the caption ("Merged in X ms."). The blackout caption already starts with "NO SIGNAL". | `main.ts`, `style.css`, `index.html` (Fleet) |
| 5 | Kiro visible in apps | Chip "Built with Kiro: 4 specs - 4 hooks - MCP power" linking to `/tree/main/.kiro` and `/tree/main/power/ectoflow-power`. Same style, snippet copied in both apps. Fleet: in the footer line. Synth: under the knobs (the side column was already at the fit limit). | both apps |
| 6 | og.png | 542 KB to 147 KB (palette 64 colors, ffmpeg), still 1200x630, same URL. | `site/img/og.png` |
| 7 | README | Test count 94 to 95, build sizes updated, F2 report linked. The "Audio unheard" and "Power not loaded in the IDE" limits stay: nothing in the repo proves otherwise. | `README.md` |

`scripts/shoot.mjs` got an `f2` mode that makes the shots and checks bars, phone order and the synth tap.

## Commands and results

| Command | Result |
|---|---|
| `npm test` (twice) | 95 passed, 11 files, both runs |
| `npm run typecheck` | clean |
| `node scripts/check-app-imports.mjs` | apps import only the core index |
| `node scripts/guard-kiro.mjs` | .kiro is not ignored (21 files) |
| `npm run build:site` | ok. Fleet JS 30.3 kB (12.5 gzip), Synth JS 34.5 kB (14.0 gzip) |
| `npm run smoke` | Fleet SMOKE OK, Synth SMOKE OK (first run failed the vertical fit; chip moved, then passed) |
| `node scripts/shoot.mjs f2` | Fleet bars: red "NO SIGNAL" and green "MERGED in 1.7 ms", full width, hidden after 2 s. Synth after a real mouse click: pill "Sound on", meter moves (scaleX 0.11 to 0.19), ghost card hidden. 0 console errors. scrollWidth equals viewport on all 3 pages at 390 and 1280 (1265 at 1280 is the page scrollbar). |

Shots (all looked at): `docs/shots/f2-landing-{390,1280}.png`, `f2-fleet-{390,1280}-blackout.png`, `f2-fleet-{390,1280}-merge.png`, `f2-synth-{390,1280}-before-tap.png`, `f2-synth-{390,1280}-demo.png`.

## Skipped or not checked

- Real audio: the tune and meter were not heard by a person; only the meter value was read in headless Chrome.
- Axe and Lighthouse not re-run (axe-core is not a repo dependency).
- Power in the real IDE, real phone: not done.
- Landing screenshots `site/img/fleet.webp` and `synth.webp` are the F1 versions (no bar, no chip).
- Fix 1 names no outside source or pilot; none exists in the repo.
- On the phone, a 2 s fixed bar briefly covers the header.