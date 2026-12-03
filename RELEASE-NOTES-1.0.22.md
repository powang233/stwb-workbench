# STWB Workbench 1.0.22 - Save-Time Project Normalization

## Fixed
- Both IndexedDB save functions now persist `migrateProjectState(project)` instead of the caller's potentially legacy project object.
- After a successful save, React project state is resynchronized to the same migrated object stored in IndexedDB.
- Save, startup load, and project switching now use one normalized project schema.
- This prevents a legacy in-memory object from being saved again after a successful load migration.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Save-path assertions confirm both persistence functions normalize project state and ProjectContext resynchronizes after save.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
