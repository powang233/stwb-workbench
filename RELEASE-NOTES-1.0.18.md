# STWB Workbench 1.0.18 - Conflict State Rollback Integrity

## Fixed
- Rollback state tokens now include conflict resolution transaction history.
- Changing a conflict resolution from APPLIED to UNDONE invalidates stale rollback tokens.
- Automatic and boundary batch snapshots now include conflict resolution history.
- Batch rollback can no longer silently overwrite later conflict-learning changes.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
