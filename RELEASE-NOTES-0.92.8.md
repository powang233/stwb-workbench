## STWB Workbench 0.92.8

### Deterministic active-learning structure recognition
- Active-learning traversal is now deterministic: documents sort by ID and UNKNOWN items sort by source offset and segment ID.
- Novelty assignment no longer changes when the same project documents are inserted in a different object order.
- Prefixless command forms such as `say Alice "Hello"`, `message speaker => ...`, `label start:`, and assignment-like command layouts can now produce meaningful command tokens instead of collapsing into `{UNKNOWN}`.
- Existing `#`, `@`, and `*` command prefixes remain supported.
- Review UI explicitly states that `保持未知` stops repeated review but does not reduce UNKNOWN.
- Historical impact badges are labeled `审核当时` to distinguish snapshots from live project impact.
