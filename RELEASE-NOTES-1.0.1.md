# STWB Workbench 1.0.1 - Learning Safety and Runtime Repair

## Fixed
- Suspended command-slot modes now force `eligible=false` and are rejected by execution entry points.
- Learning Center remains visible when alerts, sampling tasks, suspended modes, or boundary models exist without ordinary suggestions.
- Review learning evidence now records source document IDs.
- Boundary-ledger OBSERVE decisions map safely back to VALIDATING.
- Approving a boundary changes the parent suspension to BOUNDARY_SELECTED instead of leaving it falsely suspended.

## Completed
- Boundary child modes now appear in Learning Center with evidence, file coverage, and accept/reject validation controls.
- SUGGEST/FAST_CONFIRM/AUTO_ELIGIBLE boundary modes generate candidates by command, slot, and context-boundary match.
- FAST_CONFIRM boundary candidates can be confirmed as a zero-relearning batch.
- AUTO_ELIGIBLE boundary candidates can participate in supervised automatic screening with zero-weight automatic evidence.
- Nonmatching command parameters remain in the manual review queue.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- Targeted Vitest and Vite build were started but the execution sandbox stalled during worker/build completion; no pass claim is made for those two commands.
