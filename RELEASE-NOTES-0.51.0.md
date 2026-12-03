# STWB 0.51.0 - Local parameter approval loop

- Unknown parameter review items can choose role and cardinality directly.
- Approval merges the parameter into its existing command schema and recompiles all project files.
- The resolved item disappears when recompilation no longer reports that parameter.
- Every parameter addition is appended to persistent schemaHistory with before/after metrics.
