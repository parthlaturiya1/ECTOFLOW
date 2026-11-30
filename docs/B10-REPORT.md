# B10 report: Spectral Fleet round 3

## Commands and results
| Command | Result |
|---|---|
| `npm test` (root) | 10 files, 80 tests passed (includes the new heads test) |
| `npm run typecheck` | exit 0 |
| `node scripts/check-app-imports.mjs` | "apps import only the core index" |
| `npm run smoke -w apps/spectral-fleet -- --shots` | SMOKE OK at 390x844, 768x1024, 1280x800, 1366x768, 1920x1080 |
| `npm run smoke` (root, new) | Fleet SMOKE OK, then synth SMOKE OK |

## Changes vs the J3 list
| J3 item | Change |
|---|---|
| Oddity: "chains drift apart" while heads equal at 12 s | Cause: the first event after the blackout is written at 14.5 s, so heads really are equal until then. The text in `src/main.ts` now says "no new events yet, so both heads still match" until heads differ, then "the two heads now differ. Each device wrote on its own." After merge: "Same head on both devices". Demo script unchanged. |
| Test pinning it | `test/app.test.ts`: equal at 12 s, different at 18.5 s (both devices wrote), equal after reconcile at 26 s. |
| Fit 800 px | Desktop (>900 px): map width capped by viewport height, 2-column fleet list and action buttons, compact header. Page height equals the window at 1280x800, 1366x768, 1920x1080, also in the merged state. Export and Import bottom edge: 611 px. |
| Tap targets 40 px | At <=900 px every button, switch, file button and the slider is at least 40x40. The smoke fails if any is smaller. Look unchanged. |
| Root `smoke` | Added to root `package.json`. Fleet smoke checks console errors, scroll, tap size, footer, chips at all five sizes. Synth smoke untouched. |
| Fonts for Synth | See snippet. |

## Font snippet (copy to Synth title)
```css
:root{--serif:Georgia,"Times New Roman",serif}
h1{margin:0;font:700 clamp(20px,3.2vw,30px)/1 var(--serif);letter-spacing:.22em;color:#ece6d6;text-shadow:0 0 18px #8b5cf6,0 0 2px #fff4}
/* subtitle under it */
.brand p{margin:3px 0 0;color:#8f87a8;font-size:12px;letter-spacing:.06em;font-family:system-ui,"Segoe UI",sans-serif}
/* phone, <=600px */
@media (max-width:600px){h1{font-size:19px;letter-spacing:.14em}}
/* section headings use the same serif */
.side h2{font:700 13px var(--serif);letter-spacing:.18em;text-transform:uppercase;color:#8f87a8}
```
No web font is loaded. It is the system serif (Georgia).

## Screenshots (looked at all three)
`docs/shots/fleet-1280-blackout.png` (about 12.5 s: both heads `550f6a37…8332e5`, text says no new events yet),
`docs/shots/fleet-1280-merged.png` (about 30 s: 2 dropped orders with reasons, same head),
`docs/shots/fleet-390-blackout.png` and `fleet-390-merged.png` (390x844 at 2x).
Other shots from 768 were not refreshed.

## Not verified
- No screenshot of the diverged state (about 19 s). The unit test covers it, the smoke does not.
- Real touch devices. Tap sizes are measured in headless Chrome with mobile emulation only.
- Browsers other than Chrome. Page height equals window height exactly at 800, so very small zoom or a browser bar may add a scroll.
