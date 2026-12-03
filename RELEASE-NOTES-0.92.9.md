## STWB Workbench 0.92.9

### Manual review evidence enters anchor learning
- `归类为正文` decisions now create explicit `ManualAnchorEvidence` for every reviewed source occurrence.
- Anchor discovery marks those exact ranges as `MANUAL_CONFIRMED`, confidence 1.0, with decision-root evidence IDs.
- Manual anchors participate in context fingerprinting, positive clustering, independent-support counts, and candidate-template scoring.
- Protect and keep-unknown decisions do not create positive anchors.
- Changing or undoing a decision rebuilds manual evidence from the current decision log, removing stale positive anchors.
- Manual anchor evidence is persisted and restored with the workspace snapshot.
- Added a core regression proving an UNKNOWN reviewed as text becomes a MANUAL_CONFIRMED anchor.
