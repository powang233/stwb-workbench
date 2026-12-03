# STWB Workbench 0.96.0 - Supervised Automatic Screening

## Added
- AUTO_ELIGIBLE learning modes can run as supervised automatic screening.
- Automatic decisions use AUTO_SUGGESTED evidence with zero learning weight and `learn:false`.
- Deterministic 2% sampling for normal batches and 5% sampling for batches affecting at least 500 items.
- Sample review queue with correct/error decisions.
- A failed sample creates a high-severity learning alert and exposes immediate safe rollback.
- Rollback removes the batch's sampling queue and alerts.
- Batch receipts, sample queue, and learning alerts persist in workspace snapshots.

## Safety boundaries
- Only AUTO_ELIGIBLE modes may run this workflow.
- Any known negative evidence or conflict prevents AUTO_ELIGIBLE status.
- The plan token is checked again before execution.
- Automatic results never increase manual evidence counts.
- A batch remains PENDING until every selected sample is reviewed.
