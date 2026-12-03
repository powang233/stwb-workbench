# STWB Workbench 1.0.26 - Atomic Normalized Save

## Fixed
- Save now normalizes the project first and serializes the normalized project, rather than serializing the pre-migration object.
- The raw workspace snapshot and the IndexedDB `project` field are generated from the same migrated project object.
- Dirty-state baseline after save now matches the project installed in React state.

## Effect
- Save no longer writes a normalized `project` beside a stale `raw` snapshot.
- Reloading from `raw` and loading from `record.project` produce the same learning structure.
- The project should no longer appear immediately dirty after a migration-only save.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Atomic normalized save assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
