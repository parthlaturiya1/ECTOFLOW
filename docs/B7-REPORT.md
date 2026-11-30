# B7 Report: Spectral Fleet fixes after J2

Date: 2026-11-30. Only `apps/spectral-fleet`, `docs/B7-REPORT.md` and `docs/shots/fleet-*` changed. No push.

## Commands and results

| Command | Result |
|---|---|
| `npm.cmd test` (root) | 10 files, 77 tests pass (76 + 1 new: dropped orders have reasons) |
| `npm.cmd run typecheck` (root) | clean |
| `npm.cmd run build -w apps/spectral-fleet` | ok |
| `node scripts/check-app-imports.mjs` | "apps import only the core index" |
| `npm.cmd run smoke -w apps/spectral-fleet` | SMOKE OK at 390x844, 768x1024, 1280x800 (also run with `-- --shots`) |

Smoke (`apps/spectral-fleet/scripts/smoke.mjs`): builds with vite, serves `dist`, opens `?demo=blackout` in installed Chrome via raw CDP over Node's built-in WebSocket (no new dependency). Mobile sizes use `Emulation.setDeviceMetricsOverride` with `mobile: true`. It fails on: console error or exception, sideways scroll, footer text not matching the wording, missing kernel chips, NO SIGNAL banner not below the map, header taller than 150 px on a phone. With `--shots` it also checks the dropped-order "Why" text and writes the screenshots.

## Changes vs the J2 list

| J2 item | Done |
|---|---|
| Must-fix 3 (phone) | NO SIGNAL banner moved out of the canvas, into its own row under the map (space reserved, no jump). Header is 2 rows at 390 (brand; HQ/Field, Blackout, Stop demo). Page padding 6 px at phone so the map is about 378 px wide. Vehicle labels 10 px minimum, bold, with shadow. No sideways scroll at 390, 768, 1280. |
| Must-fix 2 (footer, chips) | `src/kernelBadge.ts` (one file, plain DOM, classes `kernel-footer`, `kernel-chips`). Footer: `powered by @ectoflow/core v0.1.0 · head 1ec4cf74…513493 · 17 events`, live. At 1280 it sits at the bottom of the left column, under the timeline. Chips `reconcile · verify · replayUntil · parseLog` light for 600 ms when the engine calls them (`kernelHook` in `engine.ts`). |
| J2 Judge 2 item 3 (reasons) | `explainFleet` in `fleet.ts` passed as `explain` to `reconcile`. Dropped cards show "Why: road closed" or "Why: square taken". |
| `dispatchIfAccepted` | NOT used. Fleet never did reducer-then-dispatch. The engine appends every event on purpose, and the reducer decides at merge time. Switching would stop rejected orders from entering the log and change the story. |
| Wording | "Chain verified" is now "Chain intact" with "Tamper-evident, not signed." Manifest says "INTACT (tamper-evident, not signed)". |
| Favicon | Ghost emoji data URL already existed. Unchanged. |
| Contrast | Computed: grey text `#8f87a8` is 5.6:1 on panel, 5.96:1 on page; footer `#a79fc0` 7.6:1; red banner 5.9:1. All pass AA 4.5:1. No change needed. |
| Must-fix 9 (smoke) | Done, see above. |
| Button text | "Play 40 s demo" shortened to "Play demo" so it fits the phone row. |

Screenshots (looked at): `docs/shots/fleet-390-blackout.png`, `fleet-390-merged.png`, `fleet-768-*.png`, `fleet-1280-blackout.png`, `fleet-1280-merged.png`. At 1280 the dropped cards read "Why: road closed" and "Why: square taken".

## Could not verify

- A real phone, Safari, real fps. Emulated only.
- The 768 shots were written but I only viewed 390 and 1280.
- Reduced-motion look not checked.
- On phone the footer sits between the map and the chain panel (it lives in the map column), not at the very bottom of the page.
- The chip light-up (600 ms) is not asserted in smoke; the chips and wording are.
