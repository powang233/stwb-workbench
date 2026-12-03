# STWB Workbench 1.0.19 - Rule and Learning Rollback Integrity

## Fixed
- Rollback state tokens now include learned unknown-override rules and review-learning history.
- Adding, removing, or changing a learned rule invalidates stale batch rollback tokens.
- New review-learning events also invalidate stale rollback tokens.
- Automatic and boundary batch snapshots now include `unknownRules` and `reviewLearning` for complete restoration.

## Safety effect
- An old batch can no longer roll back over later manual rule learning or review-learning evidence without detection.
- Safe rollback restores the exact rule and learning state captured before batch execution.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
