# STWB Workbench 1.0.45 - Atomic Functional Project Updates

## Fixed
- Functional `setProject(current => next)` calls now execute inside React's atomic state updater and receive the actual latest project state.
- Concurrent learning, sampling, validation, and conflict-resolution updates no longer compute from a stale closure-captured project object.
- Functional updates are restricted to the same project hash; cross-project replacement must use the explicit project-switch path with save and task guards.
- Direct project replacements retain existing save, dirty-state, and active-task safety checks.

## Effect
- Near-simultaneous learning actions cannot silently overwrite each other's project changes because both updaters read the latest committed state.
- LearningCenter's functional updates preserve ordering under React batching.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Atomic functional-setter assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
