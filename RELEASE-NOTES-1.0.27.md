# STWB Workbench 1.0.27 - Normalized Dirty-State Baseline

## Fixed
- The live `currentRaw` dirty-state snapshot is now generated from `migrateProjectState(project)`.
- Dirty-state comparison and save-time serialization therefore use the same normalized project structure.
- Migration-only differences no longer cause false unsaved-state warnings after a successful normalized save.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Dirty-baseline normalization assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
