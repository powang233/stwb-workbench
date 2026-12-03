# STWB Workbench 1.0.8 - Exact Document Evidence Accounting

## Fixed
- Boundary evidence now stores per-document positive and negative validation counts.
- Undo decrements the exact document count instead of relying on a coarse presence list.
- A document remains in cross-file coverage while at least one active validation from that document remains.
- Legacy ledgers without count maps are migrated in memory from their existing document arrays.
- Revalidation after undo continues to work and rebuilds document counts correctly.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX had already compiled after the preceding UI changes and was not modified in this release.
- Release ZIP integrity check passes.
