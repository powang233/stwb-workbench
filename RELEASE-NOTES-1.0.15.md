# STWB Workbench 1.0.15 - Boundary Conflict Review Queue

## Added
- Unresolved boundary conflicts now appear in a dedicated manual review queue.
- Each conflict card shows the source file, contextual text, involved boundary IDs, and their competing actions.
- Reviewers can explicitly choose Translate, Protect, or Keep Unknown.
- Conflict resolution revalidates that the item is still conflicted before applying a manual decision and project reanalysis.
- Resolved conflict items leave the conflict queue naturally after the review queue is rebuilt.

## Learning behavior
- Translate/Protect conflict decisions are recorded as full-weight manual evidence.
- Keep Unknown resolves the current item without learning a semantic role.
- Conflict items remain excluded from automatic boundary batches until manually resolved.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
