# STWB Workbench 1.0.23 - Runtime Project Replacement Normalization

## Fixed
- The shared `replaceProject` entry point now normalizes every incoming project with `migrateProjectState` before installing it into React state.
- Project hash change detection uses the normalized project rather than the caller's raw object.
- New scans, imported analysis results, and other callers using `replaceProject` can no longer inject legacy learning structures into the active session.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- replaceProject normalization assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
