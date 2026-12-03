# STWB Workbench 1.0.40 - Saved Snapshot Reference Synchronization

## Fixed
- `savedRawRef` is now updated synchronously whenever `savedRaw` changes after startup restore, fallback restore, workspace switching, save completion, or snapshot clearing.
- Navigation checks no longer wait for a React render before seeing the newly persisted raw snapshot.
- An operation started immediately after save completion will compare against the correct saved baseline.

## Effect
- Eliminates a short race where `awaitSaveIdle()` could finish, then still read the previous saved reference and incorrectly report unsaved changes.
- Startup and workspace-switch paths now initialize state and navigation refs from the same snapshot.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Saved-reference synchronization assertions pass across save and restore paths.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
