# STWB Workbench 1.0.47 - Latest-State Save Capture

## Fixed
- Save transactions now capture the authoritative latest project from `projectRef` instead of the render-closure project.
- Workspace runtime data is mirrored into `workspaceStateRef` and captured at save execution time.
- A save triggered in the same event cycle as a learning, review, translation, glossary, or task-state update now serializes the newly committed data.
- Memoized normalization is reused only when it belongs to the exact captured project object; otherwise the latest project is migrated directly.

## Effect
- `setProject(current => next); saveSnapshot();` in one event can no longer persist the previous project version.
- Rapid translation or glossary updates immediately followed by Save use the latest workspace state.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Latest project/workspace save-capture assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
