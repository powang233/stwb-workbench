# STWB Workbench 1.0.10 - Direct Snapshot Migration Repair

## Fixed
- Repaired the malformed workspace migration regression test that accidentally nested one `it()` block inside another.
- Direct project snapshot restore now runs through `migrateProjectState`, not only imported backup files.
- Version 1 direct snapshots are upgraded to snapshot version 2 and workspace schema version 3 in one path.
- Current direct snapshots also receive boundary ledger count-map migration and missing learning collection defaults.
- Direct restore and backup import now use the same learning-state migration rules.

## Verification
- workspaceMigration.test.js compiles through esbuild.
- coreAdapter.js compiles through esbuild.
- coreAdapter JavaScript syntax check passes.
- screening-core TypeScript check passes.
- Release ZIP integrity check passes.
