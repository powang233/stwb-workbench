# STWB Workbench 1.0.5 - Validation Evidence Integrity

## Fixed
- Boundary validation now rejects duplicate use of the same item at the core API level, not only in the UI.
- Validation derives document identity from the current review item instead of trusting caller-supplied metadata.
- A validation item must still exist, remain undecided, match the command and slot, and still satisfy the context boundary.
- Boundary validation candidates are recomputed from the current review queue instead of relying on stale approval-preview IDs.
- Learning Center shows the number of remaining unreviewed candidates and always chooses a currently valid candidate.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
