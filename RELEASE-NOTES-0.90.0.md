## STWB Workbench 0.90.0

### Self-learning model architecture, phase 1: shadow inference
- Reviewed project anchor knowledge can now participate in a non-mutating shadow inference pass.
- Shadow matching uses command token, normalized value shape, and inline/next-line policy.
- Baseline segment classifications are never modified; proposed changes are returned separately as `anchorShadow`.
- Reports include matched changes, projected TEXT/PROTECTED outcomes, UNKNOWN reduction, review-load reduction, per-change risk, rule and evidence lineage.
- Activation gates require source round-trip preservation, unchanged structural fingerprint, zero hard-rule conflicts, zero manual-decision reversals, zero high-risk changes, and at least three review-load reductions.
- `anchorKnowledgePack` is now an optional screening input; when supplied, packages include a SHADOW report for that exact pack revision.
- No learned rule is activated in this release. Explicit activation and revision rollback remain future work.
