# STWB Workbench 1.0.12 - Cross-File Evidence Guard

## Improved
- Boundary validation explicitly detects when a child mode has enough raw examples but no unreviewed candidate from a second file.
- Learning Center explains why the mode remains VALIDATING instead of appearing stuck.
- The guard does not weaken the two-file requirement and does not substitute repeated same-file evidence for independent coverage.
- Candidate selection continues to prioritize uncovered files when they become available.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
