# STWB Workbench 0.97.0 - Counterexample Suspension

## Added
- A failed automatic sample is written back as a full-weight manual counterexample against the exact command-slot-role mode.
- Failed modes are persisted in `suspendedLearningModes` and immediately downgraded to OBSERVE.
- Suspended modes cannot preclassify or run supervised automatic screening.
- Learning Mode Center explains that the mode is suspended and requires manual recalibration.
- Workspace snapshots now preserve suspended mode state.

## Safety result
One confirmed automatic-screening error is enough to:
1. add weighted negative evidence;
2. create a role conflict;
3. revoke automatic eligibility;
4. suspend that exact mode;
5. keep the affected batch available for safe rollback.
