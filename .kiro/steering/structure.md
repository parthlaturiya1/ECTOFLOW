---
inclusion: always
---
# Structure

- `packages/ectoflow-core`: the kernel. No DOM, no audio, no node imports. Files under 250 lines. Apps never edit it.
- `apps/*`: apps. They import `@ectoflow/core` only through its index, and bring their own reducer.
- `power/ectoflow-power`: Kiro Power.
- `.kiro/`: specs, steering and hooks. Tracked in git. Never add it to `.gitignore`.
