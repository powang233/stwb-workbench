## STWB Workbench 0.89.4

### Text-anchor learning, phase 5: atomic reviewed-rule promotion
- Added an explicit promotion transaction from READY anchor review items to versioned project anchor knowledge.
- TEXT review items require `APPROVE_TEXT`; PATH/NUMBER/IDENTIFIER items require `APPROVE_PROTECTED`. Role/action mismatches are rejected.
- BLOCKED items, missing actor/reason, and safety blockers abort the entire batch.
- Promotion is atomic: any invalid item leaves the original knowledge pack and revision unchanged.
- Promoted rules retain command token, value shape, line policy, source candidate/subcluster/review IDs, actor, reason, timestamp, examples, support, and root evidence IDs.
- Added conflict detection for identical discriminators assigned both TEXT and PROTECTED roles.
- Successful commits increment pack revision and append an immutable audit record; failed transactions return a non-committed audit without mutating the pack.
- Rules are stored as project knowledge only; execution during screening remains disabled until the next validated activation phase.
