## STWB Workbench 0.92.6

### Review history write, filter, and persistence repair
- Resolved review items are now copied into a dedicated `reviewHistory` collection before their UNKNOWN source disappears.
- History entries are deduplicated by review-item ID and retain decision, result color, status, timestamps, impact, and original review context.
- Switching to `学习历史` now automatically selects the reviewed filter; switching back to `当前队列` restores the pending filter.
- Scope buttons show current and history counts.
- Workspace snapshots now persist and restore review history, learned override rules, learning impacts, learning history, review snapshots, review audit, and command intent/slot history.
- Undo removes the item from persistent history before rescanning.
- Added regressions for history creation, history filtering, snapshot round-trip persistence, review-page rendering, legacy decisions, and the full protect/change/undo lifecycle.
