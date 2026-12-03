# STWB Workbench 1.0.41 - Snapshot Clear Baseline Repair

## Fixed
- Clearing an IndexedDB snapshot now clears both `savedRaw` state and `savedRawRef` synchronously.
- `lastSavedAt` is cleared with the deleted snapshot.
- The active in-memory project remains open but immediately becomes dirty, enabling before-unload protection and requiring a new save before navigation.
- The notice now explains that the project still exists in memory and can be saved again to recreate the snapshot.

## Effect
- Snapshot deletion no longer leaves `isDirty=false` while navigation guards simultaneously treat the project as unsaved.
- UI dirty status, unload protection, and navigation checks use the same cleared baseline.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Snapshot-clear baseline assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
