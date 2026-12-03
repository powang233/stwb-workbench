# STWB 0.48.0 - Parameter review integration

- Carries inferred parameterized schemas into the professional review queue.
- Shows argument mode, order sensitivity, evidence count, role, cardinality, presence rate and samples.
- Preview impact now executes the parameterized template instead of falling back to protect-rest.
- Keeps newly observed parameters localized instead of invalidating the full command.
- Recomputes versioned knowledge-pack hashes after manual templates are merged.
