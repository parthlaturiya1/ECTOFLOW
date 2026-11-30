# Design: spectral-fleet

A map of 8 by 5 cells (see `H` and `W` in `fleet.ts`) with vehicles for two devices, HQ and Field. The app owns its reducer. The kernel owns the log.

## Parts

| File | Job | Kernel calls |
|---|---|---|
| `apps/spectral-fleet/src/fleet.ts` | `fleetReducer` (built on `gridReducer`), `explainFleet`: why an order was refused | reducer only |
| `apps/spectral-fleet/src/engine.ts` | two logs (hq, field), blackout flag, `act`, merge, import, tamper and restore | `append`, `reconcile`, `replay`, `replayUntil`, `head`, `verify`, `parseLog`, `serialize` |
| `apps/spectral-fleet/src/demo.ts` | the 40 s scripted demo (`DEMO_SCRIPT`, `DEMO_MS`) | none |
| `apps/spectral-fleet/src/manifest.ts` | markdown proof: head, event ids and hashes, dropped orders, verdict | `head` |
| `apps/spectral-fleet/src/render.ts`, `main.ts`, `style.css` | canvas map, controls, time slider, import and export | through `engine.ts` |
| `apps/spectral-fleet/src/kernelBadge.ts` | footer and chips that light when a kernel call runs | `KERNEL_INFO`, `head` |

## Flow

    move -> Engine.act -> append to the log (both logs when online, one in blackout) -> redraw
    BLACKOUT: the two logs diverge (two heads)
    RECONNECT: reconcile(hq, field, { reducer: fleetReducer }) -> merged log + ignored orders
    ignored orders are shown as "Dropped orders", each with its reason (explainFleet)

## Decisions

- `Engine.act` appends every order. The reducer decides later: when `reconcile` replays the merged log, orders it refuses are returned as ignored and shown as Dropped orders.
- Time is a fake clock in the demo (`DEMO_MS` = 40000). The kernel sorts by `ts`, so a wrong device clock can reorder events. This is the clock rule in `.kiro/specs/ectoflow-core/design.md`.
- Imported logs go through `parseLog`. A failure shows its reason and changes nothing.
- The app never edits the kernel (R8). No gap was found, so `docs/` holds no gap note.
- The demo link is `?demo=blackout` (`main.ts`).

