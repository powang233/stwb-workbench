# STWB Workbench 1.0.7 - Undo Recovery and Revalidation

## Fixed
- Undone boundary validations no longer block the same item from being validated again.
- Validation candidate calculations ignore audit entries marked with `undoneAt`.
- The undo control remains available while a child boundary is SUSPENDED, so a mistaken negative validation can actually recover the mode.
- Accept/reject controls are disabled when no currently valid unreviewed candidates remain.
- Undo is disabled when the boundary has no active validation record.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
