# STWB Workbench 1.0.11 - Diversity-First Boundary Review

## Improved
- Boundary validation now prioritizes currently uncovered source files before selecting more samples from already-covered files.
- Learning Center shows the exact next validation sample, its source file, and left/right context around the highlighted candidate.
- Reviewers can judge the proposed semantic role from real context before accepting or rejecting evidence.
- Candidate ordering remains deterministic by coverage state, document ID, and item ID.

## Effect
- Cross-file evidence thresholds are reached with fewer redundant reviews.
- Reviewers are less likely to confirm an ambiguous value without seeing its command context.
- The system continues to recompute candidates from the current review queue and never relies on stale preview IDs.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
