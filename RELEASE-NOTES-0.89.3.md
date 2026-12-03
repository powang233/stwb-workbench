## STWB Workbench 0.89.3

### Text-anchor learning, phase 4: review queue and impact preview
- Converts discovered overload subclusters into a dedicated read-only anchor review queue.
- Publishable TEXT subclusters expose `APPROVE_TEXT`; publishable PATH/NUMBER/IDENTIFIER subclusters expose `APPROVE_PROTECTED`.
- Insufficient or ambiguous subclusters remain BLOCKED and cannot expose approval actions.
- Every review item includes representative examples, discriminator shape, risk, reason, and a per-item impact estimate.
- Impact preview reports matched items, projected TEXT/PROTECTED changes, ambiguous count, evidence IDs, and per-change risk.
- Safety metadata requires source round-trip and structural fingerprint validation before any future promotion.
- Screening packages now include `anchorReviewQueue` beside `anchorLearning`.
- This phase remains read-only and does not write project knowledge or change classifications.
