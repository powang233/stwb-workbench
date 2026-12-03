# STWB Workbench 1.0.0 - Independent Boundary Evidence

- VALIDATING child boundaries now have an independent positive/negative evidence ledger.
- Evidence for a child boundary is isolated from its broad parent mode.
- At least two source files are required before any child-boundary promotion.
- Promotion thresholds are 3 weighted examples for SUGGEST, 6 at 95% for FAST_CONFIRM, and 12 at 99% for AUTO_ELIGIBLE.
- One confirmed counterexample suspends only the child boundary and preserves the parent mode's historical counterexample.
- Boundary evidence ledger and validation audit persist in workspace snapshots.
