# STWB Workbench 1.0.2 - Batch Evidence and Rollback Integrity

## Fixed
- Manual batch confirmation no longer records one learning event per affected candidate.
- Candidate decisions run with `learn:false`; the whole human batch contributes one `MANUAL_BATCH_CONFIRMED` slot observation (weight 0.2).
- Rollback state tokens now include boundary evidence, boundary rules, suspended modes, sampling queue, and learning alerts.
- Batch snapshots include all learning-safety state required for complete restoration.
- When an automatic sample changes learning state, the batch receipt token is safely refreshed so the visible rollback action remains usable while still detecting later unrelated changes.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- A targeted rollback-token Vitest was started, but the sandbox worker stalled before completion; no pass claim is made.
