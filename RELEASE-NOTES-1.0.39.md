# STWB Workbench 1.0.39 - Live Dirty Navigation Guard

## Fixed
- Navigation safety now compares the latest live workspace raw state with the latest saved raw state after waiting for an in-progress save.
- Removed the sticky `lastSaveHadNewEdits` flag, which could continue blocking navigation after the user reverted changes back to the saved state.
- Runtime reset clears both raw-state references.

## Effect
- Navigation is blocked exactly while unsaved changes exist, not merely because changes once occurred during a save.
- Reverting edits back to the saved snapshot correctly restores the ability to switch, close, export, or import without an unnecessary extra save.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Live dirty-navigation guard assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
