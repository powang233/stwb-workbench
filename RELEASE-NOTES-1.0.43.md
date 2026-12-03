# STWB Workbench 1.0.43 - Runtime Replacement Safety Gate

## Fixed
- `replaceProject` now blocks cross-project replacement while a save is in progress.
- Cross-project replacement is blocked while the active project has unsaved changes.
- Cross-project replacement is blocked while a translation task is active.
- Same-project functional updates remain allowed and continue through project normalization.

## Effect
- New scans or imported analysis results cannot replace the active project through the synchronous context setter while bypassing save and task guards.
- Internal navigation and direct runtime replacement now enforce the same transition conditions.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Runtime replacement guard assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
