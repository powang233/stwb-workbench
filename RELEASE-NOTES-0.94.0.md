# STWB Workbench 0.94.0 - Selective Learning Policy

## Learning changes
- Added four automation tiers: OBSERVE, SUGGEST, FAST_CONFIRM, AUTO_ELIGIBLE.
- Added evidence thresholds: 3/80%, 6/95%, and 12/99% conflict-free weighted manual evidence.
- Added automatic sampling policy: 2% normally and 5% for rules affecting at least 500 items.
- Any weighted negative evidence or conflict vetoes automation.
- Command-slot suggestions now expose their automation decision and reason.

## Negative evidence
- Ambiguous protect decisions no longer create a fake DATA role.
- If a TEXT pattern already exists, a contradictory protect review is recorded as negative evidence and immediately revokes automatic eligibility.
- If no prior role exists, ambiguous protection remains untyped until an explicit semantic role is selected.

## Verification
- Screening-core TypeScript check passes.
- Learning tier, command intent history, command slot history, and slot suggestion tests pass.
- Production Vite build passes.
