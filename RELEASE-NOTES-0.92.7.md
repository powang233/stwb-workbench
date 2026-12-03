## STWB Workbench 0.92.7

### Atomic batch review learning
- Added `decideProjectItemsAndReanalyzeAtomic` as the single batch-learning transaction.
- Similar-item batch review and canonical-queue batch review now use the same learning-aware path.
- All selected decisions and learned rules are validated first, then the project is rescanned exactly once.
- Invalid or unsupported batch members abort before the project state is changed.
- Batch modification of already-reviewed items is intentionally blocked; those remain single-item audited change operations.
- Confirmation dialogs now display estimated executable match and file coverage before commit.
- Added direct runtime smoke coverage proving two decisions produce one rebuild and reduce UNKNOWN from 2 to 0.
- Added regression source for invalid-batch no-mutation behavior.
