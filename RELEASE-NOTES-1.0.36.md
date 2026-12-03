# STWB Workbench 1.0.36 - In-Flight Edit Preservation

## Fixed
- Save now captures the exact project object used to generate the persisted snapshot.
- When the write finishes, React project state is replaced with the migrated saved project only if no newer project object has been installed meanwhile.
- Edits made while a save is in progress are no longer overwritten by the older save completion callback.
- Save capture references are cleared in `finally` on both success and failure.

## Effect
- A user can continue reviewing or editing while IndexedDB is writing without losing those newer changes when save completes.
- `savedRaw` still represents the exact persisted snapshot, so newer edits correctly leave the project dirty and require a subsequent save.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Save stale-overwrite guard assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
