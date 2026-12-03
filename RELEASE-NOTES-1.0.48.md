# STWB Workbench 1.0.48 - Immediate Translation and Glossary Transactions

## Fixed
- Translation output and glossary state now use synchronous ref-backed setters in addition to React state.
- Functional translation and glossary updates read the actual latest value under React batching.
- Save transactions capture these synchronous refs, so editing a translation or glossary and immediately saving in the same event cycle persists the new value.
- Restore and reset paths continue to use the public setters, keeping state and refs aligned.

## Effect
- Rapid translation edits cannot be lost because `workspaceStateRef` still contained the previous render's translations.
- Consecutive glossary edits cannot overwrite one another through stale functional updates.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Translation/glossary transaction-ref assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
