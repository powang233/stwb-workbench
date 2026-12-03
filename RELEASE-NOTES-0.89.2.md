## STWB Workbench 0.89.2

### Text-anchor learning, phase 3: overload subcluster discovery
- High-entropy command candidates are now split into homogeneous role subclusters instead of being blocked only at the parent level.
- Subcluster keys combine role and normalized value shape: language text, path extension, numeric, alphabetic identifier, alphanumeric identifier, or ambiguous.
- TEXT subclusters require at least two independent root-evidence examples.
- PATH/NUMBER/IDENTIFIER protection subclusters require at least two consistent examples.
- AMBIGUOUS subclusters with no independent roots are always non-publishable, even when repeated.
- Each subcluster reports support, entropy, discriminator, examples, blockers, and publishability.
- Parent overloaded candidates remain read-only and blocked; subclusters are discovery output for the upcoming review/promotion workflow.
