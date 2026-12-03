# STWB Workbench 1.0.20 - Schema and Anchor Rollback Integrity

## Fixed
- Rollback state tokens now include accepted parameter schemas, manual anchor evidence, and schema application history.
- Adding, removing, or changing a schema or manual anchor invalidates stale batch rollback tokens.
- Automatic and boundary batch snapshots now preserve accepted schemas, manual anchor evidence, and schema history.
- Safe rollback restores the exact schema and anchor-learning state captured before execution.

## Verification
- coreAdapter JavaScript syntax check passes.
- Release ZIP integrity check passes.
- Dependency installation stalled in the execution sandbox, so TypeScript and JSX build checks were unavailable in this run; no pass claim is made for them.
