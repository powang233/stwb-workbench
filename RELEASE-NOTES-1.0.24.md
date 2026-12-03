# STWB Workbench 1.0.24 - Functional Update Normalization

## Fixed
- The internal React project setter now normalizes both direct values and functional updates through `migrateProjectState`.
- Components using `setProject(current => next)` can no longer bypass project schema migration.
- The public `replaceProject` wrapper still handles project-hash changes and runtime reset behavior without double-applying functional updates.

## Effect
- Learning Center, automation, glossary, review, and stale-decision pages all receive normalized project state after every update style.
- Newly introduced learning fields remain initialized even when a component returns a partial or legacy-shaped project object.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- ProjectContext normalized setter assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
