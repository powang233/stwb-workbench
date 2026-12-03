# STWB Workbench 1.0.21 - IndexedDB Project Migration Repair

## Fixed
- Project startup no longer replaces a migrated raw snapshot with the unmigrated `record.project` object from IndexedDB.
- Switching projects also migrates the stored project object before installing it into React state.
- Direct raw snapshot restore, backup import, startup restore, and workspace switching now all converge on `migrateProjectState`.

## Effect
- Legacy boundary evidence count maps, conflict histories, suspended modes, and schema-v3 defaults are retained after startup and project switching.
- The UI can no longer appear migrated while the active project state still uses a legacy structure.

## Verification
- coreAdapter JavaScript syntax check passes.
- ProjectContext import/use assertions pass for both IndexedDB load paths.
- Release ZIP integrity check passes.
- Dependency installation was unavailable in this sandbox, so no TypeScript/JSX build pass is claimed.
