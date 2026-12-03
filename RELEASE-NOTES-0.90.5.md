## STWB Workbench 0.90.5

### Target-local validation and transfer rebinding
- Added per-rule validation of transferred knowledge against target-project examples.
- A transferable rule requires at least three target matches, two independent same-role evidences, zero hard counterexamples, role entropy below 0.30, and average layout similarity of at least 0.90.
- Rules are classified as REJECT, SHADOW, or REVIEW independently, so one incompatible command does not block all compatible rules.
- Added atomic rebinding of REVIEW-ready rules into a new target-local PROJECT_ONLY knowledge pack.
- Rebound rules receive target-specific IDs and no longer inherit source-project root evidence as target evidence.
- Missing actor/reason or absence of eligible rules aborts rebinding without creating a target pack.
