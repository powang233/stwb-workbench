# STWB Workbench v1.0.92

## Rollback for applied structural rescan
- Added rollback preview for the most recent active structural rescan application.
- Rollback requires both an APPLIED audit and its pre-application snapshot.
- Explicit confirmation restores unknown rules, analysis, review queue and lifecycle from the snapshot.
- The apply audit becomes ROLLED_BACK and a dedicated rollback audit is written.
- Rollback fields are persisted and migrated for older projects.
