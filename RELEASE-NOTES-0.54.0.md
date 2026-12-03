# STWB 0.54.0 - Constraint repair shortcuts

- Cardinality violations can relax the owning schema directly from the review item.
- Missing required changes 1 to 0..1 or 1..N to 0..N.
- Duplicate single changes 1 to 1..N or 0..1 to 0..N.
- Repairs recompile the project and enter persistent schema history.
