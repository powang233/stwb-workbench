## STWB Workbench 0.91.1

### Automatic active-learning input adapter
- Added automatic conversion from multi-file screening packages to `ActiveLearningInput`.
- Aggregates UNKNOWN structural clusters across files to compute affected-file coverage, match count, and projected review reduction.
- Reuses classification scores, confidence, margin, ambiguity, anchor role entropy, subcluster competition, shadow high-risk conflicts, and previous entropy snapshots.
- Tracks first-seen command, layout, container, and line-policy novelty while iterating deterministic project order.
- Added one-call `buildActiveLearningQueueFromPackages` so callers no longer need to hand-assemble six-dimensional scheduler inputs.
