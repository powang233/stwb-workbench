# STWB Workbench 1.0.30 - Save Error Boundary Repair

## Fixed
- Project migration and serialization now run inside the save operation's `try/catch` block.
- Serialization failures reset `isSaving`, populate `saveError`, and propagate through the existing save error path.
- A malformed project or oversized serialization can no longer leave the UI permanently stuck in a saving state.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Save error-boundary ordering assertion passes.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
