## STWB Workbench 0.92.5

### Review page render repair
- Fixed `queueScope is not defined` when opening the canonical review page.
- Added the missing `queueScope`/`setQueueScope` React state with `current` as the default.
- Current queue and learning history filters now render from a defined state on the first frame.
- Added a server-render smoke test for the review page scope controls.
