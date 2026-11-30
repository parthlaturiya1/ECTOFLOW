# B11: Phantasm Synth round 3

Scope: `apps/phantasm-synth` only (plus this file and `docs/shots/synth-*`). No change to packages, Fleet, README, .kiro or root files. No push.

## Commands and results
| Command | Result |
|---|---|
| `npm.cmd test` (root) | 10 files, 80 tests passed |
| `npm.cmd run typecheck` (root) | clean |
| `node scripts/check-app-imports.mjs` | "apps import only the core index" |
| `npm.cmd run smoke -w apps/phantasm-synth -- --shots` | SMOKE OK (every check ok at 390x844, 1280x800, 1280x720) |

## Changes vs the J3 list
- **Alive with sound off, from 0 s:** a glowing trail follows the pad (real pad events 18-26 s). Before 18 s a visual-only "ghost cursor" draws a drifting path (it sends no events and makes no sound). Each noteOn lights its key (`hit` pulse), spawns a ripple and a particle burst, and wakes the ghosts. Each preset change flashes the scene and bursts particles. A chain strip shows the last 18 events and the newest pops in. Event count and head hash tick live. The `verify` chip lights on every real `verify` call. `replayUntil` and `parseLog` light on scrub, replay and import. `reconcile` stays dim because Synth never calls it.
- **Reduced motion:** scene held still, no particles, the full trail stays drawn, no ghost cursor.
- **Halloween motif (canvas):** moon, gravestones and crosses, 3 floating ghosts, 3 bats. Ghost emoji in the header with the Fleet float animation. Fleet's exact title CSS from B10 (Georgia, 0.22em, violet glow, phone size rule, `.side h2`). Palette stays teal/violet.
- **Buttons:** Tamper test, Export and Import share the same chip style (`ghostbtn`) and violet hover glow.
- **Tap targets (<=900 px):** buttons, import label, keys at least 40 px, range sliders 40 px high. The keyboard at phone width shows 9 white keys (A3 up) so each is wider than 40 px, black keys are 40 px wide. Desktop keeps two octaves.
- **1280x720 scroll:** 58 px before, 41 px now (page 761 vs window 720). 1280x800 fits at 3 s and at 25 s (checked on screenshot). Not fully fixed at 720.
- **Audio:** master cap and tests untouched. New `AudioEngine.fadeOut()` (0.1 s fade, voices released) runs when the demo ends. Hiding the tab releases held keys and the pad, fades and suspends the context (`mute()`), and pauses the demo clock. Returning resumes sound only if it was on and not user-muted.
- **Smoke:** now also fails on any control under 40 px at 390 (it caught 39.8 px buttons, fixed), and checks the canvas changes between two frames 1 s apart (1811/5901 samples differed at 390). Console errors and horizontal scroll checks were already there. Fleet smoke untouched.

## Screenshots (I looked at them)
`docs/shots/synth-1280-{2s,12s,25s}.png`, `synth-390-{2s,12s,25s}.png` (390 at 2x).
I opened 1280 2 s and 25 s and 390 12 s. 1280 at 2 s: ghosts, bats, moon, stones, teal fog, a glowing key, chain strip with colored blocks. 25 s: long trail with sparks to the orb, chain strip full, no scrollbar. 390: header, wide chips, big pad with moon and ghosts, big keys. They look good. I did not open the 12 s 1280 shot or the 2 s and 25 s phone shots. Text and ripples can overlap busy areas in the phone pad.

## Not verified
- Sound: nobody listened. Fade-out and tab-hide logic is untested in a real browser tab switch.
- 1280x720 still scrolls 41 px.
- The phone keyboard shows A3 to B4 only, so demo notes outside that range have no key to light (bass, bells above B4).
- Real touch devices and browsers other than Chrome.
- No new unit tests (visual and audio-graph code). The smoke is the test.
