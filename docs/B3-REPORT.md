# B3 Report: Spectral Fleet app

Date: 2026-11-30. Repo: `ectoflow-monorepo`. No push. `packages/ectoflow-core` not touched.

## What was built (`apps/spectral-fleet`)

Static Vite + TypeScript app, no backend, no runtime network calls. Imports only `@ectoflow/core` (checked by `node scripts/check-app-imports.mjs`: passes).

| File | Job |
|---|---|
| `src/fleet.ts` | Own map reducer. Wraps `gridReducer`, adds `block`/`unblock`; rejects moves onto blocked roads and onto taken squares. |
| `src/engine.ts` | No-DOM engine: two devices (HQ, Field), two hash-chained logs, blackout, `reconcile` on reconnect, `verify`/`head`, `replay`/`replayUntil`, tamper/restore, `parseLog` import, `serialize` export. |
| `src/manifest.ts` | `buildManifest()`: plain function, Markdown Crisis Audit Manifest (verdict, head, every event id + hash, device heads, ignored events). |
| `src/demo.ts` | The 40 s scripted incident as data, plus `applyStep`. |
| `src/render.ts`, `main.ts`, `style.css`, `index.html` | Canvas city (glow grid, hazard-tape roads, green hospitals, 5 vehicles with trails, fog, ghost, bat, vignette), UI, timeline. |

Requirements: R1 core index only. R2 click a square / arrow keys dispatch `move`. R3 works offline from local log. R4 reconnect shows `ignored` as "Dropped orders". R5 import refused with the `parseLog` reason. R6 timeline uses `replayUntil`. R7 both heads shown. R8 no kernel edits.

## How to run

```
npm.cmd install                          (repo root, once)
npm.cmd run dev -w apps/spectral-fleet   (dev server)
npm.cmd run build -w apps/spectral-fleet (dist/, opens offline)
npm.cmd test                             (inside apps/spectral-fleet: that folder only)
```
Deep link: `/?demo=blackout` plays the 40 s incident: 5 vehicles wake, HQ closes a road (0-3 s), BLACKOUT at 12 s, Field closes a bridge HQ cannot see, HQ sends the drone there, HQ and Field both send a vehicle to the same square, reconnect at 26 s (2 dropped orders: `drn-1`, `rsc-1`), tamper at 31 s (badge turns red), restore at 34.5 s (green). Manual: Blackout switch, HQ/Field "act as" toggle, Fleet list + click square or arrow keys, `B` blocks the selected vehicle's square, Tamper button, Manifest download.

## Results

| Check | Result |
|---|---|
| `npm.cmd test` in `apps/spectral-fleet` | 1 file, 5 tests pass (demo sorted and under 40 s; diverge then merge with exactly 2 dropped orders `drn-1`, `rsc-1`; tamper red / restore green; manifest has head, all ids and hashes, ignored events, BROKEN verdict, deterministic) |
| `npm.cmd test` at repo root | 6 files, 35 tests pass (30 core + 5 app) |
| `tsc --noEmit` (app) | clean |
| `npm.cmd run build -w apps/spectral-fleet` | ok, 200 ms. JS 24.6 kB (10.4 kB gzip), CSS 6.5 kB (2.3 kB gzip), HTML 3.5 kB |
| Screenshots | `docs/shots/laptop-1280.png` (demo at 29 s, after reconnect: 2 dropped orders, green badge). `docs/shots/phone-390.png` (demo at 22 s, blackout, ghost rings of Field positions). Headless Chrome already installed, no new install. |

## Kernel API gaps found (not fixed, by rule)

1. `reconcile` gives `ignored` as events only. It does not say WHY an event was rejected (road closed vs square taken). The app shows the event, not the reason.
2. No per-event "ignored" marker inside the merged log, so after a reconnect the app can only list ignored events for the current merge; a later reload loses that list.
3. `verify` reports the first bad index only; nothing to say what changed.
4. `replayUntil` takes `ts` or `seq`, fine, but the timeline needs `max ts` and the app reads the last event for it. A helper would be nice, not required.

## Skipped / not checked

- Phone screenshot: headless Chrome has a minimum window width above 390, so the 390 shot is a crop of a wider page and shows content cut at the right. Real phone layout (single column under 900 px) was NOT seen. Check on a phone or DevTools device mode.
- Never viewed the 40 s demo live in a real browser, only 2 frames. Animation smoothness, 60 fps and reduced-motion behaviour untested.
- No Lighthouse or axe run. Accessibility is by construction only: skip link, focus outlines, aria roles/labels, live regions, `prefers-reduced-motion` (animation off, instant moves), arrow-key control.
- No tests for the DOM/UI code or reducer edge cases beyond the demo path. No `tasks.md` exists in `.kiro/specs/spectral-fleet`, so no ticks were made.
- Emoji glyphs (vehicles, ghost, bat, tombstone) depend on the system emoji font.
- Tamper is simulated in memory (one mid-log event edited); the log is not signed, only hash-chained.
- Old forged-date commits remain parked per the conductor's decision.
