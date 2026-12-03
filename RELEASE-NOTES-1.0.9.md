# STWB Workbench 1.0.9 - Workspace Learning Migration

## Added
- Workspace project schema advances to version 3.
- Legacy boundary evidence ledgers are explicitly migrated to per-document positive and negative count maps.
- Missing boundary validation audit, boundary rules, and suspended mode collections are initialized during project migration.
- Backup import continues to support backup versions 1, 2, and 3.
- Added a migration regression case for legacy document arrays.

## Verification
- workspaceMigration.js compiles through esbuild.
- workspaceMigration.test.js compiles through esbuild.
- screening-core TypeScript check passes.
- Release ZIP integrity check passes.
