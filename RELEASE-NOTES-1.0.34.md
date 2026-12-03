# STWB Workbench 1.0.34 - Async Backup Inspection Repair

## Fixed
- ProjectCorePage now awaits the asynchronous `inspectSavedWorkspace` wrapper introduced by save coordination.
- Backup preview no longer treats a Promise as the preview object.
- Existing-workspace collision detection again receives the actual imported project hash.

## Effect
- Selecting a backup file correctly opens the import preview instead of producing an undefined project hash or malformed preview state.
- Backup inspection still waits for any in-progress save before reading the workspace state.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- ProjectCorePage async inspection assertion passes.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
