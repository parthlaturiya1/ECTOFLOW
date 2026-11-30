# Requirements: spectral-fleet (blackout crisis map, built)

- **R1** The app shall import only `@ectoflow/core` and bring its own map reducer (or `gridReducer`).
- **R2** When a user moves a vehicle, the app shall `dispatch` a `move` event and redraw from the new state.
- **R3** While the device is offline, the app shall keep working from the local log.
- **R4** When two devices meet, the app shall call `reconcile` and show the `ignored` events as "dropped orders".
- **R5** If an imported log fails `parseLog`, then the app shall refuse it and show the reason.
- **R6** When the user drags the time slider, the app shall show `replayUntil` for that time.
- **R7** The app shall show `head(log)` so two people can check they hold the same log.
- **R8** If the app needs a change in the kernel, then the app shall not edit it and shall report the gap in `docs/`.
