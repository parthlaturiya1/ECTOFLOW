# Design: ectoflow-core

Files (each under 250 lines): `types.ts`, `log.ts` (append, verify, canonical JSON, SHA-256 via @noble/hashes), `state.ts` (grid state machine, replay), `reconcile.ts`, `index.ts` (the one public API).

- Event body: `ts`, `device`, `type`, `payload`. Chain fields: `seq`, `prev`, `hash`.
- Hash = SHA-256 of canonical JSON (sorted keys) of seq, prev, body.
- Reconcile: union of bodies, drop duplicates, sort by (ts, device, canonical body), re-chain from genesis. Sorting a set makes it order independent.
- State: entities on a W x H grid. Invalid events (out of bounds, unknown id) are ignored, so replay never throws.
