## STWB Workbench 0.89.1

### Text-anchor learning, phase 2: counterexamples and overload detection
- Candidate contexts now actively rescan matching command occurrences for quote-contained values that were not independent TEXT anchors.
- Path, number, and identifier values become hard negative examples with zero root evidence.
- Unclassified language-like values become ambiguous examples and never increase independent support.
- Added role-distribution entropy. Entropy above 0.75 marks a command slot as overloaded and applies a 0.40 publication penalty.
- Hard negatives apply a 0.15 penalty each, capped at 0.60; ambiguous examples apply a ratio-based penalty capped at 0.25.
- Candidates with hard negatives or overloaded roles are blocked from suggestion and remain OBSERVED.
- Independent TEXT anchors retain TEXT role even when their content also resembles an identifier, preventing short multilingual text from being relabeled by shape alone.
- Added regression cases for mixed text/path commands and evidence-lineage isolation.
