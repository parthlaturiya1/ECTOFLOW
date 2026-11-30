# Requirements: ectoflow-core

1. When an event is appended, the system shall link it to the previous event by SHA-256 hash.
2. When `verify` is called on a log, the system shall return ok only if every hash and link is intact.
3. If any field of any event is changed, then `verify` shall report the first broken index.
4. When two logs are reconciled, the system shall order events by earlier timestamp first, then by device id.
5. The system shall return the same reconciled log for `reconcile(a, b)` and `reconcile(b, a)`.
6. When a log is replayed, the system shall always produce the same grid state.
7. While running, the core shall not use `document`, `window` or `AudioContext`.
