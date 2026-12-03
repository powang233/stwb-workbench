# STWB Workbench 1.0.25 - Save Metadata Consistency

## Fixed
- ProjectContext now retains the record returned by `saveWorkspaceSnapshotChecked`.
- The displayed last-saved timestamp uses the authoritative IndexedDB `updatedAt` value instead of a separately generated browser timestamp.
- Save completion metadata now corresponds to the exact persisted revision and write time.

## Effect
- Project-center metadata and the active project's saved-state indicator no longer differ by separate timestamps.
- Multi-tab revision diagnostics have a consistent save time source.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Save metadata assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
