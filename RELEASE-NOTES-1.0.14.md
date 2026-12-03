# STWB Workbench 1.0.14 - Suggestion Execution Gate

## Fixed
- SUGGEST boundary modes are now explicitly marked non-executable.
- Learning Center shows SUGGEST modes as `仅建议` with a disabled action button.
- FAST_CONFIRM remains the minimum tier for human batch execution.
- AUTO_ELIGIBLE remains the only tier for supervised automatic execution.
- The section label now reflects that it contains both suggestion-only and executable child modes.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
