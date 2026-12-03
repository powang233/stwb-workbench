## STWB Workbench 0.90.1

### Self-learning model architecture, phase 2: explicit activation and rollback
- Added explicit activation of an eligible knowledge-pack revision after shadow gates pass.
- Activation requires actor, reason, matching pack/shadow revision, zero high-risk conflicts, and `activationEligible=true`.
- Active learned changes are applied to a cloned segment set; baseline screening segments remain unchanged.
- Learned TEXT/PROTECTED classifications include the originating rule ID in their reasons.
- Added versioned model state with active revision, immutable revision history, and activation/rollback audit records.
- Added rollback to any stored revision or to no active revision without deleting history.
- Rejected activation and rollback operations leave the prior model state unchanged.
- The screening pipeline still defaults to shadow-only. Applying an active revision requires an explicit API call.
