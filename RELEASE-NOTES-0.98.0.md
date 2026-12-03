# STWB Workbench 0.98.0 - Context Boundary Recalibration

- Adds deterministic context-boundary analysis for failed learning modes.
- Compares accepted examples with the failed sample across left token, right token, value shape, and document scope.
- Requires at least two supporting examples and at least 80% boundary confidence.
- Stores candidate boundary rules with suspended modes.
- Adds an explicit recalibration API; recalibrated rules remain CANDIDATE and do not automatically regain screening authority.
- Persists context boundary rules in workspace snapshots.
