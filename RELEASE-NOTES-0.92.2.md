## STWB Workbench 0.92.2

### Auditable learning-rule lifecycle
- Learned UNKNOWN rules now use deterministic review-item-derived IDs, allowing one rule per review item and atomic replacement.
- Changing a reviewed result removes the old learned rule, rescans the project, creates the replacement rule, and rescans again under the new decision.
- Undo removes the learned rule, restores the previous command-intent/slot snapshots, and rescans the project back to the prior classification state.
- Reviewed items resolved by learning remain as historical queue entries so users can change or undo them after their UNKNOWN source disappears.
- Batch UNKNOWN decisions and batch modifications now use the same learning-aware path as single review.
- Added an end-to-end UI-core regression proving protect → translate → undo across a three-item cluster.
