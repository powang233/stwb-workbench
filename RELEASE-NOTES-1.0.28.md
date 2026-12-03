# STWB Workbench 1.0.28 - Memoized Project Normalization

## Improved
- Project normalization is now memoized by project identity instead of being recomputed separately for every dirty-state serialization.
- Dirty-state generation and save reuse the same `normalizedProject` object.
- Save retains a defensive migration fallback if the memo is unavailable.

## Effect
- Large projects avoid repeated migration walks during unrelated workspace-state changes such as translation progress, glossary edits, or task updates.
- Dirty-state and save-time consistency remains unchanged.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Normalized-project memo assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
