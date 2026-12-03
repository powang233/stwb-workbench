## STWB Workbench 0.89.0

### Text-anchor project grammar learning, phase 1
- Added read-only `anchorLearning` reports to every executable screening package.
- Extracts independent high-confidence TEXT anchors while excluding path-like, assignment-like, numeric, and weak identifier values.
- Captures up to three preceding and two following lines as typed context atoms.
- Produces deterministic strict, structural, and semantic fingerprints.
- Normalizes identifier, number, and path values while preserving command tokens, delimiters, line breaks, and multilingual quote containers.
- Clusters repeated structural contexts into OBSERVED or CANDIDATE groups.
- Records positive, negative, and ambiguous example collections, evidence lineage, independent support, distinct text values, and explainable score components.
- Candidates are read-only and `canAutoActivate` is always false in this phase.
- Added release-artifact guards for `anchor-learning.js` markers.
