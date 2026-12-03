# STWB Workbench 1.0.31 - Single-Flight Workspace Save

## Fixed
- Workspace save is now single-flight: repeated save requests return the same in-progress promise instead of starting concurrent IndexedDB writes.
- The in-flight lock is cleared in `finally`, including migration, serialization, revision-conflict, and storage failures.
- `isSaving` is also reset through the same `finally` path, removing duplicated success/error cleanup.

## Effect
- Double-clicking Save cannot create two writes with the same expected revision.
- Multiple UI callers invoking save concurrently receive one consistent result or error.
- Multi-tab revision checks remain authoritative without same-tab save races.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Single-flight save assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
