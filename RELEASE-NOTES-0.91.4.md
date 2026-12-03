## STWB Workbench 0.91.4

### Review-triggered full learning rescan
- Active-learning review decisions now create an exact-text or normalized-shape UNKNOWN override rule.
- Every active-learning decision triggers a fresh diagnostic analysis of all project documents using accumulated learned override rules.
- Rebuilds per-file screening packages, UNKNOWN clusters, parameter queues, entity candidates, text anchors, and the unified review queue.
- Preserves the project decision log and reapplies decisions to the rebuilt queue.
- Records before/after UNKNOWN, translation-unit, and text-anchor counts plus the number of rescanned files.
- The Active Learning page reports the actual learning delta immediately after each review.
- Maintains a bounded 500-entry learning-impact history.
