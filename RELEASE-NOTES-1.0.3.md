# STWB Workbench 1.0.3 - Boundary Sampling and Validation Integrity

## Fixed
- Boundary validation no longer repeatedly reviews the first included item. It skips item IDs already present in the boundary validation audit.
- Supervised AUTO_ELIGIBLE boundary execution now creates a full batch receipt, deterministic sampling queue, learning-safe snapshot, and rollback state token.
- FAST_CONFIRM boundary execution also creates an auditable rollback receipt.
- Boundary batch receipts include the exact context-matched candidate evidence used at execution time.

## Safety behavior
- AUTO_ELIGIBLE boundary batches sample 2% normally and 5% at 500 or more candidates, with a minimum of one sample.
- Automatic boundary decisions remain AUTO_SUGGESTED with zero evidence weight and `learn:false`.
- Boundary and ordinary automatic batches now share the same sample review and rollback infrastructure.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles successfully through esbuild.
- Release ZIP integrity check passes.
