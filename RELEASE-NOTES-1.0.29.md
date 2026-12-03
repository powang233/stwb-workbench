# STWB Workbench 1.0.29 - Immediate Translation Persistence

## Fixed
- Removed `useDeferredValue` from workspace persistence and dirty-state calculation.
- Save now serializes the current `translationsByFile` object, never a deferred older value.
- Dirty-state detection updates immediately when translation output changes.
- Closing or saving immediately after a translation update can no longer miss the latest translated units.

## Trade-off
- Dirty-state serialization may run more often during rapid translation updates, but persistence correctness takes priority. Project migration itself remains memoized.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Immediate translation persistence assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
