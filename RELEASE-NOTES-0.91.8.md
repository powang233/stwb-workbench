## STWB Workbench 0.91.8

### Active-learning action repair
- Added stable `segmentId` to every active-learning input instead of reconstructing it by splitting a composite string ID.
- Active-learning cards now resolve the real review item through exact `(documentId, segmentId)` occurrence evidence.
- This fixes no-op buttons when document paths or generated segment IDs contain colons or when review items expose segment IDs only through `unknown.occurrences`.
- Added an in-page error panel when a real review item cannot be resolved.
- Added busy state and disabled controls while the full-project learning rescan is running.
- Action buttons show `正在重扫项目…` until the decision and rescan complete.
