# Requirements: ectoflow-power (Kiro Power, not built yet)

- **R1** The power shall ship steering that tells Kiro to write reducers in the app and never edit the kernel.
- **R2** When the user asks for a new app, the power shall give a template with a reducer stub, a store and a test.
- **R3** The power shall include the hook that checks apps import only the core index.
- **R4** The power shall describe the log as hash-chained, tamper-evident, not signed.
- **R5** Where the user adds an app, the power shall add a spec under `.kiro/specs/<app>` with EARS requirements.
