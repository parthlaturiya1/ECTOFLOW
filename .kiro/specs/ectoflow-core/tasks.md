# Tasks: ectoflow-core

- [x] 1. Event types and canonical hashing. _Requirements: R1, R11_
- [x] 2. append, appendAll, verify, head. _Requirements: R1, R2, R3, R4_
- [x] 3. Pluggable reducer, replay, replayUntil, snapshot, replayFrom. _Requirements: R9, R14_
- [x] 4. reconcile with per-device order, input check, nonce, ignored list. _Requirements: R5, R6, R7, R8, R10_
- [x] 5. createStore, parseLog, serialize. _Requirements: R12, R13_
- [x] 6. Tests: bugs A-F, API, toy synth reducer, 5000-event speed. _Requirements: R1-R14_
- [x] 7. Guards: no DOM or node imports, size limits, `.kiro` not ignored. _Requirements: R15, R16, R18_
- [x] 8. Docs say "hash-chained, tamper-evident, not signed". _Requirements: R17_
- [x] 9. Apps use the core through its index only. _Requirements: R15_ `scripts/check-app-imports.mjs`, hook `apps-import-core-index`, test "apps import check passes on clean code and fails on a deep import". Apps: see specs spectral-fleet and phantasm-synth

