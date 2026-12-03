# STWB Workbench 1.0.37 - Stale Save Completion Notice

## Fixed
- Save completion now compares the persisted raw snapshot with the latest live workspace raw state.
- If edits occur while IndexedDB is writing, the UI no longer reports the workspace as fully saved.
- The user receives an explicit message that the captured version was saved but newer changes still require another save.

## Effect
- In-flight edit preservation is now visible to the user, not only represented by `isDirty` internally.
- A normal save with no concurrent edits retains the standard success message.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Stale-save notice assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
