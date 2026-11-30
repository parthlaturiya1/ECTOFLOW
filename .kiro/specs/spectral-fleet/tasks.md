# Tasks: spectral-fleet

- [x] 1. Imports only `@ectoflow/core`, own reducer. _R1_ `apps/spectral-fleet/src/fleet.ts`, checked by `scripts/check-app-imports.mjs` and the hook `apps-import-core-index`
- [x] 2. Move a vehicle: dispatch and redraw. _R2_ `engine.ts`, `main.ts`, `render.ts`
- [x] 3. Work offline from the local log (blackout). _R3_ `engine.ts` (`setBlackout`, `act`). Test "diverges in blackout, merges on reconnect with 2 dropped orders"
- [x] 4. Reconcile on reconnect and show dropped orders with reasons. _R4_ `engine.ts`, `fleet.ts` (`explainFleet`). Tests "diverges in blackout, merges on reconnect with 2 dropped orders" and "every dropped order says why"
- [x] 5. Refuse an imported log that fails `parseLog`. _R5_ `engine.ts` (`importLog`)
- [x] 6. Time slider shows `replayUntil`. _R6_ `engine.ts` (`state(device, until)`), `main.ts`
- [x] 7. Show `head` of both logs, tamper turns verify red. _R7_ `main.ts`, `kernelBadge.ts`. Test "tamper turns verify red, restore turns it green"
- [x] 8. No kernel edits; no gap to report. _R8_ `git log -- packages/` shows no app commit touches it
- [x] 9. Demo: sorted, fits in 40 s, proof manifest. `demo.ts`, `manifest.ts`. Tests "is sorted, fits in 40 s", "lists head, every event id and hash, and ignored events", "is deterministic and says BROKEN for a failed verdict"
- [x] 10. Phone layout, kernel footer and chips, smoke script. `apps/spectral-fleet/scripts/smoke.mjs` (run with a browser, see docs/B7-REPORT.md)
- [ ] 11. R5 (import refusal) has no unit test. Only the smoke script exercises it.

