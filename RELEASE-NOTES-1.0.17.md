# STWB Workbench 1.0.17 - Reversible Conflict Learning

## Added
- Every conflict resolution receives a transaction ID shared by all child-boundary evidence records.
- Applied conflict resolutions are shown in Learning Center with a grouped Undo action.
- Undo rolls back all positive and negative boundary evidence created by the resolution, recalculates rule status, and clears child suspensions where appropriate.
- The current item decision is also undone when its individual review snapshot is available.
- Conflict resolution history is persisted and initialized during workspace migration.

## Audit behavior
- Original audit records are retained and marked with `undoneAt` and `undoReason`.
- Resolution history changes from APPLIED to UNDONE instead of being deleted.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- workspaceMigration.js compiles through esbuild.
- Release ZIP integrity check passes.
