# STWB Workbench 1.0.4 - Child-Mode Failure Isolation

## Fixed
- Automatic sample results can no longer be submitted twice for the same sample item.
- A failed ordinary slot-mode sample still writes a slot counterexample and suspends the broad mode.
- A failed boundary-mode sample now writes the counterexample only to the matching boundary evidence ledger.
- Boundary sample failure suspends only the child boundary rule and does not poison or suspend the parent command-slot mode.
- Boundary rules immediately move to SUSPENDED and disappear from executable boundary suggestions.
- Failure alerts now distinguish broad-mode failures from child-boundary failures.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
