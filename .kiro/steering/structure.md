# Structure

- `packages/ectoflow-core`: the kernel. No DOM, no audio. Files under 250 lines.
- `apps/*`: apps. They import `@ectoflow/core` only through its index.
- `power/ectoflow-power`: Kiro Power.
- `.kiro/`: specs, steering and hooks. Tracked in git.
