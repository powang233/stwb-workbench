# STWB Workbench 1.0.46 - Synchronous Project Transaction Ref

## Fixed
- Project updates now use a synchronous `projectRef` as the authoritative latest project for transactional functional updates.
- Functional updater errors are raised during the calling action, so existing UI `try/catch` handlers can display them instead of errors surfacing later during React rendering.
- Consecutive learning actions update `projectRef` immediately before React state batching, preventing stale reads and lost updates.
- Save completion only installs the migrated saved project when `projectRef` still points to the exact project captured at save start.
- Direct and functional updates share one normalized commit path.

## Effect
- LearningCenter validation, sampling, rollback, and conflict actions remain sequential and error-reportable even under React batching.
- Cross-project functional updates remain rejected through the explicit project-switch rule.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Synchronous project-transaction assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
