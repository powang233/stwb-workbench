# STWB Workbench 1.0.13 - Boundary Conflict Isolation

## Added
- Runtime boundary suggestions now detect when the same review item matches child boundaries that recommend different actions.
- Ambiguous items are removed from automatic and fast-confirm batches instead of being silently claimed by both rules.
- A strictly more specific boundary may win: DOCUMENT_SCOPE > LEFT/RIGHT_TOKEN > VALUE_SHAPE > generic.
- Equal-specificity or unresolved competing rules keep the item in manual review.
- Learning Center reports how many conflicting items were isolated from each executable boundary batch.

## Safety effect
- A text boundary and a resource boundary can coexist without racing to decide the same candidate.
- Plan tokens are calculated after conflict isolation, so execution is tied to the exact safe candidate set.

## Verification
- screening-core TypeScript check passes.
- coreAdapter JavaScript syntax check passes.
- LearningCenter JSX compiles through esbuild.
- Release ZIP integrity check passes.
