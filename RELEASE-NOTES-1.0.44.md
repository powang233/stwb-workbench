# STWB Workbench 1.0.44 - Functional Project Setter Repair

## Fixed
- The public `setProject` wrapper now resolves functional updaters before migration and project-hash checks.
- Calls such as `setProject(current => next)` no longer pass the updater function itself into `migrateProjectState`.
- Same-project learning, sampling, rollback, and conflict-resolution updates retain their existing functional-update behavior.
- Cross-project results produced by a functional updater still pass save, dirty-state, and active-task safety gates.

## Effect
- LearningCenter and other pages using functional project updates no longer risk replacing the project with a malformed object derived from a function.
- Project normalization and runtime replacement safety now work for both direct values and functional updater calls.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Functional public-setter assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
