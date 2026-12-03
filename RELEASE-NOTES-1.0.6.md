# STWB Workbench 1.0.6 - Reversible Boundary Validation

## Added
- Boundary validation can now be undone from Learning Center.
- Undo removes the corresponding positive or negative evidence and recalculates confidence, conflicts, file coverage, automation tier, and boundary status.
- A document is removed from coverage only when no other active validation from that document remains.
- Undoing the counterexample that suspended a child boundary clears its child suspension when the recalculated ledger is no longer suspended.
- Audit records remain immutable: undo appends `undoneAt` and `undoReason` rather than deleting history.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
