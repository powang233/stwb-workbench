# STWB Workbench 1.0.42 - Active Task Navigation Guard

## Fixed
- Switching, closing, clearing, or replacing the active project is blocked while a translation task is running.
- Deleting the active workspace is blocked during an active task; deleting an unrelated saved workspace remains allowed.
- The guard runs after pending saves and unsaved-change checks, producing one deterministic transition path.

## Effect
- Internal workspace navigation now matches the existing browser unload protection for active translation tasks.
- Task checkpoints, leases, queue state, and in-memory translation output cannot be discarded by an internal project switch.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Active-task navigation guard assertions pass for five operations.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
