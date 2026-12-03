## STWB Workbench 0.90.3

### Self-learning model architecture, phase 4: calibration and drift safety
- Added empirical calibration bands for <0.60, 0.60-0.69, 0.70-0.79, 0.80-0.89, and 0.90-1.00 predicted scores.
- A score band is auto-eligible only after at least 30 reviewed outcomes, empirical precision of at least 99%, and zero hard conflicts.
- Added per-rule recent outcome monitoring with ACTIVE, WEAKENED, SHADOW_ONLY, DRIFTED, and UNOBSERVED states.
- Rules become WEAKENED above 5% recent error, SHADOW_ONLY above 10%, and DRIFTED immediately after any hard conflict.
- Model-level recommendations combine rule drift with shadow high-risk gates.
- Added safety downgrade that clears the active revision and appends an auditable rollback record while preserving model history.
- Drift monitoring never deletes learned rules or historical revisions.
