# STWB Workbench 0.95.0 - Learning Mode Center

## UI integration
- Added a Learning Mode Center above the real review queue.
- Shows counts for OBSERVE, SUGGEST, FAST_CONFIRM, and AUTO_ELIGIBLE modes.
- Each mode explains evidence count, confidence, affected items, and the reason for its tier.
- AUTO_ELIGIBLE modes display the required sampling rate and explicitly remain supervised.
- Batch application requires a confirmation dialog and continues to use the existing plan token and rollback receipt.

## Safety
- Conflicted modes are not actionable.
- FAST_CONFIRM still requires human confirmation.
- Automatic outputs are not converted into independent manual evidence.
- No unattended auto-execution is enabled in this release.

## Tests
- Added a UI policy-contract test for conflict veto and FAST_CONFIRM supervision.
