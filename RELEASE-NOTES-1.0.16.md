# STWB Workbench 1.0.16 - Conflict Decisions Train Boundaries

## Improved
- Manual boundary-conflict decisions now update each involved child boundary directly.
- A boundary whose recommended action matches the human decision receives full-weight positive evidence.
- Competing boundaries receive full-weight counterexamples and are suspended independently.
- Parent command-slot history is not polluted by conflict-specific evidence.
- Keep Unknown resolves only the current item and does not alter child-boundary evidence.
- Conflict-resolution evidence is written to the boundary validation audit with source `CONFLICT_RESOLUTION`.

## Effect
- Human conflict decisions teach the exact decision boundary rather than only resolving one item.
- Losing child rules stop participating immediately, while winning rules continue with recalculated confidence and status.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
