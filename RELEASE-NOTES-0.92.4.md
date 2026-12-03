## STWB Workbench 0.92.4

### Document-bound segment rules
- SEGMENT override rules now carry `documentId` and `sourceTextHash` in addition to offsets.
- Runtime matching requires all four dimensions: document ID, source content hash, start, and end.
- A rule created for one file can no longer affect another file with identical offsets.
- Editing the source document invalidates its old segment-bound rules instead of silently applying them to shifted content.
- Rule validation rejects SEGMENT rules without document identity or content hash.
- Conflict selector identity now includes document ID and source hash.
- Added regressions for cross-file offset collisions and source-content drift.
