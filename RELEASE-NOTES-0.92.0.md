## STWB Workbench 0.92.0

### Canonical review decisions now drive learning
- Fixed the canonical review queue still calling the legacy decision-only path.
- UNKNOWN item and cluster decisions now call `decideProjectItemAndReanalyze` directly from the one canonical review surface.
- Each decision creates the learned override, rescans the project, rebuilds packages/anchors/queues, and recalculates active-learning ranking.
- The queue shows the actual delta after each review: UNKNOWN, translation units, and text anchors.
- Active learning remains a ranking layer; there is no second review.
