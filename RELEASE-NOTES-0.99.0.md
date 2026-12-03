# STWB Workbench 0.99.0 - Boundary Preview and Validation

- Adds project-wide preview for candidate context boundaries.
- Preview reports included items, excluded items, counterexample hits, and file coverage.
- A boundary cannot be approved if it hits a known counterexample.
- A boundary must cover at least two files before recalibration can proceed.
- Learning Mode Center now displays suspended modes, candidate boundaries, evidence, and preview confirmation.
- Approved boundaries enter VALIDATING, not AUTO_ELIGIBLE, so authority is not restored prematurely.
