# STWB Workbench 1.0.32 - Save Navigation Coordination

## Fixed
- Workspace switching, closing, starting a new project, deleting a workspace, clearing a snapshot, and importing a backup now wait for any in-progress save.
- Destructive or navigation operations can no longer race the single-flight IndexedDB write.
- A failed in-progress save propagates to the requested navigation operation instead of silently discarding the failure.

## Effect
- Closing a project while Save is still writing cannot clear the active workspace first.
- Switching projects cannot install another project before the current save transaction completes.
- Deleting or importing workspaces cannot interleave with a pending write.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Save/navigation guard assertions pass for six operations.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
