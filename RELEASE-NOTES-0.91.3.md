## STWB Workbench 0.91.3

### Real project active-learning loop
- Removed all fixed demonstration samples from the Active Learning page.
- The page now reads the current project `analysis.packages` and calls `buildActiveLearningQueueFromPackages` directly.
- Empty states distinguish no open project, no diagnostic packages, and a converged empty high-information queue.
- Added real 20/50/100 batch recomputation and high-conflict filtering.
- Added live project counts for scheduler input, selected samples, and hard conflicts.
- Added `Confirm text and learn`, `Confirm protected and learn`, and `Keep unknown` actions.
- Review actions are routed through `decideProjectItem` with `MANUAL_SINGLE` evidence and learning enabled, updating the project evidence log and review queue.
- After each decision, React recomputes the active-learning queue from the updated current project state.
- Information value is capped visually at 1.000 and hard-conflict priority is shown separately, avoiding the misleading 1.720 score display.
